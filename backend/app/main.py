import asyncio
import json
import logging
import secrets
from collections import deque
from contextlib import asynccontextmanager
from time import monotonic
from datetime import date, datetime, time, timezone
from zoneinfo import ZoneInfo

import asyncpg
from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
import anthropic
from google import genai
from google.genai import types as genai_types
from pydantic import BaseModel, EmailStr

from app import agendamento_publico, anamnese, auth, bot, clerk_auth, db, evolution, google_calendar, ia, icloud_calendar, lembretes, notificacoes, plaud, reengajamento, reservas
from app.extenso import valor_por_extenso
from app.config import settings
from app.slug import slugificar

logger = logging.getLogger(__name__)
BRASILIA = ZoneInfo("America/Sao_Paulo")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.connect()
    tarefas = []
    if settings.bot_habilitado:
        tarefas = [
            asyncio.create_task(lembretes.loop_lembretes()),
            asyncio.create_task(reservas.loop_expiracao_holds()),
            asyncio.create_task(google_calendar.loop_sincronizacao()),
            asyncio.create_task(icloud_calendar.loop_sincronizacao()),
            asyncio.create_task(reengajamento.loop_reengajamento()),
        ]
    yield
    for t in tarefas:
        t.cancel()
    await db.disconnect()


app = FastAPI(title="Bot de Agendamento — API", lifespan=lifespan)

