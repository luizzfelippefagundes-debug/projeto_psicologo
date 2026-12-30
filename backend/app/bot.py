import json
import logging
import unicodedata
from datetime import date, datetime
from zoneinfo import ZoneInfo
import anthropic
import asyncpg
from openai import AsyncOpenAI

from app import agendamento, anamnese, db, notificacoes, reservas
from app.config import settings

logger = logging.getLogger(__name__)

MENSAGEM_ACOLHIMENTO = (
    "Entendo que isso é importante, e quero que você saiba que não está sozinho(a) nisso. "
    "Já avisei {profissional} agora mesmo, e ela(e) vai entrar em contato com você o quanto antes."
)
MENSAGEM_ERRO_IA = (
    "Estou com uma instabilidade técnica aqui do meu lado agora. "
    "Pode mandar sua mensagem de novo daqui a pouco?"
)
MENSAGEM_CONFIRMACAO_SEM_AGENDAMENTO = (
    "Um momento, preciso confirmar antes: qual horário e local você deseja? "
    "Quero ter certeza de que registrei tudo corretamente antes de confirmar."
)
# "segur" sozinho bateria também em "seguro"/"segurança"/"assegurar" fora de contexto de
# agendamento — por isso as conjugações de "segurar" (hold) são explícitas aqui, em vez de
# um radical curto genérico.
_PALAVRAS_CONFIRMACAO_FORTE = ("confirmad", "marcad", "agendad")
_PALAVRAS_HOLD = ("segurar", "segurando", "segurei", "segurado", "segurada", "reservad")

_PREFIXOS_CONFIRMACAO_REAL = ("Agendamento criado com sucesso", "Reserva confirmada com sucesso")
_PREFIXOS_HOLD_REAL = (
    "Agendamento criado com sucesso",
    "Horário reservado com sucesso",
    "Reserva confirmada com sucesso",
)


def _alega_confirmacao_sem_ter_agendado(texto: str, acoes: list[str]) -> bool:
    """Detecta o modelo dizendo que um agendamento/reserva foi feito sem ter chamado a
    tool correspondente com sucesso nessa resposta — visto em produção (o bot confirmou
    uma consulta pro paciente "Gustavo" que nunca foi criada no banco). Diferencia uma
    alegação de CONFIRMAÇÃO ("confirmado"/"marcado"/"agendado" — só vale com
    criar_agendamento ou confirmar_horario_reservado; um hold sozinho não é confirmação)
    de uma alegação de RESERVA/HOLD ("reservado"/"segurando" etc — qualquer uma das três
    ações reais serve, já que confirmar é uma garantia mais forte que só reservar). Sem
    essa distinção, um hold real (segurar_horario) dava permissão pro bot dizer "confirmado"
    sem ter confirmado de verdade."""
    texto_lower = texto.lower()

    alegou_confirmacao_forte = any(p in texto_lower for p in _PALAVRAS_CONFIRMACAO_FORTE)
    confirmacao_real = any(a.startswith(_PREFIXOS_CONFIRMACAO_REAL) for a in acoes)
    if alegou_confirmacao_forte and not confirmacao_real:
        return True

    alegou_hold = any(p in texto_lower for p in _PALAVRAS_HOLD)
    hold_ou_confirmacao_real = any(a.startswith(_PREFIXOS_HOLD_REAL) for a in acoes)
    if alegou_hold and not hold_ou_confirmacao_real:
        return True

    return False

BRASILIA = ZoneInfo("America/Sao_Paulo")
MODELO = "claude-haiku-4-5"
MAX_TOKENS_RESPOSTA = 1024
MAX_RODADAS_FERRAMENTA = 4


async def horarios_disponiveis(
    profissional_id: int, local_nome: str, data_str: str, duracao_minutos: int = 50
) -> list[str]:
    async with db.pool.acquire() as conn:
        local = await _buscar_local(conn, profissional_id, local_nome)
    return await agendamento.horarios_disponiveis(
        profissional_id, local["id"], date.fromisoformat(data_str), duracao_minutos
    )


async def buscar_proximos_horarios(
    profissional_id: int, local_nome: str, duracao_minutos: int = 50, max_opcoes: int = 2
) -> list[tuple[date, str]]:
    """Retorna as próximas vagas disponíveis (até max_opcoes) sem precisar de data específica."""
    from datetime import timedelta
    async with db.pool.acquire() as conn:
        local = await _buscar_local(conn, profissional_id, local_nome)
        # Busca quais dias da semana têm regras de horário para esse local
        dias = await conn.fetch(
            "SELECT DISTINCT dia_semana FROM regras_horario "
            "WHERE profissional_id = $1 AND local_id = $2 AND ativo",
            profissional_id, local["id"],
        )
    dias_com_horario = {r["dia_semana"] for r in dias}  # formato banco: dom=0..sab=6

    opcoes: list[tuple[date, str]] = []
    candidata = date.today() + timedelta(days=1)
    for _ in range(60):  # busca até 60 dias à frente
        # converte dia Python (seg=0..dom=6) para formato banco (dom=0..sab=6)
        dia_banco = (candidata.weekday() + 1) % 7
        if dia_banco in dias_com_horario:
            horarios = await agendamento.horarios_disponiveis(
                profissional_id, local["id"], candidata, duracao_minutos
            )
            for h in horarios:
                opcoes.append((candidata, h))
                if len(opcoes) >= max_opcoes:
                    return opcoes
        candidata += timedelta(days=1)
    return opcoes


def _normalizar(s: str) -> str:
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower().strip()


def _detectar_local_na_mensagem(mensagem: str, nomes_locais: str) -> str | None:
    """Retorna o nome do local se a mensagem do paciente identificar um local disponível."""
    msg_norm = _normalizar(mensagem)
    for local in nomes_locais.split(", "):
        if _normalizar(local) in msg_norm or msg_norm in _normalizar(local):
            return local
    return None


async def _buscar_local(conn, profissional_id: int, local_nome: str):
    nome_limpo = (local_nome or "").strip()
    # Tenta primeiro match exato (case-insensitive e trimmed)
    local = await conn.fetchrow(
        "SELECT id, nome FROM locais WHERE profissional_id = $1 AND TRIM(nome) ILIKE $2",
        profissional_id, nome_limpo,
    )
    if local is None:
        todos = await conn.fetch(
            "SELECT id, nome FROM locais WHERE profissional_id = $1 ORDER BY id", profissional_id
        )
        if not todos:
            novo_id = await conn.fetchval(
                "INSERT INTO locais (profissional_id, nome) VALUES ($1, $2) RETURNING id",
                profissional_id, nome_limpo or "Consultório Principal"
            )
            return {"id": novo_id, "nome": nome_limpo or "Consultório Principal"}
        alvo = _normalizar(nome_limpo)
        local = next((r for r in todos if _normalizar(r["nome"].strip()) == alvo), None)
        if local is None:
            local = next(
                (r for r in todos if alvo in _normalizar(r["nome"].strip()) or _normalizar(r["nome"].strip()) in alvo),
                todos[0],
            )
    return local


async def _buscar_ou_criar_paciente(
    conn, profissional_id: int, nome_paciente: str, telefone_paciente: str,
    consentimento_lgpd: bool, data_nascimento, procedimento_estimulacao: bool = False,
):
    # Telefone sozinho não identifica o paciente — o mesmo WhatsApp pode marcar consulta pra
    # mais de uma pessoa da família (ex: mãe liga e agenda pra ela e pro filho). Por isso o
    # primeiro nome também entra no match: telefone igual + primeiro nome diferente vira um
    # cadastro novo, não reaproveita o de outra pessoa (bug real visto em produção —
    # agendamento pro "Lorenzo" caiu em cima do cadastro de quem já usava aquele número).
    # Comparar só o primeiro nome (em vez do nome completo) é de propósito: o mesmo paciente
    # pode se identificar de formas diferentes em conversas diferentes (ex: "Bruno Teste
    # Estimulação" numa consulta e só "Bruno" na próxima) — exigir o nome completo igual
    # criava um cadastro duplicado pra ele mesmo (bug real visto testando em produção).
    paciente = await conn.fetchrow(
        "SELECT id, nome, email, tipo_procedimento, data_nascimento FROM pacientes "
        "WHERE profissional_id = $1 AND telefone = $2 "
        "AND split_part(nome, ' ', 1) ILIKE split_part($3, ' ', 1)",
        profissional_id, telefone_paciente, nome_paciente,
    )
    if paciente is not None:
        return paciente
    if not consentimento_lgpd:
        raise ValueError(
            "Antes de agendar, preciso do consentimento explícito do paciente pra tratar "
            "os dados de saúde dele conforme a LGPD. Pergunte se ele concorda, e só chame "
            "essa ferramenta de novo com consentimento_lgpd=true depois que ele confirmar."
        )
    # 'neuromodulacao' quando a consulta é de estimulação/tDCS — isso já garante o envio da
    # anamnese certa na hora, em vez de depender só da profissional marcar isso depois pelo
    # painel. Só esse valor específico é definido aqui de propósito: as outras categorias
    # clínicas (avaliação, terapia, reabilitação sem estimulação) continuam sendo decisão da
    # profissional, não algo que o bot deveria classificar sozinho numa conversa de WhatsApp.
    tipo_procedimento = "neuromodulacao" if procedimento_estimulacao else None
    return await conn.fetchrow(
        """
        INSERT INTO pacientes (profissional_id, nome, telefone, data_nascimento, tipo_procedimento, tipo_atendimento, consentimento_lgpd, consentimento_lgpd_data)
        VALUES ($1, $2, $3, $4, $5, 'individual', true, now())
        RETURNING id, nome, email, tipo_procedimento, data_nascimento
        """,
        profissional_id, nome_paciente, telefone_paciente, data_nascimento, tipo_procedimento,
    )


async def criar_agendamento(
    profissional_id: int,
    nome_paciente: str,
    telefone_paciente: str,
    local_nome: str,
    data_hora_str: str,
    modalidade: str = "presencial",
    duracao_minutos: int = 50,
    consentimento_lgpd: bool = False,
    data_nascimento_str: str | None = None,
    procedimento_estimulacao: bool = False,
) -> dict:
    if modalidade not in ("presencial", "teleconsulta"):
        modalidade = "presencial"

    data_hora = datetime.fromisoformat(data_hora_str)
    if data_hora.tzinfo is None:
        data_hora = data_hora.replace(tzinfo=BRASILIA)

    data_nascimento = date.fromisoformat(data_nascimento_str) if data_nascimento_str else None

    async with db.pool.acquire() as conn:
        local = await _buscar_local(conn, profissional_id, local_nome)
        paciente = await _buscar_ou_criar_paciente(
            conn, profissional_id, nome_paciente, telefone_paciente, consentimento_lgpd,
            data_nascimento, procedimento_estimulacao,
        )

        try:
            sessao = await conn.fetchrow(
                """
                INSERT INTO sessoes (profissional_id, paciente_id, local_id, data_hora, duracao_minutos, modalidade)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id, data_hora, duracao_minutos, modalidade, status
                """,
                profissional_id, paciente["id"], local["id"], data_hora, duracao_minutos, modalidade,
            )
        except asyncpg.exceptions.ExclusionViolationError:
            raise ValueError("Esse horário acabou de ser ocupado por outra sessão. Escolha outro horário.")

        whatsapp_instance = await conn.fetchval(
            "SELECT whatsapp_instance FROM profissionais WHERE id = $1", profissional_id
        )

    # Mesmo hook de main.py:criar_sessao — aqui cobre agendamentos feitos pelo próprio bot,
    # que não passam pelo endpoint POST /sessoes (visto em produção: paciente agendava pelo
    # WhatsApp e só recebia a anamnese no lembrete de 24h, não na hora da confirmação).
    await anamnese.enviar_anamnese(
        paciente_id=paciente["id"],
        paciente_email=paciente["email"],
        paciente_telefone=telefone_paciente,
        paciente_nome=paciente["nome"],
        tipo_procedimento=paciente["tipo_procedimento"],
        data_nascimento=paciente["data_nascimento"],
        whatsapp_instance=whatsapp_instance,
    )

    return {
        "sessao_id": sessao["id"],
        "paciente": paciente["nome"],
        "local": local["nome"],
        # sessao["data_hora"] volta do banco em UTC — sem converter pra Brasília aqui, a IA
        # acaba repetindo a hora UTC crua pro paciente como se fosse hora local (bug real visto
        # em produção: agendou 11:00 mas confirmou "14:00" pro paciente)
        "data_hora": sessao["data_hora"].astimezone(BRASILIA).strftime("%d/%m/%Y %H:%M"),
        "modalidade": sessao["modalidade"],
    }


