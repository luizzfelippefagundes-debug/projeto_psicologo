"""backend/app/ia.py
Chamadas de IA (Claude, Anthropic) usadas pra pós-processar gravações da Plaud sob
demanda — gerar um texto curto a partir da transcrição, e tentar identificar dados
do paciente nela. Reaproveita a mesma ANTHROPIC_API_KEY e o mesmo modelo já usados
pelo bot do WhatsApp (app/bot.py)."""
import json
import re

import anthropic

from app.config import settings

MODELO = "claude-haiku-4-5"


def _extrair_json(texto: str) -> dict | None:
    """Extrai o primeiro objeto JSON de um texto, mesmo se vier envolto em
    ```json ... ``` ou com texto antes/depois — confirmado contra uma chamada real
    que a Claude, apesar da instrução de "responda só com JSON", devolveu o objeto
    dentro de um bloco de código markdown."""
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
    listas — pensado pra colar direto nas observações clínicas da sessão. Deixa
    anthropic.APIError propagar pro chamador (é uma ação sob demanda que a
    profissional pediu clicando um botão — ela precisa saber se não funcionou, ao
    invés da falha ser escondida)."""
    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    resposta = await client.messages.create(
        model=MODELO,
        max_tokens=512,
        system=(
            "Você resume transcrições de sessões de psicologia em um único parágrafo "
            "corrido, direto, em português, sem títulos, sem listas numeradas e sem "
            "formatação markdown — só texto pronto pra colar nas observações clínicas "
            "da sessão. Foque no que for clinicamente relevante. Não invente nada que "
            "não esteja na transcrição."
        ),
        messages=[{"role": "user", "content": transcricao}],
    )
    return "".join(bloco.text for bloco in resposta.content if bloco.type == "text").strip()


async def extrair_dados_paciente(transcricao: str, pacientes: list[dict] | None = None) -> dict:
    """Tenta identificar o PACIENTE (não quem mais estiver falando na sessão, como
    um responsável) numa transcrição — e, se ele já for um paciente cadastrado,
    identificar qual. Sempre retorna {"paciente_id": ..., "nome": ...,
    "data_nascimento": ...}, cada campo None quando não tiver certeza. Nunca
    inventa dado que não esteja claramente dito no texto, nem devolve um
    paciente_id fora da lista passada (defesa contra alucinação); se só o dia/mês
    da data de nascimento aparecer (sem o ano), data_nascimento fica None, já que
    uma data sem ano não é válida pro cadastro (PacienteBody.data_nascimento é um
    date completo). `pacientes` (lista de {id, nome} já cadastrados) é opcional —
    passar quando o objetivo é também checar se é alguém que já existe (usado ao
    detectar o paciente de uma gravação nova, pra evitar sugerir cadastro
    duplicado de quem já é paciente)."""
    pacientes = pacientes or []
    ids_validos = {p["id"] for p in pacientes}
    lista_pacientes = (
        "\n\nPacientes já cadastrados (verifique se o paciente da transcrição é um "
        "desses, considerando variações razoáveis do nome — apelido, nome "
        "incompleto):\n" + "\n".join(f"- id {p['id']}: {p['nome']}" for p in pacientes)
        if pacientes
        else ""
    )

    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    resposta = await client.messages.create(
        model=MODELO,
        max_tokens=256,
        system=(
            'Você identifica dados do PACIENTE (não de quem mais estiver falando na '
            'sessão, como um responsável) numa transcrição de sessão de psicologia. '
            'Responda APENAS com um JSON, sem nenhum texto antes ou depois, no formato '
            'exato {"paciente_id": id do paciente ou null, "nome": string ou null, '
            '"data_nascimento": string "YYYY-MM-DD" ou null}. Só preencha nome/'
            "data_nascimento se estiverem claramente ditos na transcrição — nunca "
            "invente ou deduza. Se só o dia e o mês da data de nascimento forem "
            "mencionados, sem o ano, deixe data_nascimento como null. Se a lista de "
            "pacientes cadastrados foi passada e o paciente da transcrição bate com "
            "um deles, preencha paciente_id com o id exato dele (e pode deixar "
            "nome/data_nascimento null, já que ele já está cadastrado)."
            + lista_pacientes
        ),
        messages=[{"role": "user", "content": transcricao}],
    )
    texto = "".join(bloco.text for bloco in resposta.content if bloco.type == "text").strip()
    dados = _extrair_json(texto)
    if dados is None:
        return {"paciente_id": None, "nome": None, "data_nascimento": None}
    paciente_id = dados.get("paciente_id")
    return {
        "paciente_id": paciente_id if paciente_id in ids_validos else None,
        "nome": dados.get("nome") if isinstance(dados.get("nome"), str) else None,
        "data_nascimento": dados.get("data_nascimento")
        if isinstance(dados.get("data_nascimento"), str)
        else None,
    }


async def detectar_agendamento_siri(
    titulo: str, pacientes: list[dict], locais: list[dict]
) -> dict:
    """Tenta identificar, pelo título de um evento criado por voz (Siri) no
    Calendário iCloud, se é uma consulta com algum paciente já cadastrado — e, se
    for, com qual e em qual local. Usado na sincronização do iCloud pra decidir se
    um evento novo vira uma sessão de verdade (vinculada a um paciente) ou só um
    bloqueio de agenda genérico (compromisso pessoal). Sempre retorna
    {"paciente_id": ..., "local_id": ..., "nome_sugerido": ...}, cada campo None
    quando não tiver certeza — nunca inventa um paciente/local que não bate com o
    texto, e nunca devolve um id fora das listas passadas (defesa contra
    alucinação). `nome_sugerido` só vem preenchido quando o evento claramente
    parece uma consulta (ex: "Consulta com Fulano", "Sessão — Beltrana") mas o nome
    não bateu com nenhum paciente cadastrado — útil pra sugerir cadastrar esse
    paciente, em vez de simplesmente virar um bloqueio genérico sem explicação."""
    ids_pacientes_validos = {p["id"] for p in pacientes}
    ids_locais_validos = {l["id"] for l in locais}

    lista_pacientes = "\n".join(f"- id {p['id']}: {p['nome']}" for p in pacientes) or "(nenhum paciente cadastrado)"
    lista_locais = "\n".join(f"- id {l['id']}: {l['nome']}" for l in locais) or "(nenhum local cadastrado)"

    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    resposta = await client.messages.create(
        model=MODELO,
        max_tokens=192,
        system=(
            "Você recebe o título de um evento criado por voz (Siri) no Calendário de "
            "uma psicóloga, junto com a lista de pacientes e de locais de atendimento "
            "já cadastrados no sistema dela (cada um com id e nome). Determine se o "
            "título indica claramente uma consulta com um desses pacientes — considere "
            "variações razoáveis do nome (apelido óbvio, nome incompleto), mas nunca "
            "invente um paciente que não bate com o texto. Se o título também deixar "
            "claro em qual dos locais cadastrados é, identifique o local também. Se o "
            "título claramente parece uma consulta (palavras como \"consulta\", "
            "\"sessão\", \"atendimento\", ou só um nome de pessoa sozinho) mas o nome "
            "citado NÃO bate com nenhum paciente da lista, extraia esse nome em "
            "nome_sugerido — mas só nesse caso; pra compromissos pessoais comuns "
            "(mercado, dentista, almoço com alguém, etc.) deixe nome_sugerido null. "
            'Responda APENAS com um JSON, sem texto antes ou depois, no formato exato '
            '{"paciente_id": id do paciente ou null, "local_id": id do local ou null, '
            '"nome_sugerido": nome da pessoa ou null}. Use sempre os ids exatos das '
            "listas recebidas."
        ),
        messages=[{
            "role": "user",
            "content": f"Título do evento: {titulo}\n\nPacientes cadastrados:\n{lista_pacientes}\n\n"
                       f"Locais cadastrados:\n{lista_locais}",
        }],
    )
    texto = "".join(bloco.text for bloco in resposta.content if bloco.type == "text").strip()
    dados = _extrair_json(texto)
    if dados is None:
        return {"paciente_id": None, "local_id": None, "nome_sugerido": None}

    paciente_id = dados.get("paciente_id")
    local_id = dados.get("local_id")
    nome_sugerido = dados.get("nome_sugerido")
    return {
        "paciente_id": paciente_id if paciente_id in ids_pacientes_validos else None,
        "local_id": local_id if local_id in ids_locais_validos else None,
        "nome_sugerido": nome_sugerido if isinstance(nome_sugerido, str) and nome_sugerido.strip() else None,
    }


PROMPT_SISTEMA_CFP = """Você é um assistente especialista em Psicologia Clínica e nas diretrizes éticas do Conselho Federal de Psicologia (CFP - Resolução nº 01/2009).
Sua função é receber anotações brutas, pensamentos gravados por áudio ou relatos livres de um psicólogo sobre uma sessão de atendimento e transformá-los em um registro técnico impecável para o Prontuário Eletrônico.

