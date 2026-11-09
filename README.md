# Noroeste Clinic (nome provisório)

Sistema de agenda e gestão para psicólogos, multi-profissional. Cada psicólogo enxerga só os próprios dados (RLS do Postgres). Login com Clerk (e-mail e Google), painel **só por convite**.

> Este repositório é independente do sistema em produção de outro cliente: nenhum banco, chave, domínio ou servidor é compartilhado. `scripts/checar-isolamento.sh` falha o build se aparecer qualquer referência a essa infraestrutura.

## Como subir (local)

```bash
cp .env.example .env            # preencher CLERK_* e as senhas (nunca commitar o .env)
docker compose up -d db         # Postgres 16 em 127.0.0.1:55432
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
set -a && . ../.env && set +a
.venv/bin/python scripts/migrar.py          # aplica esquema + migrações e cria o app_user
.venv/bin/uvicorn app.main:app --port 8001  # API
cd ../frontend && cp ... .env.local         # NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, API_URL, NEXT_PUBLIC_API_URL
npm install && npm run dev                  # http://localhost:3000
```

Variáveis: ver `.env.example`. O backend usa `DATABASE_URL` (papel `app_user`, sem BYPASSRLS); migrações usam `DATABASE_URL_MIGRACAO` (dono).

## Convidar um psicólogo

```bash
cd backend && set -a && . ../.env && set +a
.venv/bin/python -m app.convites email@exemplo.com
```

Na primeira entrada, o e-mail verificado do Clerk é conferido contra os convites; sem convite, a pessoa vê `/sem-acesso` e nada é criado. Pacientes se cadastram livremente em `/agendar/<slug>`.

## Testes

```bash
cd backend && .venv/bin/pytest -q                  # esquema, convites, TenantPool, auth, isolamento (SQL e API)
cd frontend && npx tsc --noEmit
E2E_EMAIL_CONVIDADO=... E2E_EMAIL_NAO_CONVIDADO=... npx playwright test   # precisa das chaves do Clerk e do backend no ar
```

## Limites conhecidos

1. Uma linha pode apontar por FK para `locais`/`pacientes` de outro profissional se a API não validar; as rotas validam `profissional_id` e os testes de isolamento cobrem o comportamento observável.
2. O bot de WhatsApp e os laços de fundo estão **desligados** (`BOT_HABILITADO=false`). Para ligá-los é preciso contexto por profissional neles e `profissional_id` preenchido em `whatsapp_mensagens_processadas` (etapa do WhatsApp).
3. Em produção (Neon): usar a URL **direta** (sem `-pooler`, o contexto de linha é por conexão) e definir uma senha forte para o `app_user`. Em dev local a senha é a dos testes e o papel é compartilhado no cluster.
4. Conferência manual pendente: login com Google e cadastro de paciente em `/agendar/<slug>/entrar`.