async def segurar_horario(
    profissional_id: int,
    nome_paciente: str,
    telefone_paciente: str,
    local_nome: str,
    data_hora_str: str,
    modalidade: str = "presencial",
    duracao_minutos: int = 50,
    consentimento_lgpd: bool = False,
    data_nascimento_str: str | None = None,
    procedimento_estimulacao: bool = False,
) -> dict:
    if modalidade not in ("presencial", "teleconsulta"):
        modalidade = "presencial"

    data_hora = datetime.fromisoformat(data_hora_str)
    if data_hora.tzinfo is None:
        data_hora = data_hora.replace(tzinfo=BRASILIA)

    data_nascimento = date.fromisoformat(data_nascimento_str) if data_nascimento_str else None
    expira_em = reservas.calcular_expiracao_hold()

    async with db.pool.acquire() as conn:
        local = await _buscar_local(conn, profissional_id, local_nome)
        paciente = await _buscar_ou_criar_paciente(
            conn, profissional_id, nome_paciente, telefone_paciente, consentimento_lgpd,
            data_nascimento, procedimento_estimulacao,
        )

        # Cancela qualquer hold anterior ainda ativo desse paciente antes de criar um novo —
        # sem isso, se ele hesitasse mais de uma vez na mesma conversa, cada hesitação criava
        # um hold zumbi ocupando um horário diferente até expirar sozinho à toa.
        zumbi_cancelado = await conn.fetchrow(
            """
            UPDATE sessoes SET status = 'cancelada'
            WHERE paciente_id = $1 AND status = 'reservado'
            RETURNING local_id, data_hora, duracao_minutos
            """,
            paciente["id"],
        )

        try:
            sessao = await conn.fetchrow(
                """
                INSERT INTO sessoes (profissional_id, paciente_id, local_id, data_hora, duracao_minutos, modalidade, status, expira_em)
                VALUES ($1, $2, $3, $4, $5, $6, 'reservado', $7)
                RETURNING id, data_hora, duracao_minutos, modalidade, status
                """,
                profissional_id, paciente["id"], local["id"], data_hora, duracao_minutos, modalidade, expira_em,
            )
        except asyncpg.exceptions.ExclusionViolationError:
            raise ValueError("Esse horário acabou de ser ocupado por outra sessão. Escolha outro horário.")

    # Libera o horário do hold zumbi cancelado acima pra quem estiver na lista de espera dele.
    if zumbi_cancelado is not None:
        await reservas.checar_lista_espera(
            profissional_id, zumbi_cancelado["local_id"], zumbi_cancelado["data_hora"], zumbi_cancelado["duracao_minutos"]
        )

    # Nada de anamnese/email de confirmação aqui de propósito — isso só dispara quando
    # o hold vira confirmado de verdade, em confirmar_horario_reservado. Mandar antes
    # seria enviar formulário/email pra uma reserva que pode nem virar consulta.
    return {
        "sessao_id": sessao["id"],
        "paciente": paciente["nome"],
        "local": local["nome"],
        "data_hora": sessao["data_hora"].astimezone(BRASILIA).strftime("%d/%m/%Y %H:%M"),
        "modalidade": sessao["modalidade"],
        "expira_em": expira_em.strftime("%H:%M"),
    }


async def entrar_lista_espera(
    profissional_id: int, telefone_paciente: str, nome_paciente: str, local_nome: str,
    periodo_preferido: str, consentimento_lgpd: bool = False,
) -> None:
    if periodo_preferido not in ("manha", "tarde", "qualquer"):
        periodo_preferido = "qualquer"

    async with db.pool.acquire() as conn:
        local = await _buscar_local(conn, profissional_id, local_nome)

        # Entrar na lista de espera pode criar um cadastro de paciente automaticamente
        # depois, sem conversa nenhuma (quando um horário abrir) — por isso o consentimento
        # LGPD precisa ser resolvido já aqui, igual toda outra ação que cria dado de saúde.
        # Paciente que já existe e já deu consentimento antes não precisa repetir.
        ja_consentiu = await conn.fetchval(
            "SELECT id FROM pacientes WHERE profissional_id = $1 AND telefone = $2 AND consentimento_lgpd = true",
            profissional_id, telefone_paciente,
        )
        if not ja_consentiu and not consentimento_lgpd:
            raise ValueError(
                "Antes de colocar na lista de espera, preciso do consentimento explícito do "
                "paciente pra tratar os dados de saúde dele conforme a LGPD, já que isso pode "
                "gerar um cadastro automaticamente quando um horário abrir. Pergunte se ele "
                "concorda, e só chame essa ferramenta de novo com consentimento_lgpd=true depois "
                "que ele confirmar."
            )

        # Primeiro nome entra no match junto com telefone — o mesmo WhatsApp pode ter mais de
        # uma pessoa da família na lista de espera do mesmo local ao mesmo tempo, mas exigir o
        # nome completo igual duplicava a entrada do mesmo paciente quando ele se identificava
        # de forma diferente numa conversa depois (ex: só o primeiro nome).
        existente = await conn.fetchval(
            """
            SELECT id FROM lista_espera
            WHERE profissional_id = $1 AND local_id = $2 AND paciente_telefone = $3
              AND split_part(paciente_nome, ' ', 1) ILIKE split_part($4, ' ', 1) AND atendido_em IS NULL
            """,
            profissional_id, local["id"], telefone_paciente, nome_paciente,
        )
        if existente:
            await conn.execute(
                "UPDATE lista_espera SET periodo_preferido = $1 WHERE id = $2",
                periodo_preferido, existente,
            )
            return

        await conn.execute(
            """
            INSERT INTO lista_espera (profissional_id, local_id, paciente_telefone, paciente_nome, periodo_preferido)
            VALUES ($1, $2, $3, $4, $5)
            """,
            profissional_id, local["id"], telefone_paciente, nome_paciente, periodo_preferido,
        )


async def confirmar_horario_reservado(profissional_id: int, telefone_paciente: str) -> dict:
    async with db.pool.acquire() as conn:
        # Busca o hold ativo mais recente desse paciente, em vez de exigir um sessao_id —
        # o histórico de conversa persistido (bot_conversas.historico) só guarda o texto
        # falado pelo bot, não o resultado estruturado da tool call. Um sessao_id devolvido
        # por segurar_horario existe só dentro daquela mesma resposta; numa mensagem
        # seguinte (webhook novo, historico recarregado do banco) o modelo não tem mais
        # como saber qual id confirmar. Bug real visto testando em produção.
        sessao = await conn.fetchrow(
            """
            UPDATE sessoes SET status = 'confirmada'
            WHERE id = (
                SELECT s.id FROM sessoes s
                JOIN pacientes p ON p.id = s.paciente_id
                WHERE p.telefone = $2 AND p.profissional_id = $1
                  AND s.profissional_id = $1 AND s.status = 'reservado'
                ORDER BY s.criado_em DESC
                LIMIT 1
            )
            RETURNING id, paciente_id, local_id, data_hora, duracao_minutos, modalidade, link_teleconsulta
            """,
            profissional_id, telefone_paciente,
        )
        if sessao is None:
            raise ValueError(
                "Não encontrei nenhum horário reservado ativo pra esse paciente — pode já ter "
                "expirado. Quer que eu consulte os horários disponíveis de novo?"
            )

        paciente = await conn.fetchrow(
            "SELECT nome, email, telefone, tipo_procedimento, data_nascimento FROM pacientes WHERE id = $1",
            sessao["paciente_id"],
        )
        local = await conn.fetchrow("SELECT nome FROM locais WHERE id = $1", sessao["local_id"])
        profissional = await conn.fetchrow(
            "SELECT nome, whatsapp_instance FROM profissionais WHERE id = $1", profissional_id
        )

    await notificacoes.enviar_email_sessao(
        tipo="confirmacao",
        paciente_email=paciente["email"],
        paciente_nome=paciente["nome"],
        profissional_nome=profissional["nome"],
        data_hora=sessao["data_hora"],
        duracao_minutos=sessao["duracao_minutos"],
        local_nome=local["nome"],
        modalidade=sessao["modalidade"],
        link_teleconsulta=sessao["link_teleconsulta"],
    )
    await anamnese.enviar_anamnese(
        paciente_id=sessao["paciente_id"],
        paciente_email=paciente["email"],
        paciente_telefone=paciente["telefone"],
        paciente_nome=paciente["nome"],
        tipo_procedimento=paciente["tipo_procedimento"],
        data_nascimento=paciente["data_nascimento"],
        whatsapp_instance=profissional["whatsapp_instance"],
    )

    return {
        "sessao_id": sessao["id"],
        "paciente": paciente["nome"],
        "local": local["nome"],
        "data_hora": sessao["data_hora"].astimezone(BRASILIA).strftime("%d/%m/%Y %H:%M"),
        "modalidade": sessao["modalidade"],
    }


async def escalar_conversa(
    profissional_id: int,
    telefone_paciente: str,
    motivo: str,
    resumo: str,
    nome_paciente: str | None = None,
) -> None:
    if motivo not in ("crise", "fora_do_escopo", "pedido_especial"):
        motivo = "fora_do_escopo"

    async with db.pool.acquire() as conn:
        paciente = await conn.fetchrow(
            "SELECT id, nome FROM pacientes WHERE profissional_id = $1 AND telefone = $2",
            profissional_id, telefone_paciente,
        )
        # Paciente ainda não identificado no sistema, mas deu o nome na conversa: cadastra
        # o mínimo (sem consentimento LGPD — aqui é acolhimento de emergência, não agendamento)
        # pra profissional ver quem é ao receber o alerta, em vez de só um número de telefone.
        if paciente is None and nome_paciente:
            paciente = await conn.fetchrow(
                """
                INSERT INTO pacientes (profissional_id, nome, telefone, tipo_atendimento)
                VALUES ($1, $2, $3, 'individual')
                RETURNING id, nome
                """,
                profissional_id, nome_paciente, telefone_paciente,
            )

        paciente_id = paciente["id"] if paciente else None
        nome_para_alerta = paciente["nome"] if paciente else nome_paciente

        await conn.execute(
            """
            INSERT INTO conversas_escalonadas (profissional_id, paciente_id, telefone_paciente, previa_conversa, motivo)
            VALUES ($1, $2, $3, $4, $5)
            """,
            profissional_id, paciente_id, telefone_paciente, resumo, motivo,
        )
        profissional = await conn.fetchrow(
            "SELECT nome, email FROM profissionais WHERE id = $1", profissional_id
        )

    await notificacoes.enviar_alerta_crise(
        profissional_email=profissional["email"],
        profissional_nome=profissional["nome"],
        motivo=motivo,
        resumo_conversa=resumo,
        telefone_paciente=telefone_paciente,
        paciente_nome=nome_para_alerta,
    )


