# Plano de Implementação — Prontuário, Modelo de Laudo, Plaud e Evolução por WhatsApp

> Data: 15/11/2026  
> Escopo: Noroeste Clinic (Frontend & Backend) + Bot WhatsApp Laura

---

## 1. Visão Geral das Entregas

1. **Edição Completa de Paciente:** Botão e modal "Editar Dados" na página do paciente (`/pacientes/[id]`), permitindo alterar nome, telefone, email, data de nascimento, CPF, modalidade e procedimento via `PATCH /pacientes/{id}`.
2. **Card "Último Resumo do Plaud":** Componente de destaque visual no topo da "Visão geral" e do "Prontuário CFP" exibindo o último resumo clínico gerado pelo Plaud Note.
3. **Aba "Modelo de Laudo":** Interface para selecionar/editar templates de laudos (Neuropsicológico, CFP 06/2019, Personalizado) e botão `✨ Enquadrar com IA (Plaud)`, gerando laudo completo pronto para impressão timbrada.
4. **Anexos em Documentos:** Seção de upload e listagem de PDFs/exames externos recebidos na aba Documentos.
5. **Evolução pelo WhatsApp:** Tool no bot executivo para transcrever áudio/texto da Dra. Jamilly e gravar diretamente em `prontuario_evolucoes`.

---

## 2. Arquivos Impactados

* `frontend/src/components/PacienteDetalhe.tsx`: Header com botão "Editar Dados", card do último resumo do Plaud, integração da aba "Modelo de Laudo".
* `frontend/src/components/ModalEditarPaciente.tsx` *(Novo)*: Modal com formulário de edição de dados do paciente.
* `frontend/src/components/ModeloDeLaudoTab.tsx` *(Novo)*: Aba com seletor de modelo, editor, geração por IA e impressão timbrada.
* `frontend/src/components/DocumentosTab.tsx`: Adição da seção de upload e listagem de anexos externos.
* `backend/app/ia.py`: Função `gerar_laudo_modelo_ia` para enquadrar transcrições no modelo de laudo.
* `backend/app/main.py`: Endpoint `POST /ia/gerar-laudo-modelo`.
* `projeto_jamily/backend/app/bot.py`: Tool `registrar_evolucao_paciente` na secretária executiva.

---

## 3. Tarefas de Execução

- [ ] **Tarefa 1:** Criar `ModalEditarPaciente.tsx` e integrar no `PacienteDetalhe.tsx`.
- [ ] **Tarefa 2:** Criar card do último resumo do Plaud no topo do prontuário e visão geral.
- [ ] **Tarefa 3:** Criar `ModeloDeLaudoTab.tsx` e endpoint `POST /ia/gerar-laudo-modelo`.
- [ ] **Tarefa 4:** Atualizar aba de Documentos com anexos de exames/laudos externos.
- [ ] **Tarefa 5:** Adicionar comando de evolução clínica por voz/texto no bot do WhatsApp.
- [ ] **Tarefa 6:** Build e deploy no Vercel e na VPS, com verificação prática.
