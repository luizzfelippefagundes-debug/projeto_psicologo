"""Popula uma conta de DEMONSTRAÇÃO com dados fictícios (pacientes, agenda, financeiro, prontuário...).

Uso (da pasta backend, com o .env do ambiente carregado):
    .venv/bin/python scripts/popular_demo.py email@exemplo.com            # popula
    .venv/bin/python scripts/popular_demo.py email@exemplo.com --limpar   # apaga os dados da conta e popula de novo

Regras de segurança:
- Só mexe nas linhas do profissional dono do e-mail informado (profissional_id dele).
- O profissional precisa já existir (ter entrado uma vez no sistema com convite).
- Fora do banco local, recusa rodar no profissional id=1 (conta real em produção).
- Também liga o tema 'landing' nessa conta.
Usa DATABASE_URL_MIGRACAO (dono do banco, ignora RLS), então o filtro por profissional_id é obrigatório
em todo comando — não remova.
"""

import asyncio
import os
import random
import secrets
import sys
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import asyncpg
import json

TZ = ZoneInfo("America/Sao_Paulo")
VALOR = 200

PACIENTES = [
    ("Ana Beatriz Moreira", "individual", "terapia", ["ansiedade"]),
    ("Bruno Henrique Lopes", "individual", "consulta_psicologica", ["estresse", "trabalho"]),
    ("Carla Fernandes Rocha", "individual", "terapia", ["luto"]),
    ("Daniel e Paula Siqueira", "casal", "plano_casal", ["casal", "comunicação"]),
    ("Eduarda Martins Pinto", "individual", "avaliacao_neuropsicologica", ["TDAH"]),
    ("Felipe Augusto Ramos", "individual", "terapia", ["depressão"]),
    ("Gabriela Souza Nunes", "individual", "plano_terapeutico", ["autoestima"]),
    ("Heitor Campos Vieira", "individual", "plano_neurodesenvolvimento", ["infantil", "TEA"]),
    ("Isabela Duarte Lima", "individual", "terapia", ["ansiedade", "sono"]),
    ("João Pedro Carvalho", "individual", "consulta_psicologica", ["orientação vocacional"]),
    ("Larissa Teixeira Gomes", "individual", "terapia", ["pânico"]),
    ("Marcos Vinícius Prado", "individual", "terapia", ["burnout"]),
    ("Natália Ribeiro Costa", "individual", "plano_terapeutico", ["relacionamentos"]),
    ("Otávio Mendes Barros", "individual", "terapia", ["TOC"]),
    ("Patrícia Alves Freitas", "individual", "terapia", ["maternidade"]),
    ("Rafael Cardoso Melo", "individual", "consulta_psicologica", ["ansiedade"]),
    ("Sofia Azevedo Monteiro", "individual", "terapia", ["adolescente"]),
    ("Thiago e Renata Batista", "casal", "plano_casal", ["casal"]),
    ("Vitória Cunha Santos", "individual", "terapia", ["autoestima"]),
    ("William Rocha Dias", "individual", "terapia", ["luto"]),
]

EVOLUCOES = [
    ("Relata aumento da ansiedade antes de reuniões no trabalho.",
     "Psicoeducação sobre ansiedade; técnica de respiração diafragmática.",
     "Paciente engajado, compreendeu o ciclo da ansiedade. Tarefa: registro de pensamentos."),
    ("Dificuldade de sono e ruminação noturna.",
     "Higiene do sono e reestruturação cognitiva de pensamentos catastróficos.",
     "Relata leve melhora na qualidade do sono ao longo da semana."),
    ("Conflitos frequentes na comunicação do casal.",
     "Treino de comunicação não violenta e escuta ativa.",
     "Casal conseguiu identificar padrões de escalada. Combinaram pausas nas discussões."),
    ("Sentimentos de tristeza relacionados à perda recente.",
     "Acolhimento e elaboração do luto; validação emocional.",
     "Paciente conseguiu falar sobre memórias afetivas; choro presente e acolhido."),
    ("Baixa autoestima e autocrítica intensa.",
     "Identificação de crenças centrais; exercício de autocompaixão.",
     "Reconhece a voz autocrítica com mais clareza. Seguimos com diário de conquistas."),
]