app.include_router(agendamento_publico.router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



# ============================================================================
# PRONTUÁRIO CFP & DOCUMENTOS PSICOLÓGICOS (FASE 1)
# ============================================================================

class EvolucaoCreateBody(BaseModel):
    paciente_id: int
    sessao_id: int | None = None
    data_registro: date | None = None
    demanda: str
    intervencao: str
    evolucao: str
    encaminhamentos: str | None = None
    notas_confidenciais: str | None = None


@app.get("/pacientes/{paciente_id}/evolucoes")
async def listar_evolucoes(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        paciente = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2",
            paciente_id,
            profissional_id,
        )
        if paciente is None:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        rows = await conn.fetch(
            """
            SELECT id, sessao_id, data_registro, demanda, intervencao, evolucao,
                   encaminhamentos, notas_confidenciais, criado_em, atualizado_em
            FROM prontuario_evolucoes
            WHERE paciente_id = $1 AND profissional_id = $2
            ORDER BY data_registro DESC, id DESC
            """,
            paciente_id,
            profissional_id,
        )
    return [dict(r) for r in rows]


@app.post("/pacientes/{paciente_id}/evolucoes", status_code=status.HTTP_201_CREATED)
async def criar_evolucao(
    paciente_id: int,
    body: EvolucaoCreateBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    data_reg = body.data_registro or date.today()
    async with db.pool.acquire() as conn:
        paciente = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2",
            paciente_id,
            profissional_id,
        )
        if paciente is None:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        novo_id = await conn.fetchval(
            """
            INSERT INTO prontuario_evolucoes (
                profissional_id, paciente_id, sessao_id, data_registro,
                demanda, intervencao, evolucao, encaminhamentos, notas_confidenciais
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING id
            """,
            profissional_id,
            paciente_id,
            body.sessao_id,
            data_reg,
            body.demanda,
            body.intervencao,
            body.evolucao,
            body.encaminhamentos,
            body.notas_confidenciais,
        )
    return {"id": novo_id, "status": "criado"}


class DocumentoEmitirBody(BaseModel):
    tipo: str  # 'declaracao_comparecimento', 'atestado_psicologico', 'relatorio_psicologico', 'encaminhamento'
    titulo: str
    conteudo_texto: str
    data_emissao: date | None = None


@app.get("/pacientes/{paciente_id}/documentos")
async def listar_documentos_paciente(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, tipo, titulo, conteudo_texto, data_emissao, token_validacao, criado_em
            FROM documentos_psicologicos
            WHERE paciente_id = $1 AND profissional_id = $2
            ORDER BY data_emissao DESC, id DESC
            """,
            paciente_id,
            profissional_id,
        )
    return [dict(r) for r in rows]


@app.post("/pacientes/{paciente_id}/documentos", status_code=status.HTTP_201_CREATED)
async def emitir_documento_paciente(
    paciente_id: int,
    body: DocumentoEmitirBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    data_emissao = body.data_emissao or date.today()
    token_validacao = secrets.token_urlsafe(32)

    async with db.pool.acquire() as conn:
        paciente = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2",
            paciente_id,
            profissional_id,
        )
        if paciente is None:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        novo_id = await conn.fetchval(
            """
            INSERT INTO documentos_psicologicos (
                profissional_id, paciente_id, tipo, titulo, conteudo_texto, data_emissao, token_validacao
            ) VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id
            """,
            profissional_id,
            paciente_id,
            body.tipo,
            body.titulo,
            body.conteudo_texto,
            data_emissao,
            token_validacao,
        )
    return {"id": novo_id, "token_validacao": token_validacao}


@app.get("/documentos/{documento_id}")
async def obter_detalhes_documento(
    documento_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT d.id, d.tipo, d.titulo, d.conteudo_texto, d.data_emissao, d.token_validacao, d.criado_em,
                   p.nome AS paciente_nome, p.cpf AS paciente_cpf,
                   pr.nome AS profissional_nome, pr.crp AS profissional_crp,
                   pr.cpf_cnpj AS profissional_cpf_cnpj, pr.endereco_consultorio, pr.especialidade
            FROM documentos_psicologicos d
            JOIN pacientes p ON p.id = d.paciente_id
            JOIN profissionais pr ON pr.id = d.profissional_id
            WHERE d.id = $1 AND d.profissional_id = $2
            """,
            documento_id,
            profissional_id,
        )
    if row is None:
        raise HTTPException(status_code=404, detail="Documento não encontrado")
    return dict(row)



@app.get("/publico/documentos/validar/{token}")
async def validar_documento_publico(token: str):
    async with db.pool.acquire() as conn:
        doc = await conn.fetchrow("SELECT * FROM fn_validar_documento_publico($1)", token)
    if doc is None:
        raise HTTPException(status_code=404, detail="Documento inválido ou não encontrado")
    return dict(doc)


# ---------------------------------------------------------------------------
# CONTRATO TERAPÊUTICO COM ASSINATURA DIGITAL
# ---------------------------------------------------------------------------

class ContratoEmitirBody(BaseModel):
    valor_sessao: float | None = None
    frequencia: str = "semanal"
    conteudo_customizado: str | None = None


def _gerar_texto_contrato_padrao(
    paciente_nome: str,
    paciente_cpf: str | None,
    profissional_nome: str,
    profissional_crp: str | None,
    valor_sessao: float | None,
    frequencia: str,
) -> str:
    valor_str = f"R$ {valor_sessao:.2f}" if valor_sessao else "a combinar conforme tabela vigente"
    cpf_str = f", inscrito(a) no CPF sob o nº {paciente_cpf}" if paciente_cpf else ""
    crp_str = f"inscrito(a) no CRP sob o nº {profissional_crp}" if profissional_crp else "psicólogo(a) clínico(a)"

    return (
        f"CONTRATO DE PRESTAÇÃO DE SERVIÇOS PSICOLÓGICOS E TERMO DE CONSENTIMENTO\n\n"
        f"Pelo presente instrumento, de um lado, {profissional_nome}, {crp_str}, doravante denominado(a) PSICÓLOGO(A), "
        f"e de outro lado, {paciente_nome}{cpf_str}, doravante denominado(a) PACIENTE/CONTRATANTE, firmam o presente termo:\n\n"
        f"1. DO OBJETO DO ATENDIMENTO\n"
        f"O presente contrato tem por objeto a prestação de serviços psicológicos clínicos, conduzidos com rigor técnico e ético, "
        f"conforme as diretrizes do Código de Ética Profissional do Psicólogo e resoluções do Conselho Federal de Psicologia (CFP).\n\n"
        f"2. DA DURAÇÃO E FREQUÊNCIA DAS SESSÕES\n"
        f"As sessões terapêuticas terão duração regulamentar de 50 (cinquenta) minutos, realizadas com frequência {frequencia}, "
        f"em dia e horário previamente ajustados entre as partes.\n\n"
        f"3. DAS FALTAS, ATRASOS E REMARCAÇÕES\n"
        f"O horário ajustado fica reservado com exclusividade para o(a) paciente. Eventuais cancelamentos ou remarcações deverão ser "
        f"comunicados com antecedência mínima de 24 (vinte e quatro) horas. Ausências não comunicadas dentro deste prazo serão computadas "
        f"como sessão realizada em virtude da reserva de horário profissional.\n\n"
        f"4. DOS HONORÁRIOS\n"
        f"Fica acordado o valor de {valor_str} por sessão de atendimento, com quitação na data de cada atendimento ou fechamento periódico conforme acordado.\n\n"
        f"5. DO SIGILO PROFISSIONAL E LGPD\n"
        f"Todas as informações relatadas em sessão estão sob estrito sigilo profissional protegido pelo Código de Ética do Psicólogo. "
        f"Os dados cadastrais e registros de prontuário são tratados em estrita observância à Lei Geral de Proteção de Dados (Lei nº 13.709/2018).\n\n"
        f"Por estarem de pleno acordo com todas as cláusulas e condições, o(a) paciente firma digitalmente o presente instrumento."
    )


@app.get("/pacientes/{paciente_id}/contratos")
async def listar_contratos_paciente(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, titulo, conteudo_texto, valor_sessao, frequencia, token_assinatura,
                   assinado, assinado_em, assinatura_base64, ip_assinatura, criado_em
            FROM contratos_terapeuticos
            WHERE paciente_id = $1 AND profissional_id = $2
            ORDER BY criado_em DESC
            """,
            paciente_id,
            profissional_id,
        )
    return [dict(r) for r in rows]


@app.post("/pacientes/{paciente_id}/contrato", status_code=status.HTTP_201_CREATED)
async def criar_contrato_terapeutico(
    paciente_id: int,
    body: ContratoEmitirBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        paciente = await conn.fetchrow(
            "SELECT id, nome, cpf FROM pacientes WHERE id = $1 AND profissional_id = $2",
            paciente_id,
            profissional_id,
        )
        if not paciente:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        prof = await conn.fetchrow(
            "SELECT nome, crp, valor_consulta FROM profissionais WHERE id = $1",
            profissional_id,
        )

        valor_sessao = body.valor_sessao if body.valor_sessao is not None else prof["valor_consulta"]
        texto = body.conteudo_customizado or _gerar_texto_contrato_padrao(
            paciente_nome=paciente["nome"],
            paciente_cpf=paciente["cpf"],
            profissional_nome=prof["nome"],
            profissional_crp=prof["crp"],
            valor_sessao=valor_sessao,
            frequencia=body.frequencia,
        )

        token = secrets.token_urlsafe(32)
        novo_id = await conn.fetchval(
            """
            INSERT INTO contratos_terapeuticos (
                profissional_id, paciente_id, titulo, conteudo_texto, valor_sessao, frequencia, token_assinatura
            ) VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id
            """,
            profissional_id,
            paciente_id,
            "Contrato de Prestação de Serviços Psicológicos",
            texto,
            valor_sessao,
            body.frequencia,
            token,
        )

    return {"id": novo_id, "token_assinatura": token}


@app.get("/publico/contrato/{token}")
async def obter_contrato_publico(token: str):
    async with db.pool.acquire() as conn:
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_contrato($1)", token)
        if not pid:
            raise HTTPException(status_code=404, detail="Contrato não encontrado ou link expirado")
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))
        row = await conn.fetchrow(
            """
            SELECT c.id, c.titulo, c.conteudo_texto, c.valor_sessao, c.frequencia,
                   c.assinado, c.assinado_em, c.assinatura_base64, c.token_assinatura,
                   p.nome AS paciente_nome, p.cpf AS paciente_cpf,
                   pr.nome AS profissional_nome, pr.crp AS profissional_crp
            FROM contratos_terapeuticos c
            JOIN pacientes p ON p.id = c.paciente_id
            JOIN profissionais pr ON pr.id = c.profissional_id
            WHERE c.token_assinatura = $1
            """,
            token,
        )
    if not row:
        raise HTTPException(status_code=404, detail="Contrato não encontrado ou link expirado")
    return dict(row)


class AssinarContratoBody(BaseModel):
    assinatura_base64: str


@app.post("/publico/contrato/{token}/assinar")
async def assinar_contrato_publico(token: str, body: AssinarContratoBody, request: Request):
    if not body.assinatura_base64 or not body.assinatura_base64.startswith("data:image"):
        raise HTTPException(status_code=400, detail="Assinatura inválida")

    ip = request.client.host if request.client else "desconhecido"
    ua = request.headers.get("user-agent", "")

    async with db.pool.acquire() as conn:
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_contrato($1)", token)
        if not pid:
            raise HTTPException(status_code=404, detail="Contrato não encontrado")
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))

        contrato = await conn.fetchrow(
            "SELECT id, assinado, paciente_id FROM contratos_terapeuticos WHERE token_assinatura = $1", token
        )
        if not contrato:
            raise HTTPException(status_code=404, detail="Contrato não encontrado")
        if contrato["assinado"]:
            return {"ok": True, "mensagem": "Contrato já se encontra assinado"}

        await conn.execute(
            """
            UPDATE contratos_terapeuticos
            SET assinado = TRUE, assinado_em = now(), assinatura_base64 = $1, ip_assinatura = $2, user_agent_assinatura = $3
            WHERE id = $4
            """,
            body.assinatura_base64,
            ip,
            ua,
            contrato["id"],
        )

        # Atualiza consentimento LGPD no paciente
        await conn.execute(
            "UPDATE pacientes SET consentimento_lgpd = TRUE, consentimento_lgpd_data = now() WHERE id = $1",
            contrato["paciente_id"],
        )

    return {"ok": True, "mensagem": "Contrato assinado com sucesso"}


# ---------------------------------------------------------------------------
# DIÁRIO EMOCIONAL E DE HUMOR DO PACIENTE
# ---------------------------------------------------------------------------

class RegistrarDiarioBody(BaseModel):
    humor: int
    ansiedade: int
    sono: int
    notas: str | None = None


@app.get("/pacientes/{paciente_id}/diario")
async def obter_diario_paciente(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        paciente = await conn.fetchrow(
            "SELECT id, nome, token_diario FROM pacientes WHERE id = $1 AND profissional_id = $2",
            paciente_id,
            profissional_id,
        )
        if not paciente:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        rows = await conn.fetch(
            """
            SELECT id, data, humor, ansiedade, sono, notas, criado_em
            FROM diario_emocional
            WHERE paciente_id = $1
            ORDER BY data DESC, criado_em DESC
            LIMIT 30
            """,
            paciente_id,
        )

    return {
        "paciente_nome": paciente["nome"],
        "token_diario": paciente["token_diario"],
        "registros": [dict(r) for r in rows],
    }


@app.get("/publico/diario/{token}")
async def obter_diario_publico(token: str):
    async with db.pool.acquire() as conn:
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_diario($1)", token)
        if not pid:
            raise HTTPException(status_code=404, detail="Link do diário não encontrado")
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))

        paciente = await conn.fetchrow(
            "SELECT id, nome FROM pacientes WHERE token_diario = $1", token
        )
        if not paciente:
            raise HTTPException(status_code=404, detail="Link do diário não encontrado")

        registros = await conn.fetch(
            """
            SELECT id, data, humor, ansiedade, sono, notas
            FROM diario_emocional
            WHERE paciente_id = $1
            ORDER BY data DESC
            LIMIT 7
            """,
            paciente["id"],
        )

    return {
        "paciente_nome": paciente["nome"],
        "registros_recentes": [dict(r) for r in registros],
    }


@app.post("/publico/diario/{token}", status_code=status.HTTP_201_CREATED)
async def registrar_diario_publico(token: str, body: RegistrarDiarioBody):
    if not (1 <= body.humor <= 5) or not (1 <= body.ansiedade <= 5) or not (1 <= body.sono <= 5):
        raise HTTPException(status_code=400, detail="Notas devem estar entre 1 e 5")

    async with db.pool.acquire() as conn:
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_diario($1)", token)
        if not pid:
            raise HTTPException(status_code=404, detail="Link do diário não encontrado")
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))

        paciente_id = await conn.fetchval(
            "SELECT id FROM pacientes WHERE token_diario = $1", token
        )
        if not paciente_id:
            raise HTTPException(status_code=404, detail="Link do diário não encontrado")

        novo_id = await conn.fetchval(
            """
            INSERT INTO diario_emocional (paciente_id, humor, ansiedade, sono, notas)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id
            """,
            paciente_id,
            body.humor,
            body.ansiedade,
            body.sono,
            body.notas,
        )

    return {"ok": True, "id": novo_id}


# ---------------------------------------------------------------------------
# ESPAÇO DO PACIENTE / PORTAL WEB & PWA DO PACIENTE
# ---------------------------------------------------------------------------

@app.get("/publico/portal/{token}")
async def obter_portal_paciente(token: str):
    async with db.pool.acquire() as conn:
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_diario($1)", token)
        if not pid:
            raise HTTPException(status_code=404, detail="Espaço do paciente não encontrado")
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))

        paciente = await conn.fetchrow(
            """
            SELECT id, nome, telefone, email, cpf, token_diario
            FROM pacientes
            WHERE token_diario = $1
            """,
            token,
        )
        if not paciente:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        profissional = await conn.fetchrow(
            """
            SELECT id, nome, crp, whatsapp_instance, nome_secretaria, valor_consulta
            FROM profissionais
            WHERE id = $1
            """,
            pid,
        )

        # Sessões do paciente (futuras e passadas recentes)
        sessoes_rows = await conn.fetch(
            """
            SELECT s.id, s.data_hora, s.status, s.modalidade, s.valor_cobrado AS valor, s.link_teleconsulta,
                   COALESCE(l.nome, 'Consultório') AS local_nome,
                   l.endereco AS local_endereco
            FROM sessoes s
            LEFT JOIN locais l ON l.id = s.local_id
            WHERE s.paciente_id = $1
            ORDER BY s.data_hora DESC
            LIMIT 15
            """,
            paciente["id"],
        )

        # Diário de humor recente
        diario_rows = await conn.fetch(
            """
            SELECT id, data, humor, ansiedade, sono, notas, criado_em
            FROM diario_emocional
            WHERE paciente_id = $1
            ORDER BY data DESC
            LIMIT 14
            """,
            paciente["id"],
        )

        # Contratos do paciente
        contratos_rows = await conn.fetch(
            """
            SELECT id, titulo, assinado, assinado_em, token_assinatura, frequencia, valor_sessao
            FROM contratos_terapeuticos
            WHERE paciente_id = $1
            ORDER BY criado_em DESC
            """,
            paciente["id"],
        )

    agora = datetime.now(timezone.utc)
    proxima_sessao = None
    sessoes_lista = []
    for s in sessoes_rows:
        d = dict(s)
        if d.get("data_hora"):
            d["data_hora"] = d["data_hora"].isoformat()
        sessoes_lista.append(d)

    sessoes_futuras = [
        s for s in sessoes_rows
        if s["data_hora"] >= agora and s["status"] not in ("cancelada", "nao_compareceu")
    ]
    if sessoes_futuras:
        s_prox = sorted(sessoes_futuras, key=lambda x: x["data_hora"])[0]
        d_prox = dict(s_prox)
        d_prox["data_hora"] = d_prox["data_hora"].isoformat()
        proxima_sessao = d_prox

    prof_dict = dict(profissional) if profissional else None
    if prof_dict:
        prof_dict["telefone"] = prof_dict.get("whatsapp_instance")

    return {
        "paciente": dict(paciente),
        "profissional": prof_dict,
        "proxima_sessao": proxima_sessao,
        "sessoes": sessoes_lista,
        "diario": [dict(r) for r in diario_rows],
        "contratos": [dict(c) for c in contratos_rows],
    }


@app.post("/publico/portal/{token}/confirmar-sessao/{sessao_id}")
async def confirmar_sessao_portal(token: str, sessao_id: int):
    async with db.pool.acquire() as conn:
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_diario($1)", token)
        if not pid:
            raise HTTPException(status_code=404, detail="Token inválido")
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))

        paciente_id = await conn.fetchval("SELECT id FROM pacientes WHERE token_diario = $1", token)
        if not paciente_id:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        sessao = await conn.fetchrow(
            "SELECT id, status FROM sessoes WHERE id = $1 AND paciente_id = $2",
            sessao_id, paciente_id
        )
        if not sessao:
            raise HTTPException(status_code=404, detail="Sessão não encontrada")

        await conn.execute("UPDATE sessoes SET status = 'confirmada' WHERE id = $1", sessao_id)

    return {"ok": True, "mensagem": "Presença confirmada com sucesso!"}



class ReciboEmitirBody(BaseModel):
    valor: float
    mes_referencia: str
    forma_pagamento: str = "pix"
    datas_sessoes: list[str] = []
    descricao: str | None = None
    data_emissao: date | None = None
    paciente_cpf: str | None = None


@app.get("/pacientes/{paciente_id}/recibos")
async def listar_recibos_paciente(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, numero_recibo, valor, valor_extenso, forma_pagamento, mes_referencia,
                   datas_sessoes, descricao, token_validacao, status, data_emissao, criado_em
            FROM recibos
            WHERE paciente_id = $1 AND profissional_id = $2
            ORDER BY data_emissao DESC, id DESC
            """,
            paciente_id,
            profissional_id,
        )
    return [dict(r) for r in rows]


@app.post("/pacientes/{paciente_id}/recibos", status_code=status.HTTP_201_CREATED)
async def emitir_recibo_paciente(
    paciente_id: int,
    body: ReciboEmitirBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    if body.valor <= 0:
        raise HTTPException(status_code=400, detail="Valor do recibo deve ser maior que zero")

    data_emissao = body.data_emissao or date.today()
    token_validacao = secrets.token_urlsafe(32)
    valor_extenso = valor_por_extenso(body.valor)

    async with db.pool.acquire() as conn:
        paciente = await conn.fetchrow(
            "SELECT id, nome, cpf FROM pacientes WHERE id = $1 AND profissional_id = $2",
            paciente_id,
            profissional_id,
        )
        if paciente is None:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        # Atualiza CPF do paciente se informado e ainda não preenchido
        if body.paciente_cpf and not paciente["cpf"]:
            await conn.execute(
                "UPDATE pacientes SET cpf = $1 WHERE id = $2 AND profissional_id = $3",
                body.paciente_cpf.strip(),
                paciente_id,
                profissional_id,
            )

        # Gera número de recibo amigável sequencial por profissional
        total_recibos_ano = await conn.fetchval(
            "SELECT COUNT(*) FROM recibos WHERE profissional_id = $1 AND EXTRACT(YEAR FROM data_emissao) = $2",
            profissional_id,
            data_emissao.year,
        )
        numero_recibo = f"REC-{data_emissao.year}-{(total_recibos_ano + 1):04d}"

        qtd_sessoes = len(body.datas_sessoes)
        descricao = body.descricao
        if not descricao:
            sufixo_sessoes = f"{qtd_sessoes} sessão(ões) de psicoterapia individual" if qtd_sessoes > 0 else "serviços de atendimento psicológico"
            descricao = f"Referente a {sufixo_sessoes} no mês de {body.mes_referencia}."

        novo_id = await conn.fetchval(
            """
            INSERT INTO recibos (
                profissional_id, paciente_id, numero_recibo, valor, valor_extenso,
                forma_pagamento, mes_referencia, datas_sessoes, descricao,
                token_validacao, status, data_emissao
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'emitido', $11)
            RETURNING id
            """,
            profissional_id,
            paciente_id,
            numero_recibo,
            body.valor,
            valor_extenso,
            body.forma_pagamento,
            body.mes_referencia,
            body.datas_sessoes,
            descricao,
            token_validacao,
            data_emissao,
        )

    return {
        "id": novo_id,
        "numero_recibo": numero_recibo,
        "valor": body.valor,
        "valor_extenso": valor_extenso,
        "token_validacao": token_validacao,
    }


@app.get("/recibos")
async def listar_todos_recibos(
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT r.id, r.numero_recibo, r.valor, r.valor_extenso, r.forma_pagamento,
                   r.mes_referencia, r.datas_sessoes, r.descricao, r.token_validacao,
                   r.status, r.data_emissao, r.criado_em,
                   p.id AS paciente_id, p.nome AS paciente_nome, p.cpf AS paciente_cpf
            FROM recibos r
            JOIN pacientes p ON p.id = r.paciente_id
            WHERE r.profissional_id = $1
            ORDER BY r.data_emissao DESC, r.id DESC
            """,
            profissional_id,
        )
    return [dict(r) for r in rows]


@app.get("/recibos/{recibo_id}")
async def obter_detalhes_recibo(
    recibo_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT r.id, r.numero_recibo, r.valor, r.valor_extenso, r.forma_pagamento,
                   r.mes_referencia, r.datas_sessoes, r.descricao, r.token_validacao,
                   r.status, r.data_emissao, r.criado_em,
                   p.nome AS paciente_nome, p.cpf AS paciente_cpf,
                   pr.nome AS profissional_nome, pr.crp AS profissional_crp,
                   pr.cpf_cnpj AS profissional_cpf_cnpj, pr.endereco_consultorio
            FROM recibos r
            JOIN pacientes p ON p.id = r.paciente_id
            JOIN profissionais pr ON pr.id = r.profissional_id
            WHERE r.id = $1 AND r.profissional_id = $2
            """,
            recibo_id,
            profissional_id,
        )
    if row is None:
        raise HTTPException(status_code=404, detail="Recibo não encontrado")
    return dict(row)


@app.get("/publico/recibos/validar/{token}")
async def validar_recibo_publico(token: str):
    async with db.pool.acquire() as conn:
        recibo = await conn.fetchrow("SELECT * FROM fn_validar_recibo_publico($1)", token)
    if recibo is None:
        raise HTTPException(status_code=404, detail="Recibo inválido ou não encontrado")
    return dict(recibo)


@app.get("/financeiro/resumo")
async def obter_resumo_financeiro(
    profissional_id: int = Depends(auth.get_current_profissional_id)
):
    hoje = date.today()
    mes_atual_str = f"{hoje.month:02d}/{hoje.year}"
    
    async with db.pool.acquire() as conn:
        # 1. Total faturado no mês atual (soma de recibos do mês)
        faturamento_mes = await conn.fetchval(
            """
            SELECT COALESCE(SUM(valor), 0)
            FROM recibos
            WHERE profissional_id = $1 
              AND status = 'emitido'
              AND (mes_referencia = $2 OR (EXTRACT(MONTH FROM data_emissao) = $3 AND EXTRACT(YEAR FROM data_emissao) = $4))
            """,
            profissional_id,
            mes_atual_str,
            hoje.month,
            hoje.year,
        )
        
        # 2. Total no ano corrente
        faturamento_ano = await conn.fetchval(
            """
            SELECT COALESCE(SUM(valor), 0)
            FROM recibos
            WHERE profissional_id = $1 
              AND status = 'emitido'
              AND EXTRACT(YEAR FROM data_emissao) = $2
            """,
            profissional_id,
            hoje.year,
        )

        # 3. Total de recibos emitidos no mês
        qtd_recibos_mes = await conn.fetchval(
            """
            SELECT COUNT(*)
            FROM recibos
            WHERE profissional_id = $1 
              AND status = 'emitido'
              AND EXTRACT(MONTH FROM data_emissao) = $2 AND EXTRACT(YEAR FROM data_emissao) = $3
            """,
            profissional_id,
            hoje.month,
            hoje.year,
        )

        # 4. Sessões pendentes de pagamento (realizadas e ainda não quitadas)
        sessoes_pendentes_rows = await conn.fetch(
            """
            SELECT s.id, s.data_hora, s.modalidade, s.status, s.status_pagamento,
                   s.valor_cobrado, p.id AS paciente_id, p.nome AS paciente_nome, p.telefone AS paciente_telefone
            FROM sessoes s
            JOIN pacientes p ON p.id = s.paciente_id
            WHERE s.profissional_id = $1
              AND s.status IN ('concluida', 'confirmada')
              AND s.data_hora <= now()
              AND (s.status_pagamento IS NULL OR s.status_pagamento = 'pendente')
            ORDER BY s.data_hora DESC
            LIMIT 20
            """,
            profissional_id,
        )

        total_pendente_estimado = sum(
            float(r["valor_cobrado"]) if r["valor_cobrado"] else 200.00
            for r in sessoes_pendentes_rows
        )

        # 5. Lista dos últimos 25 recibos emitidos
        ultimos_recibos = await conn.fetch(
            """
            SELECT r.id, r.numero_recibo, r.valor, r.valor_extenso, r.forma_pagamento,
                   r.mes_referencia, r.datas_sessoes, r.descricao, r.token_validacao,
                   r.status, r.data_emissao, r.criado_em,
                   p.id AS paciente_id, p.nome AS paciente_nome, p.cpf AS paciente_cpf
            FROM recibos r
            JOIN pacientes p ON p.id = r.paciente_id
            WHERE r.profissional_id = $1
            ORDER BY r.data_emissao DESC, r.id DESC
            LIMIT 25
            """,
            profissional_id,
        )

    return {
        "mes_referencia_atual": mes_atual_str,
        "faturamento_mes": float(faturamento_mes),
        "faturamento_ano": float(faturamento_ano),
        "qtd_recibos_mes": qtd_recibos_mes,
        "total_pendente": float(total_pendente_estimado),
        "sessoes_pendentes": [dict(r) for r in sessoes_pendentes_rows],
        "recibos": [dict(r) for r in ultimos_recibos],
    }


class CriarPacoteBody(BaseModel):
    nome: str
    quantidade_total: int
    valor_total: float
    forma_pagamento: str = "Pix"
    status_pagamento: str = "pago"
    data_contratacao: date | None = None
    data_validade: date | None = None
    observacoes: str | None = None


class AtualizarPacoteBody(BaseModel):
    nome: str | None = None
    status: str | None = None
    status_pagamento: str | None = None
    quantidade_total: int | None = None
    quantidade_utilizada: int | None = None
    valor_total: float | None = None
    observacoes: str | None = None


@app.get("/pacientes/{paciente_id}/pacotes")
async def listar_pacotes_paciente(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, nome, quantidade_total, quantidade_utilizada, valor_total,
                   status, status_pagamento, forma_pagamento, data_contratacao, data_validade,
                   observacoes, criado_em, atualizado_em
            FROM pacotes_sessoes
            WHERE paciente_id = $1 AND profissional_id = $2
            ORDER BY CASE WHEN status = 'ativo' THEN 0 ELSE 1 END, data_contratacao DESC, id DESC
            """,
            paciente_id,
            profissional_id,
        )
    return [dict(r) for r in rows]


@app.post("/pacientes/{paciente_id}/pacotes", status_code=status.HTTP_201_CREATED)
async def criar_pacote_paciente(
    paciente_id: int,
    body: CriarPacoteBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    if body.quantidade_total <= 0:
        raise HTTPException(status_code=400, detail="A quantidade total de sessões deve ser maior que zero")

    data_contratacao = body.data_contratacao or date.today()

    async with db.pool.acquire() as conn:
        paciente = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2",
            paciente_id,
            profissional_id,
        )
        if paciente is None:
            raise HTTPException(status_code=404, detail="Paciente não encontrado")

        novo_id = await conn.fetchval(
            """
            INSERT INTO pacotes_sessoes (
                profissional_id, paciente_id, nome, quantidade_total, valor_total,
                status, status_pagamento, forma_pagamento, data_contratacao, data_validade, observacoes
            ) VALUES ($1, $2, $3, $4, $5, 'ativo', $6, $7, $8, $9, $10)
            RETURNING id
            """,
            profissional_id,
            paciente_id,
            body.nome,
            body.quantidade_total,
            body.valor_total,
            body.status_pagamento,
            body.forma_pagamento,
            data_contratacao,
            body.data_validade,
            body.observacoes,
        )
    return {"id": novo_id}


@app.get("/pacotes/{pacote_id}")
async def obter_detalhes_pacote(
    pacote_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        pacote = await conn.fetchrow(
            """
            SELECT p.id, p.nome, p.quantidade_total, p.quantidade_utilizada, p.valor_total,
                   p.status, p.status_pagamento, p.forma_pagamento, p.data_contratacao, p.data_validade,
                   p.observacoes, p.criado_em, pac.id AS paciente_id, pac.nome AS paciente_nome
            FROM pacotes_sessoes p
            JOIN pacientes pac ON pac.id = p.paciente_id
            WHERE p.id = $1 AND p.profissional_id = $2
            """,
            pacote_id,
            profissional_id,
        )
        if pacote is None:
            raise HTTPException(status_code=404, detail="Pacote não encontrado")

        sessoes = await conn.fetch(
            """
            SELECT id, data_hora, modalidade, status, status_pagamento, valor_cobrado
            FROM sessoes
            WHERE pacote_id = $1 AND profissional_id = $2
            ORDER BY data_hora ASC
            """,
            pacote_id,
            profissional_id,
        )

    res = dict(pacote)
    res["sessoes"] = [dict(s) for s in sessoes]
    return res


@app.patch("/pacotes/{pacote_id}")
async def atualizar_pacote(
    pacote_id: int,
    body: AtualizarPacoteBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        pacote = await conn.fetchrow(
            "SELECT id FROM pacotes_sessoes WHERE id = $1 AND profissional_id = $2",
            pacote_id,
            profissional_id,
        )
        if pacote is None:
            raise HTTPException(status_code=404, detail="Pacote não encontrado")

        await conn.execute(
            """
            UPDATE pacotes_sessoes
            SET nome = COALESCE($1, nome),
                status = COALESCE($2, status),
                status_pagamento = COALESCE($3, status_pagamento),
                quantidade_total = COALESCE($4, quantidade_total),
                quantidade_utilizada = COALESCE($5, quantidade_utilizada),
                valor_total = COALESCE($6, valor_total),
                observacoes = COALESCE($7, observacoes),
                atualizado_em = now()
            WHERE id = $8 AND profissional_id = $9
            """,
            body.nome,
            body.status,
            body.status_pagamento,
            body.quantidade_total,
            body.quantidade_utilizada,
            body.valor_total,
            body.observacoes,
            pacote_id,
            profissional_id,
        )
    return {"ok": True}


class VincularPacoteBody(BaseModel):
    pacote_id: int


@app.post("/sessoes/{sessao_id}/vincular-pacote")
async def vincular_sessao_pacote(
    sessao_id: int,
    body: VincularPacoteBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        sessao = await conn.fetchrow(
            "SELECT id, paciente_id, pacote_id FROM sessoes WHERE id = $1 AND profissional_id = $2",
            sessao_id,
            profissional_id,
        )
        if not sessao:
            raise HTTPException(status_code=404, detail="Sessão não encontrada")

        pacote = await conn.fetchrow(
            "SELECT id, paciente_id, quantidade_total, quantidade_utilizada, status FROM pacotes_sessoes WHERE id = $1 AND profissional_id = $2",
            body.pacote_id,
            profissional_id,
        )
        if not pacote:
            raise HTTPException(status_code=404, detail="Pacote não encontrado")

        if pacote["paciente_id"] != sessao["paciente_id"]:
            raise HTTPException(status_code=400, detail="O pacote pertence a outro paciente")

        # Se já estava em outro pacote, decrementa do antigo
        if sessao["pacote_id"] and sessao["pacote_id"] != body.pacote_id:
            await conn.execute(
                "UPDATE pacotes_sessoes SET quantidade_utilizada = GREATEST(0, quantidade_utilizada - 1) WHERE id = $1",
                sessao["pacote_id"],
            )

        # Se não estava vinculado a este mesmo pacote, incrementa
        if sessao["pacote_id"] != body.pacote_id:
            nova_qtd = pacote["quantidade_utilizada"] + 1
            novo_status = "concluido" if nova_qtd >= pacote["quantidade_total"] else pacote["status"]
            await conn.execute(
                "UPDATE pacotes_sessoes SET quantidade_utilizada = $1, status = $2, atualizado_em = now() WHERE id = $3",
                nova_qtd,
                novo_status,
                body.pacote_id,
            )

        # Marca a sessão como coberta pelo pacote
        await conn.execute(
            """
            UPDATE sessoes
            SET pacote_id = $1,
                valor_cobrado = 0.00,
                status_pagamento = 'pago',
                forma_pagamento = 'pacote'
            WHERE id = $2 AND profissional_id = $3
            """,
            body.pacote_id,
            sessao_id,
            profissional_id,
        )
    return {"ok": True}


@app.post("/sessoes/{sessao_id}/desvincular-pacote")
async def desvincular_sessao_pacote(
    sessao_id: int,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        sessao = await conn.fetchrow(
            "SELECT id, pacote_id FROM sessoes WHERE id = $1 AND profissional_id = $2",
            sessao_id,
            profissional_id,
        )
        if not sessao or not sessao["pacote_id"]:
            return {"ok": True}

        pacote_id = sessao["pacote_id"]
        await conn.execute(
            "UPDATE pacotes_sessoes SET quantidade_utilizada = GREATEST(0, quantidade_utilizada - 1), status = 'ativo', atualizado_em = now() WHERE id = $1",
            pacote_id,
        )
        await conn.execute(
            """
            UPDATE sessoes
            SET pacote_id = NULL,
                status_pagamento = 'pendente',
                forma_pagamento = 'pix'
            WHERE id = $1 AND profissional_id = $2
            """,
            sessao_id,
            profissional_id,
        )
    return {"ok": True}


class AtualizarPagamentoSessaoBody(BaseModel):
    status_pagamento: str
    forma_pagamento: str | None = "pix"
    valor_cobrado: float | None = None


@app.patch("/sessoes/{sessao_id}/pagamento")
async def atualizar_pagamento_sessao(
    sessao_id: int,
    body: AtualizarPagamentoSessaoBody,
    profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        sessao = await conn.fetchval(
            "SELECT id FROM sessoes WHERE id = $1 AND profissional_id = $2",
            sessao_id, profissional_id
        )
        if not sessao:
            raise HTTPException(status_code=404, detail="Sessão não encontrada")

        await conn.execute(
            """
            UPDATE sessoes
            SET status_pagamento = $1,
                forma_pagamento = $2,
                valor_cobrado = COALESCE($3, valor_cobrado),
                data_pagamento = CASE WHEN $1 = 'pago' THEN CURRENT_DATE ELSE data_pagamento END
            WHERE id = $4 AND profissional_id = $5
            """,
            body.status_pagamento,
            body.forma_pagamento,
            body.valor_cobrado,
            sessao_id,
            profissional_id,
        )
    return {"ok": True}


class EstruturarEvolucaoBody(BaseModel):
    relato: str


@app.post("/ia/estruturar-evolucao")
async def endpoint_estruturar_evolucao_ia(
    body: EstruturarEvolucaoBody,
    profissional_id: int = Depends(auth.get_current_profissional_id)
):
    """Recebe o áudio/texto livre do psicólogo e devolve os 4 pilares do CFP."""
    if not body.relato or not body.relato.strip():
        raise HTTPException(status_code=400, detail="Relato não pode estar vazio")
    resultado = await ia.estruturar_evolucao_cfp(body.relato.strip())
    return resultado


from fastapi import UploadFile, File

@app.post("/ia/transcrever-audio")
async def endpoint_transcrever_audio_ia(
    audio: UploadFile = File(...),
    profissional_id: int = Depends(auth.get_current_profissional_id)
):
    """Recebe o arquivo de áudio webm gravado pelo microfone e transcreve + estrutura."""
    conteudo = await audio.read()
    if not conteudo or len(conteudo) < 100:
        raise HTTPException(status_code=400, detail="Áudio muito curto ou vazio")
    
    # Processa via IA (se tiver gemini/anthropic ou fallback inteligente)
    # Exemplo: se gemini_api_key estiver disponível, passa o áudio direto
    resultado = await ia.processar_audio_e_estruturar_cfp(conteudo, audio.content_type)
    return resultado

@app.get("/health")
async def health():
    async with db.pool.acquire() as conn:
        await conn.execute("SELECT 1")
    return {"status": "ok"}


class OnboardingBody(BaseModel):
    email: EmailStr
    nome: str


@app.post("/auth/onboarding", status_code=status.HTTP_201_CREATED)
async def onboarding(body: OnboardingBody, clerk_user_id: str = Depends(clerk_auth.get_current_clerk_user_id)):
    """Cria o perfil do profissional na primeira entrada — só se o e-mail estiver convidado."""
    db.profissional_atual.set(None)
    base = slugificar(body.nome)
    async with db.pool.acquire() as conn:
        for tentativa in range(1, 20):
            slug = base if tentativa == 1 else f"{base}-{tentativa}"
            if not await conn.fetchval("SELECT fn_profissional_id_por_slug($1)", slug):
                break
        profissional_id = await conn.fetchval(
            "SELECT fn_criar_profissional_por_convite($1, $2, $3, $4)", clerk_user_id, body.email, body.nome, slug
        )
    if profissional_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="sem-acesso")
    return {"id": profissional_id}


@app.get("/auth/me")
async def me(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        row = await conn.fetchrow(
            "SELECT id, nome, email, slug, plaud_webhook_token, valor_consulta, nome_secretaria, "
            "crp, cpf_cnpj, endereco_consultorio, especialidade, tema "
            "FROM profissionais WHERE id = $1",
            profissional_id,
        )
    return dict(row)


class ConfigBotBody(BaseModel):
    nome_secretaria: str | None = None
    valor_consulta: float | None = None


@app.patch("/auth/me/config-bot")
async def atualizar_config_bot(
    body: ConfigBotBody, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        row = await conn.fetchrow(
            "UPDATE profissionais SET nome_secretaria = $1, valor_consulta = $2 WHERE id = $3 "
            "RETURNING nome_secretaria, valor_consulta",
            body.nome_secretaria, body.valor_consulta, profissional_id,
        )
    return dict(row)


class LocalBody(BaseModel):
    nome: str
    endereco: str | None = None


@app.get("/locais")
async def listar_locais(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            "SELECT id, nome, endereco, criado_em FROM locais WHERE profissional_id = $1 ORDER BY nome",
            profissional_id,
        )
    return [dict(row) for row in rows]


@app.post("/locais", status_code=status.HTTP_201_CREATED)
async def criar_local(body: LocalBody, profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            INSERT INTO locais (profissional_id, nome, endereco)
            VALUES ($1, $2, $3)
            RETURNING id, nome, endereco, criado_em
            """,
            profissional_id, body.nome, body.endereco,
        )
    return dict(row)


@app.delete("/locais/{local_id}")
async def excluir_local(local_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        try:
            resultado = await conn.execute(
                "DELETE FROM locais WHERE id = $1 AND profissional_id = $2", local_id, profissional_id
            )
        except asyncpg.exceptions.ForeignKeyViolationError:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Não é possível excluir: existem sessões ou pessoas na lista de espera vinculadas a esse local.",
            )
    if resultado == "DELETE 0":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Local não encontrado")
    return {"status": "excluido"}


class RegraHorarioBody(BaseModel):
    local_id: int
    dias_semana: list[int]
    hora_inicio: time
    hora_fim: time


@app.get("/regras-horario")
async def listar_regras_horario(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT r.id, r.local_id, l.nome AS local_nome, r.dia_semana,
                   r.hora_inicio, r.hora_fim, r.ativo
            FROM regras_horario r
            JOIN locais l ON l.id = r.local_id
            WHERE r.profissional_id = $1
            ORDER BY l.nome, r.dia_semana, r.hora_inicio
            """,
            profissional_id,
        )
    return [dict(row) for row in rows]


@app.post("/regras-horario", status_code=status.HTTP_201_CREATED)
async def criar_regra_horario(
    body: RegraHorarioBody, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    dias = sorted(set(body.dias_semana))
    if not dias:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selecione ao menos um dia")
    if any(not (0 <= dia <= 6) for dia in dias):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="dia_semana deve ser entre 0 e 6")
    if body.hora_inicio >= body.hora_fim:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="hora_inicio deve ser antes de hora_fim")

    async with db.pool.acquire() as conn:
        local = await conn.fetchval(
            "SELECT id FROM locais WHERE id = $1 AND profissional_id = $2", body.local_id, profissional_id
        )
        if local is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Local não encontrado")

        async with conn.transaction():
            rows = [
                await conn.fetchrow(
                    """
                    INSERT INTO regras_horario (profissional_id, local_id, dia_semana, hora_inicio, hora_fim)
                    VALUES ($1, $2, $3, $4, $5)
                    RETURNING id, local_id, dia_semana, hora_inicio, hora_fim, ativo
                    """,
                    profissional_id, body.local_id, dia, body.hora_inicio, body.hora_fim,
                )
                for dia in dias
            ]
    return [dict(row) for row in rows]


@app.delete("/regras-horario/{regra_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remover_regra_horario(
    regra_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        result = await conn.execute(
            "DELETE FROM regras_horario WHERE id = $1 AND profissional_id = $2", regra_id, profissional_id
        )
    if result == "DELETE 0":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Regra não encontrada")


@app.get("/pacientes")
async def listar_pacientes(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT p.id, p.nome, p.telefone, p.email, p.data_nascimento, p.tipo_atendimento, p.tipo_procedimento, p.status, p.criado_em,
                   p.consentimento_lgpd, p.consentimento_lgpd_data, p.tags, p.anotacoes,
                   prox.data_hora AS proxima_sessao
            FROM pacientes p
            LEFT JOIN LATERAL (
                SELECT data_hora FROM sessoes
                WHERE paciente_id = p.id AND status NOT IN ('cancelada', 'reservado') AND data_hora >= now()
                ORDER BY data_hora ASC
                LIMIT 1
            ) prox ON true
            WHERE p.profissional_id = $1
            ORDER BY p.nome
            """,
            profissional_id,
        )
    return [dict(row) for row in rows]


# se mudar/remover 'neuromodulacao' aqui, atualiza também
# anamnese.PROCEDIMENTOS_COM_ANAMNESE — não é derivado automaticamente daqui
TIPOS_PROCEDIMENTO = (
    "consulta_psicologica",
    "avaliacao_neuropsicologica",
    "plano_neurodesenvolvimento",
    "plano_casal",
    "plano_terapeutico",
    "neuromodulacao",
    # legado — não oferecido mais como opção nova no cadastro, mas mantido válido
    # aqui porque pacientes já cadastrados usam esse valor
    "terapia",
)


class PacienteBody(BaseModel):
    nome: str
    telefone: str
    email: EmailStr | None = None
    data_nascimento: date | None = None
    tipo_atendimento: str = "individual"
    tipo_procedimento: str
    consentimento_lgpd: bool = False
    tags: list[str] = []


class PacienteUpdateBody(BaseModel):
    nome: str | None = None
    telefone: str | None = None
    email: EmailStr | None = None
    data_nascimento: date | None = None
    tipo_atendimento: str | None = None
    tipo_procedimento: str | None = None
    status: str | None = None
    consentimento_lgpd: bool | None = None
    tags: list[str] | None = None
    anotacoes: str | None = None


@app.post("/pacientes", status_code=status.HTTP_201_CREATED)
async def criar_paciente(body: PacienteBody, profissional_id: int = Depends(auth.get_current_profissional_id)):
    if body.tipo_atendimento not in ("individual", "casal"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tipo_atendimento inválido")
    if body.tipo_procedimento not in TIPOS_PROCEDIMENTO:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tipo_procedimento inválido")
    if not body.consentimento_lgpd:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Consentimento LGPD é obrigatório pra cadastrar um paciente",
        )

    async with db.pool.acquire() as conn:
        existente = await conn.fetchval(
            "SELECT id FROM pacientes WHERE profissional_id = $1 AND telefone = $2",
            profissional_id, body.telefone,
        )
        if existente:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Já existe um paciente com esse telefone"
            )

        row = await conn.fetchrow(
            """
            INSERT INTO pacientes (
                profissional_id, nome, telefone, email, data_nascimento, tipo_atendimento, tipo_procedimento,
                consentimento_lgpd, consentimento_lgpd_data, tags
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, true, now(), $8)
            RETURNING id, nome, telefone, email, data_nascimento, tipo_atendimento, tipo_procedimento, status, criado_em,
                      consentimento_lgpd, consentimento_lgpd_data, tags, anotacoes
            """,
            profissional_id, body.nome, body.telefone, body.email, body.data_nascimento,
            body.tipo_atendimento, body.tipo_procedimento, body.tags,
        )
    return dict(row)


@app.patch("/pacientes/{paciente_id}")
async def editar_paciente(
    paciente_id: int,
    body: PacienteUpdateBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    if body.tipo_atendimento is not None and body.tipo_atendimento not in ("individual", "casal"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tipo_atendimento inválido")
    if body.tipo_procedimento is not None and body.tipo_procedimento not in TIPOS_PROCEDIMENTO:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tipo_procedimento inválido")
    if body.status is not None and body.status not in ("ativo", "inativo"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="status inválido")

    async with db.pool.acquire() as conn:
        atual = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2", paciente_id, profissional_id
        )
        if atual is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")

        if body.telefone is not None:
            duplicado = await conn.fetchval(
                "SELECT id FROM pacientes WHERE profissional_id = $1 AND telefone = $2 AND id <> $3",
                profissional_id, body.telefone, paciente_id,
            )
            if duplicado:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT, detail="Já existe um paciente com esse telefone"
                )

        row = await conn.fetchrow(
            """
            UPDATE pacientes SET
                nome = COALESCE($1, nome),
                telefone = COALESCE($2, telefone),
                email = COALESCE($3, email),
                tipo_atendimento = COALESCE($4, tipo_atendimento),
                tipo_procedimento = COALESCE($5, tipo_procedimento),
                status = COALESCE($6, status),
                consentimento_lgpd = COALESCE($9, consentimento_lgpd),
                consentimento_lgpd_data = CASE
                    WHEN $9 = true AND consentimento_lgpd_data IS NULL THEN now()
                    ELSE consentimento_lgpd_data
                END,
                data_nascimento = COALESCE($10, data_nascimento),
                tags = COALESCE($11, tags),
                anotacoes = COALESCE($12, anotacoes)
            WHERE id = $7 AND profissional_id = $8
            RETURNING id, nome, telefone, email, data_nascimento, tipo_atendimento, tipo_procedimento, status, criado_em,
                      consentimento_lgpd, consentimento_lgpd_data, tags, anotacoes
            """,
            body.nome, body.telefone, body.email, body.tipo_atendimento, body.tipo_procedimento, body.status,
            paciente_id, profissional_id, body.consentimento_lgpd, body.data_nascimento,
            body.tags, body.anotacoes,
        )
    return dict(row)


@app.delete("/pacientes/{paciente_id}")
async def excluir_paciente(paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)):
    # profissionais.telefone/nome não têm proteção de FK como locais tinham (sessões e
    # anamnese referenciam paciente_id com ON DELETE CASCADE) — excluir um paciente já
    # apaga as sessões e anamneses dele junto. O aviso disso fica a cargo do frontend
    # (confirmação antes de chamar esse endpoint), não do backend.
    async with db.pool.acquire() as conn:
        resultado = await conn.execute(
            "DELETE FROM pacientes WHERE id = $1 AND profissional_id = $2", paciente_id, profissional_id
        )
    if resultado == "DELETE 0":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")
    return {"status": "excluido"}


