# Espaço do Paciente (Web App & PWA Responsivo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar o "Espaço do Paciente", uma central web moderna e responsiva (PC e Celular / PWA) onde o paciente acompanha seu tratamento, preenche o diário de humor, confirma ou remarca consultas, acessa exercícios guiados de respiração contra ansiedade e consulta seus documentos/contratos terapêuticos sem precisar de senhas complicadas.

---

### Task 1: Backend - Endpoint do Hub do Paciente (`/publico/portal/{token}`)

- [ ] Adicionar endpoint `GET /publico/portal/{token}` em `noroeste-clinic/backend/app/main.py`.
- [ ] Retornar dados do paciente, profissional, próxima sessão, registros do diário emocional e contratos.
- [ ] Adicionar endpoint `POST /publico/portal/{token}/confirmar-sessao/{sessao_id}` para confirmação de presença com 1 clique.
- [ ] Aplicar função segura SECURITY DEFINER no PostgreSQL para validação do token do paciente.

### Task 2: Middleware - Liberar rotas públicas no Frontend (`proxy.ts`)

- [ ] Incluir `/paciente` na lista de rotas `ABERTAS` em `noroeste-clinic/frontend/src/proxy.ts`.

### Task 3: Frontend - Página do Espaço do Paciente (`/paciente/[token]`)

- [ ] Criar `noroeste-clinic/frontend/src/app/paciente/[token]/page.tsx` com visual responsivo para PC e celular.
- [ ] Implementar abas e navegação fluida:
  - **Hoje (Meu Dia):** Próxima consulta em destaque + registro de humor, ansiedade e sono + pensamentos do dia.
  - **Minhas Sessões:** Linha do tempo de consultas com botão "Confirmar Presença" e "Pedir Remarcação".
  - **Respiração Guiada (SOS Ansiedade):** Círculo animado diafragmático 4-7-8 com timer visual.
  - **Documentos & Contratos:** Acesso direto ao contrato assinado e termos.
- [ ] Implementar persistência local (LocalStorage) para salvar o acesso no PC ou celular automaticamente.

### Task 4: Botão de Compartilhamento no Painel da Psicóloga

- [ ] Adicionar botão "Espaço do Paciente" no cabeçalho de `PacienteDetalhe.tsx` para copiar ou enviar via WhatsApp.

### Task 5: Build, Deploy e Verificação

- [ ] Testar build local (`npm run build`).
- [ ] Deploy do backend na VPS (`noroeste-clinic-backend`).
- [ ] Deploy do frontend na Vercel (`npx vercel build --prod && npx vercel deploy --prebuilt --prod`).
- [ ] Teste end-to-end do portal tanto no modo PC quanto mobile.
