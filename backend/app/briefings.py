"""backend/app/briefings.py
Envia briefings proativos no WhatsApp para a profissional (Dra. Jamilly):
1. Aviso da véspera (à noite, ~20h00): resumo dos atendimentos e bloqueios do dia seguinte.
2. Briefing matinal (logo cedo, ~07h30): briefing completo do dia atual antes do início do expediente.
"""
import asyncio
import logging
from datetime import datetime, timedelta, time as dtime
from zoneinfo import ZoneInfo

from app import db, evolution

logger = logging.getLogger(__name__)

BRASILIA = ZoneInfo("America/Sao_Paulo")
INTERVALO_VERIFICACAO = timedelta(minutes=10)

HORA_BRIEFING_VESPERTINO = 20  # A partir das 20h00 manda a agenda de amanhã
HORA_BRIEFING_MATINAL = 7     # A partir das 07h30 manda o briefing de hoje
MINUTO_BRIEFING_MATINAL = 30

DIAS_SEMANA = [
    "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira",
    "Sexta-feira", "Sábado", "Domingo"
]

PROCEDIMENTOS_LABEL = {
    "consulta_psicologica": "Consulta Psicológica",
    "avaliacao_neuropsicologica": "Avaliação Neuropsicológica",
    "plano_neurodesenvolvimento": "Acomp. Neurodesenvolvimento",
    "plano_casal": "Terapia de Casal",
    "plano_terapeutico": "Acomp. Terapêutico (AT)",
    "neuromodulacao": "Neuromodulação",
    "terapia": "Psicoterapia",
}


def _nome_dia_semana(dt: datetime) -> str:
    return DIAS_SEMANA[dt.weekday()]


def _formatar_procedimento(codigo: str | None) -> str:
    if not codigo:
        return "Consulta clínica"
    return PROCEDIMENTOS_LABEL.get(codigo, codigo.replace("_", " ").capitalize())


async def _buscar_agenda_dia(conn, profissional_id: int, data_alvo: datetime.date) -> dict:
    inicio_dia = datetime.combine(data_alvo, dtime.min, tzinfo=BRASILIA)
    fim_dia = datetime.combine(data_alvo + timedelta(days=1), dtime.min, tzinfo=BRASILIA)

    sessoes = await conn.fetch(
        """
        SELECT s.id, s.data_hora, s.duracao_minutos, s.modalidade, s.status,
               p.nome AS paciente_nome, p.tipo_procedimento,
               l.nome AS local_nome
        FROM sessoes s
        JOIN pacientes p ON p.id = s.paciente_id
        LEFT JOIN locais l ON l.id = s.local_id
        WHERE s.profissional_id = $1
          AND s.data_hora >= $2 AND s.data_hora < $3
          AND s.status != 'cancelada'
        ORDER BY s.data_hora ASC
        """,
        profissional_id, inicio_dia, fim_dia,
    )

    bloqueios = await conn.fetch(
        """
        SELECT id, motivo, data_inicio, data_fim
        FROM bloqueios_horario
        WHERE profissional_id = $1
          AND data_inicio >= $2 AND data_inicio < $3
        ORDER BY data_inicio ASC
        """,
        profissional_id, inicio_dia, fim_dia,
    )

    aniversariantes = await conn.fetch(
        """
        SELECT id, nome, data_nascimento
        FROM pacientes
        WHERE profissional_id = $1
          AND status = 'ativo'
          AND data_nascimento IS NOT NULL
          AND EXTRACT(MONTH FROM data_nascimento) = $2
          AND EXTRACT(DAY FROM data_nascimento) = $3
        ORDER BY nome ASC
        """,
        profissional_id, data_alvo.month, data_alvo.day,
    )

    return {"sessoes": sessoes, "bloqueios": bloqueios, "aniversariantes": aniversariantes}


def _formatar_bloco_aniversariantes(aniversariantes: list, data_alvo: datetime.date, rotulo: str) -> list[str]:
    if not aniversariantes:
        return []
    linhas = [f"\n🎂 *Aniversariantes de {rotulo}:*"]
    for p in aniversariantes:
        dn = p.get("data_nascimento")
        idade_txt = ""
        if dn and 1900 < dn.year <= data_alvo.year:
            idade = data_alvo.year - dn.year
            idade_txt = f" ({idade} anos)"
        linhas.append(f"• 🎉 {p['nome']}{idade_txt}")
    return linhas