@app.get("/pacientes/{paciente_id}")
async def obter_paciente(paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT p.id, p.nome, p.telefone, p.email, p.cpf, p.data_nascimento, p.tipo_atendimento, p.tipo_procedimento,
                   p.status, p.criado_em, p.consentimento_lgpd, p.consentimento_lgpd_data, p.tags, p.anotacoes, p.token_diario,
                   prox.data_hora AS proxima_sessao
            FROM pacientes p
            LEFT JOIN LATERAL (
                SELECT data_hora FROM sessoes
                WHERE paciente_id = p.id AND status NOT IN ('cancelada', 'reservado') AND data_hora >= now()
                ORDER BY data_hora ASC
                LIMIT 1
            ) prox ON true
            WHERE p.id = $1 AND p.profissional_id = $2
            """,
            paciente_id, profissional_id,
        )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")
    return dict(row)


@app.get("/pacientes/{paciente_id}/sessoes")
async def listar_sessoes_paciente(paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        paciente = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2", paciente_id, profissional_id
        )
        if paciente is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")

        rows = await conn.fetch(
            """
            SELECT s.id, s.data_hora, s.duracao_minutos, s.modalidade, s.status, s.observacoes,
                   l.nome AS local_nome
            FROM sessoes s
            JOIN locais l ON l.id = s.local_id
            WHERE s.paciente_id = $1 AND s.profissional_id = $2
            ORDER BY s.data_hora DESC
            """,
            paciente_id, profissional_id,
        )
    return [dict(row) for row in rows]


@app.get("/pacientes/{paciente_id}/gravacoes-plaud")
async def listar_gravacoes_plaud_paciente(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        paciente = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2", paciente_id, profissional_id
        )
    if paciente is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")
    return await plaud.listar_por_paciente(profissional_id, paciente_id)


@app.get("/pacientes-anamnese")
async def listar_pacientes_anamnese(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT p.id, p.nome, p.telefone, ar.enviado_em, ar.respondido_em
            FROM pacientes p
            LEFT JOIN anamnese_respostas ar ON ar.paciente_id = p.id
            WHERE p.profissional_id = $1
              AND p.tipo_procedimento = ANY($2::text[])
            ORDER BY p.nome
            """,
            profissional_id, list(anamnese.PROCEDIMENTOS_COM_ANAMNESE),
        )
    return [dict(row) for row in rows]