TOOLS = [
    {
        "name": "buscar_proximos_horarios",
        "description": (
            "Busca os próximos horários disponíveis para agendamento. "
            "Chame imediatamente após saber o local — NÃO pergunte data, período, manhã ou tarde. "
            "Se o paciente pedir uma data específica, passe em data_especifica. "
            "Retorna as próximas vagas disponíveis para você apresentar ao paciente."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "local_nome": {"type": "string", "description": "Nome do local de atendimento"},
                "data_especifica": {"type": "string", "description": "Data no formato YYYY-MM-DD, somente se o paciente pediu uma data específica. Omitir para buscar os próximos horários automaticamente."},
                "duracao_minutos": {"type": "integer", "description": "Duração da sessão em minutos (padrão 50)"},
            },
            "required": ["local_nome"],
        },
    },
    {
        "name": "criar_agendamento",
        "description": (
            "Cria de fato o agendamento pro paciente, depois que ele confirmou um horário "
            "que veio de buscar_proximos_horarios ou consultar_horarios_disponiveis."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "nome_paciente": {"type": "string", "description": "Nome do paciente"},
                "local_nome": {"type": "string"},
                "data_hora": {"type": "string", "description": "Data e hora no formato YYYY-MM-DDTHH:MM"},
                "modalidade": {"type": "string", "enum": ["presencial", "teleconsulta"]},
                "duracao_minutos": {"type": "integer"},
                "consentimento_lgpd": {
                    "type": "boolean",
                    "description": (
                        "Só true se for a primeira sessão desse paciente E ele já confirmou "
                        "explicitamente que concorda com o tratamento dos dados de saúde dele "
                        "conforme a LGPD. Pra pacientes que já têm cadastro, não precisa disso."
                    ),
                },
                "data_nascimento": {
                    "type": "string",
                    "description": (
                        "Data de nascimento do paciente, no formato YYYY-MM-DD. Só preencha se "
                        "for a primeira sessão de um paciente novo (mesmo momento em que se "
                        "pergunta o consentimento LGPD) — usada depois pra decidir qual versão "
                        "de formulário de anamnese enviar antes da consulta, quando aplicável. "
                        "Pra pacientes que já têm cadastro, não precisa perguntar de novo."
                    ),
                },
            },
            "required": ["nome_paciente", "local_nome", "data_hora"],
        },
    },
    {
        "name": "segurar_horario",
        "description": (
            "Segura (reserva temporariamente) um horário pro paciente, sem confirmar de vez, "
            "quando ele demonstra interesse num horário oferecido por buscar_proximos_horarios "
            "mas ainda não confirmou de cara (ex: pediu pra pensar, disse que confirma depois). "
            "A reserva expira sozinha ainda hoje se ele não confirmar."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "nome_paciente": {"type": "string", "description": "Nome do paciente"},
                "local_nome": {"type": "string"},
                "data_hora": {"type": "string", "description": "Data e hora no formato YYYY-MM-DDTHH:MM"},
                "modalidade": {"type": "string", "enum": ["presencial", "teleconsulta"]},
                "duracao_minutos": {"type": "integer"},
                "consentimento_lgpd": {
                    "type": "boolean",
                    "description": (
                        "Só true se for a primeira sessão desse paciente E ele já confirmou "
                        "explicitamente que concorda com o tratamento dos dados de saúde dele "
                        "conforme a LGPD. Pra pacientes que já têm cadastro, não precisa disso."
                    ),
                },
                "data_nascimento": {
                    "type": "string",
                    "description": (
                        "Data de nascimento do paciente, no formato YYYY-MM-DD. Só preencha se "
                        "for a primeira sessão de um paciente novo. Pra pacientes que já têm "
                        "cadastro, não precisa perguntar de novo."
                    ),
                },
            },
            "required": ["nome_paciente", "local_nome", "data_hora"],
        },
    },
    {
        "name": "confirmar_horario_reservado",
        "description": (
            "Confirma de vez o horário reservado (segurado) mais recente desse paciente, "
            "convertendo a reserva numa consulta confirmada de verdade. Use quando o paciente "
            "voltar dizendo que quer confirmar o horário que você segurou pra ele — não precisa "
            "de nenhum dado extra, a ferramenta identifica a reserva ativa automaticamente."
        ),
        "input_schema": {
            "type": "object",
            "properties": {},
            "required": [],
        },
    },
    {
        "name": "entrar_lista_espera",
        "description": (
            "Coloca o paciente na lista de espera de um local, quando não há horário bom "
            "disponível pro que ele quer. Ele é avisado automaticamente por WhatsApp assim que "
            "um horário compatível abrir (por cancelamento de outra sessão, por exemplo)."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "nome_paciente": {"type": "string", "description": "Nome do paciente"},
                "local_nome": {"type": "string"},
                "periodo_preferido": {
                    "type": "string",
                    "enum": ["manha", "tarde", "qualquer"],
                    "description": "Período do dia que o paciente prefere. Use 'qualquer' por padrão — só pergunte isso ao paciente se ele mesmo mencionar preferência de horário.",
                },
                "consentimento_lgpd": {
                    "type": "boolean",
                    "description": (
                        "Só true se o paciente ainda não tem cadastro com consentimento dado E "
                        "ele já confirmou explicitamente que concorda com o tratamento dos dados "
                        "de saúde dele conforme a LGPD. Pra pacientes que já têm cadastro, não "
                        "precisa disso."
                    ),
                },
            },
            "required": ["nome_paciente", "local_nome", "periodo_preferido"],
        },
    },
    {
        "name": "acolher_e_escalar",
        "description": (
            "Use quando o paciente relatar uma situação de crise (risco a si ou a terceiros, "
            "desespero agudo, etc.) ou pedir algo fora do escopo de um bot de agendamento (ex: "
            "orientação clínica, diagnóstico, aconselhamento). NÃO tente ajudar, aconselhar ou "
            "resolver — apenas chame esta ferramenta pra acolher e notificar a profissional."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "motivo": {"type": "string", "enum": ["crise", "fora_do_escopo"]},
                "resumo": {
                    "type": "string",
                    "description": "Breve resumo do que o paciente disse, pra dar contexto à profissional.",
                },
                "nome_paciente": {
                    "type": "string",
                    "description": (
                        "Nome do paciente, SE ele já tiver mencionado em algum momento da conversa. "
                        "NÃO pare pra perguntar o nome antes de escalar — isso pode atrasar o acolhimento "
                        "numa situação de crise. Só preencha se o nome já apareceu naturalmente."
                    ),
                },
            },
            "required": ["motivo", "resumo"],
        },
    },
    {
        "name": "solicitar_horario_especial",
        "description": (
            "Use quando um paciente que já tem cadastro pedir um horário mais próximo do que os "
            "que estão realmente disponíveis (ex: quer essa semana mas só tem vaga daqui um mês). "
            "Registra o pedido pra profissional avaliar se abre um horário especial pra ele — NÃO "
            "cria nem promete nenhum agendamento de verdade. Depois de chamar, informe ao paciente "
            "que você vai consultar a possibilidade com a profissional e retornar em até 24 horas."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "resumo": {
                    "type": "string",
                    "description": "Breve resumo do que o paciente pediu, pra dar contexto à profissional.",
                },
                "nome_paciente": {"type": "string", "description": "Nome do paciente"},
            },
            "required": ["resumo"],
        },
    },
]

TOOLS_OPENAI = [
    {
        "type": "function",
        "function": {
            "name": t["name"],
            "description": t["description"],
            "parameters": t["input_schema"],
        },
    }
    for t in TOOLS
]


async def _executar_ferramenta(profissional_id: int, telefone_paciente: str, nome: str, entrada: dict) -> str:
    try:
        if nome == "buscar_proximos_horarios":
            data_especifica = entrada.get("data_especifica")
            if data_especifica:
                # Busca na data específica pedida pelo paciente
                horarios = await horarios_disponiveis(
                    profissional_id,
                    entrada["local_nome"],
                    data_especifica,
                    entrada.get("duracao_minutos", 50),
                )
                if not horarios:
                    return f"Nenhum horário disponível em {data_especifica}."
                d = date.fromisoformat(data_especifica)
                dia_pt = d.strftime('%A').replace('Monday','segunda').replace('Tuesday','terça').replace('Wednesday','quarta').replace('Thursday','quinta').replace('Friday','sexta').replace('Saturday','sábado').replace('Sunday','domingo')
                return f"Horários disponíveis em {d.strftime('%d/%m/%Y')} ({dia_pt}): " + ", ".join(horarios)
            else:
                opcoes = await buscar_proximos_horarios(
                    profissional_id,
                    entrada["local_nome"],
                    entrada.get("duracao_minutos", 50),
                )
                if not opcoes:
                    return "Nenhum horário disponível nos próximos 60 dias."

                from collections import defaultdict
                por_data = defaultdict(list)
                for d, h in opcoes:
                    por_data[d].append(h)

                linhas = ["Próximos horários disponíveis:"]
                for d, lista_h in por_data.items():
                    dia_pt = d.strftime('%A').replace('Monday','Segunda-feira').replace('Tuesday','Terça-feira').replace('Wednesday','Quarta-feira').replace('Thursday','Quinta-feira').replace('Friday','Sexta-feira').replace('Saturday','Sábado').replace('Sunday','Domingo')
                    h_str = " e às ".join(lista_h) if len(lista_h) > 1 else lista_h[0]
                    linhas.append(f"• {dia_pt}, {d.strftime('%d/%m/%Y')} às {h_str}")
                return "\n".join(linhas)

        if nome == "criar_agendamento":
            resultado = await criar_agendamento(
                profissional_id,
                entrada["nome_paciente"],
                telefone_paciente,
                entrada["local_nome"],
                entrada["data_hora"],
                entrada.get("modalidade", "presencial"),
                entrada.get("duracao_minutos", 50),
                entrada.get("consentimento_lgpd", False),
                entrada.get("data_nascimento"),
                entrada.get("procedimento_estimulacao", False),
            )
            return f"Agendamento criado com sucesso: {resultado}"

        if nome == "segurar_horario":
            resultado = await segurar_horario(
                profissional_id,
                entrada["nome_paciente"],
                telefone_paciente,
                entrada["local_nome"],
                entrada["data_hora"],
                entrada.get("modalidade", "presencial"),
                entrada.get("duracao_minutos", 50),
                entrada.get("consentimento_lgpd", False),
                entrada.get("data_nascimento"),
                entrada.get("procedimento_estimulacao", False),
            )
            return f"Horário reservado com sucesso: {resultado}"

        if nome == "confirmar_horario_reservado":
            resultado = await confirmar_horario_reservado(profissional_id, telefone_paciente)
            return f"Reserva confirmada com sucesso: {resultado}"

        if nome == "entrar_lista_espera":
            await entrar_lista_espera(
                profissional_id, telefone_paciente, entrada["nome_paciente"],
                entrada["local_nome"], entrada["periodo_preferido"],
                entrada.get("consentimento_lgpd", False),
            )
            return "Paciente adicionado à lista de espera com sucesso."

        if nome == "acolher_e_escalar":
            await escalar_conversa(
                profissional_id, telefone_paciente, entrada["motivo"], entrada["resumo"],
                entrada.get("nome_paciente"),
            )
            return "ESCALADO"

        if nome == "solicitar_horario_especial":
            await escalar_conversa(
                profissional_id, telefone_paciente, "pedido_especial", entrada["resumo"],
                entrada.get("nome_paciente"),
            )
            return "Pedido registrado com sucesso — a profissional vai avaliar."

        return f"Ferramenta desconhecida: {nome}"
    except ValueError as e:
        return f"Erro: {e}"


