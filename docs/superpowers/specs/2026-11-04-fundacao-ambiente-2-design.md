# Ambiente 2 — Etapa 1: Fundação (especificação de design)

Data: 2026-11-04 · Status: aguardando revisão do dono · Produto: **Noroeste Clinic (nome provisório)**

## 1. Contexto e objetivo

O sistema em produção da Dra. Jamilly (agenda, WhatsApp, anamnese, prontuário, Plaud opcional) será vendido a outros psicólogos. O **Ambiente 2** é o produto para vender: o mesmo código numa casa nova, com infraestrutura própria. Esta spec cobre só a **Etapa 1, a Fundação**: o que precisa existir para que mais de um psicólogo use o sistema com segurança. Etapas seguintes (cada uma com spec e plano próprios): pareamento de WhatsApp pelo psicólogo, módulos por conta e teto de IA, cobrança e cadastro sozinho.

### Regra de ouro

**Nada aqui pode interferir no sistema da Jamilly** (produção, servidor, banco, projeto Vercel `frontend`, instância de WhatsApp dela). O código dela é **somente lido** para gerar a cópia; nunca é alterado. O Ambiente 2 não usa nenhuma chave, banco, domínio ou conta dela.

### O que já existe no sistema atual (levantado em leitura)

- Backend Python + FastAPI com `asyncpg`; banco Postgres no Neon; frontend Next.js 16 + Tailwind v4.
- Já é multi-psicólogo no código (tabela `profissionais` e outras 13: `locais`, `regras_horario`, `pacientes`, `sessoes`, `plaud_gravacoes`, `anamnese_respostas`, `lista_espera`, `bloqueios_horario`, `icloud_conexoes`, `google_conexoes`, `conversas_escalonadas`, `bot_conversas`, `whatsapp_mensagens_processadas`).
- Login do psicólogo **próprio** (e-mail e senha com bcrypt, sessão em cookie). O Clerk já aparece, mas só na página pública de agendamento do paciente.
- O cadastro no sistema atual é aberto a qualquer pessoa. No Ambiente 2 deixa de ser.

## 2. Decisões já tomadas

| Tema | Decisão |
|---|---|
| Etapa | Fundação primeiro, local e sem hospedagem decidida. Hospedagem do servidor fica para o momento de publicar. |
| Login | **Clerk** para psicólogos e pacientes, com **login pelo Google**, no mesmo padrão dos outros projetos do dono (ver seção 5). |
| Acesso | Painel do psicólogo **só por convite**, controlado no nosso banco (não no modo restrito do Clerk, que bloquearia o cadastro dos pacientes). |
| Inquilino | Cada **psicólogo** é uma unidade de isolamento. Organizações do Clerk só entram quando houver clínicas, e a estrutura já deixa o caminho aberto. |
| Origem do código | Cópia do sistema atual para um repositório novo, sem histórico, sem segredos e sem referência à infraestrutura da Jamilly. |

## 3. Repositório novo

- Pasta `noroeste-clinic/`, git próprio, criada a partir de uma cópia dos arquivos do projeto atual.
- **Não se copia:** `.env*`, `node_modules`, `.venv`, `.git` e histórico, IP do servidor, nome da instância de WhatsApp dela, domínios dela, a conta de teste e a senha citadas no `CONTEXTO.md`, nem qualquer chave.
- Um script `scripts/checar-isolamento.sh` (mesmo princípio da landing) falha o build se aparecer no código qualquer referência à infraestrutura da Jamilly (IP do servidor, nome da instância, domínios e hosts de banco dela). A lista de padrões proibidos é montada na implementação a partir da leitura do projeto atual e fica no próprio script.
- WhatsApp e bot permanecem no código, mas **desligados por padrão** (`BOT_HABILITADO=false`), por custo e risco. Nenhum teste da Fundação depende deles.

## 4. Infraestrutura nova (nada compartilhado)

- **Banco:** projeto novo no Neon.
- **Clerk:** aplicação nova (instância de desenvolvimento primeiro), com chaves próprias.
- **Frontend:** projeto novo na Vercel quando for publicar; até lá, local.
- **Backend:** local com `docker-compose`, o que o repositório já traz. Hospedagem fica para depois.

## 5. Login com Clerk

Segue o padrão já usado em `MULTI_TENUI/tenui`:

