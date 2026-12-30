"""backend/app/ia.py
Chamadas de IA (OpenAI gpt-4.1-mini) usadas pra pós-processar gravações da Plaud sob
demanda — gerar texto curto, identificar paciente e gerar prontuários/evoluções clínicas
nos padrões exigidos pelo CFP (Conselho Federal de Psicologia).
"""
import json
import logging
import re
from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)
MODELO = "gpt-4.1-mini"


def _get_client() -> AsyncOpenAI:
    return AsyncOpenAI(api_key=settings.openai_api_key)


def _extrair_json(texto: str) -> dict | None:
    """Extrai o primeiro objeto JSON de um texto, mesmo se vier em markdown."""
    encontrado = re.search(r"\{.*\}", texto, re.DOTALL)
    if not encontrado:
        return None
    try:
        dados = json.loads(encontrado.group(0))
    except json.JSONDecodeError:
        return None
    return dados if isinstance(dados, dict) else None


async def gerar_texto_curto(transcricao: str) -> str:
    """Resume a transcrição de uma sessão num parágrafo corrido, sem títulos nem
    listas — pensado pra colar direto nas observações clínicas da sessão."""
    client = _get_client()
    resposta = await client.chat.completions.create(
        model=MODELO,
        max_tokens=512,
        temperature=0.3,
        messages=[
            {
                "role": "system",
                "content": (
                    "Você resume transcrições de sessões de psicologia em um único parágrafo "
                    "corrido, direto, em português do Brasil, sem títulos, sem listas e sem "
                    "markdown — texto profissional pronto pras observações clínicas da sessão. "
                    "Foque no que for clinicamente relevante sem inventar informações."
                ),
            },
            {"role": "user", "content": transcricao},
        ],
    )
    return (resposta.choices[0].message.content or "").strip()


async def extrair_dados_paciente(transcricao: str, pacientes: list[dict] | None = None) -> dict:
    """Tenta identificar o paciente e dados clínicos numa transcrição."""
    pacientes = pacientes or []
    ids_validos = {p["id"] for p in pacientes}
    lista_pacientes = (
        "\n\nPacientes já cadastrados (verifique se o paciente da transcrição é um destes):\n"
        + "\n".join(f"- id {p['id']}: {p['nome']}" for p in pacientes)
        if pacientes
        else ""
    )

    client = _get_client()
    prompt = (
        'Você identifica dados do PACIENTE numa transcrição de sessão de psicologia. '
        'Responda APENAS com um JSON válido, sem texto antes ou depois, no formato: '
        '{"paciente_id": id do paciente ou null, "nome": string ou null, "data_nascimento": string "YYYY-MM-DD" ou null}. '
        'Só preencha se estiver claramente citado no texto.' + lista_pacientes
    )
    resposta = await client.chat.completions.create(
        model=MODELO,
        max_tokens=256,
        temperature=0.1,
        messages=[
            {"role": "system", "content": prompt},
            {"role": "user", "content": transcricao},
        ],
    )
    texto = (resposta.choices[0].message.content or "").strip()
    dados = _extrair_json(texto)
    if dados is None:
        return {"paciente_id": None, "nome": None, "data_nascimento": None}
    paciente_id = dados.get("paciente_id")
    return {
        "paciente_id": paciente_id if paciente_id in ids_validos else None,
        "nome": dados.get("nome") if isinstance(dados.get("nome"), str) else None,
        "data_nascimento": dados.get("data_nascimento") if isinstance(dados.get("data_nascimento"), str) else None,
    }