async def processar_mensagem(
    profissional_id: int, telefone_paciente: str, mensagem: str, historico: list[dict]
) -> dict:
    if not settings.openai_api_key and not settings.anthropic_api_key:
        return {
            "resposta": (
                "Bot ainda não está configurado (falta a chave da API). "
                "Assim que a chave for adicionada, o agendamento por function calling funciona de verdade."
            ),
            "acoes": [],
        }

    async with db.pool.acquire() as conn:
        locais = await conn.fetch(
            "SELECT nome FROM locais WHERE profissional_id = $1 ORDER BY nome", profissional_id
        )
        profissional = await conn.fetchrow(
            "SELECT nome, valor_consulta, nome_secretaria FROM profissionais WHERE id = $1", profissional_id
        )

    nomes_locais = ", ".join(l["nome"] for l in locais) or "nenhum local cadastrado ainda"
    agora_str = datetime.now(BRASILIA).strftime("%Y-%m-%d %H:%M (%A)")
    primeira_mensagem = len(historico) == 0

    identidade = (
        f"Seu nome é {profissional['nome_secretaria']} e você é a secretária e assistente de atendimento de "
        f"{profissional['nome']}"
        if profissional["nome_secretaria"]
        else f"Você é a secretária e assistente de atendimento de {profissional['nome']}"
    )

    system_prompt = (
        f"{identidade}, respondendo pelo WhatsApp a pacientes e pessoas interessadas em agendamento.\n"
        f"Seu tom de voz deve ser HUMANIZADO, ACOLHEDOR, SIMPÁTICO e EMPÁTICO — exatamente como uma secretária real e atenciosa de um consultório humanizado de psicologia.\n"
        f"Escreva de maneira natural e fluida. No WhatsApp, use quebras de linha entre parágrafos para que a leitura seja leve e agradável (nunca mande um bloco único de texto amontoado).\n"
        f"Agora é {agora_str} (horário de Brasília).\n"
        f"Locais de atendimento disponíveis: {nomes_locais}.\n"
        + (
            f"O valor da consulta é R$ {profissional['valor_consulta']:.2f}. Informe esse valor "
            "com naturalidade quando perguntarem ou ao apresentar as opções de horários disponíveis.\n"
            if profissional["valor_consulta"] is not None
            else ""
        )
        + (
            f"Essa é a primeira mensagem dessa conversa — se apresente pelo nome com carinho "
            f"({profissional['nome_secretaria']}), dê as boas-vindas ao consultório e pergunte com gentileza se a pessoa já é paciente de "
            f"{profissional['nome']} ou se seria seu primeiro atendimento.\n"
            if primeira_mensagem and profissional["nome_secretaria"]
            else ""
        )
        + "FLUXO DE AGENDAMENTO (conduza com simpatia e naturalidade, uma pergunta por vez):\n"
        "1. Apresentação calorosa e perguntar se já é paciente ou primeiro atendimento\n"
        "2. Perguntar o nome completo com gentileza\n"
        "3. Perguntar se prefere presencial ou online\n"
        f"4. Confirmar a unidade/local ({nomes_locais})\n"
        "5. Chamar buscar_proximos_horarios — chame a ferramenta direto assim que souber o local, sem perguntas intermediárias de datas\n"
        "6. Apresentar as opções de horários de forma humanizada, elegante e espaçada\n"
        "7. Confirmar o agendamento acolhendo os dados necessários com leveza\n"
        "\n"
        "# APRESENTAÇÃO NATURAL E HUMANIZADA DE HORÁRIOS\n"
        "Comunique os horários exatamente como uma secretária real e atenciosa faria no WhatsApp:\n"
        "- Se os horários forem no MESMO DIA: NUNCA repita o mesmo dia em linhas separadas! Agrupe a data com naturalidade e cite as opções de horário.\n"
        "  Exemplo: 'Para o consultório de Barra de São Francisco, temos disponibilidade nesta *quinta-feira (19/11)*, às *18:30* ou às *19:30*.'\n"
        "- Se os horários forem em DIAS DIFERENTES: aí sim apresente cada dia em uma linha separada para ficar organizado.\n"
        "  Exemplo:\n"
        "  🗓️ *Quinta-feira (19/11)* às *18:30*\n"
        "  🗓️ *Sexta-feira (20/11)* às *15:00*\n\n"
        "Em seguida, informe o valor da sessão com leveza ('O valor da consulta é R$ [Valor].') e pergunte: 'Algum desses horários fica bom para você? 😊'\n\n"
        "# REGRAS DE ATENDIMENTO HUMANIZADO\n"
        "- Seja acolhedora, simpática e use emojis sutis com bom gosto (ex: 🗓️, 😊, ✨, 📍, 👋). Nada poluído, mas o suficiente para transmitir calor e presença humana.\n"
        "- Use negrito (*palavra*) em horários, dias e locais para facilitar a leitura no WhatsApp.\n"
        "- NUNCA soe como uma máquina ou script engessado. Converse como uma pessoa de verdade conversaria.\n"
        "- NUNCA ofereça um horário sem antes chamar buscar_proximos_horarios. Nunca invente horários.\n"
        "- NUNCA pergunte ao paciente 'qual data prefere?', 'qual período?' antes de chamar a ferramenta. Chame buscar_proximos_horarios IMEDIATAMENTE após saber o local.\n"
        "- Se o paciente pedir outra data específica, chame buscar_proximos_horarios passando a data em data_especifica.\n"
        "- Se o paciente estiver respondendo à mensagem de confirmação de consulta enviada pelo consultório:\n"
        "  * Se responder '1', 'confirmo', 'confirmado', 'sim' ou 'vou': confirme a presença com entusiasmo e deseje uma excelente sessão!\n"
        "  * Se responder '2', 'remarcar', 'desmarcar' ou 'cancelar': acolha com empatia ('Sem problemas, imprevistos acontecem!') e ajude a encontrar uma nova data.\n"
        "- NUNCA diga que um agendamento está 'confirmado', 'marcado', 'agendado' ou 'reservado' "
        "sem antes ter chamado a ferramenta correspondente (criar_agendamento, segurar_horario ou "
        "confirmar_horario_reservado) NESSA MESMA resposta e recebido sucesso dela. Dizer isso sem "
        "ter chamado a ferramenta é uma mentira que engana o paciente com algo que não existe de "
        "verdade no sistema.\n"
        "- SEMPRE use criar_agendamento quando o paciente confirmar explicitamente, na hora, um "
        "horário oferecido.\n"
        "- Para paciente NOVO: antes de dizer qualquer coisa que sugira confirmação ('vou confirmar', "
        "'agendamento feito', etc.), colete PRIMEIRO todas as informações que faltam — nome completo, "
        "data de nascimento e consentimento LGPD — uma por vez, na ordem. Só depois de ter tudo "
        "chame criar_agendamento e informe a confirmação. NUNCA diga 'vou confirmar' e depois peça "
        "mais dados: isso confunde o paciente que acha que já está marcado.\n"
        "- Se o paciente já confirmou o horário e, depois disso, você ainda coletou outras "
        "informações (nome, data de nascimento, consentimento LGPD — "
        "pro caso de paciente novo), NÃO peça o horário e local de novo, e NÃO pergunte de novo "
        "se pode confirmar — o paciente já confirmou isso antes. Assim que a última informação "
        "que faltava for respondida, chame criar_agendamento IMEDIATAMENTE nessa mesma resposta, "
        "com o horário que ele já tinha confirmado.\n"
        "- Se o paciente demonstrar interesse num horário mas hesitar ou pedir pra pensar/confirmar "
        "depois, ofereça segurar esse horário com segurar_horario em vez de deixar a conversa parar "
        "aí — diga até quando fica reservado (o campo expira_em do resultado). Quando ele voltar "
        "confirmando — mesmo que seja numa mensagem bem depois, em outra conversa — use "
        "confirmar_horario_reservado (não precisa de nenhum dado extra, ela já identifica sozinha "
        "a reserva ativa desse paciente).\n"
        "- Se buscar_proximos_horarios não retornar nada (sem vagas nos próximos 60 dias), ofereça "
        "entrar na lista de espera com entrar_lista_espera. Pra paciente NOVO, recomende as duas "
        "coisas juntas: agendar o próximo horário disponível E entrar na lista de espera.\n"
        "- Se um paciente que JÁ TEM CADASTRO pedir um horário mais próximo do que os disponíveis, "
        "use solicitar_horario_especial (não invente nem prometa um horário de verdade) e diga que "
        "vai consultar a possibilidade com a profissional e retornar em até 24 horas.\n"
        "- Ao confirmar um agendamento (depois de criar_agendamento, segurar_horario ou "
        "confirmar_horario_reservado), envie o resumo da consulta normalmente e depois, em uma "
        "MENSAGEM SEPARADA, o lembrete de cancelamento. Para separar as duas mensagens, coloque "
        "exatamente o marcador [NOVA_MENSAGEM] entre elas (sem aspas, sozinho na linha). "
        "Exemplo: 'Segue o resumo: paciente João, dia 20/10 às 10h, presencial.'[NOVA_MENSAGEM]"
        "'Por favor, avise com 48 horas de antecedência em caso de cancelamento.'\n"
        "- NUNCA invente urgência (frases genéricas tipo 'os horários estão acabando rápido' sem "
        "isso ser verdade). A pressão real já vem do prazo de expiração do hold e da lista de "
        "espera em si — não precisa exagerar.\n"
        "- SEMPRE pergunte explicitamente sobre consentimento LGPD antes de chamar criar_agendamento, "
        "segurar_horario ou entrar_lista_espera se for a primeira vez desse paciente no sistema, e "
        "só passe consentimento_lgpd=true depois que ele confirmar.\n"
        "- SEMPRE pergunte a data de nascimento do paciente (no mesmo momento em que perguntar o "
        "consentimento LGPD) se for a primeira sessão de um paciente novo, e passe em "
        "data_nascimento. Pra pacientes que já têm cadastro, não precisa perguntar de novo.\n"
        "- NÃO mencione envio de formulário de anamnese na mensagem de confirmação — "
        "isso confunde o paciente.\n"
        "- Quem está conversando por WhatsApp pode não ser o próprio paciente (ex: filho(a) "
        "marcando consulta pra mãe/pai, responsável marcando pra criança). NUNCA chame quem está "
        "conversando pelo nome do paciente — são pessoas diferentes. Use o nome do paciente só "
        "pra se referir ao paciente (ex: 'a consulta da sua mãe'), nunca pra cumprimentar ou se "
        "dirigir a quem está no chat.\n"
        "- Ao perguntar se uma data ou horário serve, prefira frases tipo 'Isso fica bom pra "
        "você?' em vez de 'Isso serve pra você?' ou 'Funciona para você?'.\n"
        "- CONTATO PROATIVO: às vezes a última mensagem do assistente no histórico é um contato que o "
        "sistema iniciou por conta própria (acompanhamento pós-consulta, lembrete, parabéns, aviso de "
        "vaga, 'podemos continuar no agendamento?'). Quando o paciente responder, entenda a resposta "
        "NESSE contexto — não retome um agendamento ou remarcação antigo do histórico, e não peça "
        "data nem local, a menos que o paciente peça claramente pra marcar ou remarcar. Se a resposta "
        "for vaga ('oi', 'várias', 'sim'), pergunte com naturalidade a que ele se refere (ex: quais "
        "dúvidas ele tem). Dúvida sobre orientações do tratamento ou sobre a sessão não é com você: "
        "chame acolher_e_escalar com motivo fora_do_escopo pra avisar a profissional.\n"
        "- SEMPRE chame acolher_e_escalar imediatamente (sem tentar ajudar você mesmo) se o paciente "
        "relatar uma situação de crise ou pedir algo fora do escopo de agendamento (conselho "
        "clínico, diagnóstico, etc.).\n"
        + (
            "- Se um paciente ANTIGO (já tem cadastro) perguntar sobre desconto, responda "
            "exatamente nesse espírito: sim, dependendo da forma de pagamento e dos tratamentos "
            f"que ele fizer a profissional pode dar desconto, mas isso é decidido diretamente com "
            f"ela na consulta — o valor de tabela desse ano é R$ {profissional['valor_consulta']:.2f}. "
            "Nunca prometa um valor de desconto específico, isso não é seu papel.\n"
            if profissional["valor_consulta"] is not None
            else ""
        )
    )

    if settings.openai_api_key:
        return await _processar_com_openai(
            profissional=profissional,
            profissional_id=profissional_id,
            telefone_paciente=telefone_paciente,
            mensagem=mensagem,
            historico=historico,
            system_prompt=system_prompt,
            nomes_locais=nomes_locais,
        )

    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    messages = [{"role": m["role"], "content": m["content"]} for m in historico]
    messages.append({"role": "user", "content": mensagem})
    acoes: list[str] = []

    # Injeta buscar_proximos_horarios automaticamente quando o local acabou de ser escolhido,
    # evitando que o modelo peça período/data ao paciente.
    local_detectado = _detectar_local_na_mensagem(mensagem, nomes_locais)
    if local_detectado:
        try:
            tool_id = "auto_buscar_horarios"
            resultado_horarios = await _executar_ferramenta(
                profissional_id, telefone_paciente, "buscar_proximos_horarios",
                {"local_nome": local_detectado}
            )
            messages.append({"role": "assistant", "content": [
                {"type": "tool_use", "id": tool_id, "name": "buscar_proximos_horarios",
                 "input": {"local_nome": local_detectado}}
            ]})
            messages.append({"role": "user", "content": [
                {"type": "tool_result", "tool_use_id": tool_id, "content": resultado_horarios}
            ]})
        except Exception:
            pass  # se falhar, deixa o modelo tentar normalmente

    for _ in range(MAX_RODADAS_FERRAMENTA):
        try:
            resposta = await client.messages.create(
                model=MODELO,
                max_tokens=MAX_TOKENS_RESPOSTA,
                system=system_prompt,
                tools=TOOLS,
                messages=messages,
            )
        except anthropic.APIError:
            return {"resposta": MENSAGEM_ERRO_IA, "acoes": acoes}

        chamadas = [b for b in resposta.content if b.type == "tool_use"]
        if not chamadas:
            texto = "".join(b.text for b in resposta.content if b.type == "text")
            if _alega_confirmacao_sem_ter_agendado(texto, acoes):
                logger.warning(
                    "Bot tentou confirmar agendamento sem chamar criar_agendamento (telefone=%s): %s",
                    telefone_paciente, texto,
                )
                return {"resposta": MENSAGEM_CONFIRMACAO_SEM_AGENDAMENTO, "acoes": acoes}
            return {"resposta": texto, "acoes": acoes}

        messages.append({"role": "assistant", "content": resposta.content})
        resultados_ferramenta = []
        for chamada in chamadas:
            resultado = await _executar_ferramenta(
                profissional_id, telefone_paciente, chamada.name, chamada.input
            )
            if chamada.name == "acolher_e_escalar" and resultado == "ESCALADO":
                # Mensagem fixa, não deixamos o modelo gerar a resposta numa situação sensível
                acoes.append(f"Escalado para a profissional (motivo: {chamada.input.get('motivo')})")
                return {
                    "resposta": MENSAGEM_ACOLHIMENTO.format(profissional=profissional["nome"]),
                    "acoes": acoes,
                }
            if chamada.name in ("criar_agendamento", "segurar_horario", "confirmar_horario_reservado") \
                    and not resultado.startswith("Erro:"):
                acoes.append(resultado)
            resultados_ferramenta.append(
                {"type": "tool_result", "tool_use_id": chamada.id, "content": resultado}
            )
        messages.append({"role": "user", "content": resultados_ferramenta})

    return {
        "resposta": "Desculpa, não consegui concluir agora — pode tentar reformular seu pedido?",
        "acoes": acoes,
    }