def _montar_mensagem_vespertina(nome_dra: str, data_amanha: datetime.date, agenda: dict) -> str:
    sessoes = agenda["sessoes"]
    bloqueios = agenda["bloqueios"]
    aniversariantes = agenda.get("aniversariantes") or []
    dia_str = _nome_dia_semana(datetime.combine(data_amanha, dtime.min))
    data_fmt = data_amanha.strftime("%d/%m")

    primeiro_nome = nome_dra.split()[0] if nome_dra else "Doutora"
    saudacao = f"Boa noite, Dra. {primeiro_nome}! 🌙"
    bloco_aniv = _formatar_bloco_aniversariantes(aniversariantes, data_amanha, "amanhã")

    if not sessoes and not bloqueios:
        linhas = [
            f"{saudacao}\n",
            f"Passando para avisar que você não possui atendimentos ou compromissos agendados "
            f"para amanhã ({dia_str}, {data_fmt}) até o momento.",
        ]
        linhas.extend(bloco_aniv)
        linhas.append("\nAproveite para descansar ou organizar seus projetos! ✨")
        return "\n".join(linhas)

    linhas = [
        f"{saudacao}",
        f"Passando para antecipar a sua agenda de amanhã (*{dia_str}, {data_fmt}*):\n",
    ]

    itens_cronologicos = []
    for s in sessoes:
        hora_str = s["data_hora"].astimezone(BRASILIA).strftime("%H:%M")
        proc = _formatar_procedimento(s["tipo_procedimento"])
        local = f" · {s['local_nome']}" if s.get("local_nome") else ""
        modalidade = " (Teleconsulta)" if s.get("modalidade") in ("online", "teleconsulta") else ""
        itens_cronologicos.append((
            s["data_hora"],
            f"• ⏰ *{hora_str}* - {s['paciente_nome']} ({proc}){modalidade}{local}",
        ))

    for b in bloqueios:
        hora_ini = b["data_inicio"].astimezone(BRASILIA).strftime("%H:%M")
        hora_fim = b["data_fim"].astimezone(BRASILIA).strftime("%H:%M") if b.get("data_fim") else ""
        horario = f"{hora_ini} às {hora_fim}" if hora_fim else hora_ini
        motivo = b["motivo"] or "Compromisso pessoal"
        itens_cronologicos.append((
            b["data_inicio"],
            f"• 🔒 *{horario}* - [Bloqueio] {motivo}",
        ))

    itens_cronologicos.sort(key=lambda x: x[0])
    linhas.extend([item[1] for item in itens_cronologicos])

    # Estatísticas
    total_consultas = len(sessoes)
    total_bloqueios = len(bloqueios)
    resumo_partes = []
    if total_consultas > 0:
        resumo_partes.append(f"{total_consultas} {'consulta' if total_consultas == 1 else 'consultas'}")
    if total_bloqueios > 0:
        resumo_partes.append(f"{total_bloqueios} {'bloqueio' if total_bloqueios == 1 else 'bloqueios'}")

    linhas.append(f"\n📊 *Resumo:* {', '.join(resumo_partes)}")
    if sessoes:
        primeira_hora = sessoes[0]["data_hora"].astimezone(BRASILIA).strftime("%H:%M")
        linhas.append(f"⏰ Sua primeira consulta amanhã começa às *{primeira_hora}*.")

    linhas.extend(bloco_aniv)
    linhas.append("\nTenha uma excelente noite e um ótimo descanso! ✨")
    return "\n".join(linhas)


def _montar_mensagem_matinal(nome_dra: str, data_hoje: datetime.date, agenda: dict) -> str:
    sessoes = agenda["sessoes"]
    bloqueios = agenda["bloqueios"]
    aniversariantes = agenda.get("aniversariantes") or []
    dia_str = _nome_dia_semana(datetime.combine(data_hoje, dtime.min))
    data_fmt = data_hoje.strftime("%d/%m")

    primeiro_nome = nome_dra.split()[0] if nome_dra else "Doutora"
    saudacao = f"Bom dia, Dra. {primeiro_nome}! ☀️"
    bloco_aniv = _formatar_bloco_aniversariantes(aniversariantes, data_hoje, "hoje")

    if not sessoes and not bloqueios:
        linhas = [
            f"{saudacao}\n",
            f"Hoje ({dia_str}, {data_fmt}) você não possui consultas agendadas na clínica.",
        ]
        linhas.extend(bloco_aniv)
        linhas.append("\nDesejo um excelente e produtivo dia! 🌸")
        return "\n".join(linhas)

    linhas = [
        f"{saudacao}",
        f"Aqui está o seu briefing para hoje (*{dia_str}, {data_fmt}*):\n",
    ]

    itens_cronologicos = []
    for s in sessoes:
        hora_str = s["data_hora"].astimezone(BRASILIA).strftime("%H:%M")
        proc = _formatar_procedimento(s["tipo_procedimento"])
        local = f" · {s['local_nome']}" if s.get("local_nome") else ""
        modalidade = " (Online)" if s.get("modalidade") in ("online", "teleconsulta") else ""
        itens_cronologicos.append((
            s["data_hora"],
            f"• ⏰ *{hora_str}* - {s['paciente_nome']} ({proc}){modalidade}{local}",
        ))

    for b in bloqueios:
        hora_ini = b["data_inicio"].astimezone(BRASILIA).strftime("%H:%M")
        hora_fim = b["data_fim"].astimezone(BRASILIA).strftime("%H:%M") if b.get("data_fim") else ""
        horario = f"{hora_ini} às {hora_fim}" if hora_fim else hora_ini
        motivo = b["motivo"] or "Compromisso pessoal"
        itens_cronologicos.append((
            b["data_inicio"],
            f"• 🔒 *{horario}* - [Bloqueio] {motivo}",
        ))

    itens_cronologicos.sort(key=lambda x: x[0])
    linhas.extend([item[1] for item in itens_cronologicos])

    if sessoes:
        primeira_hora = sessoes[0]["data_hora"].astimezone(BRASILIA).strftime("%H:%M")
        linhas.append(f"\n⏰ *Primeiro atendimento:* às *{primeira_hora}*.")

    linhas.extend(bloco_aniv)
    linhas.append("\nDesejo um dia muito produtivo e abençoado! 💼🌸")
    return "\n".join(linhas)