def dt(d: date, h: int, m: int = 0) -> datetime:
    return datetime.combine(d, time(h, m), tzinfo=TZ)


TRANSCRICAO_ANA = """Speaker 1 00:00:04
Oi, tudo bem? Essa semana foi mais tranquila que a anterior.

Speaker 2 00:00:09
Que bom ouvir isso. O que você percebe que ajudou?

Speaker 1 00:00:15
Fiz a respiração antes da reunião de segunda. Ainda senti o coração acelerar, mas não travei na apresentação.

Speaker 2 00:00:27
Isso é um avanço importante. E os pensamentos de "vou passar vergonha", apareceram?

Speaker 1 00:00:35
Apareceram, mas eu anotei no registro como você pediu e consegui questionar um pouco.

Speaker 2 00:00:44
Ótimo. Vamos olhar juntas esse registro e ver que evidências você encontrou contra esse pensamento.

Speaker 1 00:00:52
Tá. E o sono melhorou também, só acordei uma vez de madrugada.
"""

RESUMO_ANA = """**Resumo da sessão**

- Paciente relata redução da ansiedade antecipatória antes de reuniões.
- Aplicou a respiração diafragmática e o registro de pensamentos com sucesso.
- Melhora do sono: apenas um despertar noturno na semana.

**Próximos passos**

- Manter registro de pensamentos.
- Introduzir exposição gradual: conduzir a próxima reunião de equipe."""

ANAMNESE_ANA = {
    "nome_completo": "Ana Beatriz Moreira", "data_nascimento": "1994-03-12", "sexo": "Feminino",
    "endereco": "Rua Aleixo Netto, 450 - Praia do Canto, Vitória/ES", "telefone": "(27) 99000-1234",
    "profissao": "Analista de marketing",
    "encaminhamento": "Indicação de uma amiga que já fez terapia na clínica.",
    "inicio_sintomas": "Há cerca de 1 ano, após promoção no trabalho.",
    "fatores_desencadeantes": "Apresentações em público, prazos curtos e cobranças da liderança.",
    "frequencia_intensidade": "Crises de ansiedade 2 a 3 vezes por semana, intensidade moderada a alta.",
    "tratamentos_anteriores": "Fez 4 meses de terapia em 2019; nunca usou medicação psiquiátrica.",
    "avc": False, "traumatismo_craniano": True, "traumatismo_detalhe": "Queda de bicicleta aos 15 anos, sem sequelas.", "epilepsia": False, "tumores_cerebrais": False,
    "enxaquecas_frequentes": True, "doenca_neurodegenerativa": False,
    "infarto": False, "arritmia": True, "marca_passo": False,
    "cirurgias": "Apendicectomia em 2012.", "implante_coclear": False,
    "internacoes": "Somente na cirurgia de apêndice.",
    "medicamentos_atuais": "Anticoncepcional oral.", "alergias": "Dipirona.",
    "depressao": True, "ansiedade": True, "tea": False, "tdah": False,
    "doencas_neurologicas_familia": "Avó materna teve AVC aos 78 anos.",
    "transtornos_psiquiatricos_familia": "Mãe com histórico de ansiedade generalizada.",
    "qualidade_sono": "Dificuldade para iniciar o sono; acorda cansada.",
    "uso_alcool": True, "uso_alcool_frequencia": "Socialmente, fins de semana.",
    "tabagismo": True, "tabagismo_quantidade": "3 a 5 cigarros em dias de estresse", "uso_drogas_ilicitas": "Não.",
    "funcao_a_trabalhar": "Humor e regulação da ansiedade.",
}

PLAUD_OUTROS = [
    ("Sessão - luto e memórias", "Paciente trouxe lembranças do pai; elaboração do luto com acolhimento.",
     "Trabalho com memórias afetivas e rituais de despedida."),
    ("Sessão de casal - comunicação", "Casal praticou a técnica do falante-ouvinte; menos interrupções.",
     "Treino de comunicação e acordos para pausas nas discussões."),
    ("Sessão - burnout e limites", "Paciente identificou sinais de esgotamento e listou limites no trabalho.",
     "Psicoeducação sobre burnout e plano de autocuidado."),
]