@app.get("/pacientes/{paciente_id}/anamnese")
async def obter_anamnese_paciente(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        existe = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2", paciente_id, profissional_id
        )
        if existe is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")

        linha = await conn.fetchrow(
            "SELECT tipo_formulario, respostas, enviado_em, respondido_em FROM anamnese_respostas WHERE paciente_id = $1",
            paciente_id,
        )
    if linha is None:
        return None
    resultado = dict(linha)
    resultado["respostas"] = json.loads(resultado["respostas"]) if resultado["respostas"] else None
    return resultado


@app.get("/sessoes/hoje")
async def listar_sessoes_hoje(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT s.id, s.data_hora, s.duracao_minutos, s.modalidade, s.status,
                   p.nome AS paciente_nome, l.nome AS local_nome
            FROM sessoes s
            JOIN pacientes p ON p.id = s.paciente_id
            JOIN locais l ON l.id = s.local_id
            WHERE s.profissional_id = $1
              AND s.data_hora::date = CURRENT_DATE
              AND s.status NOT IN ('cancelada', 'reservado')
            ORDER BY s.data_hora
            """,
            profissional_id,
        )
    return [dict(row) for row in rows]


@app.get("/sessoes")
async def listar_sessoes_periodo(
    inicio: date,
    fim: date,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT s.id, s.data_hora, s.duracao_minutos, s.modalidade, s.status, s.observacoes,
                   s.paciente_id, p.nome AS paciente_nome, l.id AS local_id, l.nome AS local_nome,
                   pg.id AS plaud_gravacao_id
            FROM sessoes s
            JOIN pacientes p ON p.id = s.paciente_id
            JOIN locais l ON l.id = s.local_id
            LEFT JOIN plaud_gravacoes pg ON pg.sessao_id = s.id
            WHERE s.profissional_id = $1
              AND s.data_hora::date BETWEEN $2::date AND $3::date
              AND s.status NOT IN ('cancelada', 'reservado')
            ORDER BY s.data_hora
            """,
            profissional_id, inicio, fim,
        )
    return [dict(row) for row in rows]


