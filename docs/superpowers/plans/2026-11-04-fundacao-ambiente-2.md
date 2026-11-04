# Fundação do Ambiente 2 — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar um repositório novo (`noroeste-clinic`) em que vários psicólogos entram com Clerk (Google), só por convite, e cada um enxerga apenas os próprios dados, garantido por segurança por linha (RLS) no Postgres.

**Architecture:** Cópia limpa do backend (FastAPI + asyncpg) e do frontend (Next 16) do sistema atual. O backend troca JWT/bcrypt por validação do token do Clerk; um `TenantPool` define `app.profissional_id` na conexão a cada requisição; o Postgres aplica RLS com a função `app_user` (sem BYPASSRLS). O convite é verificado no nosso banco por funções `SECURITY DEFINER`. O frontend ganha Clerk (`proxy.ts`, páginas `[[...rest]]`, `sem-acesso`, onboarding) e um *route handler* `/api/*` que injeta o token do Clerk.

**Tech Stack:** Python 3.12, FastAPI, asyncpg, PyJWT, pytest + pytest-asyncio + httpx; Postgres 16 (docker local; Neon depois); Next.js 16 (`proxy.ts`), `@clerk/nextjs`, `@clerk/localizations`, `@clerk/testing`, Playwright.

**Regra de ouro (vale para toda tarefa):** o diretório `projeto_jamily/` é **somente leitura**. Nunca rodar comando de escrita nele, nunca usar o `.env` dele, nunca apontar nada para o banco, servidor ou instância de WhatsApp dela. Todo comando abaixo roda em `noroeste-clinic/`, salvo as leituras/cópias da Tarefa 1.

**Caminhos:** `RAIZ` = `/home/luiz-felippe/Área de trabalho/Area de trabalho /empresa/projeto_psicologia/noroeste-clinic` (note o espaço depois de "Area de trabalho"; sempre usar aspas). `ORIGEM` = `…/projeto_psicologia/projeto_jamily`.

## Estrutura de arquivos (resultado final)

```
noroeste-clinic/
  .env.example                      variáveis (sem segredos)
  docker-compose.yml                só Postgres local
  scripts/checar-isolamento.sh      guarda contra referências à infraestrutura da Jamilly
  db/schema_base.sql                esquema consolidado (gerado na Tarefa 2)
  db/migracoes/001_fundacao.sql     colunas, convites, RLS, funções, papéis
  backend/app/config.py             + bot_habilitado, database_url_migracao, sem jwt_secret
  backend/app/db.py                 TenantPool + contexto (ContextVar)
  backend/app/auth.py               dependência Clerk → profissional_id (+ onboarding)
  backend/app/convites.py           (script de linha de comando) criar convite
  backend/app/main.py               remove login/cadastro/senha; gate do bot; contexto nas rotas públicas
  backend/scripts/migrar.py         aplica schema_base + migrações, cria app_user
  backend/tests/                    conftest + testes de esquema, contexto, convite, isolamento
  frontend/src/proxy.ts             clerkMiddleware
  frontend/src/app/api/[...caminho]/route.ts   proxy para o backend com Bearer do Clerk
  frontend/src/app/(auth)/entrar/[[...rest]]/page.tsx
  frontend/src/app/(auth)/cadastro/[[...rest]]/page.tsx
  frontend/src/app/sem-acesso/page.tsx
  frontend/src/app/onboarding/page.tsx + actions
  frontend/tests/e2e/               Playwright + @clerk/testing
```

---

### Task 1: Copiar o código sem segredos e sem referências à Jamilly

**Files:**
- Create: toda a árvore `backend/`, `frontend/` (cópia), `.gitignore` (já existe — acrescentar linhas), `scripts/checar-isolamento.sh`
- Delete (da cópia): scripts e arquivos específicos dela

- [ ] **Step 1: Copiar com exclusões**

```bash
RAIZ="/home/luiz-felippe/Área de trabalho/Area de trabalho /empresa/projeto_psicologia/noroeste-clinic"
ORIGEM="/home/luiz-felippe/Área de trabalho/Area de trabalho /empresa/projeto_psicologia/projeto_jamily"
EXCL=(--exclude='.env*' --exclude=node_modules --exclude=.venv --exclude=.git --exclude=.next --exclude=__pycache__ --exclude='*.pyc' --exclude=.vercel --exclude='*.log' --exclude=tsconfig.tsbuildinfo)
rsync -a "${EXCL[@]}" "$ORIGEM/backend/" "$RAIZ/backend/"
rsync -a "${EXCL[@]}" "$ORIGEM/frontend/" "$RAIZ/frontend/"
mkdir -p "$RAIZ/db" && cp "$ORIGEM/schema.sql" "$RAIZ/db/schema_origem.sql"
```

Não copiar: `docs/`, `CONTEXTO.md`, `gnt-bot/`, `send/`, `sends/`, `docker-compose.yml` original. Se `rsync` não existir, usar `tar --exclude` equivalente.

- [ ] **Step 2: Remover o que é específico dela**

```bash
cd "$RAIZ"
rm -f backend/scripts/zerar_e_provisionar_jamilly.py backend/scripts/plaud_exportar_historico.sh backend/scripts/adicionar_reset_senha.py
```

- [ ] **Step 3: Procurar referências restantes**

```bash
cd "$RAIZ"
grep -rniE "jamil|tassinari|projeto_jamily|179\.199\.133\.37|frontend-theta-weld|luiz@teste|\.neon\.tech|evolution_instance|instance.*jamilly" backend frontend db --include='*' -I \
  --exclude-dir=node_modules --exclude-dir=.next | head -60
```

Para cada ocorrência: trocar por valor neutro (ex.: em `backend/app/config.py` o default de `frontend_url` passa a `"http://localhost:3000"`; textos de interface que citam o nome dela passam a "Consultório"), ou apagar o trecho. Repetir o grep até sair vazio. Anotar no commit o que foi trocado.

- [ ] **Step 4: Escrever a guarda `scripts/checar-isolamento.sh`**

```bash
#!/usr/bin/env bash
# Falha se o código do Ambiente 2 citar a infraestrutura do sistema em produção da Jamilly.
set -euo pipefail
cd "$(dirname "$0")/.."
PADROES='jamil|tassinari|projeto_jamily|179\.199\.133\.37|frontend-theta-weld|ep-[a-z0-9-]+\.[a-z0-9-]+\.aws\.neon\.tech'
ACHADOS=$(grep -rniEI "$PADROES" backend frontend/src frontend/public db scripts .env.example docker-compose.yml \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.venv --exclude=checar-isolamento.sh 2>/dev/null || true)
if [ -n "$ACHADOS" ]; then
  echo "ERRO: referência à infraestrutura da Jamilly encontrada:" >&2
  echo "$ACHADOS" >&2
  exit 1
fi
echo "ok: nenhuma referência à infraestrutura da Jamilly."
```

```bash
chmod +x scripts/checar-isolamento.sh && ./scripts/checar-isolamento.sh
```
Expected: `ok: nenhuma referência...`. Se falhar, voltar ao Step 3.

- [ ] **Step 5: Ligar a guarda ao build do frontend**

Em `frontend/package.json`, acrescentar `"prebuild": "bash ../scripts/checar-isolamento.sh"` em `scripts`. (Na Vercel, o diretório raiz do projeto será `frontend`; se `../scripts` não existir lá, a guarda é pulada com `[ -f ../scripts/checar-isolamento.sh ] && bash ../scripts/checar-isolamento.sh || true`. Usar essa forma.)

- [ ] **Step 6: Acrescentar ao `.gitignore`**

```
.env
.env.*
!.env.example
node_modules/
.venv/
__pycache__/
.next/
test-results/
playwright-report/
```

- [ ] **Step 7: Confirmar que o projeto dela ficou intacto e commitar**