async def popular_ana_e_plaud(conn, pid, ativos, sessoes_concluidas, hoje) -> None:
    """Ana Beatriz (1º paciente) com todas as abas preenchidas + gravações do Plaud."""
    ana = ativos[0]
    await conn.execute(
        "UPDATE pacientes SET cpf = '123.456.789-09', anotacoes = $2 WHERE id = $1 AND profissional_id = $3",
        ana,
        "Prefere horários no fim da tarde. Responde melhor a tarefas escritas entre sessões.\n"
        "Atenção: alergia a dipirona. Mãe também faz acompanhamento psicológico.\n"
        "Meta combinada: conduzir a reunião mensal da equipe até o fim do semestre.",
        pid,
    )
    sess_ana = [x for x in sessoes_concluidas if x[1] == ana]
    # Prontuário: evolução em TODAS as sessões concluídas dela (as genéricas podem já ter algumas).
    await conn.execute("DELETE FROM prontuario_evolucoes WHERE paciente_id = $1 AND profissional_id = $2", ana, pid)
    etapas = [
        ("Ansiedade antes de reuniões e insônia inicial.", "Acolhimento, contrato terapêutico e psicoeducação sobre ansiedade.",
         "Paciente compreendeu o modelo cognitivo. Aplicados BAI (31) e BDI-II (12)."),
        ("Pensamentos catastróficos sobre desempenho.", "Registro de pensamentos disfuncionais (RPD).",
         "Identificou o pensamento 'vou passar vergonha' como recorrente."),
        ("Sintomas físicos de ansiedade (taquicardia, tensão).", "Treino de respiração diafragmática e relaxamento muscular.",
         "Relata uso da respiração em 2 situações na semana, com alívio parcial."),
        ("Dificuldade de dormir.", "Higiene do sono e técnica de adiamento da preocupação.",
         "Sono melhorou: latência reduziu de ~60 para ~25 minutos."),
        ("Evitação de falar em público.", "Hierarquia de exposição gradual.",
         "Conduziu uma pauta curta na reunião; ansiedade 6/10, abaixo do previsto (9/10)."),
    ]
    for i, (sid, _, d) in enumerate(sess_ana):
        dem, interv, evol = etapas[min(i, len(etapas) - 1)] if i < len(etapas) else (
            "Manutenção dos ganhos e prevenção de recaída.", "Revisão das técnicas e planejamento de metas.",
            "Paciente estável, BAI atual 14. Mantém registro de pensamentos.")
        await conn.execute(
            "INSERT INTO prontuario_evolucoes (profissional_id, paciente_id, sessao_id, data_registro, demanda, intervencao, "
            "evolucao, encaminhamentos, notas_confidenciais) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
            pid, ana, sid, d, dem, interv, evol,
            "Avaliação com clínico geral para investigar enxaqueca." if i == 0 else None,
            "Relata conflito antigo com a chefia; aprofundar com cuidado." if i == 1 else None,
        )
    # Anamnese respondida.
    await conn.execute(
        "INSERT INTO anamnese_respostas (profissional_id, paciente_id, token, tipo_formulario, respostas, enviado_em, respondido_em) "
        "VALUES ($1,$2,$3,'adulto',$4::jsonb,$5,$6)",
        pid, ana, secrets.token_urlsafe(16), json.dumps(ANAMNESE_ANA, ensure_ascii=False),
        datetime.now(TZ) - timedelta(days=45), datetime.now(TZ) - timedelta(days=44),
    )
    # Pacote, recibo, documentos e laudo.
    await conn.execute(
        "INSERT INTO pacotes_sessoes (profissional_id, paciente_id, nome, quantidade_total, quantidade_utilizada, valor_total, "
        "status, status_pagamento, forma_pagamento, data_contratacao, data_validade, observacoes) "
        "VALUES ($1,$2,'Plano Terapêutico - 12 sessões',12,$3,2160,'ativo','pago','pix',$4,$5,'Desconto de 10% no pacote.')",
        pid, ana, min(len(sess_ana), 12), hoje - timedelta(days=42), hoje + timedelta(days=90),
    )
    n_rec = await conn.fetchval("SELECT count(*) FROM recibos WHERE profissional_id = $1", pid)
    await conn.execute(
        "INSERT INTO recibos (profissional_id, paciente_id, numero_recibo, valor, valor_extenso, forma_pagamento, mes_referencia, "
        "datas_sessoes, descricao, token_validacao, status, data_emissao) VALUES "
        "($1,$2,$3,2160,'dois mil cento e sessenta reais','pix','pacote',$4,"
        "'Referente ao Plano Terapêutico de 12 sessões de psicoterapia.',$5,'emitido',$6)",
        pid, ana, f"REC-{hoje.year}-{n_rec + 1:04d}", [d.isoformat() for _, _, d in sess_ana[:4]],
        secrets.token_urlsafe(32), hoje - timedelta(days=42),
    )
    docs = [
        ("declaracao_comparecimento", "Declaração de Comparecimento",
         "Declaro, para os devidos fins, que Ana Beatriz Moreira compareceu à sessão de psicoterapia nesta data, das 17h às 17h50."),
        ("atestado_psicologico", "Atestado Psicológico",
         "Atesto que Ana Beatriz Moreira encontra-se em acompanhamento psicológico, necessitando de afastamento de suas "
         "atividades laborais por 2 (dois) dias, a contar desta data."),
        ("relatorio_psicologico", "Relatório Psicológico",
         "Ana Beatriz Moreira está em psicoterapia de abordagem cognitivo-comportamental desde há 6 semanas, com demanda de "
         "ansiedade relacionada ao trabalho. Observa-se redução dos sintomas ansiosos e melhora do sono. Recomenda-se a "
         "continuidade do acompanhamento."),
    ]
    for i, (tipo, titulo, texto) in enumerate(docs):
        await conn.execute(
            "INSERT INTO documentos_psicologicos (profissional_id, paciente_id, tipo, titulo, conteudo_texto, data_emissao, token_validacao) "
            "VALUES ($1,$2,$3,$4,$5,$6,$7)",
            pid, ana, tipo, titulo, texto, hoje - timedelta(days=3 + i * 9), secrets.token_urlsafe(32),
        )
    await conn.execute(
        "INSERT INTO laudos (profissional_id, paciente_id, nome, url, tamanho_bytes) "
        "VALUES ($1,$2,'Laudo psicológico - Ana Beatriz.pdf','/demo/laudo-demonstracao.pdf',2291)",
        pid, ana,
    )
    # Plaud: 3 gravações da Ana ligadas às últimas sessões dela.
    for sid, _, d in sess_ana[-3:]:
        gravado = dt(d, 17, 2)
        await conn.execute(
            "INSERT INTO plaud_gravacoes (profissional_id, sessao_id, transcricao, resumo, texto_curto, titulo, gravado_em, "
            "payload_bruto, recebido_em, vinculado_em) VALUES ($1,$2,$3,$4,$5,$6,$7,'{}'::jsonb,$8,$8)",
            pid, sid, TRANSCRICAO_ANA, RESUMO_ANA, "Redução da ansiedade antecipatória; sono melhor.",
            f"Sessão Ana Beatriz - {d.strftime('%d/%m')}", gravado, gravado + timedelta(hours=1),
        )
    # Outros pacientes: uma gravação ligada à última sessão de cada.
    for (titulo, resumo, curto), pac in zip(PLAUD_OUTROS, ativos[3:6]):
        ult = [x for x in sessoes_concluidas if x[1] == pac]
        if not ult:
            continue
        sid, _, d = ult[-1]
        gravado = dt(d, 10)
        await conn.execute(
            "INSERT INTO plaud_gravacoes (profissional_id, sessao_id, transcricao, resumo, texto_curto, titulo, gravado_em, "
            "payload_bruto, recebido_em, vinculado_em) VALUES ($1,$2,$3,$4,$5,$6,$7,'{}'::jsonb,$8,$8)",
            pid, sid, f"Speaker 1 00:00:05\n{curto}\n\nSpeaker 2 00:00:20\nVamos aprofundar isso hoje.",
            f"**Resumo**\n\n- {resumo}", curto, titulo, gravado, gravado + timedelta(hours=1),
        )
    # Duas gravações recentes ainda sem paciente (pra mostrar o vínculo manual).
    for i, titulo in enumerate(["Gravação 14:00 - sem paciente identificado", "Gravação 09:30 - sem paciente identificado"]):
        gravado = datetime.now(TZ) - timedelta(days=i + 1, hours=2)
        await conn.execute(
            "INSERT INTO plaud_gravacoes (profissional_id, transcricao, resumo, texto_curto, titulo, gravado_em, payload_bruto, recebido_em) "
            "VALUES ($1,$2,$3,$4,$5,$6,'{}'::jsonb,$7)",
            pid, "Speaker 1 00:00:03\nBom dia, desculpa o atraso.\n\nSpeaker 2 00:00:08\nSem problema, vamos começar.",
            "**Resumo**\n\n- Sessão de acompanhamento; paciente relata semana estável.", "Semana estável.",
            titulo, gravado, gravado + timedelta(minutes=55),
        )