class GerarProntuarioBody(BaseModel):
    texto: str
    paciente_id: int | None = None


@app.post("/ia/gerar-prontuario")
async def gerar_prontuario_ia(
    body: GerarProntuarioBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    if not body.texto or not body.texto.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Informe o texto ou transcrição da sessão.",
        )
    nome_paciente = None
    if body.paciente_id:
        async with db.pool.acquire() as conn:
            nome_paciente = await conn.fetchval(
                "SELECT nome FROM pacientes WHERE id = $1 AND profissional_id = $2",
                body.paciente_id, profissional_id
            )
    try:
        resultado = await ia.gerar_prontuario_cfp(body.texto.strip(), nome_paciente)
        return resultado
    except Exception as e:
        logger.exception("Erro ao gerar prontuário com IA: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Não foi possível processar a evolução com IA no momento: {e}",
        )


class GerarLaudoModeloBody(BaseModel):
    texto: str
    modelo_laudo: str
    paciente_id: int | None = None


@app.post("/ia/gerar-laudo-modelo")
async def rota_gerar_laudo_modelo_ia(
    body: GerarLaudoModeloBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    if not body.texto or not body.texto.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Informe o conteúdo/resumo da sessão.",
        )
    if not body.modelo_laudo or not body.modelo_laudo.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Informe o modelo de laudo desejado.",
        )
    nome_paciente = None
    if body.paciente_id:
        async with db.pool.acquire() as conn:
            nome_paciente = await conn.fetchval(
                "SELECT nome FROM pacientes WHERE id = $1 AND profissional_id = $2",
                body.paciente_id,
                profissional_id,
            )
    try:
        resultado = await ia.gerar_laudo_modelo_ia(
            texto_sessao=body.texto.strip(),
            modelo_laudo=body.modelo_laudo.strip(),
            nome_paciente=nome_paciente,
        )
        return {"laudo_gerado": resultado}
    except Exception as e:
        logger.exception("Erro ao gerar laudo no modelo com IA: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Não foi possível enquadrar o laudo com IA: {e}",
        )



class GravacaoManualBody(BaseModel):
    titulo: str | None = None
    transcricao: str | None = None
    resumo: str | None = None
    gravado_em: str | None = None


@app.post("/plaud/gravacoes/manual")
async def criar_gravacao_manual(
    body: GravacaoManualBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    if not body.transcricao and not body.resumo:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Preencha pelo menos a transcrição ou o resumo.",
        )
    gravado_em_dt = None
    if body.gravado_em:
        try:
            gravado_em_dt = datetime.fromisoformat(body.gravado_em.replace("Z", "+00:00"))
        except ValueError:
            pass

    payload_bruto = {
        "titulo": body.titulo,
        "transcricao": body.transcricao,
        "resumo": body.resumo,
        "gravado_em": body.gravado_em,
        "origem": "manual",
    }

    async with db.pool.acquire() as conn:
        gravacao_id = await conn.fetchval(
            """
            INSERT INTO plaud_gravacoes (profissional_id, transcricao, resumo, titulo, gravado_em, payload_bruto)
            VALUES ($1, $2, $3, $4, $5, $6::jsonb)
            RETURNING id
            """,
            profissional_id, body.transcricao, body.resumo, body.titulo,
            gravado_em_dt, json.dumps(payload_bruto),
        )
    return {"status": "criado", "gravacao_id": gravacao_id}


@app.get("/plaud/gravacoes-disponiveis")
async def listar_gravacoes_disponiveis(profissional_id: int = Depends(auth.get_current_profissional_id)):
    return await plaud.listar_disponiveis(profissional_id)


@app.get("/plaud/gravacoes")
async def listar_todas_gravacoes_plaud(profissional_id: int = Depends(auth.get_current_profissional_id)):
    return await plaud.listar_todas(profissional_id)