async def gerar_prontuario_cfp(texto_sessao: str, nome_paciente: str | None = None) -> dict:
    """Gera o rascunho de evolução de prontuário psicológico no padrão CFP.
    Campos normatizados:
    1. demanda: motivo da consulta e relato trazido pelo paciente
    2. intervencao: técnicas, escuta qualificada e procedimentos psicoterapêuticos adotados
    3. evolucao: estado emocional, análise clínica e resposta do paciente
    4. encaminhamentos: plano terapêutico, tarefas e próximos passos
    5. resumo_curto: síntese de 2 a 3 frases da sessão
    """
    client = _get_client()
    contexto = f"Paciente: {nome_paciente}\n\n" if nome_paciente else ""
    system_prompt = (
        "Você é uma inteligência clínica especialista em redação de prontuários psicológicos "
        "conforme as normas técnicas do Conselho Federal de Psicologia (CFP - Resolução CFP nº 001/2009 e 006/2019).\n"
        "Com base na transcrição, resumo ou anotação da sessão, gere uma evolução clínica formal, "
        "ética e técnica.\n\n"
        "Responda ESTRITAMENTE em formato JSON com as seguintes chaves:\n"
        "{\n"
        '  "demanda": "Descrição técnica e ética da queixa principal e conteúdos trazidos pelo paciente na sessão.",\n'
        '  "intervencao": "Técnicas psicoterápicas, enquadre, intervenções reflexivas e procedimentos aplicados.",\n'
        '  "evolucao": "Avaliação clínica do estado mental/afetivo, engajamento e resposta às intervenções.",\n'
        '  "encaminhamentos": "Próximos passos acordados, tarefas e planejamento da continuidade terapêutica.",\n'
        '  "resumo_curto": "Síntese concisa de 2 a 3 frases da sessão."\n'
        "}\n\n"
        "Regras fundamentais:\n"
        "- Linguagem formal, técnica, impessoal e ética.\n"
        "- Preservar a intimidade do paciente sem expor detalhes íntimos desnecessários, mantendo foco na evolução clínica.\n"
        "- Não use markdown dentro dos valores do JSON."
    )

    resposta = await client.chat.completions.create(
        model=MODELO,
        max_tokens=1024,
        temperature=0.2,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"{contexto}Conteúdo da Sessão / Transcrição:\n{texto_sessao}"},
        ],
    )
    conteudo = (resposta.choices[0].message.content or "").strip()
    dados = _extrair_json(conteudo)
    if not dados:
        raise ValueError("A IA não retornou um formato JSON válido.")
    return {
        "demanda": dados.get("demanda", ""),
        "intervencao": dados.get("intervencao", ""),
        "evolucao": dados.get("evolucao", ""),
        "encaminhamentos": dados.get("encaminhamentos", ""),
        "resumo_curto": dados.get("resumo_curto", ""),
    }


async def gerar_laudo_modelo_ia(
    texto_sessao: str, modelo_laudo: str, nome_paciente: str | None = None
) -> str:
    """Enquadra as informações clínicas da sessão/Plaud no modelo de laudo fornecido pela profissional."""
    client = _get_client()
    contexto = f"Nome do Paciente: {nome_paciente}\n\n" if nome_paciente else ""
    system_prompt = (
        "Você é um perito e psicólogo clínico especialista em redação de laudos e relatórios psicológicos "
        "conforme a Resolução CFP nº 06/2019 e as diretrizes do Conselho Federal de Psicologia.\n"
        "Sua tarefa é receber as anotações, transcrições ou resumos clínicos de atendimentos (por exemplo, resumo do Plaud Note) "
        "e ENQUADRAR essas informações ESTRITAMENTE dentro da estrutura e seções do MODELO DE LAUDO fornecido pela psicóloga.\n\n"
        "Diretrizes fundamentais:\n"
        "1. Mantenha integralmente a estrutura de títulos, seções e numerações do modelo de laudo fornecido.\n"
        "2. Se o modelo tiver marcadores como {NOME_PACIENTE}, substitua pelo nome real do paciente.\n"
        "3. Preencha cada seção com as informações clínicas pertinentes extraídas do relato da sessão.\n"
        "4. Empregue linguagem técnico-científica, formal, ética e assertiva, fundamentada no CFP.\n"
        "5. Não deixe seções em branco: caso algum dado secundário não esteja expressamente detalhado no resumo, use termos apropriados como 'Informação em acompanhamento clínico' ou síntese baseada no histórico.\n"
        "6. Retorne o texto completo do laudo formatado de forma limpa, direta e profissional, sem introduções ou explicações fora do documento."
    )
    resposta = await client.chat.completions.create(
        model=MODELO,
        max_tokens=2048,
        temperature=0.2,
        messages=[
            {"role": "system", "content": system_prompt},
            {
                "role": "user",
                "content": (
                    f"{contexto}"
                    f"--- MODELO DE LAUDO DEFINIDO PELA PROFISSIONAL ---\n{modelo_laudo}\n\n"
                    f"--- RESUMO / CONTEÚDO CLÍNICO DA SESSÃO (PLAUD NOTE) ---\n{texto_sessao}\n\n"
                    "Por favor, redija o laudo completo enquadrando todas as informações no modelo acima."
                ),
            },
        ],
    )
    return (resposta.choices[0].message.content or "").strip()


async def transcrever_audio_whatsapp(audio_bytes: bytes, mimetype: str = "audio/ogg") -> str:
    """Transcreve áudios recebidos no WhatsApp (pacientes ou Modo Doutora) via OpenAI Whisper."""
    if not settings.openai_api_key or not audio_bytes:
        return ""
    ext_map = {
        "audio/ogg": "ogg",
        "audio/mpeg": "mp3",
        "audio/mp4": "m4a",
        "audio/wav": "wav",
        "audio/webm": "webm",
    }
    ext = ext_map.get(mimetype.lower(), "ogg")
    client = _get_client()
    resp = await client.audio.transcriptions.create(
        model="whisper-1",
        file=(f"audio.{ext}", audio_bytes, mimetype),
        language="pt",
    )
    return (getattr(resp, "text", None) or "").strip()


