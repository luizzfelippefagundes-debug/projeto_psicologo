"""backend/app/reengajamento.py
Manda UM lembrete de reengajamento (nunca mais que isso pra mesma pausa na
conversa) pra conversas do bot que ficaram paradas — o bot respondeu, o paciente
nunca mais voltou. Pedido da profissional: "se não responder, não insista" — por
isso é sempre um único lembrete por pausa, nunca repete.

Só reengaja se a conversa realmente for uma intenção de agendamento/consulta em
aberto (nunca reengaja parcerias, divulgação, conversas encerradas, dúvidas já
respondidas ou agendamentos já confirmados).

Só considera conversas paradas há mais de INTERVALO_SILENCIO E só manda durante
horário comercial (INICIO_EXPEDIENTE–FIM_EXPEDIENTE, horário de Brasília)."""
import asyncio
import json
import logging
import re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app import db, evolution, ia
from app.config import settings

logger = logging.getLogger(__name__)

BRASILIA = ZoneInfo("America/Sao_Paulo")
INTERVALO_SILENCIO = timedelta(hours=2)
INTERVALO_VERIFICACAO = timedelta(minutes=10)
INICIO_EXPEDIENTE = 8
FIM_EXPEDIENTE = 20

# Frases típicas de encerramento educado ou conversa que NÃO pede retorno de agendamento.
FRASES_ENCERRAMENTO = (
    "sucesso no seu trabalho",
    "manter suas informações em nosso radar",
    "caso surja a necessidade",
    "entraremos em contato",
    "entramos em contato",
    "agradeço por deixar seu contato",
    "agendamento confirmado",
    "consulta confirmada",
    "horário confirmado",
    "sessão confirmada",
    "cancelamento confirmado",
    "remarcação confirmada",
    "até lá",
    "nos vemos",
)


def _extrair_primeiro_nome(nome_completo: str | None) -> str:
    if not nome_completo:
        return ""
    partes = nome_completo.strip().split()
    if not partes:
        return ""
    primeiro = partes[0]
    limpo = re.sub(r"[^\wÀ-ÿ-]", "", primeiro, flags=re.UNICODE)
    return limpo.capitalize() if limpo else ""


async def _conversa_eh_agendamento_em_aberto(historico: list[dict]) -> bool:
    """Decide se vale enviar o lembrete de reengajamento para continuar um agendamento.
    Evita mandar 'gostaria de continuar com o agendamento?' para parcerias, vendedores,
    conversas já encerradas ou consultas já confirmadas.
    """
    if not historico or historico[-1].get("role") != "assistant":
        return False

    ultima_msg = str(historico[-1].get("content") or "").lower()
    if any(frase in ultima_msg for frase in FRASES_ENCERRAMENTO):
        return False

    # Monta resumo das últimas 6 mensagens de texto (ignorando tool calls sem texto)
    trechos: list[str] = []
    for msg in historico[-8:]:
        role = msg.get("role")
        content = msg.get("content")
        if role in ("user", "assistant") and isinstance(content, str) and content.strip():
            quem = "Contato" if role == "user" else "Secretária"
            trechos.append(f"{quem}: {content.strip()[:350]}")

    if not trechos:
        return False

    if not settings.openai_api_key:
        # Sem chave OpenAI, exige pelo menos alguma pista de agendamento/consulta
        bloco = " ".join(trechos).lower()
        return any(k in bloco for k in ("agend", "horário", "horario", "consulta", "sessão", "sessao", "valor", "vaga"))

    try:
        client = ia._get_client()
        resp = await client.chat.completions.create(
            model=ia.MODELO,
            max_tokens=10,
            temperature=0,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Você classifica conversas de WhatsApp de uma clínica de psicologia. "
                        "Responda APENAS 'SIM' ou 'NAO'.\n"
                        "Responda 'SIM' SOMENTE se o contato demonstrou interesse em agendar/fazer "
                        "uma consulta psicológica e a conversa ficou parada no meio (esperando resposta do contato).\n"
                        "Responda 'NAO' se:\n"
                        "- Não era sobre agendar consulta (ex.: parceria, divulgação, venda, entrega, assunto pessoal/outro);\n"
                        "- A secretária já encerrou educadamente a conversa;\n"
                        "- A consulta já foi agendada, confirmada ou remarcada;\n"
                        "- O contato disse que não quer ou vai ver depois."
                    ),
                },
                {"role": "user", "content": "\n".join(trechos[-6:])},
            ],
        )
        resposta = (resp.choices[0].message.content or "").strip().upper()
        return resposta.startswith("SIM")
    except Exception:
        logger.exception("Falha ao classificar conversa no reengajamento — pulando por segurança")
        return False


async def _enviar_nudges() -> None:
    agora_brasilia = datetime.now(BRASILIA)
    if not (INICIO_EXPEDIENTE <= agora_brasilia.hour < FIM_EXPEDIENTE):
        return

    db.profissional_atual.set(None)
    async with db.pool.acquire() as conn:
        rows_ids = await conn.fetch("SELECT fn_listar_profissionais_bot_ativos() AS id")

    for row_id in rows_ids:
        pid = row_id["id"]
        token_ctx = db.profissional_atual.set(pid)
        try:
            async with db.pool.acquire() as conn:
                candidatas = await conn.fetch(
                    """
                    SELECT bc.id, bc.profissional_id, bc.telefone_paciente, bc.nome_whatsapp, bc.historico,
                           pr.whatsapp_instance
                    FROM bot_conversas bc
                    JOIN profissionais pr ON pr.id = bc.profissional_id
                    WHERE bc.profissional_id = $1
                      AND bc.nudge_enviado = false
                      AND bc.atualizado_em <= now() - $2::interval
                      AND pr.whatsapp_instance IS NOT NULL
                    """,
                    pid,
                    INTERVALO_SILENCIO,
                )

                for conversa in candidatas:
                    historico = json.loads(conversa["historico"])
                    if not historico or historico[-1].get("role") != "assistant":
                        continue

                    deve_enviar = await _conversa_eh_agendamento_em_aberto(historico)
                    if not deve_enviar:
                        logger.info(
                            "Reengajamento ignorado (não é agendamento em aberto, telefone=%s)",
                            conversa["telefone_paciente"],
                        )
                        await conn.execute(
                            "UPDATE bot_conversas SET nudge_enviado = true WHERE id = $1",
                            conversa["id"],
                        )
                        continue

                    primeiro_nome = _extrair_primeiro_nome(conversa.get("nome_whatsapp"))
                    saudacao = f"Oi, {primeiro_nome}!" if primeiro_nome else "Olá!"
                    texto = (
                        f"{saudacao} Tudo bem? Passando para saber se gostaria de continuar com "
                        "o agendamento ou se posso te ajudar com alguma dúvida. 😊"
                    )

                    try:
                        await evolution.enviar_mensagem_proativa(
                            conversa["whatsapp_instance"], conversa["telefone_paciente"], texto
                        )
                    except Exception:
                        logger.exception(
                            "Falha ao mandar lembrete de reengajamento (telefone=%s)",
                            conversa["telefone_paciente"],
                        )
                        continue

                    await conn.execute(
                        "UPDATE bot_conversas SET nudge_enviado = true WHERE id = $1",
                        conversa["id"],
                    )
        finally:
            db.profissional_atual.reset(token_ctx)


async def loop_reengajamento() -> None:
    while True:
        try:
            await _enviar_nudges()
        except Exception:
            logger.exception("Erro no loop de reengajamento do bot")
        await asyncio.sleep(INTERVALO_VERIFICACAO.total_seconds())