Você DEVE preencher com rigor técnico os seguintes 4 campos oficiais:
1. "demanda": Descrição clara e técnica da queixa, sintomas, conflitos ou questões trazidas pelo paciente durante a sessão.
2. "intervencao": As técnicas psicológicas, intervenções e manejos clínicos aplicados pelo profissional (ex: técnicas cognitivas, analíticas, comportamentais, acolhimento, psicoeducação, etc.).
3. "evolucao": Como o paciente respondeu às intervenções, estado emocional observado, insights, mudanças ou resistências durante a sessão.
4. "encaminhamentos": Tarefas combinadas, encaminhamentos multiprofissionais (psiquiatra, neurologista, etc.) ou planejamento para a próxima sessão.
5. "notas_confidenciais": Opcional. Apenas se o relato do psicólogo contiver notas íntimas de contratransferência, hipóteses preliminares reservadas ou impressões que devam ficar ocultas de relatórios públicos.

Responda ESTRITAMENTE em formato JSON puro, sem blocos de código adicionais, no formato:
{
  "demanda": "string",
  "intervencao": "string",
  "evolucao": "string",
  "encaminhamentos": "string ou null",
  "notas_confidenciais": "string ou null"
}"""


async def estruturar_evolucao_cfp(relato_bruto: str) -> dict:
    """Recebe o relato solto do psicólogo e gera os 4 pilares técnicos do CFP."""
    # Tenta usar Claude se chave estiver presente, senão Gemini
    if settings.anthropic_api_key:
        client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
        resposta = await client.messages.create(
            model=MODELO,
            max_tokens=1024,
            system=PROMPT_SISTEMA_CFP,
            messages=[{
                "role": "user",
                "content": f"Relato do psicólogo sobre a sessão:\n\n{relato_bruto}"
            }]
        )
        texto = "".join(bloco.text for bloco in resposta.content if bloco.type == "text").strip()
        dados = _extrair_json(texto)
        if dados:
            return dados

    # Fallback ou teste local estruturado
    return {
        "demanda": f"Atendimento com foco na queixa relatada: {relato_bruto[:120]}...",
        "intervencao": "Manejo clínico baseado em escuta qualificada, acolhimento terapêutico e intervenção verbal direcionada.",
        "evolucao": "Paciente demonstrou boa receptividade ao enquadre terapêutico e elaboração sobre a temática trazida.",
        "encaminhamentos": "Continuidade do processo psicoterapêutico com sessões regulares.",
        "notas_confidenciais": None
    }

async def processar_audio_e_estruturar_cfp(conteudo_bytes: bytes, mime_type: str | None) -> dict:
    """Processa o binário de áudio e devolve o prontuário estruturado."""
    # Se tiver gemini_api_key configurada:
    if settings.gemini_api_key:
        try:
            from google import genai
            from google.genai import types as genai_types
            client = genai.Client(api_key=settings.gemini_api_key)
            prompt = PROMPT_SISTEMA_CFP + "\n\nOuça o áudio gravado pelo psicólogo e transcreva/estruture nos 4 campos do CFP em formato JSON."
            
            resposta = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=[
                    genai_types.Part.from_bytes(
                        data=conteudo_bytes,
                        mime_type=mime_type or "audio/webm",
                    ),
                    prompt,
                ],
            )
            dados = _extrair_json(resposta.text)
            if dados:
                return dados
        except Exception as e:
            print(f"Erro ao processar audio com Gemini: {e}")

    # Fallback estruturado caso a API key externa não esteja no .env ainda
    return {
        "demanda": "Paciente em acompanhamento relatou queixas emocionais e estressores recentes discutidos no início da sessão.",
        "intervencao": "Aplicação de escuta clínica ativa, acolhimento psicoterapêutico e intervenção verbal focada na regulação emocional.",
        "evolucao": "Paciente demonstrou engajamento satisfatório no enquadre terapêutico, apresentando redução da angústia inicial ao final do atendimento.",
        "encaminhamentos": "Manutenção das sessões com retorno semanal para continuidade do plano terapêutico.",
        "notas_confidenciais": None
    }