```bash
git -C "$ORIGEM" status --short | wc -l      # Expected: 4 (as 4 alterações que já existiam)
cd "$RAIZ" && git add -A && git commit -m "feat: cópia limpa do código-base e guarda de isolamento

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Ambiente local e esquema consolidado

O `schema.sql` original está defasado em relação aos scripts `adicionar_*`/`migrar_*` (ex.: `slug` e `plaud_webhook_token` vêm de scripts). Esta tarefa gera um esquema único e atual, usando **só um Postgres local**.

**Files:**
- Create: `docker-compose.yml`, `.env.example`, `db/schema_base.sql`
- Modify: `backend/app/config.py`, `backend/requirements.txt`

- [ ] **Step 1: `docker-compose.yml` (somente banco local)**

```yaml
services:
  db:
    image: postgres:16
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: clinic_dev
    ports:
      - "127.0.0.1:55432:5432"
    volumes:
      - dbdata:/var/lib/postgresql/data
volumes:
  dbdata:
```

- [ ] **Step 2: `.env.example`**

```
# Banco (Postgres). Local: docker compose up -d db
DATABASE_URL_MIGRACAO=postgresql://postgres:postgres@127.0.0.1:55432/clinic_dev
DATABASE_URL=postgresql://app_user:SENHA_DO_APP_USER@127.0.0.1:55432/clinic_dev
APP_USER_SENHA=SENHA_DO_APP_USER
# Em produção (Neon) usar a URL DIRETA (sem "-pooler"): o contexto de linha é por conexão.

# Clerk (aplicação própria deste produto)
CLERK_ISSUER=https://SEU-APP.clerk.accounts.dev
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...

# Liga bot de WhatsApp e tarefas automáticas (desligado por padrão nesta etapa)
BOT_HABILITADO=false
FRONTEND_URL=http://localhost:3000
API_URL=http://localhost:8000
```

- [ ] **Step 3: `config.py` — remover `jwt_secret`, acrescentar campos**

Em `class Settings`: apagar `jwt_secret: str`; acrescentar
```python
    database_url_migracao: str | None = None
    bot_habilitado: bool = False
