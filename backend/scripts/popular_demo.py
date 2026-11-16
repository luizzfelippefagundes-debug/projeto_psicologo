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


async def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("uso: popular_demo.py email [--limpar]")
    email = sys.argv[1].strip().lower()
    limpar = "--limpar" in sys.argv
    rnd = random.Random(42)

    conn = await asyncpg.connect(os.environ["DATABASE_URL_MIGRACAO"])
    try:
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
