import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import type {
  AnamneseDetalhe,
  AnamneseListaItem,
  Bloqueio,
  ContatoBot,
  ConversaEscalonada,
  DashboardAnalytics,
  DashboardStats,
  Local,
  Paciente,
  RegraHorario,
  SessaoHistorico,
  SessaoHoje,
  SessaoPeriodo,
} from "@/lib/format";

const API_URL = process.env.API_URL ?? "http://localhost:8000";

async function apiFetch<T>(path: string): Promise<T> {
  const { getToken } = await auth();
  const token = await getToken();

  const res = await fetch(`${API_URL}${path}`, {
    cache: "no-store",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (res.status === 401) {
    redirect("/entrar");
  }
  if (res.status === 403) {
    redirect("/sem-acesso");
  }
  if (!res.ok) {
    throw new Error(`Falha ao buscar ${path}: HTTP ${res.status}`);
  }
  return res.json();
}

export function getPacientes() {
  return apiFetch<Paciente[]>("/pacientes");
}

export function getPaciente(id: number) {
  return apiFetch<Paciente>(`/pacientes/${id}`);
}

export function getSessoesPaciente(id: number) {
  return apiFetch<SessaoHistorico[]>(`/pacientes/${id}/sessoes`);
}

export function getSessoesHoje() {
  return apiFetch<SessaoHoje[]>("/sessoes/hoje");
}

export function getDashboardStats() {
  return apiFetch<DashboardStats>("/dashboard/stats");
}

export function getDashboardAnalytics(dias: number = 30) {
  return apiFetch<DashboardAnalytics>(`/dashboard/analytics?dias=${dias}`);
}

export type Profissional = {
  id: number;
  nome: string;
  email: string;
  slug: string;
  plaud_webhook_token: string;
  nome_secretaria: string | null;
  valor_consulta: number | null;
  crp?: string | null;
  cpf_cnpj?: string | null;
  endereco_consultorio?: string | null;
  especialidade?: string | null;
  tema?: "classico" | "landing";
};

export function getMe() {
  return apiFetch<Profissional>("/auth/me");
}

export function getLocais() {
  return apiFetch<Local[]>("/locais");
}

export function getSessoesPeriodo(inicio: string, fim: string) {
  return apiFetch<SessaoPeriodo[]>(`/sessoes?inicio=${inicio}&fim=${fim}`);
}

export function getBloqueios(inicio: string, fim: string) {
  return apiFetch<Bloqueio[]>(`/bloqueios?inicio=${inicio}&fim=${fim}`);
}

export type PlaudGravacaoDisponivel = {
  id: number;
  titulo: string | null;
  resumo: string | null;
  gravado_em: string | null;
  recebido_em: string;
};

export type PlaudGravacaoDetalhe = {
  id: number;
  sessao_id: number | null;
  transcricao: string | null;
  resumo: string | null;
  titulo: string | null;
  gravado_em: string | null;
  recebido_em: string;
};

export type PlaudGravacaoLista = {
  id: number;
  titulo: string | null;
  resumo: string | null;
  texto_curto: string | null;
  transcricao: string | null;
  gravado_em: string | null;
  recebido_em: string;
  sessao_id: number | null;
  paciente_nome: string | null;
  sessao_data_hora: string | null;
};

export function getGravacoesPlaudDisponiveis() {
  return apiFetch<PlaudGravacaoDisponivel[]>("/plaud/gravacoes-disponiveis");
}

export function getGravacoesPlaud() {
  return apiFetch<PlaudGravacaoLista[]>("/plaud/gravacoes");
}

export function getGravacaoPlaud(id: number) {
  return apiFetch<PlaudGravacaoDetalhe>(`/plaud/gravacoes/${id}`);
}

export type PlaudGravacaoPaciente = {
  id: number;
  titulo: string | null;
  resumo: string | null;
  texto_curto: string | null;
  transcricao: string | null;
  gravado_em: string | null;
  recebido_em: string;
  sessao_id: number;
  sessao_data_hora: string;
};

export function getGravacoesPlaudPaciente(pacienteId: number) {
  return apiFetch<PlaudGravacaoPaciente[]>(`/pacientes/${pacienteId}/gravacoes-plaud`);
}

export function getRegrasHorario() {
  return apiFetch<RegraHorario[]>("/regras-horario");
}

export function getGoogleStatus() {
  return apiFetch<{ conectado: boolean }>("/google/status");
}

export function getIcloudStatus() {
  return apiFetch<{ conectado: boolean }>("/icloud/status");
}

export function getConversasEscalonadas() {
  return apiFetch<ConversaEscalonada[]>("/conversas-escalonadas?apenas_pendentes=true");
}

export function getContatosBot() {
  return apiFetch<ContatoBot[]>("/contatos-bot");
}

export function getPacientesAnamnese() {
  return apiFetch<AnamneseListaItem[]>("/pacientes-anamnese");
}

export function getAnamnesePaciente(id: number) {
  return apiFetch<AnamneseDetalhe>(`/pacientes/${id}/anamnese`);
}

export type Laudo = {
  id: number;
  nome: string;
  url: string;
  tamanho_bytes: number | null;
  criado_em: string;
};

export function getLaudosPaciente(id: number) {
  return apiFetch<Laudo[]>(`/pacientes/${id}/laudos`);
}

export type EvolucaoProntuario = {
  id: number;
  sessao_id?: number | null;
  data_registro: string;
  demanda: string;
  intervencao: string;
  evolucao: string;
  encaminhamentos?: string | null;
  notas_confidenciais?: string | null;
  criado_em: string;
};

export type DocumentoPsicologico = {
  id: number;
  tipo: "declaracao_comparecimento" | "atestado_psicologico" | "relatorio_psicologico" | "encaminhamento";
  titulo: string;
  conteudo_texto: string;
  data_emissao: string;
  token_validacao: string;
  criado_em: string;
};

export function getEvolucoesPaciente(pacienteId: number) {
  return apiFetch<EvolucaoProntuario[]>(`/pacientes/${pacienteId}/evolucoes`);
}

export function getDocumentosPaciente(pacienteId: number) {
  return apiFetch<DocumentoPsicologico[]>(`/pacientes/${pacienteId}/documentos`);
}

export type Recibo = {
  id: number;
  numero_recibo: string;
  valor: number;
  valor_extenso: string;
  forma_pagamento: string;
  mes_referencia: string;
  datas_sessoes: string[];
  descricao: string;
  token_validacao: string;
  status: string;
  data_emissao: string;
  criado_em: string;
  paciente_id?: number;
  paciente_nome?: string;
  paciente_cpf?: string;
};

export function getRecibosPaciente(pacienteId: number) {
  return apiFetch<Recibo[]>(`/pacientes/${pacienteId}/recibos`);
}

export function getTodosRecibos() {
  return apiFetch<Recibo[]>("/recibos");
}

export type SessaoPendenteFinanceiro = {
  id: number;
  data_hora: string;
  modalidade: string;
  status: string;
  status_pagamento: string | null;
  valor_cobrado: number | null;
  paciente_id: number;
  paciente_nome: string;
  paciente_telefone?: string | null;
};

export type ResumoFinanceiro = {
  mes_referencia_atual: string;
  faturamento_mes: number;
  faturamento_ano: number;
  qtd_recibos_mes: number;
  total_pendente: number;
  sessoes_pendentes: SessaoPendenteFinanceiro[];
  recibos: Recibo[];
};

export function getResumoFinanceiro() {
  return apiFetch<ResumoFinanceiro>("/financeiro/resumo");
}

export type PacoteSessao = {
  id: number;
  nome: string;
  quantidade_total: number;
  quantidade_utilizada: number;
  valor_total: number;
  status: "ativo" | "concluido" | "cancelado";
  status_pagamento: "pago" | "pendente";
  forma_pagamento: string;
  data_contratacao: string;
  data_validade?: string | null;
  observacoes?: string | null;
  criado_em: string;
  paciente_id?: number;
  paciente_nome?: string;
  sessoes?: Array<{
    id: number;
    data_hora: string;
    modalidade: string;
    status: string;
    status_pagamento: string;
  }>;
};

export function getPacotesPaciente(pacienteId: number) {
  return apiFetch<PacoteSessao[]>(`/pacientes/${pacienteId}/pacotes`);
}

export function getDetalhePacote(pacoteId: number) {
  return apiFetch<PacoteSessao>(`/pacotes/${pacoteId}`);
}