- `src/proxy.ts` com `clerkMiddleware()` (no Next.js 16 o arquivo se chama `proxy.ts`), `ClerkProvider` com `@clerk/localizations` em português.
- Páginas de entrada e cadastro em rotas `[[...rest]]`, com a aparência do Clerk ajustada ao tema do sistema.
- **Google** habilitado como conexão social no painel do Clerk. A instância de desenvolvimento usa as credenciais compartilhadas do Clerk; **para produção o dono cria o próprio cliente OAuth no Google Cloud** (passo dele, antes de lançar).
- **Backend** valida o token de sessão do Clerk (reaproveita o `clerk_auth.py` que hoje atende os pacientes) e deixa de usar JWT próprio e bcrypt para psicólogos.
- **Papéis:** `publicMetadata.papel` = `profissional` ou `paciente`. O paciente continua se cadastrando livremente na página pública de agendamento.
- **Convite (só psicólogos):** tabela `convites` (e-mail, criado em, usado em). Na primeira entrada, uma ação de onboarding cria a linha em `profissionais` (com `clerk_user_id` único) **somente se o e-mail estiver convidado**; caso contrário, a pessoa vê uma página `sem-acesso`. Convites são criados por script ou comando administrativo do dono; não há tela de administração nesta etapa.
- `profissionais.senha_hash` deixa de ser usada (a coluna fica, anulável, para não quebrar a cópia).
- Testes ponta a ponta usam `@clerk/testing` com a instância de desenvolvimento.

## 6. Isolamento entre contas (o coração da etapa)

- **Levantamento primeiro:** a primeira tarefa do plano confere, tabela por tabela, qual coluna liga a linha ao psicólogo. Tabelas que hoje não têm `profissional_id` (por exemplo as do bot, ligadas a telefone) ganham a coluna e o preenchimento correspondente.
- **Segurança por linha (RLS) do Postgres** em todas as tabelas de dados: a política só permite linhas cujo `profissional_id` seja igual a `current_setting('app.profissional_id')`, definido pelo backend no início de cada requisição (dentro da transação) a partir do usuário autenticado.
- **Duas funções no banco:** a de migração (dona das tabelas) e a de aplicação (`app_user`, **sem** `BYPASSRLS` e sem ser dona), que é a que o backend usa. Assim o RLS não pode ser contornado por engano.
- **Rotas públicas** (agendamento do paciente) resolvem o psicólogo pelo `slug` e definem o contexto do mesmo jeito, nunca lendo dados de outros.
- Sem contexto definido, **nenhuma linha é visível** (falha fechada).

## 7. Fora de escopo desta etapa

Pareamento e bot de WhatsApp, Plaud e módulos por conta, teto e medidor de IA, cobrança e teste grátis, cadastro sozinho de psicólogos, tela de administração de convites, organizações/clínicas, hospedagem de produção, migração da Jamilly para o Ambiente 2.

## 8. Testes e critérios de aceite

- **Testes de isolamento (obrigatórios):** criam dois psicólogos de teste e tentam, **pela API e direto no banco como `app_user`**, ler, alterar e apagar dados um do outro em cada tabela. Todas as tentativas devem falhar ou devolver vazio. Um teste também prova que, sem contexto, nada é visível.
- **Convite:** e-mail convidado entra e cria o perfil; e-mail não convidado cai em `sem-acesso` e nada é criado.
- **Login:** entrar com e-mail/senha e com Google (instância de desenvolvimento) leva ao painel; sair e voltar funciona.
- **Pacientes:** a página pública de agendamento continua funcionando com cadastro livre do paciente.
- **Isolamento do ambiente:** o script de checagem passa, e o repositório do projeto atual continua sem nenhuma alteração (`git status` igual ao de antes).
- **Pronto quando:** dois psicólogos entram, cada um vê só a própria agenda, pacientes e anamneses, todas as tentativas de ver dados do outro falham e nenhuma referência à infraestrutura da Jamilly existe no código novo.

## 9. O que depende do dono (não é código)

- Criar a **aplicação nova no Clerk** (e, antes de lançar, o cliente OAuth do Google para produção).
- Criar o **projeto novo no Neon** (ou autorizar que eu crie pela Vercel, ligado só ao projeto novo).
- Lista de **e-mails convidados** para os primeiros psicólogos.
- Decidir a **hospedagem do servidor** e o **nome definitivo** do produto quando chegar a hora de publicar.