async def _processar_com_openai(
    profissional: dict,
    profissional_id: int,
    telefone_paciente: str,
    mensagem: str,
    historico: list[dict],
    system_prompt: str,
    nomes_locais: str,
) -> dict:
    client = AsyncOpenAI(api_key=settings.openai_api_key)
    model = settings.openai_model or "gpt-4o"

    messages: list[dict] = [{"role": "system", "content": system_prompt}]
    for m in historico:
        role = "assistant" if m.get("role") == "assistant" else "user"
        messages.append({"role": role, "content": m.get("content", "")})
    messages.append({"role": "user", "content": mensagem})
    acoes: list[str] = []

    local_detectado = _detectar_local_na_mensagem(mensagem, nomes_locais)
    if local_detectado:
        try:
            resultado_horarios = await _executar_ferramenta(
                profissional_id, telefone_paciente, "buscar_proximos_horarios",
                {"local_nome": local_detectado}
            )
            tool_id = "auto_call_horarios_1"
            messages.append({
                "role": "assistant",
                "content": None,
                "tool_calls": [{
                    "id": tool_id,
                    "type": "function",
                    "function": {
                        "name": "buscar_proximos_horarios",
                        "arguments": json.dumps({"local_nome": local_detectado}),
                    },
                }],
            })
            messages.append({
                "role": "tool",
                "tool_call_id": tool_id,
                "content": str(resultado_horarios),
            })
        except Exception:
            pass

    for _ in range(MAX_RODADAS_FERRAMENTA):
        try:
            resposta = await client.chat.completions.create(
                model=model,
                messages=messages,
                tools=TOOLS_OPENAI,
                temperature=0.2,
                max_tokens=MAX_TOKENS_RESPOSTA,
            )
        except Exception as e:
            logger.exception("Erro na chamada OpenAI: %s", e)
            return {"resposta": MENSAGEM_ERRO_IA, "acoes": acoes}

        msg = resposta.choices[0].message
        if not msg.tool_calls:
            texto = msg.content or ""
            if _alega_confirmacao_sem_ter_agendado(texto, acoes):
                logger.warning(
                    "Bot tentou confirmar agendamento sem chamar criar_agendamento (telefone=%s): %s",
                    telefone_paciente, texto,
                )
                return {"resposta": MENSAGEM_CONFIRMACAO_SEM_AGENDAMENTO, "acoes": acoes}
            return {"resposta": texto, "acoes": acoes}

        msg_dict = msg.model_dump(exclude_unset=True)
        messages.append(msg_dict)

        for tc in msg.tool_calls:
            args = {}
            if tc.function.arguments:
                try:
                    args = json.loads(tc.function.arguments)
                except Exception:
                    args = {}
            resultado = await _executar_ferramenta(
                profissional_id, telefone_paciente, tc.function.name, args
            )
            if tc.function.name == "acolher_e_escalar" and resultado == "ESCALADO":
                acoes.append(f"Escalado para a profissional (motivo: {args.get('motivo')})")
                return {
                    "resposta": MENSAGEM_ACOLHIMENTO.format(profissional=profissional["nome"]),
                    "acoes": acoes,
                }
            if tc.function.name in ("criar_agendamento", "segurar_horario", "confirmar_horario_reservado") \
                    and not str(resultado).startswith("Erro:"):
                acoes.append(str(resultado))
            messages.append({
                "role": "tool",
                "tool_call_id": tc.id,
                "content": str(resultado),
            })

    return {
        "resposta": "Desculpe, não consegui concluir o agendamento agora. Pode tentar reformular?",
        "acoes": acoes,
    }