async def verificar_e_enviar_briefings() -> None:
    agora_br = datetime.now(BRASILIA)
    hoje = agora_br.date()
    hora = agora_br.hour
    minuto = agora_br.minute

    # 1. Briefing vespertino (véspera): a partir das 20:00 até 22:30
    deve_enviar_vespertino = (hora >= HORA_BRIEFING_VESPERTINO and hora <= 22)

    # 2. Briefing matinal (manhã): a partir das 07:30 até 10:00
    deve_enviar_matinal = (hora == HORA_BRIEFING_MATINAL and minuto >= MINUTO_BRIEFING_MATINAL) or (hora > HORA_BRIEFING_MATINAL and hora <= 10)

    if not deve_enviar_vespertino and not deve_enviar_matinal:
        return

    # Em tarefas de background o contexto de tenant começa vazio (None), então
    # SELECT direto em `profissionais` retorna 0 linhas por causa do RLS.
    # Usamos fn_listar_profissionais_bot_ativos() (SECURITY DEFINER) e setamos
    # db.profissional_atual para cada profissional antes de consultar/atualizar.
    db.profissional_atual.set(None)
    async with db.pool.acquire() as conn:
        rows_ids = await conn.fetch("SELECT fn_listar_profissionais_bot_ativos() AS id")

    for row_id in rows_ids:
        pid = row_id["id"]
        token_ctx = db.profissional_atual.set(pid)
        try:
            async with db.pool.acquire() as conn:
                prof = await conn.fetchrow(
                    """
                    SELECT id, nome, whatsapp_instance, telefone_notificacao,
                           ultimo_briefing_matinal, ultimo_briefing_vespertino
                    FROM profissionais
                    WHERE id = $1
                      AND whatsapp_instance IS NOT NULL
                      AND TRIM(whatsapp_instance) <> ''
                      AND telefone_notificacao IS NOT NULL
                      AND TRIM(telefone_notificacao) <> ''
                    """,
                    pid,
                )
                if not prof:
                    continue

                inst = prof["whatsapp_instance"]
                tel = prof["telefone_notificacao"]

                # Envio Vespertino (dia seguinte)
                if deve_enviar_vespertino:
                    if prof["ultimo_briefing_vespertino"] != hoje:
                        amanha = hoje + timedelta(days=1)
                        agenda_amanha = await _buscar_agenda_dia(conn, pid, amanha)
                        texto_vespertino = _montar_mensagem_vespertina(prof["nome"], amanha, agenda_amanha)

                        try:
                            logger.info("Enviando aviso de agenda do dia seguinte para %s (%s)", prof["nome"], tel)
                            await evolution.enviar_mensagem_proativa(inst, tel, texto_vespertino)
                            await conn.execute(
                                "UPDATE profissionais SET ultimo_briefing_vespertino = $1 WHERE id = $2",
                                hoje, pid,
                            )
                        except Exception:
                            logger.exception("Falha ao enviar aviso vespertino para profissional %s", pid)

                # Envio Matinal (hoje)
                if deve_enviar_matinal:
                    if prof["ultimo_briefing_matinal"] != hoje:
                        agenda_hoje = await _buscar_agenda_dia(conn, pid, hoje)
                        texto_matinal = _montar_mensagem_matinal(prof["nome"], hoje, agenda_hoje)

                        try:
                            logger.info("Enviando briefing matinal para %s (%s)", prof["nome"], tel)
                            await evolution.enviar_mensagem_proativa(inst, tel, texto_matinal)
                            await conn.execute(
                                "UPDATE profissionais SET ultimo_briefing_matinal = $1 WHERE id = $2",
                                hoje, pid,
                            )
                        except Exception:
                            logger.exception("Falha ao enviar briefing matinal para profissional %s", pid)
        finally:
            db.profissional_atual.reset(token_ctx)


async def loop_briefings() -> None:
    while True:
        try:
            await verificar_e_enviar_briefings()
        except Exception:
            logger.exception("Erro no loop de briefings da profissional")
        await asyncio.sleep(INTERVALO_VERIFICACAO.total_seconds())