@app.get("/plaud/gravacoes/{gravacao_id}")
async def obter_gravacao_plaud(
    gravacao_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    gravacao = await plaud.obter_gravacao(profissional_id, gravacao_id)
    if gravacao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gravação não encontrada")
    return gravacao


@app.delete("/plaud/gravacoes/{gravacao_id}")
async def excluir_gravacao_plaud(
    gravacao_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    excluida = await plaud.excluir_gravacao(profissional_id, gravacao_id)
    if not excluida:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gravação não encontrada")
    return {"status": "excluida"}


class AtualizarTituloGravacaoBody(BaseModel):
    titulo: str


@app.patch("/plaud/gravacoes/{gravacao_id}/titulo")
async def atualizar_titulo_gravacao_plaud(
    gravacao_id: int,
    body: AtualizarTituloGravacaoBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    atualizado = await plaud.atualizar_titulo(profissional_id, gravacao_id, body.titulo)
    if not atualizado:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gravação não encontrada")
    return {"status": "atualizado"}


class VincularGravacaoBody(BaseModel):
    sessao_id: int


class VincularManualBody(BaseModel):
    paciente_id: int


@app.patch("/plaud/gravacoes/{gravacao_id}/vincular")
async def vincular_gravacao_plaud(
    gravacao_id: int,
    body: VincularGravacaoBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    gravacao = await plaud.vincular_a_sessao(profissional_id, gravacao_id, body.sessao_id)
    if gravacao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gravação não encontrada")
    return {"status": "vinculada"}


@app.post("/plaud/gravacoes/{gravacao_id}/identificar-paciente-manual")
async def identificar_paciente_manual_plaud(
    gravacao_id: int,
    body: VincularManualBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    """Retorna o mesmo formato de /extrair-paciente, mas com paciente já escolhido pelo usuário."""
    async with db.pool.acquire() as conn:
        gravacao = await conn.fetchrow(
            "SELECT id, gravado_em, recebido_em FROM plaud_gravacoes WHERE id = $1 AND profissional_id = $2",
            gravacao_id, profissional_id,
        )
        if gravacao is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gravação não encontrada")
        paciente = await conn.fetchrow(
            "SELECT id, nome, data_nascimento FROM pacientes WHERE id = $1 AND profissional_id = $2",
            body.paciente_id, profissional_id,
        )
        if paciente is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")
    referencia = gravacao["gravado_em"] or gravacao["recebido_em"]
    sessao = await plaud.buscar_sessao_para_vincular(profissional_id, body.paciente_id, referencia)
    return {
        "paciente_id": paciente["id"],
        "paciente_nome": paciente["nome"],
        "sessao_id": sessao["id"] if sessao else None,
        "sessao_data_hora": sessao["data_hora"].isoformat() if sessao else None,
        "nome": paciente["nome"],
        "data_nascimento": paciente["data_nascimento"].isoformat() if paciente["data_nascimento"] else None,
    }


@app.post("/plaud/gravacoes/{gravacao_id}/texto-curto")
async def gerar_texto_curto_plaud(
    gravacao_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    if not settings.anthropic_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="IA ainda não está configurada (falta a chave da API da Anthropic).",
        )
    gravacao = await plaud.obter_gravacao(profissional_id, gravacao_id)
    if gravacao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gravação não encontrada")
    if not gravacao["transcricao"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Essa gravação ainda não tem transcrição"
        )
    try:
        texto_curto = await ia.gerar_texto_curto(gravacao["transcricao"])
    except anthropic.APIError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Não foi possível gerar o texto agora, tenta de novo",
        )
    await plaud.salvar_texto_curto(profissional_id, gravacao_id, texto_curto)
    return {"texto_curto": texto_curto}


@app.post("/plaud/gravacoes/{gravacao_id}/extrair-paciente")
async def extrair_dados_paciente_plaud(
    gravacao_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    if not settings.anthropic_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="IA ainda não está configurada (falta a chave da API da Anthropic).",
        )
    gravacao = await plaud.obter_gravacao(profissional_id, gravacao_id)
    if gravacao is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gravação não encontrada")
    if not gravacao["transcricao"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Essa gravação ainda não tem transcrição"
        )

    async with db.pool.acquire() as conn:
        pacientes_rows = await conn.fetch(
            "SELECT id, nome FROM pacientes WHERE profissional_id = $1 AND status = 'ativo'",
            profissional_id,
        )
    pacientes = [dict(r) for r in pacientes_rows]

    try:
        dados = await ia.extrair_dados_paciente(gravacao["transcricao"], pacientes)
    except anthropic.APIError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Não foi possível analisar agora, tenta de novo",
        )

    if dados["paciente_id"] is None:
        return {"paciente_id": None, "paciente_nome": None, "sessao_id": None,
                "sessao_data_hora": None, "nome": dados["nome"], "data_nascimento": dados["data_nascimento"]}

    paciente_nome = next((p["nome"] for p in pacientes if p["id"] == dados["paciente_id"]), None)
    referencia = gravacao["gravado_em"] or gravacao["recebido_em"]
    sessao = await plaud.buscar_sessao_para_vincular(profissional_id, dados["paciente_id"], referencia)
    return {
        "paciente_id": dados["paciente_id"],
        "paciente_nome": paciente_nome,
        "sessao_id": sessao["id"] if sessao else None,
        "sessao_data_hora": sessao["data_hora"] if sessao else None,
        "nome": None,
        "data_nascimento": None,
    }


@app.get("/sessoes/dias")
async def listar_dias_com_sessao(
    inicio: date,
    fim: date,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    """Datas (sem hora) que têm pelo menos uma sessão não-cancelada nesse período —
    usado pra marcar no calendário quais dias têm agenda, sem precisar trazer os
    detalhes de cada sessão."""
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT DISTINCT s.data_hora::date AS dia
            FROM sessoes s
            WHERE s.profissional_id = $1
              AND s.data_hora::date BETWEEN $2::date AND $3::date
              AND s.status NOT IN ('cancelada', 'reservado')
            ORDER BY dia
            """,
            profissional_id, inicio, fim,
        )
    return [row["dia"].isoformat() for row in rows]


@app.get("/bloqueios")
async def listar_bloqueios(
    inicio: date,
    fim: date,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, local_id, data_inicio, data_fim, motivo, google_event_id, provavel_paciente_nome
            FROM bloqueios_horario
            WHERE profissional_id = $1
              AND data_inicio::date <= $3 AND data_fim::date >= $2
            ORDER BY data_inicio
            """,
            profissional_id, inicio, fim,
        )
    return [dict(row) for row in rows]


class BloqueioBody(BaseModel):
    data_inicio: datetime
    data_fim: datetime
    motivo: str | None = None
    local_id: int | None = None


@app.post("/bloqueios", status_code=status.HTTP_201_CREATED)
async def criar_bloqueio(
    body: BloqueioBody, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    if body.data_inicio >= body.data_fim:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="data_inicio deve ser antes de data_fim")

    async with db.pool.acquire() as conn:
        if body.local_id is not None:
            local = await conn.fetchval(
                "SELECT id FROM locais WHERE id = $1 AND profissional_id = $2", body.local_id, profissional_id
            )
            if local is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Local não encontrado")

        row = await conn.fetchrow(
            """
            INSERT INTO bloqueios_horario (profissional_id, local_id, data_inicio, data_fim, motivo)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, local_id, data_inicio, data_fim, motivo, google_event_id
            """,
            profissional_id, body.local_id, body.data_inicio, body.data_fim, body.motivo,
        )
    return dict(row)


@app.delete("/bloqueios/{bloqueio_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remover_bloqueio(
    bloqueio_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        resultado = await conn.execute(
            "DELETE FROM bloqueios_horario WHERE id = $1 AND profissional_id = $2",
            bloqueio_id, profissional_id,
        )
    if resultado == "DELETE 0":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bloqueio não encontrado")


class SessaoBody(BaseModel):
    paciente_id: int
    local_id: int
    data_hora: datetime
    duracao_minutos: int = 50
    modalidade: str = "presencial"
    observacoes: str | None = None


class SessaoUpdateBody(BaseModel):
    paciente_id: int | None = None
    local_id: int | None = None
    data_hora: datetime | None = None
    duracao_minutos: int | None = None
    modalidade: str | None = None
    observacoes: str | None = None
    status: str | None = None
    notificar: bool = True


def _gerar_link_teleconsulta() -> str:
    return f"https://meet.jit.si/consulta-{secrets.token_urlsafe(9)}"


async def _validar_paciente_e_local(conn, profissional_id: int, paciente_id: int, local_id: int):
    paciente = await conn.fetchval(
        "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2", paciente_id, profissional_id
    )
    if paciente is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")
    local = await conn.fetchval(
        "SELECT id FROM locais WHERE id = $1 AND profissional_id = $2", local_id, profissional_id
    )
    if local is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Local não encontrado")


async def _buscar_info_notificacao(conn, profissional_id: int, paciente_id: int, local_id: int):
    paciente = await conn.fetchrow(
        "SELECT nome, email, telefone, tipo_procedimento, data_nascimento FROM pacientes WHERE id = $1",
        paciente_id,
    )
    local = await conn.fetchrow("SELECT nome FROM locais WHERE id = $1", local_id)
    profissional = await conn.fetchrow(
        "SELECT nome, whatsapp_instance FROM profissionais WHERE id = $1", profissional_id
    )
    return paciente, local, profissional


@app.post("/sessoes", status_code=status.HTTP_201_CREATED)
async def criar_sessao(body: SessaoBody, profissional_id: int = Depends(auth.get_current_profissional_id)):
    if body.modalidade not in ("presencial", "teleconsulta"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="modalidade inválida")

    link_teleconsulta = _gerar_link_teleconsulta() if body.modalidade == "teleconsulta" else None

    async with db.pool.acquire() as conn:
        await _validar_paciente_e_local(conn, profissional_id, body.paciente_id, body.local_id)
        try:
            row = await conn.fetchrow(
                """
                INSERT INTO sessoes (profissional_id, paciente_id, local_id, data_hora, duracao_minutos, modalidade, observacoes, link_teleconsulta)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                RETURNING id, data_hora, data_hora_fim, duracao_minutos, modalidade, status, observacoes, link_teleconsulta
                """,
                profissional_id, body.paciente_id, body.local_id, body.data_hora,
                body.duracao_minutos, body.modalidade, body.observacoes, link_teleconsulta,
            )
        except asyncpg.exceptions.ExclusionViolationError:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Já existe uma sessão nesse horário para esse local",
            )

        paciente, local, profissional = await _buscar_info_notificacao(
            conn, profissional_id, body.paciente_id, body.local_id
        )

    await notificacoes.enviar_email_sessao(
        tipo="confirmacao",
        paciente_email=paciente["email"],
        paciente_nome=paciente["nome"],
        profissional_nome=profissional["nome"],
        data_hora=row["data_hora"],
        duracao_minutos=row["duracao_minutos"],
        local_nome=local["nome"],
        modalidade=row["modalidade"],
        link_teleconsulta=row["link_teleconsulta"],
    )

    await anamnese.enviar_anamnese(
        paciente_id=body.paciente_id,
        paciente_email=paciente["email"],
        paciente_telefone=paciente["telefone"],
        paciente_nome=paciente["nome"],
        tipo_procedimento=paciente["tipo_procedimento"],
        data_nascimento=paciente["data_nascimento"],
        whatsapp_instance=profissional["whatsapp_instance"],
    )

    google_event_id = await google_calendar.sincronizar_sessao_para_google(
        profissional_id, row["id"], paciente["nome"], local["nome"],
        row["data_hora"], row["data_hora_fim"], row["observacoes"], None,
    )
    if google_event_id:
        async with db.pool.acquire() as conn:
            await conn.execute(
                "UPDATE sessoes SET google_event_id = $1 WHERE id = $2", google_event_id, row["id"]
            )

    return dict(row)


@app.post("/sessoes/{sessao_id}/lembrete-anti-falta")
async def enviar_lembrete_anti_falta(
    sessao_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    """Envia um lembrete interativo de confirmação de presença (anti-falta) via WhatsApp."""
    async with db.pool.acquire() as conn:
        info = await conn.fetchrow(
            """
            SELECT s.data_hora, s.modalidade, p.nome AS paciente_nome, p.telefone, l.nome AS local_nome,
                   pr.nome AS profissional_nome, pr.whatsapp_instance
            FROM sessoes s
            JOIN pacientes p ON p.id = s.paciente_id
            JOIN locais l ON l.id = s.local_id
            JOIN profissionais pr ON pr.id = s.profissional_id
            WHERE s.id = $1 AND s.profissional_id = $2
            """,
            sessao_id, profissional_id,
        )
    if info is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada")
    if not info["whatsapp_instance"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="WhatsApp do bot não está conectado"
        )
    if not info["telefone"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Paciente não possui telefone cadastrado"
        )

    primeiro_nome = info["paciente_nome"].split(" ")[0]
    dt_brasilia = info["data_hora"].astimezone(BRASILIA)
    data_formatada = dt_brasilia.strftime("%d/%m")
    hora_formatada = dt_brasilia.strftime("%H:%M")
    modalidade_info = "online" if info["modalidade"] == "teleconsulta" else f"no consultório ({info['local_nome']})"

    texto = (
        f"Olá, {primeiro_nome}! Passando para lembrar da sua sessão de psicologia com {info['profissional_nome']} "
        f"marcada para dia {data_formatada} às {hora_formatada} ({modalidade_info}).\n\n"
        f"Por favor, confirme se você comparecerá:\n"
        f"1 - Sim, confirmo minha presença\n"
        f"2 - Preciso remarcar para outro dia"
    )

    try:
        await evolution.enviar_mensagem_proativa(info["whatsapp_instance"], info["telefone"], texto)
    except Exception:
        logger.exception("Falha ao enviar lembrete anti-falta (sessao_id=%s)", sessao_id)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Não foi possível enviar o WhatsApp agora")

    async with db.pool.acquire() as conn:
        await conn.execute("UPDATE sessoes SET lembrete_enviado = true WHERE id = $1", sessao_id)

    return {"status": "enviado"}


@app.post("/sessoes/{sessao_id}/confirmar-por-whatsapp")
async def confirmar_sessao_por_whatsapp(
    sessao_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    """Manda uma mensagem de confirmação por WhatsApp pro paciente — pensado pro caso da
    profissional ter marcado a consulta por telefone e querer registrar o agendamento também
    por lá, no mesmo padrão que o bot usa quando agenda pelo chat."""
    async with db.pool.acquire() as conn:
        info = await conn.fetchrow(
            """
            SELECT s.data_hora, p.nome AS paciente_nome, p.telefone, l.nome AS local_nome,
                   pr.nome AS profissional_nome, pr.nome_secretaria, pr.valor_consulta, pr.whatsapp_instance
            FROM sessoes s
            JOIN pacientes p ON p.id = s.paciente_id
            JOIN locais l ON l.id = s.local_id
            JOIN profissionais pr ON pr.id = s.profissional_id
            WHERE s.id = $1 AND s.profissional_id = $2
            """,
            sessao_id, profissional_id,
        )
    if info is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada")
    if not info["whatsapp_instance"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="WhatsApp do bot não está conectado"
        )

    quem_fala = f"aqui é {info['nome_secretaria']}, secretária" if info["nome_secretaria"] else "aqui é a secretária"
    data_formatada = info["data_hora"].astimezone(BRASILIA).strftime("%d/%m/%Y às %H:%M")
    valor_frase = f" O valor da consulta é R$ {info['valor_consulta']:.2f}." if info["valor_consulta"] is not None else ""

    texto = (
        f"Oi, {info['paciente_nome']}, {quem_fala} de {info['profissional_nome']}. Acabamos de nos "
        "falar por telefone e estou enviando essa mensagem apenas para registrar o agendamento da "
        f"consulta por aqui também. Ficou marcado dia {data_formatada}, em {info['local_nome']}. "
        f"Bloqueei o horário na agenda para você.{valor_frase} Caso tenha algum imprevisto, peço que "
        "nos avise com 48 horas de antecedência, ok?"
    )

    try:
        await evolution.enviar_mensagem_proativa(info["whatsapp_instance"], info["telefone"], texto)
    except Exception:
        logger.exception("Falha ao enviar confirmação por WhatsApp (sessao_id=%s)", sessao_id)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Não foi possível enviar agora, tenta de novo")

    return {"status": "enviado"}


@app.patch("/sessoes/{sessao_id}")
async def editar_sessao(
    sessao_id: int,
    body: SessaoUpdateBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    if body.modalidade is not None and body.modalidade not in ("presencial", "teleconsulta"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="modalidade inválida")
    if body.status is not None and body.status not in (
        "confirmada", "cancelada", "concluida", "nao_compareceu",
    ):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="status inválido")

    async with db.pool.acquire() as conn:
        atual = await conn.fetchrow(
            "SELECT paciente_id, local_id, google_event_id, modalidade, link_teleconsulta, status FROM sessoes WHERE id = $1 AND profissional_id = $2",
            sessao_id, profissional_id,
        )
        if atual is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada")

        if body.paciente_id is not None or body.local_id is not None:
            await _validar_paciente_e_local(
                conn,
                profissional_id,
                body.paciente_id or atual["paciente_id"],
                body.local_id or atual["local_id"],
            )

        nova_modalidade = body.modalidade or atual["modalidade"]
        novo_link_teleconsulta = None
        if nova_modalidade == "teleconsulta" and not atual["link_teleconsulta"]:
            novo_link_teleconsulta = _gerar_link_teleconsulta()

        try:
            row = await conn.fetchrow(
                """
                UPDATE sessoes SET
                    paciente_id = COALESCE($1, paciente_id),
                    local_id = COALESCE($2, local_id),
                    data_hora = COALESCE($3, data_hora),
                    duracao_minutos = COALESCE($4, duracao_minutos),
                    modalidade = COALESCE($5, modalidade),
                    observacoes = COALESCE($6, observacoes),
                    status = COALESCE($7, status),
                    link_teleconsulta = COALESCE($10, link_teleconsulta)
                WHERE id = $8 AND profissional_id = $9
                RETURNING id, data_hora, data_hora_fim, duracao_minutos, modalidade, status, observacoes, link_teleconsulta
                """,
                body.paciente_id, body.local_id, body.data_hora, body.duracao_minutos,
                body.modalidade, body.observacoes, body.status, sessao_id, profissional_id,
                novo_link_teleconsulta,
            )
        except asyncpg.exceptions.ExclusionViolationError:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Já existe uma sessão nesse horário para esse local",
            )

        tipo_notificacao = None
        if body.notificar:
            if body.status == "cancelada":
                tipo_notificacao = "cancelamento"
            elif body.data_hora is not None:
                tipo_notificacao = "reagendamento"

        paciente = local = profissional = None
        if row is not None:
            paciente, local, profissional = await _buscar_info_notificacao(
                conn,
                profissional_id,
                body.paciente_id or atual["paciente_id"],
                body.local_id or atual["local_id"],
            )

    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada")

    if body.status == "cancelada" and atual["status"] != "cancelada":
        await reservas.checar_lista_espera(
            profissional_id, body.local_id or atual["local_id"], row["data_hora"], row["duracao_minutos"]
        )

    if tipo_notificacao:
        await notificacoes.enviar_email_sessao(
            tipo=tipo_notificacao,
            paciente_email=paciente["email"],
            paciente_nome=paciente["nome"],
            profissional_nome=profissional["nome"],
            data_hora=row["data_hora"],
            duracao_minutos=row["duracao_minutos"],
            local_nome=local["nome"],
            modalidade=row["modalidade"],
            link_teleconsulta=row["link_teleconsulta"],
        )

    if row["status"] == "cancelada":
        if atual["google_event_id"]:
            await google_calendar.remover_evento_google(profissional_id, atual["google_event_id"])
    else:
        novo_event_id = await google_calendar.sincronizar_sessao_para_google(
            profissional_id, row["id"], paciente["nome"], local["nome"],
            row["data_hora"], row["data_hora_fim"], row["observacoes"], atual["google_event_id"],
        )
        if novo_event_id and novo_event_id != atual["google_event_id"]:
            async with db.pool.acquire() as conn:
                await conn.execute(
                    "UPDATE sessoes SET google_event_id = $1 WHERE id = $2", novo_event_id, row["id"]
                )

    return dict(row)


@app.get("/dashboard/stats")
async def dashboard_stats(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        consultas_hoje = await conn.fetchval(
            """
            SELECT count(*) FROM sessoes
            WHERE profissional_id = $1 AND data_hora::date = CURRENT_DATE AND status NOT IN ('cancelada', 'reservado')
            """,
            profissional_id,
        )
        pacientes_ativos = await conn.fetchval(
            "SELECT count(*) FROM pacientes WHERE profissional_id = $1 AND status = 'ativo'",
            profissional_id,
        )
        novos_pacientes_30d = await conn.fetchval(
            """
            SELECT count(*) FROM pacientes
            WHERE profissional_id = $1 AND criado_em >= now() - interval '30 days'
            """,
            profissional_id,
        )
        sessoes_mes = await conn.fetchval(
            """
            SELECT count(*) FROM sessoes
            WHERE profissional_id = $1
                AND status NOT IN ('cancelada', 'reservado')
                AND date_trunc('month', data_hora AT TIME ZONE 'America/Sao_Paulo')
                    = date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo')
            """,
            profissional_id,
        )
    return {
        "consultas_hoje": consultas_hoje,
        "pacientes_ativos": pacientes_ativos,
        "novos_pacientes_30d": novos_pacientes_30d,
        "sessoes_mes": sessoes_mes,
    }


PERIODOS_VALIDOS = (1, 7, 30, 90)


@app.get("/dashboard/analytics")
async def dashboard_analytics(
    dias: int = 30, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    if dias not in PERIODOS_VALIDOS:
        dias = 30

    async with db.pool.acquire() as conn:
        cutoff = await conn.fetchval(
            """
            SELECT CASE WHEN $1 = 1
                THEN date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'
                ELSE now() - make_interval(days => $1)
            END
            """,
            dias,
        )

        por_dia_semana = await conn.fetch(
            """
            SELECT dia.dia_semana, COALESCE(count(s.id), 0) AS total
            FROM generate_series(0, 6) AS dia(dia_semana)
            LEFT JOIN sessoes s
                ON EXTRACT(DOW FROM s.data_hora AT TIME ZONE 'America/Sao_Paulo') = dia.dia_semana
                AND s.profissional_id = $1
                AND s.status NOT IN ('cancelada', 'reservado')
                AND s.data_hora >= $2
            GROUP BY dia.dia_semana
            ORDER BY dia.dia_semana
            """,
            profissional_id,
            cutoff,
        )
        por_modalidade = await conn.fetch(
            """
            SELECT modalidade, count(*) AS total FROM sessoes
            WHERE profissional_id = $1 AND status NOT IN ('cancelada', 'reservado') AND data_hora >= $2
            GROUP BY modalidade
            """,
            profissional_id,
            cutoff,
        )
        por_status = await conn.fetch(
            """
            SELECT status, count(*) AS total FROM sessoes
            WHERE profissional_id = $1 AND data_hora >= $2
            GROUP BY status
            """,
            profissional_id,
            cutoff,
        )
        novos_pacientes = await conn.fetch(
            """
            SELECT semana.inicio::date AS semana_inicio, COALESCE(count(p.id), 0) AS total
            FROM generate_series(
                date_trunc('week', $2 AT TIME ZONE 'America/Sao_Paulo'),
                date_trunc('week', now() AT TIME ZONE 'America/Sao_Paulo'),
                interval '1 week'
            ) AS semana(inicio)
            LEFT JOIN pacientes p
                ON date_trunc('week', p.criado_em AT TIME ZONE 'America/Sao_Paulo') = semana.inicio
                AND p.profissional_id = $1
            GROUP BY semana.inicio
            ORDER BY semana.inicio
            """,
            profissional_id,
            cutoff,
        )

    modalidade_counts = {"presencial": 0, "teleconsulta": 0}
    for r in por_modalidade:
        modalidade_counts[r["modalidade"]] = r["total"]

    status_counts = {"confirmada": 0, "concluida": 0, "cancelada": 0}
    for r in por_status:
        status_counts[r["status"]] = r["total"]

    return {
        "sessoes_por_dia_semana": [
            {"dia_semana": r["dia_semana"], "total": r["total"]} for r in por_dia_semana
        ],
        "sessoes_por_modalidade": modalidade_counts,
        "sessoes_por_status": status_counts,
        "novos_pacientes_por_semana": [
            {"semana_inicio": r["semana_inicio"].isoformat(), "total": r["total"]}
            for r in novos_pacientes
        ],
        "periodo_dias": dias,
    }


LABELS_PROCEDIMENTO = {
    "consulta_psicologica": "Consulta psicológica",
    "avaliacao_neuropsicologica": "Avaliação neuropsicológica (5 sessões)",
    "plano_neurodesenvolvimento": "Plano de acompanhamento - transtornos do neurodesenvolvimento (4 sessões)",
    "plano_casal": "Plano de acompanhamento para casal (6 sessões individuais)",
    "plano_terapeutico": "Plano de acompanhamento terapêutico (8 sessões)",
    "neuromodulacao": "Neuromodulação",
    "terapia": "Terapia",  # legado
}


class AnamneseRespostaBody(BaseModel):
    respostas: dict


@app.get("/anamnese/{token}")
async def obter_anamnese_publica(token: str):
    async with db.pool.acquire() as conn:
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_anamnese($1)", token)
        if pid is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Link inválido")
        db.profissional_atual.set(pid)
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))
        linha = await conn.fetchrow(
            """
            SELECT ar.tipo_formulario, ar.respondido_em, p.nome AS paciente_nome
            FROM anamnese_respostas ar
            JOIN pacientes p ON p.id = ar.paciente_id
            WHERE ar.token = $1
            """,
            token,
        )
    if linha is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Link inválido")
    return {
        "paciente_nome": linha["paciente_nome"],
        "tipo_formulario": linha["tipo_formulario"],
        "respondido": linha["respondido_em"] is not None,
    }


@app.post("/anamnese/{token}")
async def responder_anamnese_publica(token: str, body: AnamneseRespostaBody):
    async with db.pool.acquire() as conn:
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_anamnese($1)", token)
        if pid is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Link inválido")
        db.profissional_atual.set(pid)
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))
        atual = await conn.fetchrow(
            "SELECT respondido_em FROM anamnese_respostas WHERE token = $1", token
        )
        if atual is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Link inválido")
        if atual["respondido_em"] is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Esse formulário já foi respondido"
            )

        await conn.execute(
            "UPDATE anamnese_respostas SET respostas = $1::jsonb, respondido_em = now() WHERE token = $2",
            json.dumps(body.respostas), token,
        )
    return {"ok": True}


@app.post("/plaud/webhook/{token}")
async def receber_webhook_plaud(token: str, request: Request):
    async with db.pool.acquire() as conn:
        profissional_id = await conn.fetchval("SELECT fn_profissional_id_por_plaud_token($1)", token)
        if profissional_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Token inválido")
        db.profissional_atual.set(profissional_id)

    payload = await request.json()
    gravacao_id = await plaud.processar_webhook(profissional_id, payload)
    return {"status": "recebido", "gravacao_id": gravacao_id}


class ChatMensagem(BaseModel):
    role: str
    content: str


class AssistenteChatBody(BaseModel):
    mensagem: str
    paciente_id: int | None = None
    historico: list[ChatMensagem] = []


@app.post("/assistente/chat")
async def assistente_chat(
    body: AssistenteChatBody, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    system_prompt = (
        "Você é um assistente de apoio para uma psicóloga que usa um sistema de gestão de "
        "pacientes. Responda em português, de forma breve e profissional."
    )

    if body.paciente_id is not None:
        async with db.pool.acquire() as conn:
            paciente = await conn.fetchrow(
                """
                SELECT nome, tipo_atendimento, tipo_procedimento, status
                FROM pacientes WHERE id = $1 AND profissional_id = $2
                """,
                body.paciente_id, profissional_id,
            )
            if paciente is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")

            sessoes = await conn.fetch(
                """
                SELECT s.data_hora, s.status, s.modalidade, s.observacoes, l.nome AS local_nome
                FROM sessoes s
                JOIN locais l ON l.id = s.local_id
                WHERE s.paciente_id = $1 AND s.profissional_id = $2
                ORDER BY s.data_hora DESC
                LIMIT 10
                """,
                body.paciente_id, profissional_id,
            )

        procedimento_label = LABELS_PROCEDIMENTO.get(paciente["tipo_procedimento"], "não definido")
        contexto_sessoes = "\n".join(
            f"- {s['data_hora'].strftime('%d/%m/%Y %H:%M')} ({s['status']}, {s['modalidade']} em "
            f"{s['local_nome']})" + (f": {s['observacoes']}" if s["observacoes"] else "")
            for s in sessoes
        ) or "Nenhuma sessão registrada ainda."

        system_prompt += (
            f"\n\nVocê está conversando sobre o paciente {paciente['nome']}. "
            f"Tipo de atendimento: {paciente['tipo_atendimento']}. "
            f"Tipo de procedimento: {procedimento_label}. "
            f"Status: {paciente['status']}.\n"
            f"Histórico de sessões (mais recentes primeiro):\n{contexto_sessoes}"
        )

    if not settings.gemini_api_key:
        return {
            "resposta": (
                "Assistente de IA ainda não está configurado (falta a chave da API do Gemini). "
                "Assim que a chave for adicionada, esta tela passa a responder de verdade."
            )
        }

    papel = {"user": "user", "assistant": "model"}
    client = genai.Client(api_key=settings.gemini_api_key)
    contents = [
        genai_types.Content(role=papel.get(m.role, "user"), parts=[genai_types.Part.from_text(text=m.content)])
        for m in body.historico
    ]
    contents.append(genai_types.Content(role="user", parts=[genai_types.Part.from_text(text=body.mensagem)]))

    resposta = await client.aio.models.generate_content(
        model="gemini-flash-latest",
        contents=contents,
        config=genai_types.GenerateContentConfig(system_instruction=system_prompt),
    )
    return {"resposta": resposta.text or ""}


class BotSimularBody(BaseModel):
    telefone_paciente: str
    mensagem: str
    historico: list[ChatMensagem] = []


@app.post("/bot/simular")
async def bot_simular(
    body: BotSimularBody, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    historico = [{"role": m.role, "content": m.content} for m in body.historico]
    resultado = await bot.processar_mensagem(
        profissional_id, body.telefone_paciente, body.mensagem, historico
    )
    return resultado


HISTORICO_MAX_MENSAGENS = evolution.HISTORICO_MAX_MENSAGENS

# Lock por paciente: garante que duas mensagens do mesmo telefone nunca sejam
# processadas em paralelo (a Evolution API às vezes dispara webhooks quase
# simultâneos) — sem isso, duas requisições concorrentes podem ler o mesmo
# histórico e uma sobrescrever o turno da outra ao salvar.
_locks_conversa: dict[str, asyncio.Lock] = {}


def _lock_da_conversa(profissional_id: int, telefone_paciente: str) -> asyncio.Lock:
    chave = f"{profissional_id}:{telefone_paciente}"
    if chave not in _locks_conversa:
        _locks_conversa[chave] = asyncio.Lock()
    return _locks_conversa[chave]


# Teto de mensagens por número: um paciente real nunca manda isso, mas uma conta automática (ou
# um loop) manda, e cada mensagem respondida é uma chamada paga à IA.
LIMITE_MENSAGENS_POR_JANELA = 30
JANELA_LIMITE_SEGUNDOS = 600
_mensagens_recentes: dict[str, deque] = {}


def _excedeu_limite_de_mensagens(telefone: str) -> bool:
    agora = monotonic()
    fila = _mensagens_recentes.setdefault(telefone, deque())
    while fila and agora - fila[0] > JANELA_LIMITE_SEGUNDOS:
        fila.popleft()
    if len(fila) >= LIMITE_MENSAGENS_POR_JANELA:
        return True
    fila.append(agora)
    return False


def _extrair_mensagem_whatsapp(
    payload: dict,
) -> tuple[str | None, str | None, bool, str | None, str | None]:
    """Extrai (remoteJid, texto, from_me, message_id, push_name) de um webhook da Evolution API.

    O formato exato de aninhamento varia entre versões da Evolution API — tenta as
    duas variações documentadas antes de desistir.
    """
    dados = payload.get("data") or {}
    push_name = dados.get("pushName")

    # variação A: data.key / data.message.conversation
    chave = dados.get("key")
    mensagem_obj = dados.get("message")

    # variação B: data.message.key / data.message.message.conversation
    if chave is None and isinstance(mensagem_obj, dict):
        chave = mensagem_obj.get("key")
        mensagem_obj = mensagem_obj.get("message")

    if not isinstance(chave, dict) or not isinstance(mensagem_obj, dict):
        return None, None, False, None, push_name

    # Se for mensagem de grupo identificada pela chave, ignora de imediato
    if bool(chave.get("participant")) or dados.get("isGroup") is True:
        return None, None, False, None, push_name

    remote_jid = chave.get("remoteJid")
    from_me = bool(chave.get("fromMe"))
    message_id = chave.get("id")
    texto = (
        mensagem_obj.get("conversation")
        or (mensagem_obj.get("extendedTextMessage") or {}).get("text")
    )
    return remote_jid, texto, from_me, message_id, push_name


@app.post("/webhook/whatsapp")
async def webhook_whatsapp(request: Request):
    if not settings.bot_habilitado:
        raise HTTPException(status_code=404, detail="Não encontrado")
    payload = await request.json()

    if payload.get("event") not in ("messages.upsert", "MESSAGES_UPSERT"):
        return {"status": "ignorado"}

    instance = payload.get("instance")
    remote_jid, texto, from_me, message_id, push_name = _extrair_mensagem_whatsapp(payload)
    # trunca pro limite da coluna (VARCHAR(100)) e trata string vazia como "sem nome"
    push_name = (push_name or "").strip()[:100] or None

    if not instance or from_me or not remote_jid or not texto:
        return {"status": "ignorado"}

    # Grupos, listas de transmissão, status e canais não são pacientes.
    # No WhatsApp, TODA mensagem individual válida termina com @s.whatsapp.net (ou @c.us).
    dados = payload.get("data") or {}
    chave = dados.get("key") or {}
    if (
        dados.get("isGroup") is True
        or bool(chave.get("participant"))
        or bool(dados.get("participant"))
        or not (remote_jid.endswith("@s.whatsapp.net") or remote_jid.endswith("@c.us"))
    ):
        return {"status": "ignorado_nao_individual"}

    telefone_paciente = remote_jid.split("@")[0]

    if message_id:
        async with db.pool.acquire() as conn:
            inserida = await conn.fetchval(
                """
                INSERT INTO whatsapp_mensagens_processadas (message_id)
                VALUES ($1)
                ON CONFLICT (message_id) DO NOTHING
                RETURNING message_id
                """,
                message_id,
            )
        if inserida is None:
            # a Evolution API às vezes reenvia o mesmo evento de webhook — sem isso,
            # o bot respondia a mesma mensagem mais de uma vez (visto em produção)
            logger.info("Mensagem duplicada ignorada: %s", message_id)
            return {"status": "duplicado"}

    if settings.bot_telefones_permitidos:
        permitidos = {t.strip() for t in settings.bot_telefones_permitidos.split(",") if t.strip()}
        if telefone_paciente not in permitidos:
            logger.info("Mensagem ignorada (modo teste, número fora da lista): %s", telefone_paciente)
            return {"status": "ignorado_modo_teste"}

    if _excedeu_limite_de_mensagens(telefone_paciente):
        logger.warning("Mensagem ignorada (limite de mensagens por número excedido): %s", telefone_paciente)
        return {"status": "ignorado_limite"}

    async with db.pool.acquire() as conn:
        profissional_id = await conn.fetchval(
            "SELECT id FROM profissionais WHERE whatsapp_instance = $1", instance
        )
    if profissional_id is None:
        logger.warning("Webhook recebido para instância desconhecida: %s", instance)
        return {"status": "instancia_desconhecida"}

    # Trava por paciente: se duas mensagens do mesmo telefone chegarem quase juntas
    # (a Evolution API às vezes dispara webhooks assim), processa uma de cada vez —
    # senão as duas leriam o mesmo histórico e uma sobrescreveria o turno da outra.
    async with _lock_da_conversa(profissional_id, telefone_paciente):
        async with db.pool.acquire() as conn:
            linha = await conn.fetchrow(
                "SELECT historico FROM bot_conversas WHERE profissional_id = $1 AND telefone_paciente = $2",
                profissional_id, telefone_paciente,
            )
            historico = json.loads(linha["historico"]) if linha else []

        try:
            resultado = await bot.processar_mensagem(profissional_id, telefone_paciente, texto, historico)
        except Exception:
            logger.exception("Erro processando mensagem do bot (telefone=%s)", telefone_paciente)
            return {"status": "erro"}

        resposta = resultado.get("resposta") or ""
        novo_historico = (
            historico + [{"role": "user", "content": texto}, {"role": "assistant", "content": resposta}]
        )[-HISTORICO_MAX_MENSAGENS:]

        async with db.pool.acquire() as conn:
            await conn.execute(
                """
                INSERT INTO bot_conversas (profissional_id, telefone_paciente, nome_whatsapp, historico, atualizado_em)
                VALUES ($1, $2, $3, $4::jsonb, now())
                ON CONFLICT (profissional_id, telefone_paciente)
                DO UPDATE SET
                    historico = $4::jsonb,
                    nome_whatsapp = COALESCE($3, bot_conversas.nome_whatsapp),
                    atualizado_em = now(),
                    nudge_enviado = false
                """,
                profissional_id, telefone_paciente, push_name, json.dumps(novo_historico),
            )

    if resposta:
        partes = [p.strip() for p in resposta.split("[NOVA_MENSAGEM]") if p.strip()]
        for i, parte in enumerate(partes):
            try:
                await evolution.enviar_mensagem_texto(instance, telefone_paciente, parte)
                if i < len(partes) - 1:
                    await asyncio.sleep(1.5)
            except Exception:
                logger.exception("Erro enviando resposta via Evolution API (telefone=%s)", telefone_paciente)

    return {"status": "ok"}


@app.get("/google/conectar")
async def google_conectar(profissional_id: int = Depends(auth.get_current_profissional_id)):
    url = google_calendar.montar_url_autorizacao(profissional_id)
    return RedirectResponse(url)


@app.get("/google/callback")
async def google_callback(code: str, state: str):
    profissional_id = int(state)
    tokens = await google_calendar.trocar_code_por_tokens(code)
    await google_calendar.salvar_conexao(profissional_id, tokens)
    return RedirectResponse(f"{settings.frontend_url}/configuracoes?google=conectado")


@app.get("/whatsapp/status")
async def whatsapp_status(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        instance = await conn.fetchval(
            "SELECT whatsapp_instance FROM profissionais WHERE id = $1", profissional_id
        )
    if not instance:
        return {"estado": "sem_instancia", "conectado": False}
    state = await evolution.connection_state(instance)
    return {"estado": state, "conectado": state == "open", "instancia": instance}


@app.get("/whatsapp/qrcode")
async def whatsapp_qrcode(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        instance = await conn.fetchval(
            "SELECT whatsapp_instance FROM profissionais WHERE id = $1", profissional_id
        )
    if not instance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Instância não configurada")
    qr = await evolution.get_qrcode(instance)
    if not qr:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="QR code não disponível agora")
    return {"qrcode": qr}


@app.get("/google/status")
async def google_status(profissional_id: int = Depends(auth.get_current_profissional_id)):
    conectado = await google_calendar.conexao_ativa(profissional_id)
    return {"conectado": conectado}


@app.post("/google/sincronizar")
async def google_sincronizar(profissional_id: int = Depends(auth.get_current_profissional_id)):
    return await google_calendar.puxar_eventos_do_google(profissional_id)


class IcloudConectarBody(BaseModel):
    apple_id: str
    senha_app: str


@app.post("/icloud/conectar")
async def icloud_conectar(
    body: IcloudConectarBody, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    try:
        calendar_url = await icloud_calendar.testar_conexao(body.apple_id, body.senha_app)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não foi possível conectar — confira o Apple ID e a senha de app.",
        )
    await icloud_calendar.salvar_conexao(profissional_id, body.apple_id, body.senha_app, calendar_url)
    return {"status": "conectado"}


@app.get("/icloud/status")
async def icloud_status(profissional_id: int = Depends(auth.get_current_profissional_id)):
    conexao = await icloud_calendar.obter_conexao(profissional_id)
    return {"conectado": conexao is not None}


@app.post("/icloud/sincronizar")
async def icloud_sincronizar(profissional_id: int = Depends(auth.get_current_profissional_id)):
    return await icloud_calendar.puxar_eventos_do_icloud(profissional_id)


@app.delete("/icloud/desconectar")
async def icloud_desconectar(profissional_id: int = Depends(auth.get_current_profissional_id)):
    await icloud_calendar.desconectar(profissional_id)
    return {"status": "desconectado"}


@app.get("/conversas-escalonadas")
async def listar_conversas_escalonadas(
    apenas_pendentes: bool = True,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            f"""
            SELECT c.id, c.telefone_paciente, c.previa_conversa, c.motivo, c.resolvido, c.notificado_em,
                   p.nome AS paciente_nome
            FROM conversas_escalonadas c
            LEFT JOIN pacientes p ON p.id = c.paciente_id
            WHERE c.profissional_id = $1
            {"AND c.resolvido = false" if apenas_pendentes else ""}
            ORDER BY c.notificado_em DESC
            """,
            profissional_id,
        )
    return [dict(row) for row in rows]


@app.patch("/conversas-escalonadas/{conversa_id}")
async def resolver_conversa_escalonada(
    conversa_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            UPDATE conversas_escalonadas SET resolvido = true
            WHERE id = $1 AND profissional_id = $2
            RETURNING id, resolvido
            """,
            conversa_id, profissional_id,
        )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Não encontrado")
    return dict(row)


@app.get("/pacientes/{paciente_id}/laudos")
async def listar_laudos_paciente(
    paciente_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        existe = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2", paciente_id, profissional_id
        )
        if existe is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")
        rows = await conn.fetch(
            "SELECT id, nome, url, tamanho_bytes, criado_em FROM laudos WHERE paciente_id = $1 ORDER BY criado_em DESC",
            paciente_id,
        )
    return [dict(row) for row in rows]


class LaudoBody(BaseModel):
    nome: str
    url: str
    tamanho_bytes: int | None = None


@app.post("/pacientes/{paciente_id}/laudos", status_code=status.HTTP_201_CREATED)
async def criar_laudo(
    paciente_id: int,
    body: LaudoBody,
    profissional_id: int = Depends(auth.get_current_profissional_id),
):
    async with db.pool.acquire() as conn:
        existe = await conn.fetchval(
            "SELECT id FROM pacientes WHERE id = $1 AND profissional_id = $2", paciente_id, profissional_id
        )
        if existe is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paciente não encontrado")
        row = await conn.fetchrow(
            """
            INSERT INTO laudos (profissional_id, paciente_id, nome, url, tamanho_bytes)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, nome, url, tamanho_bytes, criado_em
            """,
            profissional_id, paciente_id, body.nome, body.url, body.tamanho_bytes,
        )
    return dict(row)


@app.delete("/laudos/{laudo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def excluir_laudo(
    laudo_id: int, profissional_id: int = Depends(auth.get_current_profissional_id)
):
    async with db.pool.acquire() as conn:
        resultado = await conn.execute(
            "DELETE FROM laudos WHERE id = $1 AND profissional_id = $2", laudo_id, profissional_id
        )
    if resultado == "DELETE 0":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laudo não encontrado")


@app.get("/contatos-bot")
async def listar_contatos_bot(profissional_id: int = Depends(auth.get_current_profissional_id)):
    async with db.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT bc.telefone_paciente, bc.nome_whatsapp, bc.atualizado_em
            FROM bot_conversas bc
            WHERE bc.profissional_id = $1
              AND NOT EXISTS (
                SELECT 1 FROM pacientes p
                WHERE p.profissional_id = bc.profissional_id AND p.telefone = bc.telefone_paciente
              )
            ORDER BY bc.atualizado_em DESC
            """,
            profissional_id,
        )
    return [dict(row) for row in rows]