async def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("uso: popular_demo.py <email|id> [--limpar]")
    email = sys.argv[1].strip().lower()
    limpar = "--limpar" in sys.argv
    rnd = random.Random(42)

    conn = await asyncpg.connect(os.environ["DATABASE_URL_MIGRACAO"])
    try:
        if email.isdigit():  # também aceita o id do profissional
            prof = await conn.fetchrow("SELECT id, nome FROM profissionais WHERE id = $1", int(email))
        else:
            prof = await conn.fetchrow("SELECT id, nome FROM profissionais WHERE lower(email) = $1", email)
        if prof is None:
            sys.exit(f"profissional {email} não existe: convide e entre uma vez no sistema antes.")
        pid = prof["id"]
        local = any(h in os.environ["DATABASE_URL_MIGRACAO"] for h in ("@127.0.0.1", "@localhost"))
        if pid == 1 and not local:
            sys.exit("recusado: id=1 é a conta real em produção.")

        async with conn.transaction():
            tem = await conn.fetchval("SELECT count(*) FROM pacientes WHERE profissional_id = $1", pid)
            if tem and not limpar:
                sys.exit(f"{email} já tem {tem} pacientes. Use --limpar para apagar e popular de novo.")
            if limpar:
                for t in ["recibos", "documentos_psicologicos", "prontuario_evolucoes", "plaud_gravacoes",
                          "sessoes", "pacotes_sessoes", "anamnese_respostas", "lista_espera",
                          "bloqueios_horario", "regras_horario", "conversas_escalonadas", "laudos",
                          "pacientes", "locais"]:
                    await conn.execute(f"DELETE FROM {t} WHERE profissional_id = $1", pid)

            await conn.execute(
                "UPDATE profissionais SET tema = 'landing', valor_consulta = $2, nome_secretaria = COALESCE(nome_secretaria, 'Clara'), "
                "crp = COALESCE(crp, '16/12345'), especialidade = COALESCE(especialidade, 'Psicologia Clínica - TCC'), "
                "endereco_consultorio = COALESCE(endereco_consultorio, 'Av. Nossa Senhora da Penha, 1200 - Sala 504, Vitória/ES') "
                "WHERE id = $1",
                pid, VALOR,
            )

            local_id = await conn.fetchval(
                "INSERT INTO locais (profissional_id, nome, endereco) VALUES ($1, 'Consultório Praia do Canto', "
                "'Av. Nossa Senhora da Penha, 1200 - Sala 504, Vitória/ES') RETURNING id",
                pid,
            )
            for dia in range(1, 6):  # seg a sex
                await conn.execute(
                    "INSERT INTO regras_horario (profissional_id, local_id, dia_semana, hora_inicio, hora_fim) "
                    "VALUES ($1, $2, $3, '08:00', '12:00'), ($1, $2, $3, '14:00', '19:00')",
                    pid, local_id, dia,
                )

            hoje = datetime.now(TZ).date()
            pacientes = []
            for i, (nome, tipo_at, proc, tags) in enumerate(PACIENTES):
                criado = datetime.now(TZ) - timedelta(days=rnd.randint(0, 41), hours=rnd.randint(0, 8))
                nasc = date(rnd.randint(1975, 2008), rnd.randint(1, 12), rnd.randint(1, 28))
                primeiro = nome.split()[0].lower()
                pac_id = await conn.fetchval(
                    "INSERT INTO pacientes (profissional_id, nome, telefone, email, data_nascimento, tipo_atendimento, "
                    "tipo_procedimento, status, consentimento_lgpd, consentimento_lgpd_data, criado_em, tags) "
                    "VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true,$9,$9,$10) RETURNING id",
                    pid, nome, f"5527990{i:02d}{rnd.randint(1000, 9999)}", f"{primeiro}.demo@exemplo.com",
                    nasc, tipo_at, proc, "inativo" if i >= 18 else "ativo", criado, tags,
                )
                pacientes.append(pac_id)
            ativos = pacientes[:18]

            # Agenda: 6 semanas pra trás + 2 pra frente, horários fixos semanais por paciente.
            horarios = [8, 9, 10, 11, 14, 15, 16, 17, 18]
            ocupado = set()
            sessoes_concluidas = []
            inicio_semana = hoje - timedelta(days=hoje.weekday())
            # Hoje (se for dia útil): reserva a maior parte dos horários que ainda vão acontecer,
            # pra agenda do dia ficar cheia na demonstração.
            agora_h = datetime.now(TZ).hour
            hoje_livres = [h for h in horarios if h > agora_h] if hoje.weekday() < 5 else []
            n_hoje = sum(1 for i in range(len(ativos)) if i % 3 != 2)
            hoje_livres = hoje_livres[:n_hoje]
            for h in hoje_livres:  # reserva antes, pra sorteio nenhum cair em cima
                ocupado.add((hoje.weekday(), h))
            fixos = []  # (paciente, dia_semana, hora)
            for idx, pac_id in enumerate(ativos):
                if hoje_livres and idx % 3 != 2:
                    hora = hoje_livres.pop(0)
                    dia_sem = hoje.weekday()
                else:
                    dia_sem, hora = rnd.randint(0, 4), rnd.choice(horarios)
                    while (dia_sem, hora) in ocupado:
                        dia_sem, hora = rnd.randint(0, 4), rnd.choice(horarios)
                ocupado.add((dia_sem, hora))
                fixos.append((pac_id, dia_sem, hora))
                # Metade dos pacientes vem duas vezes por semana.
                if idx % 2 == 0:
                    d2, h2 = rnd.randint(0, 4), rnd.choice(horarios)
                    while (d2, h2) in ocupado:
                        d2, h2 = rnd.randint(0, 4), rnd.choice(horarios)
                    ocupado.add((d2, h2))
                    fixos.append((pac_id, d2, h2))
            for pac_id, dia_sem, hora in fixos:
                for w in range(-6, 4):
                    d = inicio_semana + timedelta(weeks=w, days=dia_sem)
                    if w < 0 and rnd.random() < 0.15:
                        continue  # semana passada sem sessão
                    inicio = dt(d, hora)
                    passado = inicio < datetime.now(TZ)
                    if passado:
                        status = "cancelada" if rnd.random() < 0.08 else "concluida"
                    else:
                        status = "confirmada"
                    pago = status == "concluida" and rnd.random() < 0.85
                    modalidade = "teleconsulta" if rnd.random() < 0.25 else "presencial"
                    sid = await conn.fetchval(
                        "INSERT INTO sessoes (profissional_id, paciente_id, local_id, data_hora, duracao_minutos, data_hora_fim, "
                        "modalidade, link_teleconsulta, status, status_pagamento, valor_cobrado, forma_pagamento, data_pagamento) "
                        "VALUES ($1,$2,$3,$4,50,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id",
                        pid, pac_id, local_id, inicio, inicio + timedelta(minutes=50), modalidade,
                        "https://meet.google.com/demo-sessao" if modalidade == "teleconsulta" else None,
                        status, "pago" if pago else "pendente", VALOR,
                        rnd.choice(["pix", "pix", "pix", "cartao", "transferencia"]) if pago else None,
                        d if pago else None,
                    )
                    if status == "concluida":
                        sessoes_concluidas.append((sid, pac_id, d))

            # Prontuário: evolução nas últimas sessões concluídas.
            for sid, pac_id, d in sessoes_concluidas[-40:]:
                dem, interv, evol = rnd.choice(EVOLUCOES)
                await conn.execute(
                    "INSERT INTO prontuario_evolucoes (profissional_id, paciente_id, sessao_id, data_registro, demanda, "
                    "intervencao, evolucao, encaminhamentos) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
                    pid, pac_id, sid, d, dem, interv, evol, None,
                )

            # Pacotes.
            for pac_id, nome_pac, qtd, usado in [(ativos[3], "Plano Casal - 8 sessões", 8, 5),
                                                  (ativos[6], "Plano Terapêutico - 10 sessões", 10, 4)]:
                await conn.execute(
                    "INSERT INTO pacotes_sessoes (profissional_id, paciente_id, nome, quantidade_total, quantidade_utilizada, "
                    "valor_total, status, status_pagamento, forma_pagamento, data_contratacao, data_validade) "
                    "VALUES ($1,$2,$3,$4,$5,$6,'ativo','pago','pix',$7,$8)",
                    pid, pac_id, nome_pac, qtd, usado, qtd * VALOR * 0.9, hoje - timedelta(days=40), hoje + timedelta(days=80),
                )

            # Recibos.
            mes_ant = (hoje.replace(day=1) - timedelta(days=1))
            meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
                     "setembro", "outubro", "novembro", "dezembro"]
            for n, pac_id in enumerate(ativos[:4], start=1):
                await conn.execute(
                    "INSERT INTO recibos (profissional_id, paciente_id, numero_recibo, valor, valor_extenso, forma_pagamento, "
                    "mes_referencia, datas_sessoes, descricao, token_validacao, status, data_emissao) "
                    "VALUES ($1,$2,$3,800,'oitocentos reais','pix',$4,$5,$6,$7,'emitido',$8)",
                    pid, pac_id, f"REC-{hoje.year}-{n:04d}", f"{meses[mes_ant.month - 1]}/{mes_ant.year}",
                    [mes_ant.replace(day=d).isoformat() for d in (3, 10, 17, 24)],
                    f"Referente a 4 sessões de psicoterapia no mês de {meses[mes_ant.month - 1]}/{mes_ant.year}.",
                    secrets.token_urlsafe(32), mes_ant,
                )

            # Documentos.
            await conn.execute(
                "INSERT INTO documentos_psicologicos (profissional_id, paciente_id, tipo, titulo, conteudo_texto, data_emissao, token_validacao) "
                "VALUES ($1,$2,'declaracao_comparecimento','Declaração de Comparecimento',$3,$4,$5)",
                pid, ativos[1], "Declaro, para os devidos fins, que o(a) paciente compareceu à sessão de psicoterapia nesta data, "
                "das 14h às 14h50.", hoje - timedelta(days=5), secrets.token_urlsafe(32),
            )
            await conn.execute(
                "INSERT INTO documentos_psicologicos (profissional_id, paciente_id, tipo, titulo, conteudo_texto, data_emissao, token_validacao) "
                "VALUES ($1,$2,'encaminhamento','Encaminhamento para Psiquiatria',$3,$4,$5)",
                pid, ativos[5], "Encaminho o(a) paciente para avaliação psiquiátrica, em acompanhamento psicoterapêutico "
                "semanal por quadro de humor deprimido.", hoje - timedelta(days=12), secrets.token_urlsafe(32),
            )

            await popular_ana_e_plaud(conn, pid, ativos, sessoes_concluidas, hoje)

            # Lista de espera.
            await conn.execute(
                "INSERT INTO lista_espera (profissional_id, local_id, paciente_telefone, paciente_nome, periodo_preferido) "
                "VALUES ($1,$2,'5527998881234','Juliana Pereira','manha'), ($1,$2,'5527997774321','Lucas Andrade','tarde')",
                pid, local_id,
            )

        n_sess = await conn.fetchval("SELECT count(*) FROM sessoes WHERE profissional_id = $1", pid)
        print(f"ok: {prof['nome']} (id {pid}) — {len(pacientes)} pacientes, {n_sess} sessões, tema landing ligado")
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