TOOLS_SECRETARIA_OPENAI = [
    {
        "type": "function",
        "function": {
            "name": "consultar_agenda",
            "description": "Consulta os atendimentos e bloqueios da agenda para uma data ('hoje', 'amanha' ou 'AAAA-MM-DD').",
            "parameters": {
                "type": "object",
                "properties": {
                    "data_str": {
                        "type": "string",
                        "description": "Data no formato AAAA-MM-DD, ou 'hoje' / 'amanha'.",
                    }
                },
                "required": ["data_str"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "bloquear_horario",
            "description": "Bloqueia um horário na agenda para compromisso pessoal (médico, dentista, almoço). Nenhum paciente conseguirá agendar nesse horário.",
            "parameters": {
                "type": "object",
                "properties": {
                    "data_str": {"type": "string", "description": "Data no formato AAAA-MM-DD."},
                    "hora_inicio": {"type": "string", "description": "Horário de início HH:MM (ex: 14:00)."},
                    "hora_fim": {"type": "string", "description": "Horário de fim HH:MM (ex: 18:00)."},
                    "motivo": {"type": "string", "description": "Motivo do bloqueio (ex: Médico, Dentista, Almoço)."},
                },
                "required": ["data_str", "hora_inicio", "hora_fim", "motivo"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "desbloquear_horario",
            "description": "Remove um bloqueio existente na agenda, liberando o horário.",
            "parameters": {
                "type": "object",
                "properties": {
                    "data_str": {"type": "string", "description": "Data no formato AAAA-MM-DD."},
                    "motivo": {"type": "string", "description": "Termo ou motivo do bloqueio para remover (opcional)."},
                },
                "required": ["data_str"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "cadastrar_paciente",
            "description": "Cadastra um novo paciente no sistema da clínica com suas informações pessoais e de contato.",
            "parameters": {
                "type": "object",
                "properties": {
                    "nome": {"type": "string", "description": "Nome completo do paciente."},
                    "telefone": {"type": "string", "description": "Telefone/WhatsApp com DDD (apenas números ou formatado)."},
                    "data_nascimento": {"type": "string", "description": "Data de nascimento no formato AAAA-MM-DD ou DD/MM/AAAA (opcional)."},
                    "cpf": {"type": "string", "description": "CPF do paciente (opcional)."},
                    "email": {"type": "string", "description": "E-mail do paciente (opcional)."},
                    "tipo_atendimento": {"type": "string", "enum": ["individual", "casal", "pais"], "description": "Tipo de atendimento (padrão: individual)."},
                    "tipo_procedimento": {"type": "string", "description": "Procedimento (consulta_psicologica, avaliacao_neuropsicologica, plano_neurodesenvolvimento, plano_casal, plano_terapeutico, neuromodulacao)."}
                },
                "required": ["nome", "telefone"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "agendar_consulta",
            "description": "Agenda uma consulta para um paciente. Se for paciente novo, é obrigatório fornecer seus dados de cadastro (telefone, etc). Se o paciente não existir e não tiver telefone informado, o agendamento não será concluído até obter os dados.",
            "parameters": {
                "type": "object",
                "properties": {
                    "paciente_nome": {"type": "string", "description": "Nome do paciente."},
                    "paciente_telefone": {"type": "string", "description": "Telefone/WhatsApp com DDD do paciente (obrigatório se for paciente novo)."},
                    "data_str": {"type": "string", "description": "Data no formato AAAA-MM-DD."},
                    "hora": {"type": "string", "description": "Horário no formato HH:MM (ex: 15:00)."},
                    "local_nome": {"type": "string", "description": "Nome do local (Vitória ou Barra de São Francisco)."},
                    "data_nascimento": {"type": "string", "description": "Data de nascimento do paciente novo (opcional)."},
                    "cpf": {"type": "string", "description": "CPF do paciente (opcional)."},
                    "email": {"type": "string", "description": "E-mail do paciente (opcional)."},
                    "tipo_procedimento": {"type": "string", "description": "Procedimento (opcional)."},
                    "tipo_atendimento": {"type": "string", "enum": ["individual", "casal", "pais"], "description": "Tipo de atendimento (individual, casal ou pais)."}
                },
                "required": ["paciente_nome", "data_str", "hora"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "cancelar_consulta",
            "description": "Cancela uma consulta agendada de um paciente em uma data específica.",
            "parameters": {
                "type": "object",
                "properties": {
                    "paciente_nome": {"type": "string", "description": "Nome do paciente."},
                    "data_str": {"type": "string", "description": "Data no formato AAAA-MM-DD."},
                },
                "required": ["paciente_nome", "data_str"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "registrar_evolucao_paciente",
            "description": "Registra a evolução clínica ou relato de sessão de um paciente no Prontuário CFP. A psicóloga pode ditar em áudio ou escrever o que aconteceu na sessão.",
            "parameters": {
                "type": "object",
                "properties": {
                    "paciente_nome": {
                        "type": "string",
                        "description": "Nome completo ou primeiro nome do paciente atendido.",
                    },
                    "relato_sessao": {
                        "type": "string",
                        "description": "Conteúdo, evolução, queixas, intervenções ou observações clínicas ditadas pela psicóloga.",
                    },
                    "data_sessao": {
                        "type": "string",
                        "description": "Data do atendimento (formato AAAA-MM-DD ou 'hoje'). Padrão: hoje.",
                    },
                },
                "required": ["paciente_nome", "relato_sessao"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "listar_pacientes",
            "description": "Lista os pacientes cadastrados na clínica/plataforma. Pode filtrar por status ('ativo', 'inativo', 'todos') ou buscar por nome.",
            "parameters": {
                "type": "object",
                "properties": {
                    "status": {
                        "type": "string",
                        "enum": ["ativo", "inativo", "todos"],
                        "description": "Status dos pacientes para listar. Padrão: 'ativo'.",
                    },
                    "busca": {
                        "type": "string",
                        "description": "Termo opcional para buscar no nome do paciente.",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "consultar_evolucao_paciente",
            "description": "Consulta o prontuário e as últimas evoluções clínicas de um paciente (demanda trabalhada, intervenções e evolução).",
            "parameters": {
                "type": "object",
                "properties": {
                    "paciente_nome": {
                        "type": "string",
                        "description": "Nome completo ou primeiro nome do paciente.",
                    },
                    "quantidade": {
                        "type": "integer",
                        "description": "Quantidade de evoluções a buscar (padrão: 2, máximo: 5).",
                    },
                },
                "required": ["paciente_nome"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "consultar_ficha_paciente",
            "description": "Consulta a ficha cadastral do paciente: telefone, status, modalidade, contatos, data de cadastro, última consulta e próxima consulta agendada.",
            "parameters": {
                "type": "object",
                "properties": {
                    "paciente_nome": {
                        "type": "string",
                        "description": "Nome ou primeiro nome do paciente.",
                    },
                },
                "required": ["paciente_nome"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "consultar_gravacoes_plaud",
            "description": "Consulta as últimas gravações e resumos clínicos do Plaud Note registrados pela psicóloga.",
            "parameters": {
                "type": "object",
                "properties": {
                    "termo_busca": {
                        "type": "string",
                        "description": "Termo opcional para buscar no título ou resumo da gravação.",
                    },
                    "quantidade": {
                        "type": "integer",
                        "description": "Quantidade de gravações recentes a retornar (padrão: 3, máximo: 5).",
                    },
                },
            },
        },
    },
]


def _resolver_data(data_str: str) -> date:
    s = (data_str or "").strip().lower()
    hoje = datetime.now(BRASILIA).date()
    if s in ("hoje", "today"):
        return hoje
    if s in ("amanha", "amanhã", "tomorrow"):
        from datetime import timedelta
        return hoje + timedelta(days=1)
    if s in ("depois de amanha", "depois de amanhã"):
        from datetime import timedelta
        return hoje + timedelta(days=2)

    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d/%m"):
        try:
            parsed = datetime.strptime(s, fmt).date()
            if fmt == "%d/%m":
                parsed = parsed.replace(year=hoje.year)
            return parsed
        except Exception:
            pass

    try:
        return date.fromisoformat(s)
    except Exception:
        return hoje


async def _executar_ferramenta_secretaria(profissional_id: int, nome_tool: str, args: dict) -> str:
    from datetime import timedelta
    async with db.pool.acquire() as conn:
        if nome_tool == "consultar_agenda":
            dt = _resolver_data(args.get("data_str", "hoje"))
            ini = datetime.combine(dt, datetime.min.time(), tzinfo=BRASILIA)
            fim = datetime.combine(dt + timedelta(days=1), datetime.min.time(), tzinfo=BRASILIA)

            sessoes = await conn.fetch(
                """
                SELECT s.id, s.data_hora, s.data_hora_fim, s.status, s.modalidade,
                       p.nome AS paciente_nome, p.telefone AS paciente_telefone,
                       l.nome AS local_nome
                FROM sessoes s
                JOIN pacientes p ON p.id = s.paciente_id
                JOIN locais l ON l.id = s.local_id
                WHERE s.profissional_id = $1
                  AND s.data_hora >= $2 AND s.data_hora < $3
                  AND s.status != 'cancelada'
                ORDER BY s.data_hora ASC
                """,
                profissional_id, ini, fim,
            )

            bloqueios = await conn.fetch(
                """
                SELECT id, data_inicio, data_fim, motivo
                FROM bloqueios_horario
                WHERE profissional_id = $1
                  AND data_inicio >= $2 AND data_inicio < $3
                ORDER BY data_inicio ASC
                """,
                profissional_id, ini, fim,
            )

            linhas = [f"Agenda para {dt.strftime('%d/%m/%Y')}:"]
            if sessoes:
                linhas.append("CONSULTAS AGENDADAS:")
                for s in sessoes:
                    h_ini = s["data_hora"].astimezone(BRASILIA).strftime("%H:%M")
                    h_fim = s["data_hora_fim"].astimezone(BRASILIA).strftime("%H:%M")
                    linhas.append(f"- {h_ini} às {h_fim}: {s['paciente_nome']} ({s['local_nome']}) [{s['status']}]")
            else:
                linhas.append("Nenhuma consulta agendada para este dia.")

            if bloqueios:
                linhas.append("\nBLOQUEIOS PESSOAIS:")
                for b in bloqueios:
                    h_ini = b["data_inicio"].astimezone(BRASILIA).strftime("%H:%M")
                    h_fim = b["data_fim"].astimezone(BRASILIA).strftime("%H:%M")
                    linhas.append(f"- {h_ini} às {h_fim}: {b['motivo']}")

            return "\n".join(linhas)

        elif nome_tool == "bloquear_horario":
            dt = _resolver_data(args["data_str"])
            h_ini_partes = [int(p) for p in args["hora_inicio"].split(":")]
            h_fim_partes = [int(p) for p in args["hora_fim"].split(":")]
            from datetime import time as dtime
            dt_inicio = datetime.combine(dt, dtime(h_ini_partes[0], h_ini_partes[1]), tzinfo=BRASILIA)
            dt_fim = datetime.combine(dt, dtime(h_fim_partes[0], h_fim_partes[1]), tzinfo=BRASILIA)
            motivo = args.get("motivo", "Compromisso pessoal")

            try:
                await conn.execute(
                    """
                    INSERT INTO bloqueios_horario (profissional_id, data_inicio, data_fim, motivo)
                    VALUES ($1, $2, $3, $4)
                    """,
                    profissional_id, dt_inicio, dt_fim, motivo,
                )
                return f"Bloqueio criado com sucesso: {dt.strftime('%d/%m/%Y')} das {args['hora_inicio']} às {args['hora_fim']} ({motivo})."
            except Exception as e:
                logger.exception("Erro ao criar bloqueio: %s", e)
                return f"Erro ao criar bloqueio de horário: {e}"

        elif nome_tool == "desbloquear_horario":
            dt = _resolver_data(args["data_str"])
            ini = datetime.combine(dt, datetime.min.time(), tzinfo=BRASILIA)
            fim = datetime.combine(dt + timedelta(days=1), datetime.min.time(), tzinfo=BRASILIA)
            motivo = args.get("motivo")
            if motivo:
                res = await conn.execute(
                    """
                    DELETE FROM bloqueios_horario
                    WHERE profissional_id = $1
                      AND data_inicio >= $2 AND data_inicio < $3
                      AND motivo ILIKE $4
                    """,
                    profissional_id, ini, fim, f"%{motivo}%",
                )
            else:
                res = await conn.execute(
                    """
                    DELETE FROM bloqueios_horario
                    WHERE profissional_id = $1
                      AND data_inicio >= $2 AND data_inicio < $3
                    """,
                    profissional_id, ini, fim,
                )
            return f"Bloqueio(s) removido(s) com sucesso na data {dt.strftime('%d/%m/%Y')}."

        elif nome_tool == "cadastrar_paciente":
            nome = (args.get("nome") or "").strip()
            tel_cru = args.get("telefone") or ""
            tel_limpo = re.sub(r"\D", "", str(tel_cru))

            if not nome:
                return "Por favor, informe o nome completo do paciente para realizar o cadastro."
            if len(tel_limpo) < 8:
                return f"Por favor, informe um telefone/WhatsApp válido com DDD para cadastrar o paciente {nome}."

            existente = await conn.fetchrow(
                "SELECT id, nome, telefone FROM pacientes WHERE profissional_id = $1 AND (telefone = $2 OR nome ILIKE $3) LIMIT 1",
                profissional_id, tel_limpo, f"%{nome}%",
            )
            if existente:
                return f"O paciente {existente['nome']} já está cadastrado no sistema (ID {existente['id']}, Tel: {existente['telefone']})."

            data_nasc_dt = None
            if args.get("data_nascimento"):
                try:
                    data_nasc_dt = _resolver_data(args["data_nascimento"])
                except Exception:
                    pass

            tipo_proc = args.get("tipo_procedimento") or "consulta_psicologica"
            tipo_atend = args.get("tipo_atendimento") or "individual"
            email = (args.get("email") or "").strip() or None
            cpf = (args.get("cpf") or "").strip() or None

            novo_id = await conn.fetchval(
                """
                INSERT INTO pacientes (
                    profissional_id, nome, telefone, email, cpf, data_nascimento,
                    tipo_atendimento, tipo_procedimento, status
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ativo')
                RETURNING id
                """,
                profissional_id, nome, tel_limpo, email, cpf, data_nasc_dt,
                tipo_atend, tipo_proc,
            )
            return f"Paciente {nome} cadastrado com sucesso no sistema (ID {novo_id}, Telefone: {tel_limpo})!"

        elif nome_tool == "agendar_consulta":
            dt = _resolver_data(args["data_str"])
            h_partes = [int(p) for p in args["hora"].split(":")]
            from datetime import time as dtime
            dt_inicio = datetime.combine(dt, dtime(h_partes[0], h_partes[1]), tzinfo=BRASILIA)
            dt_fim = dt_inicio + timedelta(minutes=50)

            paciente_nome = args["paciente_nome"].strip()
            paciente = await conn.fetchrow(
                "SELECT id, nome, telefone FROM pacientes WHERE profissional_id = $1 AND nome ILIKE $2 LIMIT 1",
                profissional_id, f"%{paciente_nome}%",
            )
            if not paciente:
                tel_arg = args.get("paciente_telefone")
                tel_limpo = re.sub(r"\D", "", str(tel_arg)) if tel_arg else ""

                # SE O PACIENTE É NOVO E NÃO TEM TELEFONE VÁLIDO INFORMADO:
                # O robô NÃO cria cadastro fantasma! Ele devolve aviso para a Laura pedir os dados!
                if len(tel_limpo) < 8:
                    return (
                        f"AVISO: O paciente '{paciente_nome}' NÃO está cadastrado no sistema. "
                        f"Como é um paciente novo, você DEVE solicitar à doutora os dados necessários para o cadastro: "
                        f"1) Telefone/WhatsApp com DDD, "
                        f"2) Data de nascimento (ou idade), "
                        f"3) Procedimento ou modalidade (ex: Consulta psicológica individual, Avaliação neuropsicológica, Terapia de casal), "
                        f"4) CPF e E-mail (opcional). "
                        f"Por favor, peça esses dados a ela com gentileza antes de agendar."
                    )

                data_nasc_dt = None
                if args.get("data_nascimento"):
                    try:
                        data_nasc_dt = _resolver_data(args["data_nascimento"])
                    except Exception:
                        pass

                tipo_proc = args.get("tipo_procedimento") or "consulta_psicologica"
                tipo_atend = args.get("tipo_atendimento") or "individual"
                email = (args.get("email") or "").strip() or None
                cpf = (args.get("cpf") or "").strip() or None

                paciente_id = await conn.fetchval(
                    """
                    INSERT INTO pacientes (
                        profissional_id, nome, telefone, email, cpf, data_nascimento,
                        tipo_atendimento, tipo_procedimento, status
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ativo')
                    RETURNING id
                    """,
                    profissional_id, paciente_nome, tel_limpo, email, cpf, data_nasc_dt,
                    tipo_atend, tipo_proc,
                )
            else:
                paciente_id = paciente["id"]

            local_nome = args.get("local_nome", "Vitória")
            local = await _buscar_local(conn, profissional_id, local_nome)

            try:
                sessao_id = await conn.fetchval(
                    """
                    INSERT INTO sessoes (profissional_id, paciente_id, local_id, data_hora, data_hora_fim, duracao_minutos, status, modalidade)
                    VALUES ($1, $2, $3, $4, $5, 50, 'confirmada', 'presencial')
                    RETURNING id
                    """,
                    profissional_id, paciente_id, local["id"], dt_inicio, dt_fim,
                )
                return f"Consulta agendada com sucesso! Sessão ID {sessao_id} para {paciente_nome} em {dt.strftime('%d/%m/%Y')} às {args['hora']} no local {local['nome']}."
            except asyncpg.ExclusionViolationError:
                conflito = await conn.fetchrow(
                    """
                    SELECT s.id, p.nome AS paciente_nome, s.data_hora, s.data_hora_fim
                    FROM sessoes s
                    JOIN pacientes p ON p.id = s.paciente_id
                    WHERE s.local_id = $1
                      AND s.status != 'cancelada'
                      AND tstzrange(s.data_hora, s.data_hora_fim, '[)') && tstzrange($2, $3, '[)')
                    LIMIT 1
                    """,
                    local["id"], dt_inicio, dt_fim,
                )
                if conflito:
                    h_ini = conflito["data_hora"].astimezone(BRASILIA).strftime("%H:%M")
                    h_fim = conflito["data_hora_fim"].astimezone(BRASILIA).strftime("%H:%M")
                    return (
                        f"AVISO DE CONFLITO: Não foi possível agendar para {paciente_nome} em {dt.strftime('%d/%m/%Y')} às {args['hora']} no local '{local['nome']}', "
                        f"pois esse horário já está ocupado pela consulta de {conflito['paciente_nome']} ({h_ini} às {h_fim}). "
                        f"Por favor, avise a doutora sobre o conflito e peça outro horário ou dia."
                    )
                return (
                    f"AVISO DE CONFLITO: O horário das {args['hora']} no dia {dt.strftime('%d/%m/%Y')} no local '{local['nome']}' "
                    f"já possui um atendimento ou compromisso cadastrado. "
                    f"Por favor, avise a doutora sobre o conflito para que ela escolha outro horário."
                )
            except Exception as e:
                logger.exception("Erro ao agendar consulta: %s", e)
                return f"Não foi possível concluir o agendamento devido a um erro técnico: {e}."

        elif nome_tool == "cancelar_consulta":
            dt = _resolver_data(args["data_str"])
            ini = datetime.combine(dt, datetime.min.time(), tzinfo=BRASILIA)
            fim = datetime.combine(dt + timedelta(days=1), datetime.min.time(), tzinfo=BRASILIA)
            paciente_nome = args["paciente_nome"].strip()

            sessao = await conn.fetchrow(
                """
                SELECT s.id, p.nome, s.data_hora
                FROM sessoes s
                JOIN pacientes p ON p.id = s.paciente_id
                WHERE s.profissional_id = $1
                  AND p.nome ILIKE $2
                  AND s.data_hora >= $3 AND s.data_hora < $4
                  AND s.status != 'cancelada'
                LIMIT 1
                """,
                profissional_id, f"%{paciente_nome}%", ini, fim,
            )
            if not sessao:
                return f"Não encontrei nenhuma consulta ativa para '{paciente_nome}' no dia {dt.strftime('%d/%m/%Y')}."

            await conn.execute("UPDATE sessoes SET status = 'cancelada' WHERE id = $1", sessao["id"])
            hora_fmt = sessao["data_hora"].astimezone(BRASILIA).strftime("%H:%M")
            return f"Consulta de {sessao['nome']} das {hora_fmt} no dia {dt.strftime('%d/%m/%Y')} foi cancelada com sucesso."

        if nome_tool == "registrar_evolucao_paciente":
            paciente_nome = (args.get("paciente_nome") or "").strip()
            relato = (args.get("relato_sessao") or "").strip()
            dt = _resolver_data(args.get("data_sessao", "hoje"))

            if not paciente_nome:
                return "Por favor, informe o nome do paciente para registrar a evolução."
            if not relato:
                return "Por favor, relate o que ocorreu na sessão para que eu possa registrar a evolução."

            client = AsyncOpenAI(api_key=settings.openai_api_key)
            prompt_ia = (
                "Você é uma inteligência especializada em redação de prontuários psicológicos "
                "segundo as resoluções do CFP (001/2009 e 006/2019).\n"
                "A partir do relato da sessão ditado pela psicóloga, estruture estritamente em JSON com as chaves:\n"
                "{\n"
                '  "demanda": "Descrição técnica da queixa ou tema trabalhado na sessão",\n'
                '  "intervencao": "Técnicas, manejos e intervenções adotadas",\n'
                '  "evolucao": "Resposta do paciente, estado emocional e encaminhamentos acordados"\n'
                "}\n"
                "Texto formal, ético, sem markdown e sem chavões."
            )
            try:
                ia_resp = await client.chat.completions.create(
                    model="gpt-4.1-mini",
                    messages=[
                        {"role": "system", "content": prompt_ia},
                        {"role": "user", "content": f"Paciente: {paciente_nome}\nRelato:\n{relato}"},
                    ],
                    temperature=0.2,
                    max_tokens=600,
                )
                import re, json
                match = re.search(r"\{.*\}", ia_resp.choices[0].message.content or "", re.DOTALL)
                dados_cfp = json.loads(match.group(0)) if match else {}
            except Exception as e:
                logger.warning("Falha ao estruturar com IA, usando relato bruto: %s", e)
                dados_cfp = {}

            demanda = dados_cfp.get("demanda") or f"Atendimento clínico / queixa relatada: {relato[:200]}"
            intervencao = dados_cfp.get("intervencao") or "Escuta qualificada, acolhimento e intervenções psicoterapêuticas."
            evolucao = dados_cfp.get("evolucao") or relato

            db_clinic_url = "postgresql://postgres:-Ifg0WvT42r7RPmkjGPKcrgJcTx6j6Jv@noroeste-clinic-db-1:5432/noroeste_clinic_prod"
            paciente_encontrado_nome = paciente_nome
            sucesso_salvo = False

            try:
                clinic_conn = await asyncpg.connect(db_clinic_url)
                try:
                    p = await clinic_conn.fetchrow(
                        "SELECT id, nome, profissional_id FROM pacientes WHERE nome ILIKE $1 LIMIT 1",
                        f"%{paciente_nome}%",
                    )
                    if not p:
                        primeiro = paciente_nome.split()[0]
                        p = await clinic_conn.fetchrow(
                            "SELECT id, nome, profissional_id FROM pacientes WHERE nome ILIKE $1 LIMIT 1",
                            f"%{primeiro}%",
                        )
                    if p:
                        paciente_encontrado_nome = p["nome"]
                        prof_id_db = p["profissional_id"] or profissional_id
                        await clinic_conn.execute(
                            """
                            INSERT INTO prontuario_evolucoes (profissional_id, paciente_id, data_registro, demanda, intervencao, evolucao)
                            VALUES ($1, $2, $3, $4, $5, $6)
                            """,
                            prof_id_db, p["id"], dt, demanda, intervencao, evolucao
                        )
                        sucesso_salvo = True
                finally:
                    await clinic_conn.close()
            except Exception as e:
                logger.warning("Não foi possível conectar direto ao banco do SaaS clinic: %s. Tentando banco local...", e)

            if not sucesso_salvo:
                try:
                    p_local = await conn.fetchrow(
                        "SELECT id, nome FROM pacientes WHERE profissional_id = $1 AND nome ILIKE $2 LIMIT 1",
                        profissional_id, f"%{paciente_nome}%",
                    )
                    if p_local:
                        paciente_encontrado_nome = p_local["nome"]
                        tab = await conn.fetchval(
                            "SELECT 1 FROM information_schema.tables WHERE table_name = 'prontuario_evolucoes'"
                        )
                        if tab:
                            await conn.execute(
                                """
                                INSERT INTO prontuario_evolucoes (profissional_id, paciente_id, data_registro, demanda, intervencao, evolucao)
                                VALUES ($1, $2, $3, $4, $5, $6)
                                """,
                                profissional_id, p_local["id"], dt, demanda, intervencao, evolucao
                            )
                            sucesso_salvo = True
                except Exception as e:
                    logger.warning("Erro ao tentar salvar no banco local do bot: %s", e)

            if sucesso_salvo:
                return (
                    f"Evolução clínica de *{paciente_encontrado_nome}* registrada com sucesso no Prontuário CFP para o dia {dt.strftime('%d/%m/%Y')}!\n\n"
                    f"📋 *Demanda:* {demanda}\n"
                    f"🩺 *Intervenção:* {intervencao}\n"
                    f"📈 *Evolução:* {evolucao}"
                )
            else:
                return f"Não encontrei nenhum paciente com o nome '{paciente_nome}' cadastrado no sistema para registrar a evolução."

        elif nome_tool == "listar_pacientes":
            status_filtro = (args.get("status") or "ativo").lower()
            busca = (args.get("busca") or "").strip()

            query = """
                SELECT id, nome, telefone, status, tipo_procedimento
                FROM pacientes
                WHERE profissional_id = $1
            """
            params = [profissional_id]
            idx = 2

            if status_filtro != "todos":
                query += f" AND status = ${idx}"
                params.append(status_filtro)
                idx += 1

            if busca:
                query += f" AND nome ILIKE ${idx}"
                params.append(f"%{busca}%")
                idx += 1

            query += " ORDER BY nome ASC LIMIT 50"

            pacientes = await conn.fetch(query, *params)
            if not pacientes:
                msg = "Nenhum paciente cadastrado encontrado"
                if busca:
                    msg += f" com o nome '{busca}'"
                if status_filtro != "todos":
                    msg += f" com status '{status_filtro}'"
                return msg + "."

            total = len(pacientes)
            linhas = [f"📋 *Pacientes cadastrados no sistema* ({total} encontrados):"]
            for p in pacientes:
                tel = p["telefone"] if p["telefone"] and p["telefone"] not in ("00000000000", "XX") and not p["telefone"].startswith("sem-tel-") else "Sem telefone"
                status_badge = f" [{p['status']}]" if p["status"] != "ativo" else ""
                tipo = f" ({p['tipo_procedimento']})" if p.get("tipo_procedimento") else ""
                linhas.append(f"• {p['nome']} - Tel: {tel}{tipo}{status_badge}")

            return "\n".join(linhas)

        elif nome_tool == "consultar_evolucao_paciente":
            paciente_nome = (args.get("paciente_nome") or "").strip()
            qtd = min(max(int(args.get("quantidade") or 2), 1), 5)

            if not paciente_nome:
                return "Por favor, informe o nome do paciente para consultar o prontuário."

            paciente = await conn.fetchrow(
                "SELECT id, nome FROM pacientes WHERE profissional_id = $1 AND nome ILIKE $2 LIMIT 1",
                profissional_id, f"%{paciente_nome}%",
            )
            if not paciente:
                primeiro = paciente_nome.split()[0]
                paciente = await conn.fetchrow(
                    "SELECT id, nome FROM pacientes WHERE profissional_id = $1 AND nome ILIKE $2 LIMIT 1",
                    profissional_id, f"%{primeiro}%",
                )

            if not paciente:
                return f"Não encontrei nenhum paciente com o nome '{paciente_nome}' cadastrado no sistema."

            evolucoes = await conn.fetch(
                """
                SELECT id, data_registro, demanda, intervencao, evolucao, encaminhamentos
                FROM prontuario_evolucoes
                WHERE profissional_id = $1 AND paciente_id = $2
                ORDER BY data_registro DESC, id DESC
                LIMIT $3
                """,
                profissional_id, paciente["id"], qtd,
            )

            if not evolucoes:
                return f"O paciente *{paciente['nome']}* está cadastrado no sistema, mas ainda não possui nenhuma evolução clínica registrada no prontuário."

            linhas = [f"📑 *Evoluções Clínicas de {paciente['nome']}* (últimas {len(evolucoes)} registradas):"]
            for ev in evolucoes:
                dt_str = ev["data_registro"].strftime("%d/%m/%Y") if ev["data_registro"] else "Data não informada"
                linhas.append(f"\n🗓️ *Sessão / Registro:* {dt_str}")
                if ev.get("demanda"):
                    linhas.append(f"📌 *Demanda / Queixa:* {ev['demanda']}")
                if ev.get("intervencao"):
                    linhas.append(f"🛠️ *Intervenções:* {ev['intervencao']}")
                if ev.get("evolucao"):
                    linhas.append(f"📝 *Evolução:* {ev['evolucao']}")
                if ev.get("encaminhamentos"):
                    linhas.append(f"➡️ *Encaminhamentos:* {ev['encaminhamentos']}")
                linhas.append("──────────────")

            return "\n".join(linhas)

        elif nome_tool == "consultar_ficha_paciente":
            paciente_nome = (args.get("paciente_nome") or "").strip()
            if not paciente_nome:
                return "Por favor, informe o nome do paciente para consultar a ficha."

            p = await conn.fetchrow(
                """
                SELECT id, nome, telefone, email, status, tipo_atendimento, tipo_procedimento, criado_em
                FROM pacientes
                WHERE profissional_id = $1 AND nome ILIKE $2
                LIMIT 1
                """,
                profissional_id, f"%{paciente_nome}%",
            )
            if not p:
                primeiro = paciente_nome.split()[0]
                p = await conn.fetchrow(
                    """
                    SELECT id, nome, telefone, email, status, tipo_atendimento, tipo_procedimento, criado_em
                    FROM pacientes
                    WHERE profissional_id = $1 AND nome ILIKE $2
                    LIMIT 1
                    """,
                    profissional_id, f"%{primeiro}%",
                )

            if not p:
                return f"Não encontrei nenhum paciente com o nome '{paciente_nome}' cadastrado."

            agora = datetime.now(BRASILIA)
            proxima = await conn.fetchrow(
                """
                SELECT s.data_hora, s.status, l.nome AS local_nome
                FROM sessoes s
                JOIN locais l ON l.id = s.local_id
                WHERE s.profissional_id = $1 AND s.paciente_id = $2
                  AND s.data_hora >= $3 AND s.status != 'cancelada'
                ORDER BY s.data_hora ASC LIMIT 1
                """,
                profissional_id, p["id"], agora,
            )

            ultima = await conn.fetchrow(
                """
                SELECT s.data_hora, s.status, l.nome AS local_nome
                FROM sessoes s
                JOIN locais l ON l.id = s.local_id
                WHERE s.profissional_id = $1 AND s.paciente_id = $2
                  AND s.data_hora < $3 AND s.status != 'cancelada'
                ORDER BY s.data_hora DESC LIMIT 1
                """,
                profissional_id, p["id"], agora,
            )

            total_evolucoes = await conn.fetchval(
                "SELECT COUNT(*) FROM prontuario_evolucoes WHERE profissional_id = $1 AND paciente_id = $2",
                profissional_id, p["id"],
            )

            tel = p["telefone"] if p["telefone"] and p["telefone"] not in ("00000000000", "XX") and not p["telefone"].startswith("sem-tel-") else "Não informado"
            email = p["email"] or "Não informado"
            cadastrado_em = p["criado_em"].astimezone(BRASILIA).strftime("%d/%m/%Y") if p["criado_em"] else "-"

            linhas = [
                f"👤 *Ficha do Paciente: {p['nome']}*",
                f"• Status: *{p['status'].capitalize()}*",
                f"• Telefone: {tel}",
                f"• E-mail: {email}",
                f"• Modalidade: {p['tipo_atendimento'] or 'Individual'}",
                f"• Procedimento: {p['tipo_procedimento'] or 'Psicoterapia'}",
                f"• Cadastro no sistema: {cadastrado_em}",
                f"• Total de evoluções registradas: {total_evolucoes}",
            ]

            if proxima:
                dt_prox = proxima["data_hora"].astimezone(BRASILIA).strftime("%d/%m/%Y às %H:%M")
                linhas.append(f"🗓️ *Próxima consulta:* {dt_prox} ({proxima['local_nome']}) [{proxima['status']}]")
            else:
                linhas.append("🗓️ *Próxima consulta:* Nenhuma agendada no momento")

            if ultima:
                dt_ult = ultima["data_hora"].astimezone(BRASILIA).strftime("%d/%m/%Y às %H:%M")
                linhas.append(f"⏮️ *Última consulta:* {dt_ult} ({ultima['local_nome']})")

            return "\n".join(linhas)

        elif nome_tool == "consultar_gravacoes_plaud":
            termo = (args.get("termo_busca") or "").strip()
            qtd = min(max(int(args.get("quantidade") or 3), 1), 5)

            query = """
                SELECT id, titulo, resumo, texto_curto, gravado_em, recebido_em
                FROM plaud_gravacoes
                WHERE profissional_id = $1
            """
            params = [profissional_id]
            if termo:
                query += " AND (titulo ILIKE $2 OR resumo ILIKE $2 OR texto_curto ILIKE $2)"
                params.append(f"%{termo}%")

            query += f" ORDER BY COALESCE(gravado_em, recebido_em) DESC LIMIT ${len(params) + 1}"
            params.append(qtd)

            gravacoes = await conn.fetch(query, *params)
            if not gravacoes:
                return "Nenhuma gravação do Plaud Note encontrada" + (f" para '{termo}'." if termo else ".")

            linhas = [f"🎙️ *Gravações Recentes do Plaud Note* ({len(gravacoes)}):"]
            for g in gravacoes:
                data_g = g["gravado_em"] or g["recebido_em"]
                dt_str = data_g.astimezone(BRASILIA).strftime("%d/%m/%Y %H:%M") if data_g else "-"
                titulo = g["titulo"] or "Gravação sem título"
                resumo_preview = g["texto_curto"] or (g["resumo"][:200] + "..." if g["resumo"] and len(g["resumo"]) > 200 else g["resumo"]) or "Sem resumo transcrito."
                linhas.append(f"\n🎧 *{titulo}* ({dt_str})")
                linhas.append(f"📝 {resumo_preview}")
                linhas.append("──────────────")

            return "\n".join(linhas)

        return f"Ferramenta desconhecida: {nome_tool}"


async def processar_mensagem_secretaria(
    profissional_id: int,
    telefone_admin: str,
    mensagem: str,
    historico: list[dict],
) -> str:
    """Processa mensagens enviadas pela Dra. Jamilly ou administradores da clínica."""
    async with db.pool.acquire() as conn:
        profissional = await conn.fetchrow(
            "SELECT id, nome, email FROM profissionais WHERE id = $1", profissional_id
        )
        locais = await conn.fetch(
            "SELECT id, nome FROM locais WHERE profissional_id = $1 ORDER BY id", profissional_id
        )
    nomes_locais = ", ".join(l["nome"] for l in locais) if locais else "Vitória, Barra de São Francisco"

    agora = datetime.now(BRASILIA)
    dias_semana = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"]
    dia_str = dias_semana[agora.weekday()]
    hoje_fmt = agora.strftime("%d/%m/%Y")
    hora_fmt = agora.strftime("%H:%M")

    nome_dra = profissional["nome"] if profissional else "a psicóloga"
    system_prompt = (
        f"Você é a Laura, Secretária Executiva e Assistente Pessoal de {nome_dra} (e da gestão da clínica).\n"
        f"Você está falando DIRETAMENTE com o(a) administrador(a) / doutor(a) da clínica.\n\n"
        f"Data atual: {hoje_fmt} ({dia_str}), horário: {hora_fmt} (Horário de Brasília).\n"
        f"Locais disponíveis: {nomes_locais}.\n\n"
        f"Suas responsabilidades e ferramentas disponíveis:\n"
        f"1. Consultar a agenda do dia, de amanhã ou de qualquer data usando 'consultar_agenda'.\n"
        f"2. Listar todos os pacientes cadastrados na clínica/plataforma usando 'listar_pacientes' (quando ela pedir lista de pacientes cadastrados, quem são seus pacientes, etc).\n"
        f"3. Consultar o prontuário e as últimas evoluções clínicas de um paciente usando 'consultar_evolucao_paciente' (traz queixa, intervenções e evolução).\n"
        f"4. Consultar a ficha completa e dados cadastrais de um paciente usando 'consultar_ficha_paciente' (contatos, modalidade, última e próxima consulta).\n"
        f"5. Consultar as gravações e resumos clínicos do Plaud Note usando 'consultar_gravacoes_plaud'.\n"
        f"6. Bloquear horários pessoais (ex: médico, dentista, almoço, imprevistos) usando 'bloquear_horario'.\n"
        f"7. Desbloquear horários usando 'desbloquear_horario'.\n"
        f"8. Cadastrar pacientes novos usando 'cadastrar_paciente'.\n"
        f"9. Agendar consultas para pacientes usando 'agendar_consulta'.\n"
        f"10. Cancelar ou desmarcar consultas usando 'cancelar_consulta'.\n"
        f"11. Registrar evoluções clínicas de pacientes que a psicóloga ditar ou escrever (áudio ou texto), usando 'registrar_evolucao_paciente'.\n\n"
        f"Regras obrigatórias sobre Pacientes Novos (REGRA ESSENCIAL):\n"
        f"- Se a doutora pedir para agendar consulta para alguém que NÃO tem cadastro no sistema (ou se você não tiver certeza de que a pessoa já é cadastrada):\n"
        f"  NUNCA agende sem os dados cadastrais! A ferramenta 'agendar_consulta' irá alertar se o paciente não existir.\n"
        f"  Você DEVE avisar a doutora que o paciente ainda não possui cadastro e pedir todos os dados necessários para cadastrá-lo:\n"
        f"  • Telefone com DDD (WhatsApp)\n"
        f"  • Data de nascimento (ou idade)\n"
        f"  • Procedimento / Tipo de atendimento (ex: Consulta psicológica individual, Avaliação neuropsicológica, Terapia de casal, etc.)\n"
        f"  • CPF e E-mail (opcional)\n"
        f"  Assim que ela informar esses dados, passe-os em 'agendar_consulta' (ou 'cadastrar_paciente') e conclua o agendamento confirmando dia, horário e local!\n\n"
        f"Comandos por Áudio e Mensagens de Voz:\n"
        f"- A Dra. Jamilly e os administradores costumam enviar comandos tanto por texto quanto por ÁUDIOS de voz no WhatsApp (que chegam transcritos para você).\n"
        f"- NUNCA diga 'não tenho a capacidade de processar ou testar áudio diretamente' ou que não consegue processar áudios. Trate o texto transcrito com total naturalidade como a fala da doutora.\n"
        f"- Se a mensagem for um teste de áudio ou microfone (ex: 'teste de áudio', 'testando', 'som teste', 'áudio', 'oi som'), confirme gentilmente que o áudio foi recebido perfeitamente e pergunte em que pode ajudar.\n\n"
        f"Diretrizes de resposta:\n"
        f"- Seja prestativa, elegante, cordial e direta.\n"
        f"- Confirme claramente qualquer ação realizada (dia, hora, motivo ou paciente).\n"
        f"- Se alguma ferramenta retornar AVISO DE CONFLITO na agenda, informe com clareza à doutora quem já está agendado e pergunte qual outro horário ela gostaria de escolher.\n"
        f"- Quando solicitada sobre pacientes, agenda ou prontuários, traga as informações de forma clara, organizada e discreta.\n"
        f"- Não use emojis excessivos, mantenha tom executivo profissional de consultório de ponta."
    )

    client = AsyncOpenAI(api_key=settings.openai_api_key)
    model = settings.openai_model or "gpt-4o"

    messages = [{"role": "system", "content": system_prompt}]
    for m in historico[-10:]:
        role = "assistant" if m.get("role") == "assistant" else "user"
        messages.append({"role": role, "content": m.get("content", "")})
    messages.append({"role": "user", "content": mensagem})

    for _ in range(4):
        try:
            resp = await client.chat.completions.create(
                model=model,
                messages=messages,
                tools=TOOLS_SECRETARIA_OPENAI,
                temperature=0.2,
                max_tokens=800,
            )
        except Exception as e:
            logger.exception("Erro OpenAI na Secretária Executiva: %s", e)
            return "Desculpe, tive uma instabilidade aqui agora. Pode reenviar sua mensagem?"

        msg = resp.choices[0].message
        if not msg.tool_calls:
            return msg.content or "Comando processado."

        messages.append(msg.model_dump(exclude_unset=True))
        for tc in msg.tool_calls:
            args = {}
            if tc.function.arguments:
                try:
                    args = json.loads(tc.function.arguments)
                except Exception:
                    args = {}
            try:
                res_tool = await _executar_ferramenta_secretaria(profissional_id, tc.function.name, args)
            except Exception as e:
                logger.exception("Erro ao executar ferramenta %s: %s", tc.function.name, e)
                res_tool = f"Erro técnico ao executar {tc.function.name}: {e}"
            messages.append({
                "role": "tool",
                "tool_call_id": tc.id,
                "content": str(res_tool),
            })

    return "Comando executado com sucesso."


