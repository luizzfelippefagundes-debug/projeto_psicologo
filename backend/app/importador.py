"""backend/app/importador.py
Módulo de importação em lote de prontuários, anamneses, documentos e testes
neuropsicológicos a partir de pastas locais ou arquivos .zip.
Cada execução roda isolada no profissional_id autenticado (RLS ativo).
"""

from datetime import date, datetime
import io
import logging
import mimetypes
import os
from pathlib import Path
import re
import secrets
import tempfile
import unicodedata
import uuid
import zipfile

import docx
from pypdf import PdfReader

from app import db
from app.ia import _extrair_json, _get_client, MODELO

logger = logging.getLogger(__name__)

PUBLIC_API_BASE = "https://api.noroesteclinic.noroestesistemas.com.br"
EXTENSOES_TEXTO = {".docx", ".pdf", ".txt", ".md", ".csv", ".json", ".rtf"}
EXTENSOES_ANEXO = EXTENSOES_TEXTO | {".doc", ".png", ".jpg", ".jpeg", ".webp", ".heic"}


def _normalizar_nome(texto: str) -> str:
    nfkd = unicodedata.normalize("NFKD", texto or "")
    sem_acento = "".join(c for c in nfkd if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", sem_acento).strip().lower()


def _limpar_nome_sugerido(bruto: str) -> str:
    limpo = re.sub(r"[_\-]+", " ", bruto or "").strip()
    limpo = re.sub(
        r"^(teste|testes|avaliacao|avaliação|laudo|anamnese|prontuario|prontuário|relatorio|relatório|neuro|neuropsicologico|neuropsicológico)\s+",
        "",
        limpo,
        flags=re.IGNORECASE,
    ).strip()
    # Remove marcações tipo "Maria Silva ok", "Maria Silva - (ok)", "ok Maria Silva"
    limpo = re.sub(r"(\s*[-–—]?\s*\(?\bok\b\)?\s*)+$", "", limpo, flags=re.IGNORECASE).strip()
    limpo = re.sub(r"^\(?\bok\b\)?\s*[-–—]?\s*", "", limpo, flags=re.IGNORECASE).strip()
    return limpo or bruto.strip()


def _extrair_texto_bytes(nome_arquivo: str, dados: bytes) -> str:
    """Extrai texto legível de bytes de .docx, .pdf ou texto puro."""
    ext = Path(nome_arquivo).suffix.lower()
    try:
        if ext == ".docx":
            doc = docx.Document(io.BytesIO(dados))
            partes = [p.text for p in doc.paragraphs if p.text.strip()]
            for table in doc.tables:
                for row in table.rows:
                    celulas = [c.text.strip() for c in row.cells if c.text.strip()]
                    if celulas:
                        partes.append(" | ".join(celulas))
            return "\n".join(partes)

        if ext == ".pdf":
            reader = PdfReader(io.BytesIO(dados))
            paginas = [p.extract_text() or "" for p in reader.pages]
            return "\n".join(paginas)

        if ext in (".txt", ".md", ".csv", ".json", ".rtf"):
            try:
                return dados.decode("utf-8")
            except UnicodeDecodeError:
                return dados.decode("latin-1", errors="ignore")
    except Exception as e:
        logger.warning("Falha ao extrair texto de %s: %s", nome_arquivo, e)
    return ""


async def _processar_paciente_com_ia(
    nome_sugerido: str,
    texto_consolidado: str,
    modo: str = "pacientes",
) -> dict | None:
    """Usa OpenAI para estruturar cadastro, anamnese, evoluções ou testes neuropsicológicos."""
    nome_fallback = _limpar_nome_sugerido(nome_sugerido).title()
    if not texto_consolidado.strip():
        return {
            "nome": nome_fallback,
            "telefone": None,
            "email": None,
            "data_nascimento": None,
            "cpf": None,
            "tipo_atendimento": "individual",
            "tipo_procedimento": "avaliacao_neuropsicologica" if modo == "testes_neuro" else "consulta_psicologica",
            "tags": ["Avaliação Neuropsicológica"] if modo == "testes_neuro" else [],
            "evolucoes": [],
            "documentos": [],
            "contrato": None,
        }

    texto_resumido = texto_consolidado[:45000]

    instrucao_modo = (
        "ATENÇÃO: Estes documentos são TESTES / AVALIAÇÕES NEUROPSICOLÓGICAS já realizadas. "
        "Identifique corretamente o nome do paciente no documento (se houver), marque tipo_procedimento como "
        "'avaliacao_neuropsicologica', inclua 'Avaliação Neuropsicológica' nas tags e gere uma evolução "
        "estruturada com os instrumentos aplicados, resultados/achados neuropsicológicos e recomendações.\n\n"
        if modo == "testes_neuro"
        else "ATENÇÃO: Estes documentos são prontuários, anamneses, contratos ou materiais terapêuticos do paciente.\n"
        "- Se houver anamnese, gere uma entrada em 'evolucoes' consolidando a anamnese inicial (queixa, histórico, desenvolvimento, medicações).\n"
        "- Se houver evoluções datadas, gere uma entrada por sessão.\n"
        "- Se houver anotações livres, reflexões, cartas ou exercícios do paciente (ex: 'pontos negativos do ex-relacionamento', registro de pensamentos, etc.), gere uma entrada em 'evolucoes' identificando como 'Material terapêutico do paciente' com a síntese clínica do conteúdo.\n"
        "- Se houver um Contrato Psicológico / Contrato de Prestação de Serviços Terapêuticos, NÃO coloque o texto dele em 'evolucoes' — coloque no campo 'contrato'.\n\n"
    )

    prompt_sistema = (
        "Você é um perito em psicologia e neuropsicologia especialista em migração de dados e prontuários clínicos "
        "conforme as diretrizes do Conselho Federal de Psicologia (CFP).\n"
        f"{instrucao_modo}"
        "Responda ESTRITAMENTE em formato JSON com o seguinte schema:\n"
        "{\n"
        '  "nome": "Nome completo do paciente",\n'
        '  "telefone": "apenas números com DDD (ex: 27999887766) ou null",\n'
        '  "email": "email ou null",\n'
        '  "data_nascimento": "YYYY-MM-DD ou null",\n'
        '  "cpf": "apenas dígitos ou null",\n'
        '  "tipo_atendimento": "individual" ou "casal",\n'
        '  "tipo_procedimento": "consulta_psicologica" ou "avaliacao_neuropsicologica" ou "plano_neurodesenvolvimento" ou "terapia",\n'
        '  "tags": ["tag1", "tag2"],\n'
        '  "evolucoes": [\n'
        "    {\n"
        '      "data_registro": "YYYY-MM-DD",\n'
        '      "demanda": "Queixa/demanda, contexto ou instrumentos aplicados",\n'
        '      "intervencao": "Técnicas, testes aplicados ou escuta qualificada",\n'
        '      "evolucao": "Análise clínica, resultados ou estado do paciente",\n'
        '      "encaminhamentos": "Próximos passos, hipóteses ou orientações"\n'
        "    }\n"
        "  ],\n"
        '  "documentos": [\n'
        "    {\n"
        '      "tipo": "atestado_psicologico" | "declaracao_comparecimento" | "relatorio_psicologico" | "encaminhamento",\n'
        '      "titulo": "Título do documento (ex: Atestado Psicológico - 10/05/2026)",\n'
        '      "data_emissao": "YYYY-MM-DD",\n'
        '      "conteudo_texto": "Texto completo e fiel do atestado, declaração, relatório/laudo ou encaminhamento"\n'
        "    }\n"
        "  ],\n"
        '  "contrato": {\n'
        '    "titulo": "Título do contrato (ex: Contrato Terapêutico)",\n'
        '    "valor_sessao": 0.0,\n'
        '    "conteudo_texto": "Texto completo do contrato psicológico, se houver"\n'
        "  } ou null\n"
        "}\n\n"
        "Regras:\n"
        f"1. Se o nome não estiver claro nos textos, use: '{nome_fallback}'.\n"
        "2. Identifique cada sessão clínica com sua respectiva data. Se houver anamnese ou teste sem data explícita, use a data do documento ou data recente.\n"
        "3. Só preencha 'documentos' quando houver de fato um atestado, declaração de comparecimento, relatório/laudo psicológico/neuropsicológico ou encaminhamento entre os arquivos (não coloque evoluções comuns nem anamnese em 'documentos').\n"
        "4. Não use markdown dentro dos valores do JSON."
    )

    client = _get_client()
    try:
        resposta = await client.chat.completions.create(
            model=MODELO,
            max_tokens=4096,
            temperature=0.1,
            messages=[
                {"role": "system", "content": prompt_sistema},
                {
                    "role": "user",
                    "content": f"Documentos do Paciente (Sugestão de Nome: {nome_fallback}):\n\n{texto_resumido}",
                },
            ],
        )
        conteudo = (resposta.choices[0].message.content or "").strip()
        return _extrair_json(conteudo)
    except Exception as e:
        logger.exception("Erro ao processar dados com IA para '%s': %s", nome_sugerido, e)
        return {
            "nome": nome_fallback,
            "telefone": None,
            "email": None,
            "data_nascimento": None,
            "cpf": None,
            "tipo_atendimento": "individual",
            "tipo_procedimento": "avaliacao_neuropsicologica" if modo == "testes_neuro" else "consulta_psicologica",
            "tags": ["Avaliação Neuropsicológica"] if modo == "testes_neuro" else [],
            "evolucoes": [],
            "documentos": [],
            "contrato": None,
        }


async def _buscar_paciente_existente(
    conn, profissional_id: int, candidatos_nome: list[str], permitir_fuzzy: bool = False
) -> dict | None:
    """Busca paciente por correspondência exata (sem acento). Fuzzy só no modo testes_neuro."""
    rows = await conn.fetch(
        "SELECT id, nome, telefone, tags FROM pacientes WHERE profissional_id = $1",
        profissional_id,
    )
    if not rows:
        return None

    alvo_norm = [_normalizar_nome(c) for c in candidatos_nome if c and c.strip()]
    for alvo in alvo_norm:
        for r in rows:
            if _normalizar_nome(r["nome"]) == alvo:
                return dict(r)

    if not permitir_fuzzy:
        return None

    # No modo testes_neuro, tenta correspondência por todas as palavras do paciente no nome do arquivo
    for alvo in alvo_norm:
        tokens_alvo = [t for t in re.split(r"[^a-z0-9]+", alvo) if len(t) >= 3]
        if len(tokens_alvo) < 2:
            continue
        for r in rows:
            tokens_db = [t for t in re.split(r"[^a-z0-9]+", _normalizar_nome(r["nome"])) if len(t) >= 3]
            if len(tokens_db) >= 2 and all(t in tokens_alvo for t in tokens_db):
                return dict(r)
            if len(tokens_alvo) >= 2 and all(t in tokens_db for t in tokens_alvo):
                return dict(r)
    return None


async def _salvar_anexo_paciente(
    conn,
    profissional_id: int,
    paciente_id: int,
    nome_arquivo: str,
    mime_type: str | None,
    dados: bytes,
    criado_em: datetime | None = None,
) -> bool:
    """Salva o arquivo original em laudos_arquivos + laudos se ainda não existir igual."""
    if not dados:
        return False

    nome_limpo = Path(nome_arquivo).name[:255] or "documento"
    tamanho = len(dados)
    ja_existe = await conn.fetchval(
        """
        SELECT id FROM laudos
        WHERE profissional_id = $1 AND paciente_id = $2
          AND lower(nome) = lower($3) AND COALESCE(tamanho_bytes, 0) = $4
        LIMIT 1
        """,
        profissional_id,
        paciente_id,
        nome_limpo,
        tamanho,
    )
    if ja_existe:
        return False

    mime_final = (
        mime_type
        or mimetypes.guess_type(nome_limpo)[0]
        or "application/octet-stream"
    )[:120]
    token = secrets.token_urlsafe(24)

    await conn.execute(
        """
        INSERT INTO laudos_arquivos (token, profissional_id, nome_arquivo, mime_type, dados)
        VALUES ($1, $2, $3, $4, $5)
        """,
        token,
        profissional_id,
        nome_limpo,
        mime_final,
        dados,
    )
    data_registro_anexo = criado_em or datetime.now()
    await conn.execute(
        """
        INSERT INTO laudos (profissional_id, paciente_id, nome, url, tamanho_bytes, criado_em)
        VALUES ($1, $2, $3, $4, $5, $6)
        """,
        profissional_id,
        paciente_id,
        nome_limpo,
        f"{PUBLIC_API_BASE}/publico/anexos/{token}",
        tamanho,
        data_registro_anexo,
    )
    return True


async def processar_arquivos_paciente(
    profissional_id: int,
    nome_sugerido: str,
    arquivos: list[tuple[str, str | None, bytes]],
    modo: str = "pacientes",
    tag_lote: str | None = None,
    file_dates: dict[str, datetime] | None = None,
) -> dict:
    """Processa os arquivos de um único paciente: cadastra/vincula, extrai evoluções e anexa originais."""
    textos = []
    for nome_arq, _mime, dados in arquivos:
        txt = _extrair_texto_bytes(nome_arq, dados)
        if txt.strip():
            textos.append(f"--- Documento: {Path(nome_arq).name} ---\n{txt}")

    texto_completo = "\n\n".join(textos)
    dados_ia = await _processar_paciente_com_ia(nome_sugerido, texto_completo, modo=modo)
    if not dados_ia:
        dados_ia = {}

    nome_paciente = (dados_ia.get("nome") or _limpar_nome_sugerido(nome_sugerido)).strip()[:150]
    telefone = dados_ia.get("telefone")
    if telefone:
        telefone = re.sub(r"\D", "", str(telefone))
    if not telefone or len(telefone) < 8:
        telefone = f"sem-tel-{uuid.uuid4().hex[:10]}"

    email = (dados_ia.get("email") or "").strip() or None
    cpf = (dados_ia.get("cpf") or "").strip() or None
    data_nasc = None
    if dados_ia.get("data_nascimento"):
        try:
            data_nasc = datetime.strptime(dados_ia["data_nascimento"], "%Y-%m-%d").date()
        except ValueError:
            data_nasc = None

    tipo_atendimento = (
        dados_ia.get("tipo_atendimento")
        if dados_ia.get("tipo_atendimento") in ("individual", "casal", "pais")
        else "individual"
    )
    tipo_procedimento = dados_ia.get("tipo_procedimento") or (
        "avaliacao_neuropsicologica" if modo == "testes_neuro" else "consulta_psicologica"
    )
    tags = dados_ia.get("tags") or []
    if not isinstance(tags, list):
        tags = []
    if modo == "testes_neuro" and "Avaliação Neuropsicológica" not in tags:
        tags.append("Avaliação Neuropsicológica")
    origem_pasta = (tag_lote or "").strip()[:80] or None

    async with db.pool.acquire() as conn:
        candidatos = (
            [nome_paciente, _limpar_nome_sugerido(nome_sugerido), nome_sugerido]
            if modo == "testes_neuro"
            else [_limpar_nome_sugerido(nome_sugerido), nome_paciente]
        )
        existente = await _buscar_paciente_existente(
            conn,
            profissional_id,
            candidatos,
            permitir_fuzzy=(modo == "testes_neuro"),
        )

        if existente:
            paciente_id = existente["id"]
            nome_paciente = existente["nome"]
            tags_atuais = list(existente.get("tags") or [])
            novas_tags = list(dict.fromkeys([*tags_atuais, *tags]))
            if novas_tags != tags_atuais:
                await conn.execute(
                    "UPDATE pacientes SET tags = $1 WHERE id = $2 AND profissional_id = $3",
                    novas_tags,
                    paciente_id,
                    profissional_id,
                )
            if origem_pasta:
                await conn.execute(
                    "UPDATE pacientes SET origem_pasta = $1 WHERE id = $2 AND profissional_id = $3",
                    origem_pasta,
                    paciente_id,
                    profissional_id,
                )
            criado_agora = False
        else:
            colisao_tel = await conn.fetchval(
                "SELECT id FROM pacientes WHERE profissional_id = $1 AND telefone = $2",
                profissional_id,
                telefone,
            )
            if colisao_tel:
                telefone = f"sem-tel-{uuid.uuid4().hex[:10]}"

            paciente_id = await conn.fetchval(
                """
                INSERT INTO pacientes (
                    profissional_id, nome, telefone, email, cpf,
                    data_nascimento, tipo_atendimento, tipo_procedimento,
                    status, tags, origem_pasta, criado_em
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ativo', $9, $10, now())
                RETURNING id
                """,
                profissional_id,
                nome_paciente,
                telefone,
                email,
                cpf,
                data_nasc,
                tipo_atendimento,
                tipo_procedimento,
                tags,
                origem_pasta,
            )
            criado_agora = True

        evolucoes_criadas = 0
        for evo in dados_ia.get("evolucoes", []):
            demanda = (evo.get("demanda") or "").strip()
            intervencao = (evo.get("intervencao") or "").strip()
            evolucao = (evo.get("evolucao") or "").strip()
            encaminhamentos = (evo.get("encaminhamentos") or "").strip() or None

            if not (demanda or intervencao or evolucao):
                continue

            data_evo = date.today()
            if evo.get("data_registro"):
                try:
                    data_evo = datetime.strptime(evo["data_registro"], "%Y-%m-%d").date()
                except ValueError:
                    data_evo = date.today()

            await conn.execute(
                """
                INSERT INTO prontuario_evolucoes (
                    profissional_id, paciente_id, data_registro,
                    demanda, intervencao, evolucao, encaminhamentos,
                    criado_em, atualizado_em
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now())
                """,
                profissional_id,
                paciente_id,
                data_evo,
                demanda or "Atendimento psicológico clínico.",
                intervencao or "Escuta qualificada e intervenções clínicas.",
                evolucao or "Registro importado do histórico clínico.",
                encaminhamentos,
            )
            evolucoes_criadas += 1

        anexos_salvos = 0
        datas_arquivos = file_dates or {}
        data_fallback_pasta: date | None = None
        for nome_arq, mime_arq, dados_arq in arquivos:
            dt_arq = datas_arquivos.get(Path(nome_arq).name) or datas_arquivos.get(nome_arq)
            if dt_arq and (data_fallback_pasta is None or dt_arq.date() > data_fallback_pasta):
                data_fallback_pasta = dt_arq.date()
            if Path(nome_arq).suffix.lower() in EXTENSOES_ANEXO:
                if await _salvar_anexo_paciente(
                    conn,
                    profissional_id,
                    paciente_id,
                    nome_arq,
                    mime_arq,
                    dados_arq,
                    criado_em=dt_arq,
                ):
                    anexos_salvos += 1

        tipos_doc_validos = {
            "declaracao_comparecimento",
            "atestado_psicologico",
            "relatorio_psicologico",
            "encaminhamento",
        }
        documentos_salvos = 0
        for doc_item in dados_ia.get("documentos", []) or []:
            tipo_doc = (doc_item.get("tipo") or "").strip()
            titulo_doc = (doc_item.get("titulo") or "").strip()[:200]
            conteudo_doc = (doc_item.get("conteudo_texto") or "").strip()
            if tipo_doc not in tipos_doc_validos or not conteudo_doc:
                continue
            if not titulo_doc:
                titulo_doc = tipo_doc.replace("_", " ").title()

            data_doc = data_fallback_pasta or date.today()
            if doc_item.get("data_emissao"):
                try:
                    data_doc = datetime.strptime(doc_item["data_emissao"], "%Y-%m-%d").date()
                except ValueError:
                    data_doc = data_fallback_pasta or date.today()

            ja_tem_doc = await conn.fetchval(
                """
                SELECT id FROM documentos_psicologicos
                WHERE profissional_id = $1 AND paciente_id = $2
                  AND tipo = $3 AND lower(titulo) = lower($4)
                LIMIT 1
                """,
                profissional_id,
                paciente_id,
                tipo_doc,
                titulo_doc,
            )
            if not ja_tem_doc:
                await conn.execute(
                    """
                    INSERT INTO documentos_psicologicos (
                        profissional_id, paciente_id, tipo, titulo, conteudo_texto, data_emissao, token_validacao
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                    """,
                    profissional_id,
                    paciente_id,
                    tipo_doc,
                    titulo_doc,
                    conteudo_doc,
                    data_doc,
                    secrets.token_urlsafe(24),
                )
                documentos_salvos += 1

        contrato_ia = dados_ia.get("contrato")
        if isinstance(contrato_ia, dict) and (contrato_ia.get("conteudo_texto") or "").strip():
            titulo_c = (contrato_ia.get("titulo") or "Contrato Terapêutico").strip()[:255]
            texto_c = contrato_ia["conteudo_texto"].strip()
            valor_c = contrato_ia.get("valor_sessao")
            try:
                valor_c_num = float(valor_c) if valor_c else None
                if valor_c_num is not None and valor_c_num <= 0:
                    valor_c_num = None
            except (TypeError, ValueError):
                valor_c_num = None

            ja_tem_contrato = await conn.fetchval(
                """
                SELECT id FROM contratos_terapeuticos
                WHERE profissional_id = $1 AND paciente_id = $2 AND lower(titulo) = lower($3)
                LIMIT 1
                """,
                profissional_id,
                paciente_id,
                titulo_c,
            )
            if not ja_tem_contrato:
                await conn.execute(
                    """
                    INSERT INTO contratos_terapeuticos (
                        profissional_id, paciente_id, titulo, conteudo_texto, valor_sessao, token_assinatura
                    ) VALUES ($1, $2, $3, $4, $5, $6)
                    """,
                    profissional_id,
                    paciente_id,
                    titulo_c,
                    texto_c,
                    valor_c_num,
                    secrets.token_urlsafe(24),
                )

    return {
        "id": paciente_id,
        "nome": nome_paciente,
        "criado": criado_agora,
        "evolucoes": evolucoes_criadas,
        "anexos": anexos_salvos,
        "documentos": documentos_salvos,
        "tags": tags,
    }


async def processar_zip_historico(
    profissional_id: int, zip_bytes: bytes, modo: str = "pacientes", tag_lote: str | None = None
) -> dict:
    """Descompacta o ZIP em ambiente temporário seguro e importa pacientes, prontuários e anexos."""
    logger.info(
        "Iniciando importação de ZIP (%s) para profissional_id=%s (tamanho=%s bytes)",
        modo,
        profissional_id,
        len(zip_bytes),
    )

    with tempfile.TemporaryDirectory() as temp_dir:
        temp_path = Path(temp_dir)
        arquivo_zip = temp_path / "upload.zip"
        arquivo_zip.write_bytes(zip_bytes)

        try:
            with zipfile.ZipFile(arquivo_zip, "r") as zf:
                zf.extractall(temp_path / "extraido")
        except zipfile.BadZipFile:
            raise ValueError("O arquivo enviado não é um arquivo ZIP válido.")

        pasta_raiz = temp_path / "extraido"
        itens_raiz = [p for p in pasta_raiz.iterdir() if not p.name.startswith(".") and p.name != "__MACOSX"]
        # Se o ZIP tiver uma única pasta wrapper (ex: "Pacientes Lorraini/Joao/..."), entra nela
        if len(itens_raiz) == 1 and itens_raiz[0].is_dir():
            subitens = [p for p in itens_raiz[0].iterdir() if not p.name.startswith(".")]
            if any(p.is_dir() for p in subitens) or modo == "testes_neuro":
                pasta_raiz = itens_raiz[0]

        pacientes_arquivos: dict[str, list[Path]] = {}
        for root, _dirs, files in os.walk(pasta_raiz):
            if "__MACOSX" in root or "/." in root:
                continue

            caminho_atual = Path(root)
            arquivos_validos = [
                caminho_atual / f
                for f in files
                if not f.startswith(".")
                and not f.startswith("~$")
                and Path(f).suffix.lower() in EXTENSOES_ANEXO
            ]
            if not arquivos_validos:
                continue

            if caminho_atual != pasta_raiz:
                rel = caminho_atual.relative_to(pasta_raiz)
                nome_pasta = rel.parts[0]
                pacientes_arquivos.setdefault(nome_pasta, []).extend(arquivos_validos)
            else:
                for arq in arquivos_validos:
                    nome_base = arq.stem.split(" - ")[0].split("_")[0]
                    pacientes_arquivos.setdefault(nome_base, []).append(arq)

        if not pacientes_arquivos:
            raise ValueError("Nenhum documento (.docx, .pdf, .txt, imagem) encontrado dentro do arquivo ZIP.")

        pacientes_cadastrados = []
        total_evolucoes = 0
        total_anexos = 0

        for nome_sugerido, caminhos in pacientes_arquivos.items():
            lista_bytes = [(c.name, None, c.read_bytes()) for c in caminhos]
            res = await processar_arquivos_paciente(
                profissional_id, nome_sugerido, lista_bytes, modo=modo, tag_lote=tag_lote
            )
            pacientes_cadastrados.append(res)
            total_evolucoes += res["evolucoes"]
            total_anexos += res["anexos"]

        return {
            "ok": True,
            "total_pacientes": len(pacientes_cadastrados),
            "total_evolucoes": total_evolucoes,
            "total_anexos": total_anexos,
            "pacientes": pacientes_cadastrados,
        }