```
Em `requirements.txt`: remover `bcrypt`; acrescentar `pytest`, `pytest-asyncio`, `python-dotenv` em um `requirements-dev.txt` (`-r requirements.txt` + essas).

- [ ] **Step 4: Subir o banco e criar o venv**

```bash
cd "$RAIZ" && docker compose up -d db
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
```

- [ ] **Step 5: Montar o esquema aplicando origem + scripts (só no Postgres local)**

```bash
export DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:55432/clinic_dev"   # NUNCA outro host
docker compose exec -T db psql -U postgres -c "DROP DATABASE IF EXISTS clinic_montagem" -c "CREATE DATABASE clinic_montagem"
export DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:55432/clinic_montagem"
docker compose exec -T db psql -U postgres -d clinic_montagem < db/schema_origem.sql
# scripts podem depender uns dos outros: até 3 passadas
for passada in 1 2 3; do
  for s in backend/scripts/*.py; do backend/.venv/bin/python "$s" >/dev/null 2>&1 && echo "ok $s" || echo "falhou $s (passada $passada)"; done
done
```
Os scripts leem `DATABASE_URL` do ambiente (e tentam `../../.env`, que não existe aqui). Expected: na última passada todos `ok`. Se algum seguir falhando, abrir o script e ler o erro com `python backend/scripts/X.py`.

- [ ] **Step 6: Gerar o esquema consolidado e conferir tabelas**

```bash
docker compose exec -T db pg_dump -U postgres --schema-only --no-owner --no-privileges clinic_montagem > db/schema_base.sql
grep -c "CREATE TABLE" db/schema_base.sql   # Expected: ≥ 14
grep -n "slug\|plaud_webhook_token\|clerk_user_id" db/schema_base.sql | head
rm -rf backend/scripts/adicionar_*.py backend/scripts/migrar_agendamento_publico.py backend/scripts/corrigir_*.py
docker compose exec -T db psql -U postgres -c "DROP DATABASE clinic_montagem"
```
(`schema_base.sql` substitui os scripts; `db/schema_origem.sql` pode ser apagado depois do commit.)

- [ ] **Step 7: Commit**

```bash
git rm -q --cached db/schema_origem.sql 2>/dev/null; rm -f db/schema_origem.sql
git add -A && git commit -m "feat: ambiente local (docker) e esquema consolidado

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Levantamento — teste que lista o que falta para o isolamento

**Files:**
- Create: `backend/tests/conftest.py`, `backend/tests/test_esquema_isolamento.py`, `backend/pytest.ini`, `backend/scripts/migrar.py`

- [ ] **Step 1: `backend/pytest.ini`**

```ini
[pytest]
asyncio_mode = auto
testpaths = tests
```

- [ ] **Step 2: `backend/scripts/migrar.py` (aplica base + migrações, cria `app_user`)**

```python
"""Aplica db/schema_base.sql (só se o banco estiver vazio) e db/migracoes/*.sql em ordem.
Uso: DATABASE_URL_MIGRACAO=... APP_USER_SENHA=... python scripts/migrar.py"""
import asyncio
import os
import sys
from pathlib import Path

import asyncpg

RAIZ = Path(__file__).resolve().parents[2]


async def migrar(url: str, app_user_senha: str) -> None:
    conn = await asyncpg.connect(url)
    try:
        ja_tem = await conn.fetchval("SELECT to_regclass('public.profissionais') IS NOT NULL")
        if not ja_tem:
            await conn.execute((RAIZ / "db" / "schema_base.sql").read_text())
        await conn.execute(
            "CREATE TABLE IF NOT EXISTS _migracoes (nome TEXT PRIMARY KEY, aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now())"
        )
        for arq in sorted((RAIZ / "db" / "migracoes").glob("*.sql")):
            if await conn.fetchval("SELECT 1 FROM _migracoes WHERE nome = $1", arq.name):
                continue
            async with conn.transaction():
                await conn.execute(arq.read_text())
                await conn.execute("INSERT INTO _migracoes (nome) VALUES ($1)", arq.name)
            print(f"aplicada {arq.name}")
        # papel de aplicação: sem BYPASSRLS, sem ser dono
        existe = await conn.fetchval("SELECT 1 FROM pg_roles WHERE rolname = 'app_user'")
        if not existe:
            await conn.execute(await conn.fetchval("SELECT format('CREATE ROLE app_user LOGIN NOBYPASSRLS NOSUPERUSER PASSWORD %L', $1::text)", app_user_senha))
        await conn.execute("GRANT USAGE ON SCHEMA public TO app_user")
        await conn.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user")
        await conn.execute("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user")
        await conn.execute("REVOKE ALL ON _migracoes FROM app_user")
        await conn.execute("GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO app_user")
    finally:
        await conn.close()


if __name__ == "__main__":
    url = os.environ["DATABASE_URL_MIGRACAO"]
    if "jamil" in url.lower():
        sys.exit("recusado: URL parece ser do sistema da Jamilly")
    asyncio.run(migrar(url, os.environ["APP_USER_SENHA"]))
```

- [ ] **Step 3: `backend/tests/conftest.py` (banco de teste novo por sessão)**

```python
import os
import uuid

import asyncpg
import pytest
import pytest_asyncio

from scripts.migrar import migrar

ADMIN = os.environ.get("TESTE_ADMIN_URL", "postgresql://postgres:postgres@127.0.0.1:55432/postgres")
SENHA_APP = "senha_app_teste"


@pytest_asyncio.fixture(scope="session")
async def urls():
    nome = f"clinic_teste_{uuid.uuid4().hex[:8]}"
    admin = await asyncpg.connect(ADMIN)
    await admin.execute(f'CREATE DATABASE "{nome}"')
    base = ADMIN.rsplit("/", 1)[0]
    dono = f"{base}/{nome}"
    await migrar(dono, SENHA_APP)
    host = base.split("@", 1)[1]
    app = f"postgresql://app_user:{SENHA_APP}@{host}/{nome}"
    yield {"dono": dono, "app": app}
    await admin.execute(f'DROP DATABASE "{nome}" WITH (FORCE)')
    await admin.close()


@pytest_asyncio.fixture
async def dono(urls):
    c = await asyncpg.connect(urls["dono"])
    yield c
    await c.close()


@pytest_asyncio.fixture
async def app_conn(urls):
    c = await asyncpg.connect(urls["app"])
    yield c
    await c.close()
```
Com `backend/scripts/__init__.py` vazio e `backend/tests/__init__.py` vazio, para o import funcionar rodando `pytest` a partir de `backend/`.

- [ ] **Step 4: Teste de esquema (deve FALHAR agora)**

`backend/tests/test_esquema_isolamento.py`:
```python
async def test_toda_tabela_tem_profissional_id_e_rls(dono):
    tabelas = [r["tablename"] for r in await dono.fetch(
        "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_migracoes'")]
    sem_coluna, sem_rls = [], []
    for t in tabelas:
        if t == "profissionais":
            continue
        tem = await dono.fetchval(
            "SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name='profissional_id'", t)
        if not tem:
            sem_coluna.append(t)
        if not await dono.fetchval("SELECT relrowsecurity FROM pg_class WHERE oid = $1::regclass", f"public.{t}"):
            sem_rls.append(t)
    if not await dono.fetchval("SELECT relrowsecurity FROM pg_class WHERE oid = 'public.profissionais'::regclass"):
        sem_rls.append("profissionais")
    assert not sem_coluna, f"tabelas sem profissional_id: {sem_coluna}"
    assert not sem_rls, f"tabelas sem RLS: {sem_rls}"


async def test_app_user_nao_burla_rls(dono):
    r = await dono.fetchrow("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname='app_user'")
    assert r["rolsuper"] is False and r["rolbypassrls"] is False
    dono_tabelas = await dono.fetchval(
        "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tableowner='app_user'")
    assert dono_tabelas == 0
```

- [ ] **Step 5: Rodar e ver falhar**

```bash
cd "$RAIZ/backend" && .venv/bin/pytest tests/test_esquema_isolamento.py -v
```
Expected: FAIL (`tabelas sem profissional_id: [...]` e `tabelas sem RLS: [...]`). **Anotar a lista**: ela é o levantamento. As tabelas esperadas sem coluna: `anamnese_respostas`, `whatsapp_mensagens_processadas` (e qualquer outra que apareça).

- [ ] **Step 6: Commit**

```bash
cd "$RAIZ" && git add -A && git commit -m "test: levantamento de isolamento por tabela (falhando) e migrador

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Migração de fundação (colunas, convites, RLS, funções)

**Files:**
- Create: `db/migracoes/001_fundacao.sql`

- [ ] **Step 1: Escrever a migração**

```sql
-- 001_fundacao: login via Clerk, convites e isolamento por linha.

-- 1) Identidade
ALTER TABLE profissionais ADD COLUMN IF NOT EXISTS clerk_user_id TEXT UNIQUE;
ALTER TABLE profissionais ALTER COLUMN senha_hash DROP NOT NULL;

CREATE TABLE IF NOT EXISTS convites (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    usado_em TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS convites_email_unico ON convites (lower(email));

-- 2) Tabelas sem profissional_id (levantamento da Tarefa 3). Se o teste da Tarefa 3
--    listou outras, acrescentar aqui o mesmo padrão antes do passo 3.
ALTER TABLE anamnese_respostas ADD COLUMN IF NOT EXISTS profissional_id INTEGER REFERENCES profissionais(id) ON DELETE CASCADE;
UPDATE anamnese_respostas a SET profissional_id = p.profissional_id
  FROM pacientes p WHERE p.id = a.paciente_id AND a.profissional_id IS NULL;
ALTER TABLE anamnese_respostas ALTER COLUMN profissional_id SET NOT NULL;

ALTER TABLE whatsapp_mensagens_processadas ADD COLUMN IF NOT EXISTS profissional_id INTEGER REFERENCES profissionais(id) ON DELETE CASCADE;

-- 3) Contexto e RLS
CREATE OR REPLACE FUNCTION app_profissional_id() RETURNS integer
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.profissional_id', true), '')::integer $$;

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.table_name FROM information_schema.columns c
    JOIN information_schema.tables tb ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name AND tb.table_type = 'BASE TABLE'
    WHERE c.table_schema = 'public' AND c.column_name = 'profissional_id'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS isolamento ON %I', t);
    EXECUTE format('CREATE POLICY isolamento ON %I USING (profissional_id = app_profissional_id()) WITH CHECK (profissional_id = app_profissional_id())', t);
  END LOOP;
END $$;

ALTER TABLE profissionais ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON profissionais;
CREATE POLICY isolamento ON profissionais USING (id = app_profissional_id()) WITH CHECK (id = app_profissional_id());

-- convites: ninguém da aplicação lê ou grava direto (só as funções abaixo e o dono)
ALTER TABLE convites ENABLE ROW LEVEL SECURITY;

-- 4) Funções SECURITY DEFINER (rodam como dono; app_user só executa)
CREATE OR REPLACE FUNCTION fn_profissional_id_por_clerk(p_clerk text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT id FROM profissionais WHERE clerk_user_id = p_clerk $$;

CREATE OR REPLACE FUNCTION fn_profissional_id_por_slug(p_slug text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT id FROM profissionais WHERE slug = p_slug $$;

CREATE OR REPLACE FUNCTION fn_profissional_id_por_token_anamnese(p_token text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT profissional_id FROM anamnese_respostas WHERE token = p_token $$;

CREATE OR REPLACE FUNCTION fn_profissional_id_por_plaud_token(p_token text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT id FROM profissionais WHERE plaud_webhook_token = p_token $$;

-- Cria o profissional SOMENTE se o e-mail estiver convidado e não usado. Devolve o id, ou NULL.
CREATE OR REPLACE FUNCTION fn_criar_profissional_por_convite(p_clerk text, p_email text, p_nome text, p_slug text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE existente integer; novo integer; conv integer;
BEGIN
  SELECT id INTO existente FROM profissionais WHERE clerk_user_id = p_clerk;
  IF existente IS NOT NULL THEN RETURN existente; END IF;
  SELECT id INTO conv FROM convites WHERE lower(email) = lower(p_email) AND usado_em IS NULL FOR UPDATE;
  IF conv IS NULL THEN RETURN NULL; END IF;
  INSERT INTO profissionais (nome, email, clerk_user_id, slug) VALUES (p_nome, p_email, p_clerk, p_slug) RETURNING id INTO novo;
  UPDATE convites SET usado_em = now() WHERE id = conv;
  RETURN novo;
END $$;

REVOKE ALL ON FUNCTION fn_criar_profissional_por_convite(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION fn_profissional_id_por_clerk(text), fn_profissional_id_por_slug(text),
  fn_profissional_id_por_token_anamnese(text), fn_profissional_id_por_plaud_token(text) FROM PUBLIC;
```
(`migrar.py` já faz `GRANT EXECUTE ON ALL FUNCTIONS … TO app_user` ao final; como `REVOKE … FROM PUBLIC` acima não afeta esse grant explícito, `app_user` consegue executar.)

- [ ] **Step 2: Aplicar e rodar o teste da Tarefa 3**

```bash
cd "$RAIZ/backend" && .venv/bin/pytest tests/test_esquema_isolamento.py -v
```
Expected: 2 passed. Se `tabelas sem profissional_id` ainda listar alguma, acrescentar o bloco do passo 2 da migração para ela e repetir.

- [ ] **Step 3: Teste das funções de convite**

`backend/tests/test_convites.py`:
```python
async def test_sem_convite_nao_cria(app_conn, dono):
    r = await app_conn.fetchval("SELECT fn_criar_profissional_por_convite('user_x','x@x.com','X','x')")
    assert r is None
    assert await dono.fetchval("SELECT count(*) FROM profissionais WHERE email='x@x.com'") == 0


async def test_com_convite_cria_uma_vez(app_conn, dono):
    await dono.execute("INSERT INTO convites (email) VALUES ('Ana@Clinica.com')")
    a = await app_conn.fetchval("SELECT fn_criar_profissional_por_convite('user_ana','ana@clinica.com','Ana','ana')")
    assert a is not None
    # idempotente para o mesmo usuário
    assert await app_conn.fetchval("SELECT fn_criar_profissional_por_convite('user_ana','ana@clinica.com','Ana','ana')") == a
    # convite já usado não serve para outro usuário
    assert await app_conn.fetchval("SELECT fn_criar_profissional_por_convite('user_outro','ana@clinica.com','Outra','outra')") is None
    assert await app_conn.fetchval("SELECT fn_profissional_id_por_clerk('user_ana')") == a


async def test_app_user_nao_le_convites_nem_cria_direto(app_conn):
    import asyncpg, pytest
    assert await app_conn.fetchval("SELECT count(*) FROM convites") == 0   # RLS sem política: nada visível
    with pytest.raises(asyncpg.PostgresError):
        await app_conn.execute("INSERT INTO profissionais (nome,email) VALUES ('Z','z@z.com')")
```

```bash
.venv/bin/pytest tests/test_convites.py -v
```
Expected: 3 passed. (Se o `INSERT` em `profissionais` do passo `fn_...` falhar por coluna `NOT NULL` desconhecida, ler a mensagem e ajustar a lista de colunas na função.)

- [ ] **Step 4: Commit**

```bash
cd "$RAIZ" && git add -A && git commit -m "feat(db): convites, RLS por profissional e funções de resolução

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: TenantPool — contexto da linha em toda conexão

O backend usa `db.pool.acquire()` (e `db.pool.fetch/…`) em ~100 pontos. Em vez de editar cada um, `db.pool` passa a ser um `TenantPool` que, ao entregar a conexão, define `app.profissional_id` a partir de uma `ContextVar`, e limpa ao devolver.

**Files:**
- Modify: `backend/app/db.py`
- Test: `backend/tests/test_tenant_pool.py`

- [ ] **Step 1: Teste (falha)**

```python
import pytest
from app import db


@pytest.fixture
async def pool(urls, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "database_url", urls["app"])
    await db.connect()
    yield db.pool
    await db.disconnect()


async def _dois(dono):
    a = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('A','a@t.com','a-t') RETURNING id")
    b = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('B','b@t.com','b-t') RETURNING id")
    await dono.execute("INSERT INTO locais (profissional_id, nome) VALUES ($1,'LA'), ($2,'LB')", a, b)
    return a, b


async def test_sem_contexto_nada_visivel(pool, dono):
    await _dois(dono)
    db.profissional_atual.set(None)
    async with pool.acquire() as conn:
        assert await conn.fetchval("SELECT count(*) FROM locais") == 0


async def test_contexto_isola_e_nao_vaza_entre_usos(pool, dono):
    a, b = await _dois(dono)
    db.profissional_atual.set(a)
    async with pool.acquire() as conn:
        assert [r["nome"] for r in await conn.fetch("SELECT nome FROM locais")] == ["LA"]
    db.profissional_atual.set(b)
    assert [r["nome"] for r in await pool.fetch("SELECT nome FROM locais")] == ["LB"]
    db.profissional_atual.set(None)
    assert await pool.fetchval("SELECT count(*) FROM locais") == 0
```
(Se `test_convites`/outros já criaram `a@t.com`, usar e-mails únicos por teste ou `TRUNCATE profissionais CASCADE` via `dono` num fixture `autouse` em `conftest.py`:
```python
@pytest_asyncio.fixture(autouse=True)
async def limpar(urls):
    yield
    c = await asyncpg.connect(urls["dono"])
    await c.execute("TRUNCATE profissionais, convites RESTART IDENTITY CASCADE")
    await c.close()
```
Acrescentar isso ao `conftest.py`.)

```bash
.venv/bin/pytest tests/test_tenant_pool.py -v
```
Expected: FAIL (`profissional_atual` não existe).

- [ ] **Step 2: Implementar `db.py`**

```python
import contextvars

import asyncpg

from app.config import settings

# id do profissional da requisição atual; None = sem contexto (nenhuma linha visível)
profissional_atual: contextvars.ContextVar[int | None] = contextvars.ContextVar("profissional_atual", default=None)


class _Aquisicao:
    def __init__(self, pool: asyncpg.Pool):
        self._pool = pool
        self._conn: asyncpg.Connection | None = None

    async def __aenter__(self) -> asyncpg.Connection:
        self._conn = await self._pool.acquire()
        try:
            valor = profissional_atual.get()
            await self._conn.execute(
                "SELECT set_config('app.profissional_id', $1, false)", "" if valor is None else str(valor)
            )
        except BaseException:
            await self._pool.release(self._conn)
            raise
        return self._conn

    async def __aexit__(self, *exc) -> None:
        conn, self._conn = self._conn, None
        try:
            await conn.execute("RESET app.profissional_id")
        finally:
            await self._pool.release(conn)


class TenantPool:
    """Mesma interface usada pelo código (acquire/fetch/fetchrow/fetchval/execute), mas toda
    conexão sai com o contexto de profissional da requisição e volta limpa."""

    def __init__(self, pool: asyncpg.Pool):
        self._pool = pool

    def acquire(self) -> _Aquisicao:
        return _Aquisicao(self._pool)

    async def fetch(self, *a, **k):
        async with self.acquire() as c:
            return await c.fetch(*a, **k)

    async def fetchrow(self, *a, **k):
        async with self.acquire() as c:
            return await c.fetchrow(*a, **k)

    async def fetchval(self, *a, **k):
        async with self.acquire() as c:
            return await c.fetchval(*a, **k)

    async def execute(self, *a, **k):
        async with self.acquire() as c:
            return await c.execute(*a, **k)

    async def close(self) -> None:
        await self._pool.close()


pool: TenantPool | None = None


async def connect() -> None:
    global pool
    # min_size=0: deixa o compute do Neon dormir quando ocioso (ver histórico do projeto de origem).
    # A URL deve ser a DIRETA (sem "-pooler"): o contexto é definido por conexão.
    pool = TenantPool(await asyncpg.create_pool(settings.database_url, min_size=0, max_size=10))


async def disconnect() -> None:
    if pool is not None:
        await pool.close()
```

- [ ] **Step 3: Conferir se o código usa outros métodos do pool**

```bash
cd "$RAIZ/backend" && grep -rhoE "db\.pool\.[a-z_]+" app | sort | uniq -c
```
Para cada método além de `acquire/fetch/fetchrow/fetchval/execute`, acrescentar a mesma delegação em `TenantPool`.

- [ ] **Step 4: Rodar**

```bash
.venv/bin/pytest tests/test_tenant_pool.py -v
```
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
cd "$RAIZ" && git add -A && git commit -m "feat(db): TenantPool define o profissional da requisição em cada conexão

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Autenticação Clerk no backend e onboarding

**Files:**
- Modify: `backend/app/auth.py` (reescrever), `backend/app/main.py` (remover rotas de senha/cookie)
- Create: `backend/app/slug.py`, `backend/app/convites.py`
- Test: `backend/tests/test_auth_clerk.py`

- [ ] **Step 1: `backend/app/slug.py`**

```python
import re
import unicodedata


def slugificar(nome: str) -> str:
    base = unicodedata.normalize("NFKD", nome.strip().lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", base).strip("-") or "profissional"
```

- [ ] **Step 2: Teste (falha)**

`backend/tests/test_auth_clerk.py` — usa o app real com a dependência do Clerk substituída por um cabeçalho de teste:
```python
import pytest
from httpx import ASGITransport, AsyncClient

from app import clerk_auth, db
from app.main import app


@pytest.fixture
async def cliente(urls, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "database_url", urls["app"])
    monkeypatch.setattr(settings, "bot_habilitado", False)

    async def clerk_de_teste(x_teste_clerk: str | None = None):
        from fastapi import Header
        raise NotImplementedError

    from fastapi import Header

    async def clerk_fake(x_teste_clerk: str | None = Header(default=None)) -> str:
        if not x_teste_clerk:
            from fastapi import HTTPException
            raise HTTPException(401, "Não autenticado")
        return x_teste_clerk

    app.dependency_overrides[clerk_auth.get_current_clerk_user_id] = clerk_fake
    await db.connect()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        yield c
    await db.disconnect()
    app.dependency_overrides.clear()


async def test_sem_token_401(cliente):
    assert (await cliente.get("/auth/me")).status_code == 401


async def test_usuario_sem_perfil_403_sem_acesso(cliente):
    r = await cliente.get("/auth/me", headers={"x-teste-clerk": "user_desconhecido"})
    assert r.status_code == 403
    assert r.json()["detail"] == "sem-acesso"


async def test_onboarding_sem_convite_nao_cria(cliente, dono):
    r = await cliente.post("/auth/onboarding", headers={"x-teste-clerk": "user_a"},
                           json={"email": "a@a.com", "nome": "Ana"})
    assert r.status_code == 403
    assert await dono.fetchval("SELECT count(*) FROM profissionais") == 0


async def test_onboarding_com_convite_cria_e_me_funciona(cliente, dono):
    await dono.execute("INSERT INTO convites (email) VALUES ('a@a.com')")
    r = await cliente.post("/auth/onboarding", headers={"x-teste-clerk": "user_a"},
                           json={"email": "A@a.com", "nome": "Ana Souza"})
    assert r.status_code == 201
    me = await cliente.get("/auth/me", headers={"x-teste-clerk": "user_a"})
    assert me.status_code == 200 and me.json()["email"] == "A@a.com" or me.json()["nome"] == "Ana Souza"
```
(Remover o stub `clerk_de_teste` morto ao escrever o arquivo; ele está aí só para lembrar que a dependência precisa ser `async`.)

```bash
.venv/bin/pytest tests/test_auth_clerk.py -v
```
Expected: FAIL.

- [ ] **Step 3: Reescrever `auth.py`**

```python
"""Autenticação do profissional via Clerk. O token (Bearer) é validado em clerk_auth;
aqui ele vira profissional_id e o contexto de linha da requisição."""
from fastapi import Depends, HTTPException, status

from app import clerk_auth, db


async def get_current_profissional_id(clerk_user_id: str = Depends(clerk_auth.get_current_clerk_user_id)) -> int:
    # async de propósito: a ContextVar precisa ser definida no mesmo contexto do endpoint
    db.profissional_atual.set(None)
    async with db.pool.acquire() as conn:
        profissional_id = await conn.fetchval("SELECT fn_profissional_id_por_clerk($1)", clerk_user_id)
    if profissional_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="sem-acesso")
    db.profissional_atual.set(profissional_id)
    return profissional_id
```

- [ ] **Step 4: Em `main.py`**: apagar `set_session_cookie`, `SignupBody`, `LoginBody`, `/auth/signup`, `/auth/login`, `/auth/logout`, `/auth/esqueci-senha`, `/auth/redefinir-senha` (linhas ~94–205) e seus imports (`bcrypt`, `Response` se não usado, e-mail de reset). Acrescentar:

```python
from app.slug import slugificar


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
```
Conferir também `/auth/me` e `/auth/me/config-bot`: continuam como estão (já usam `Depends(auth.get_current_profissional_id)`).

- [ ] **Step 5: Script de convite `backend/app/convites.py`**

```python
"""Uso: DATABASE_URL_MIGRACAO=... python -m app.convites email1@x.com email2@y.com"""
import asyncio
import os
import sys

import asyncpg


async def main(emails: list[str]) -> None:
    conn = await asyncpg.connect(os.environ["DATABASE_URL_MIGRACAO"])
    for e in emails:
        await conn.execute("INSERT INTO convites (email) VALUES ($1) ON CONFLICT DO NOTHING", e.strip())
        print(f"convidado: {e.strip()}")
    await conn.close()


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:]))
```

- [ ] **Step 6: Rodar testes**

```bash
.venv/bin/pytest tests/test_auth_clerk.py -v
```
Expected: 4 passed. Corrigir a asserção final do último teste para `assert me.status_code == 200 and me.json()["nome"] == "Ana Souza"`.

- [ ] **Step 7: Remover dependências mortas**

```bash
grep -rn "bcrypt\|jwt_secret\|criar_token\|hash_senha\|reset_senha" app | head
```
Remover o que restar (e `jwt_secret` de qualquer uso). `import jwt` permanece só em `clerk_auth.py`.

- [ ] **Step 8: Commit**

```bash
cd "$RAIZ" && git add -A && git commit -m "feat(auth): login por Clerk, onboarding só com convite e script de convites

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Rotas públicas com contexto e bot desligado por padrão

**Files:**
- Modify: `backend/app/agendamento_publico.py`, `backend/app/main.py` (anamnese pública, webhook Plaud, webhook WhatsApp, `lifespan`)
- Test: `backend/tests/test_publicas_e_bot.py`

- [ ] **Step 1: Teste (falha)**

```python
async def test_webhook_whatsapp_desligado_404(cliente):
    r = await cliente.post("/webhook/whatsapp", json={})
    assert r.status_code == 404


async def test_agendamento_publico_enxerga_so_o_proprio_profissional(cliente, dono):
    a = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('A','a@p.com','dra-a') RETURNING id")
    b = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('B','b@p.com','dr-b') RETURNING id")
    await dono.execute("INSERT INTO locais (profissional_id,nome) VALUES ($1,'Sala A'),($2,'Sala B')", a, b)
    r = await cliente.get("/publico/profissional/dra-a")
    assert r.status_code == 200
    corpo = r.text
    assert "Sala A" in corpo and "Sala B" not in corpo
    assert (await cliente.get("/publico/profissional/nao-existe")).status_code == 404
```
(Reaproveitar a fixture `cliente` movendo-a para `conftest.py`.)

- [ ] **Step 2: `agendamento_publico.py`** — alterar `_buscar_profissional_por_slug`:

```python
async def _buscar_profissional_por_slug(conn, slug: str):
    profissional_id = await conn.fetchval("SELECT fn_profissional_id_por_slug($1)", slug)
    if profissional_id is None:
        return None
    # a conexão já foi entregue sem contexto: define aqui, para esta conexão e as demais da requisição
    db.profissional_atual.set(profissional_id)
    await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(profissional_id))
    return await conn.fetchrow("SELECT id, nome FROM profissionais WHERE id = $1", profissional_id)
```
Conferir (leitura) cada rota deste arquivo: todas devem chamar `_buscar_profissional_por_slug` **antes** de qualquer outra consulta que dependa do contexto. Qualquer `db.pool.acquire()` aberto *antes* da definição do contexto precisa chamar o `set_config` acima (como no trecho). Se uma rota abrir uma segunda conexão depois, ela já herda `profissional_atual`.

- [ ] **Step 3: Anamnese pública e webhook Plaud em `main.py`** — no início de `obter_anamnese_publica`, `responder_anamnese_publica` e `receber_webhook_plaud`, logo depois do `async with db.pool.acquire() as conn:`:

```python
        pid = await conn.fetchval("SELECT fn_profissional_id_por_token_anamnese($1)", token)   # no Plaud: fn_profissional_id_por_plaud_token
        if pid is None:
            raise HTTPException(status_code=404, detail="Link inválido")
        db.profissional_atual.set(pid)
        await conn.execute("SELECT set_config('app.profissional_id', $1, false)", str(pid))
```
(No Plaud, o `SELECT id FROM profissionais WHERE plaud_webhook_token` existente é substituído por esta chamada; o `profissional_id` seguinte usa `pid`.)

- [ ] **Step 4: Bot e tarefas automáticas desligados** — no `lifespan` de `main.py`:

```python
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
```
E no início de `@app.post("/webhook/whatsapp")` (e do `/bot/simular`, se existir sem login):
```python
    if not settings.bot_habilitado:
        raise HTTPException(status_code=404, detail="Não encontrado")
```
Nota de escopo: com o bot ligado, os laços de fundo e o webhook precisarão de contexto por profissional e de `profissional_id` em `whatsapp_mensagens_processadas`; isso é da etapa do WhatsApp, não desta.

- [ ] **Step 5: Rodar tudo**

```bash
.venv/bin/pytest -v
```
Expected: todos passam.

- [ ] **Step 6: Commit**

```bash
cd "$RAIZ" && git add -A && git commit -m "feat: rotas públicas resolvem o profissional pelo slug/token e bot desligado por padrão

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Testes de isolamento (o critério de aceite principal)

**Files:**
- Create: `backend/tests/test_isolamento_sql.py`, `backend/tests/test_isolamento_api.py`

- [ ] **Step 1: Isolamento direto no banco, tabela por tabela**

```python
import asyncpg
import pytest

TABELAS = None  # preenchido em runtime


async def _semear(dono):
    """Cria A e B e uma linha mínima de A em cada tabela principal. Devolve ids."""
    a = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('A','a@iso.com','a-iso') RETURNING id")
    b = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('B','b@iso.com','b-iso') RETURNING id")
    loc = await dono.fetchval("INSERT INTO locais (profissional_id,nome) VALUES ($1,'SEGREDO-A') RETURNING id", a)
    pac = await dono.fetchval(
        "INSERT INTO pacientes (profissional_id,nome,telefone) VALUES ($1,'SEGREDO-A','5527900000001') RETURNING id", a)
    await dono.execute(
        "INSERT INTO sessoes (profissional_id,paciente_id,local_id,data_hora) VALUES ($1,$2,$3, now() + interval '1 day')", a, pac, loc)
    await dono.execute(
        "INSERT INTO regras_horario (profissional_id,local_id,dia_semana,hora_inicio,hora_fim) VALUES ($1,$2,1,'08:00','12:00')", a, loc)
    await dono.execute(
        "INSERT INTO anamnese_respostas (profissional_id,paciente_id,token,tipo_formulario) VALUES ($1,$2,'tok-a','adulto')", a, pac)
    await dono.execute(
        "INSERT INTO bloqueios_horario (profissional_id,data_inicio,data_fim,motivo) VALUES ($1, now(), now() + interval '1 hour','SEGREDO-A')", a)
    return a, b


async def _como(urls, pid):
    c = await asyncpg.connect(urls["app"])
    await c.execute("SELECT set_config('app.profissional_id', $1, false)", "" if pid is None else str(pid))
    return c


async def test_b_nao_ve_nada_de_a_em_nenhuma_tabela(urls, dono):
    a, b = await _semear(dono)
    c = await _como(urls, b)
    tabelas = [r["tablename"] for r in await dono.fetch(
        "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename NOT IN ('_migracoes','convites')")]
    for t in tabelas:
        assert await c.fetchval(f'SELECT count(*) FROM "{t}" WHERE {"id" if t == "profissionais" else "profissional_id"} = $1', a) == 0, t
    await c.close()


async def test_a_ve_os_proprios_dados(urls, dono):
    a, _ = await _semear(dono)
    c = await _como(urls, a)
    assert await c.fetchval("SELECT count(*) FROM pacientes") == 1
    await c.close()


async def test_b_nao_altera_nem_apaga_dados_de_a(urls, dono):
    a, b = await _semear(dono)
    c = await _como(urls, b)
    assert await c.execute("UPDATE pacientes SET nome='HACK'") == "UPDATE 0"
    assert await c.execute("DELETE FROM pacientes") == "DELETE 0"
    assert await c.execute("DELETE FROM sessoes") == "DELETE 0"
    with pytest.raises(asyncpg.PostgresError):   # não pode inserir linha em nome de A
        await c.execute("INSERT INTO locais (profissional_id,nome) VALUES ($1,'x')", a)
    await c.close()
    assert await dono.fetchval("SELECT nome FROM pacientes WHERE profissional_id=$1", a) == "SEGREDO-A"


async def test_sem_contexto_nada_visivel(urls, dono):
    await _semear(dono)
    c = await _como(urls, None)
    for t in ("profissionais", "pacientes", "sessoes", "locais", "anamnese_respostas", "regras_horario", "bloqueios_horario"):
        assert await c.fetchval(f'SELECT count(*) FROM "{t}"') == 0, t
    await c.close()
```
Rodar: `.venv/bin/pytest tests/test_isolamento_sql.py -v` → Expected: 4 passed. Se um `INSERT` de semente falhar por coluna `NOT NULL` não prevista, acrescentar a coluna; se falhar por tabela nova do levantamento, ela entra no teste "nenhuma tabela" automaticamente.

- [ ] **Step 2: Isolamento pela API (descobre as rotas sozinho)**

```python
import re

import pytest

from app.main import app
from tests.test_isolamento_sql import _semear


async def _ids(dono, a):
    return {
        "paciente_id": await dono.fetchval("SELECT id FROM pacientes WHERE profissional_id=$1", a),
        "local_id": await dono.fetchval("SELECT id FROM locais WHERE profissional_id=$1", a),
        "sessao_id": await dono.fetchval("SELECT id FROM sessoes WHERE profissional_id=$1", a),
        "regra_id": await dono.fetchval("SELECT id FROM regras_horario WHERE profissional_id=$1", a),
        "bloqueio_id": await dono.fetchval("SELECT id FROM bloqueios_horario WHERE profissional_id=$1", a),
    }


def _rotas_protegidas():
    for r in app.routes:
        deps = [d.call.__name__ for d in getattr(r, "dependant").dependencies] if hasattr(r, "dependant") else []
        if "get_current_profissional_id" in deps:
            yield r


async def test_b_nao_ve_dado_de_a_em_nenhuma_rota_get(cliente, dono):
    a, b = await _semear(dono)
    await dono.execute("INSERT INTO profissionais (clerk_user_id, id) SELECT 'user_b', $1 WHERE false", b)
    await dono.execute("UPDATE profissionais SET clerk_user_id='user_b' WHERE id=$1", b)
    ids = await _ids(dono, a)
    vistas = []
    for r in _rotas_protegidas():
        if "GET" not in r.methods:
            continue
        caminho = r.path
        params = re.findall(r"{(\w+)(?::\w+)?}", caminho)
        if any(p not in ids for p in params):
            continue   # rotas com parâmetros que não conhecemos ficam listadas abaixo
        for p in params:
            caminho = re.sub(r"{%s(?::\w+)?}" % p, str(ids[p]), caminho)
        resp = await cliente.get(caminho, headers={"x-teste-clerk": "user_b"},
                                 params={"inicio": "2000-01-01", "fim": "2100-01-01"})
        vistas.append((caminho, resp.status_code))
        assert "SEGREDO-A" not in resp.text, f"vazou em GET {caminho}"
        assert resp.status_code in (200, 204, 400, 403, 404, 405, 422, 501), (caminho, resp.status_code)
    assert len(vistas) >= 10, vistas   # garante que a descoberta de rotas funcionou


async def test_b_nao_altera_nem_apaga_dado_de_a_pela_api(cliente, dono):
    a, b = await _semear(dono)
    await dono.execute("UPDATE profissionais SET clerk_user_id='user_b' WHERE id=$1", b)
    ids = await _ids(dono, a)
    H = {"x-teste-clerk": "user_b"}
    for url in (f"/pacientes/{ids['paciente_id']}", f"/locais/{ids['local_id']}",
                f"/regras-horario/{ids['regra_id']}", f"/bloqueios/{ids['bloqueio_id']}"):
        resp = await cliente.delete(url, headers=H)
        assert resp.status_code in (403, 404, 405), (url, resp.status_code)
    assert await dono.fetchval("SELECT count(*) FROM pacientes WHERE id=$1", ids["paciente_id"]) == 1
    assert await dono.fetchval("SELECT count(*) FROM locais WHERE id=$1", ids["local_id"]) == 1
```
Ajustes permitidos ao rodar: (a) remover a linha `INSERT … WHERE false` (resto de rascunho; só o `UPDATE … clerk_user_id` importa); (b) corrigir os caminhos dos `DELETE` conforme `grep -n '@app.delete' backend/app/main.py`; (c) o teste imprime `vistas`; as rotas puladas por parâmetro desconhecido devem ser listadas no commit e cobertas pelos testes de SQL (a RLS vale para todas independentemente da rota).

```bash
.venv/bin/pytest tests/test_isolamento_api.py -v
```
Expected: 2 passed.

- [ ] **Step 3: Suíte inteira + guarda**

```bash
.venv/bin/pytest -q && cd "$RAIZ" && ./scripts/checar-isolamento.sh
```
Expected: tudo verde.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "test: isolamento entre profissionais pela API e direto no banco

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Frontend — Clerk, entrada, convite e proxy para o backend

O navegador chama `/api/...` no próprio site (hoje via `rewrites`); os componentes cliente já fazem `fetch('/api/...', {credentials:'include'})`. Em vez de mexer em ~20 componentes, o rewrite vira um *route handler* que anexa o `Bearer` do Clerk quando a requisição não traz `Authorization` (os fluxos do paciente já trazem o deles).

**Files:**
- Modify: `frontend/src/proxy.ts`, `frontend/next.config.ts`, `frontend/src/app/layout.tsx` (já tem `ClerkProvider`), `frontend/src/lib/api.ts`, `frontend/src/components/Sidebar.tsx`, `frontend/src/app/(app)/layout.tsx`
- Create: `frontend/src/app/api/[...caminho]/route.ts`, `frontend/src/app/(auth)/entrar/[[...rest]]/page.tsx`, `frontend/src/app/(auth)/cadastro/[[...rest]]/page.tsx`, `frontend/src/app/sem-acesso/page.tsx`, `frontend/src/app/onboarding/page.tsx`
- Delete: `frontend/src/app/(auth)/{login,signup,esqueci-senha,redefinir-senha}`, `frontend/src/lib/auth-client.ts`

- [ ] **Step 1: Ler a documentação do Next 16 e do Clerk antes de escrever** (o `AGENTS.md` do frontend avisa de mudanças): `node_modules/next/dist/docs/` para `proxy.ts` e route handlers; e rodar `npm i @clerk/localizations` se faltar. Instalar também `npm i -D @clerk/testing`.

- [ ] **Step 2: `next.config.ts` — remover o `rewrites`** (o handler abaixo assume o `/api/*`).

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
```

- [ ] **Step 3: Handler `frontend/src/app/api/[...caminho]/route.ts`**

```ts
import { auth } from "@clerk/nextjs/server";
import type { NextRequest } from "next/server";

const API_URL = process.env.API_URL ?? "http://localhost:8000";
const SEM_CORPO = new Set(["GET", "HEAD"]);

async function repassar(req: NextRequest, { params }: { params: Promise<{ caminho: string[] }> }) {
  const { caminho } = await params;
  const destino = `${API_URL}/${caminho.join("/")}${req.nextUrl.search}`;

  const cabecalhos = new Headers(req.headers);
  cabecalhos.delete("host");
  cabecalhos.delete("cookie"); // o backend não usa cookie; só Bearer
  if (!cabecalhos.has("authorization")) {
    const { getToken } = await auth();
    const token = await getToken();
    if (token) cabecalhos.set("authorization", `Bearer ${token}`);
  }

  const resposta = await fetch(destino, {
    method: req.method,
    headers: cabecalhos,
    body: SEM_CORPO.has(req.method) ? undefined : await req.arrayBuffer(),
    cache: "no-store",
    redirect: "manual",
  });
  const saida = new Headers(resposta.headers);
  saida.delete("content-encoding");
  saida.delete("content-length");
  return new Response(resposta.body, { status: resposta.status, headers: saida });
}

export { repassar as GET, repassar as POST, repassar as PUT, repassar as PATCH, repassar as DELETE };
```

- [ ] **Step 4: `proxy.ts` — manter a proteção das rotas do paciente e trocar a do profissional**

Manter intactas `ehRotaAgendarProtegida` e o bloco que chama `auth.protect` para `/agendar/{slug}`. Substituir `PUBLIC_PATHS`, `ALWAYS_PUBLIC_PATHS` e `proxyDaProfissional` por:

```ts
import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Páginas abertas: entrada/cadastro do profissional, aviso de sem acesso, agendamento e anamnese do paciente.
const ABERTAS = ["/entrar", "/cadastro", "/sem-acesso", "/agendar", "/anamnese"];

async function proxyDoProfissional(request: NextRequest, userId: string | null) {
  const { pathname } = request.nextUrl;
  if (ABERTAS.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (!userId) return NextResponse.redirect(new URL("/entrar", request.url));
  return NextResponse.next();
}

export default clerkMiddleware(async (auth, request) => {
  const slug = ehRotaAgendarProtegida(request.nextUrl.pathname);
  if (slug) {
    await auth.protect({ unauthenticatedUrl: new URL(`/agendar/${slug}/entrar`, request.url).toString() });
  }
  const { userId } = await auth();
  return proxyDoProfissional(request, userId);
});
```
`config.matcher` fica como está (já exclui `/api`, `_next`, PWA).

- [ ] **Step 5: Páginas de entrada, cadastro e sem acesso** (padrão do `tenui`)

`(auth)/entrar/[[...rest]]/page.tsx`:
```tsx
import { SignIn } from "@clerk/nextjs";

export default function EntrarPage() {
  return <SignIn path="/entrar" routing="path" signUpUrl="/cadastro" fallbackRedirectUrl="/onboarding" />;
}
```
`(auth)/cadastro/[[...rest]]/page.tsx`:
```tsx
import { SignUp } from "@clerk/nextjs";

export default function CadastroPage() {
  return <SignUp path="/cadastro" routing="path" signInUrl="/entrar" fallbackRedirectUrl="/onboarding" />;
}
```
`sem-acesso/page.tsx`:
```tsx
"use client";

import { SignOutButton } from "@clerk/nextjs";

export default function SemAcessoPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">Acesso ainda não liberado</h1>
      <p className="text-sm text-zinc-600">
        Este e-mail ainda não foi convidado. Peça o seu convite e entre de novo. Se entrou com a conta errada, saia e tente com a certa.
      </p>
      <SignOutButton redirectUrl="/entrar">
        <button className="rounded-full bg-zinc-900 px-5 py-2 text-sm font-medium text-white">Sair da conta</button>
      </SignOutButton>
    </main>
  );
}
```
Adaptar classes ao tema do sistema se já houver componentes `Button` (ver `src/components/ui`). Usar `localization={ptBR}` já vem do `ClerkProvider` em `layout.tsx`.

- [ ] **Step 6: Onboarding (servidor)**

`onboarding/page.tsx`:
```tsx
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

const API_URL = process.env.API_URL ?? "http://localhost:8000";

export default async function OnboardingPage() {
  const { userId, getToken } = await auth();
  if (!userId) redirect("/entrar");
  const token = await getToken();
  const usuario = await currentUser();
  const email = usuario?.primaryEmailAddress?.emailAddress ?? "";
  const nome = [usuario?.firstName, usuario?.lastName].filter(Boolean).join(" ") || email.split("@")[0];

  const res = await fetch(`${API_URL}/auth/onboarding`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, nome }),
    cache: "no-store",
  });
  if (res.status === 403) redirect("/sem-acesso");
  if (!res.ok) throw new Error(`Falha no onboarding: HTTP ${res.status}`);

  const cliente = await clerkClient();
  await cliente.users.updateUserMetadata(userId, { publicMetadata: { papel: "profissional" } });
  redirect("/");
}
```
O e-mail usado é o **verificado** do Clerk (`primaryEmailAddress`), nunca um valor digitado.

- [ ] **Step 7: `lib/api.ts` — Bearer no lugar do cookie**

Trocar o início de `apiFetch`:
```ts
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
// (remover import de "next/headers")

async function apiFetch<T>(path: string): Promise<T> {
  const { getToken } = await auth();
  const token = await getToken();

  const res = await fetch(`${API_URL}${path}`, {
    cache: "no-store",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (res.status === 401) redirect("/entrar");
  if (res.status === 403) redirect("/sem-acesso");
  if (!res.ok) throw new Error(`Falha ao buscar ${path}: HTTP ${res.status}`);
  return res.json();
}
```
Conferir os outros usos de `cookies()` no frontend: `grep -rn "next/headers\|cookies()" frontend/src` — `app/blob/*` e `app/anamnese/[token]/page.tsx` precisam ser checados; onde houver `session`, trocar pelo mesmo padrão do Bearer.

- [ ] **Step 8: Sair da conta e limpeza**

`Sidebar.tsx`: trocar o `logout()`/`router.push("/login")` por `useClerk().signOut({ redirectUrl: "/entrar" })` e remover o import de `auth-client`. Apagar as pastas `(auth)/login|signup|esqueci-senha|redefinir-senha` e `lib/auth-client.ts`. `grep -rn "auth-client\|/login\|/signup" frontend/src` deve ficar vazio.

- [ ] **Step 9: Verificar tipos e build**

```bash
cd "$RAIZ/frontend" && npm install && npx tsc --noEmit && npm run build
```
Expected: sem erros (o build roda a guarda de isolamento). Para o build precisar de chaves do Clerk, usar valores de teste no ambiente do comando (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_…` do passo da dona/dono; sem elas, `build` falha só no prerender das páginas com Clerk — registrar e seguir para a Tarefa 10).

- [ ] **Step 10: Commit**

```bash
cd "$RAIZ" && git add -A && git commit -m "feat(frontend): login com Clerk, onboarding por convite e proxy /api com Bearer

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Configurar o Clerk de desenvolvimento e testes ponta a ponta (depende do dono)

**Pré-requisito do dono (não é código):** criar a aplicação no Clerk (instância de desenvolvimento), habilitar **Google** e e-mail/senha em *User & Authentication → Social connections*, e colocar em `RAIZ/.env.local` (e em `frontend/.env.local`):
`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_ISSUER` (o "Frontend API URL" com `https://`). Depois, criar dois usuários de teste no painel do Clerk (e-mail/senha), um **convidado** e um **não convidado**.

**Files:**
- Create: `frontend/playwright.config.ts`, `frontend/tests/e2e/global.setup.ts`, `frontend/tests/e2e/login.spec.ts`

- [ ] **Step 1: Subir banco e backend locais**

```bash
cd "$RAIZ" && docker compose up -d db
cd backend && set -a && . ../.env.local && set +a && .venv/bin/python scripts/migrar.py
.venv/bin/python -m app.convites convidado@exemplo.com      # e-mail do usuário de teste convidado
.venv/bin/uvicorn app.main:app --port 8000      # em outro terminal
```

- [ ] **Step 2: `playwright.config.ts` e setup do Clerk**

```ts
import { defineConfig, devices } from "@playwright/test";

const PORTA = process.env.E2E_PORT ?? "3200";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global.setup.ts",
  use: { baseURL: `http://localhost:${PORTA}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run dev -- -p ${PORTA}`,
    url: `http://localhost:${PORTA}/entrar`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
```
```ts
// tests/e2e/global.setup.ts
import { clerkSetup } from "@clerk/testing/playwright";

export default async function () {
  await clerkSetup();
}
```

- [ ] **Step 3: `login.spec.ts`**

```ts
import { clerk } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";

const CONVIDADO = process.env.E2E_EMAIL_CONVIDADO!;
const NAO_CONVIDADO = process.env.E2E_EMAIL_NAO_CONVIDADO!;

test("quem não está logado vai para /entrar", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar/);
});

test("e-mail convidado entra e vê o painel", async ({ page }) => {
  await page.goto("/entrar");
  await clerk.signIn({ page, emailAddress: CONVIDADO });
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("navigation")).toBeVisible();
});

test("e-mail não convidado cai em sem-acesso e nada é criado", async ({ page }) => {
  await page.goto("/entrar");
  await clerk.signIn({ page, emailAddress: NAO_CONVIDADO });
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/sem-acesso/);
});

test("sair e voltar funciona", async ({ page }) => {
  await page.goto("/entrar");
  await clerk.signIn({ page, emailAddress: CONVIDADO });
  await page.goto("/");
  await clerk.signOut({ page });
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar/);
});
```
O login com **Google** é conferido à mão uma vez (botão "Continuar com Google" aparece na tela de entrada e conclui o fluxo na instância de desenvolvimento), porque o OAuth do Google não é automatizável; registrar o resultado no commit.

- [ ] **Step 4: Rodar**

```bash
cd "$RAIZ/frontend" && set -a && . ../.env.local && set +a && E2E_EMAIL_CONVIDADO=convidado@exemplo.com E2E_EMAIL_NAO_CONVIDADO=semconvite@exemplo.com npx playwright test
```
Expected: 4 passed. Se a seleção `getByRole("navigation")` não casar com o Sidebar, trocar por um texto/papel que exista na tela inicial do painel.

- [ ] **Step 5: Paciente continua entrando livre**

Teste manual curto (registrar no commit): abrir `/agendar/<slug-do-convidado>/entrar` com um e-mail qualquer e concluir o cadastro do paciente; deve funcionar sem convite e **não** criar linha em `profissionais`.

- [ ] **Step 6: Commit**

```bash
cd "$RAIZ" && git add -A && git commit -m "test(e2e): login, convite e sem-acesso com @clerk/testing

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Verificação final e documento de entrega

**Files:**
- Create: `README.md`

- [ ] **Step 1: Rodar tudo e conferir a regra de ouro**

```bash
cd "$RAIZ/backend" && .venv/bin/pytest -q
cd "$RAIZ" && ./scripts/checar-isolamento.sh
cd frontend && npx tsc --noEmit && npx playwright test
git -C "$ORIGEM" status --short | wc -l     # Expected: 4 (igual ao início; nada nosso lá)
git -C "$RAIZ" status --short | wc -l       # Expected: 0
```

- [ ] **Step 2: `README.md`** — como subir (docker `db`, `scripts/migrar.py`, `uvicorn`, `npm run dev`), as variáveis do `.env.example`, como convidar (`python -m app.convites e-mail`), os testes e **limites conhecidos**: (1) uma linha pode apontar por FK para `locais`/`pacientes` de outro profissional se a API não validar — as rotas já validam `profissional_id`, e a Tarefa de isolamento cobre o comportamento observável; (2) o bot e os laços de fundo estão desligados e precisam de contexto por profissional na etapa do WhatsApp; (3) em produção usar a URL direta do Neon e criar a senha do `app_user`.

- [ ] **Step 3: Commit final**

```bash
git add -A && git commit -m "docs: README da Fundação e verificação final

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

## Auto-revisão contra a spec

| Seção da spec | Tarefa |
|---|---|
| 3 Repositório novo (cópia limpa, sem segredos/IP/instância/conta de teste, guarda, bot off) | 1, 7 (bot), 11 |
| 4 Infra nova (banco, Clerk, local com docker) | 2, 10 (Clerk), `.env.example` |
| 5 Login Clerk (proxy, páginas `[[...rest]]`, Google, backend valida token, papéis, convites, `senha_hash` anulável, @clerk/testing) | 4 (colunas/funções), 6, 9, 10 |
| 6 Isolamento (levantamento, RLS, duas funções de banco, rotas públicas por slug, falha fechada) | 3, 4, 5, 7, 8 |
| 8 Testes (isolamento API+SQL, convite, login, pacientes, guarda, projeto dela intacto) | 4, 6, 8, 10, 11 |
| 9 Depende do dono (Clerk, Neon, convites, hospedagem) | 10 (pré-requisito); Neon e hospedagem ficam fora da Fundação local |

Pontos que dependem de leitura durante a execução (declarados, não escondidos): colunas `NOT NULL` extras nas sementes de teste (Tarefa 8), caminhos exatos dos `DELETE` (Tarefa 8), outros usos de `cookies()` no frontend (Tarefa 9), métodos extras de `db.pool` (Tarefa 5). Cada um tem o comando que os revela.
