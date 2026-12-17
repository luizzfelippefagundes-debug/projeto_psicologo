"""Módulo de transmissões em massa e felicitações automáticas de aniversário via WhatsApp."""
import asyncio
import logging
import re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app import db, evolution

logger = logging.getLogger(__name__)

BRASILIA = ZoneInfo("America/Sao_Paulo")
INTERVALO_VERIFICACAO = timedelta(minutes=15)


def normalizar_telefone_whatsapp(telefone: str | None) -> str | None:
    if not telefone:
        return None
    digitos = re.sub(r"\D", "", telefone)
    if len(digitos) < 10:
        return None
    if len(digitos) in (10, 11) and not digitos.startswith("55"):
        digitos = f"55{digitos}"
    if len(digitos) < 12 or len(digitos) > 15:
        return None
    return digitos


def extrair_primeiro_nome(nome_completo: str | None) -> str:
    if not nome_completo:
        return "paciente"
    partes = nome_completo.strip().split()
    if not partes:
        return "paciente"
    limpo = re.sub(r"[^\wÀ-ÿ-]", "", partes[0], flags=re.UNICODE)
    return limpo.capitalize() if limpo else "paciente"


def renderizar_mensagem(template: str, paciente_nome: str, profissional_nome: str) -> str:
    primeiro_nome = extrair_primeiro_nome(paciente_nome)
    nome_prof = (profissional_nome or "").strip() or "Consultório"
    return (
        template.replace("{nome}", primeiro_nome)
        .replace("{nome_completo}", paciente_nome.strip())
        .replace("{profissional}", nome_prof)
    )


async def enviar_lote_transmissao(
    *,
    profissional_id: int,
    profissional_nome: str,
    whatsapp_instance: str,
    tipo: str,
    template: str,
    destinatarios: list[dict],
    ano_referencia: int,
    delay_segundos: float = 0.8,
) -> dict:
    """Envia mensagens em lote para uma lista de pacientes, registrando tudo em transmissoes_envios."""
    token = db.profissional_atual.set(profissional_id)
    enviados = 0
    erros = 0
    try:
        async with db.pool.acquire() as conn:
            for idx, pac in enumerate(destinatarios):
                telefone_norm = normalizar_telefone_whatsapp(pac.get("telefone"))
                if not telefone_norm:
                    continue

                texto = renderizar_mensagem(template, pac["nome"], profissional_nome)
                status_envio = "enviado"
                erro_detalhe = None

                try:
                    await evolution.enviar_mensagem_proativa(whatsapp_instance, telefone_norm, texto)
                    enviados += 1
                except Exception as exc:
                    status_envio = "erro"
                    erro_detalhe = str(exc)[:500]
                    erros += 1
                    logger.warning(
                        "Falha ao enviar transmissão (%s) para paciente %s (prof=%s): %s",
                        tipo,
                        pac["id"],
                        profissional_id,
                        exc,
                    )

                await conn.execute(
                    """
                    INSERT INTO transmissoes_envios
                        (profissional_id, paciente_id, tipo, ano_referencia, telefone, paciente_nome, mensagem, status, erro_detalhe)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                    """,
                    profissional_id,
                    pac["id"],
                    tipo,
                    ano_referencia,
                    telefone_norm,
                    pac["nome"],
                    texto,
                    status_envio,
                    erro_detalhe,
                )

                if idx < len(destinatarios) - 1 and delay_segundos > 0:
                    await asyncio.sleep(delay_segundos)
    finally:
        db.profissional_atual.reset(token)

    return {"enviados": enviados, "erros": erros}


async def verificar_e_enviar_aniversarios() -> None:
    agora = datetime.now(BRASILIA)
    mes = agora.month
    dia = agora.day
    ano = agora.year

    db.profissional_atual.set(None)
    async with db.pool.acquire() as conn:
        rows_ids = await conn.fetch("SELECT fn_listar_profissionais_bot_ativos() AS id")

    for row_id in rows_ids:
        pid = row_id["id"]
        token = db.profissional_atual.set(pid)
        try:
            async with db.pool.acquire() as conn:
                prof = await conn.fetchrow(
                    """
                    SELECT id, nome, whatsapp_instance
                    FROM profissionais
                    WHERE id = $1
                      AND whatsapp_instance IS NOT NULL AND TRIM(whatsapp_instance) <> ''
                    """,
                    pid,
                )
                if not prof:
                    continue
                cfg = await conn.fetchrow(
                    """
                    SELECT aniversario_auto, aniversario_hora, aniversario_mensagem
                    FROM transmissoes_config
                    WHERE profissional_id = $1
                    """,
                    prof["id"],
                )
                if not cfg or not cfg["aniversario_auto"]:
                    continue
                if agora.hour < int(cfg["aniversario_hora"]):
                    continue

                aniversariantes = await conn.fetch(
                    """
                    SELECT p.id, p.nome, p.telefone
                    FROM pacientes p
                    WHERE p.profissional_id = $1
                      AND COALESCE(p.ativo, true) = true
                      AND p.data_nascimento IS NOT NULL
                      AND EXTRACT(MONTH FROM p.data_nascimento) = $2
                      AND EXTRACT(DAY FROM p.data_nascimento) = $3
                      AND NOT EXISTS (
                          SELECT 1
                          FROM transmissoes_envios e
                          WHERE e.profissional_id = $1
                            AND e.paciente_id = p.id
                            AND e.tipo = 'aniversario'
                            AND e.ano_referencia = $4
                            AND e.status = 'enviado'
                      )
                    ORDER BY p.nome ASC
                    """,
                    prof["id"],
                    mes,
                    dia,
                    ano,
                )

            elegiveis = [
                dict(r) for r in aniversariantes if normalizar_telefone_whatsapp(r["telefone"])
            ]
            if not elegiveis:
                continue

            estado = await evolution.connection_state(prof["whatsapp_instance"])
            if estado != "open":
                continue

            await enviar_lote_transmissao(
                profissional_id=prof["id"],
                profissional_nome=prof["nome"],
                whatsapp_instance=prof["whatsapp_instance"],
                tipo="aniversario",
                template=cfg["aniversario_mensagem"],
                destinatarios=elegiveis,
                ano_referencia=ano,
                delay_segundos=1.2,
            )
        except Exception:
            logger.exception("Erro no loop de aniversários para profissional %s", prof["id"])
        finally:
            db.profissional_atual.reset(token)


async def loop_transmissoes() -> None:
    while True:
        try:
            await verificar_e_enviar_aniversarios()
        except Exception:
            logger.exception("Erro no loop de transmissões")
        await asyncio.sleep(INTERVALO_VERIFICACAO.total_seconds())
