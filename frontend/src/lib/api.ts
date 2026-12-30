import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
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
  const cookieStore = await cookies();
  const adminAlvo = cookieStore.get("nc_admin_profissional_id")?.value;

  async function executar() {
    const token = await getToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (adminAlvo && /^\d+$/.test(adminAlvo)) {
      headers["X-Admin-Profissional-Id"] = adminAlvo;
    }
    return fetch(`${API_URL}${path}`, {
      cache: "no-store",
      headers: Object.keys(headers).length ? headers : undefined,
    });
  }

  let res = await executar();
  // Se houve 401 transitório (ex.: rotação/latência), tenta 1 vez novamente antes de redirecionar.
  if (res.status === 401) {
    res = await executar();
  }

  if (res.status === 401) {
    redirect("/entrar");
  }
  if (res.status === 403) {
    redirect("/onboarding");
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
  eh_superadmin?: boolean;
  profissional_real_id?: number;
};

export function getMe() {
  return apiFetch<Profissional>("/auth/me");
}

export function getLocais() {
  return apiFetch<Local[]>("/locais");
}

export type TipoAtendimento = {
  id: number;
  nome: string;
  /** 'sessao' = preço de cada encontro; 'fechado' = preço do processo inteiro */
  cobranca: "sessao" | "fechado";
  valor: number;
  sessoes_previstas: number | null;
  duracao_minutos: number;
  cor: string | null;
  descricao: string | null;
  publico: boolean;
  ativo: boolean;
  ordem: number;
};

/** Lista os tipos de atendimento. Nunca derruba a página: se a API ainda for
 *  uma versão sem essa rota (ordem de deploy), devolve lista vazia e as telas
 *  seguem funcionando como antes, sem seletor de tipo. */
export async function getTiposAtendimento(incluirInativos = false) {
  try {
    return await apiFetch<TipoAtendimento[]>(
      `/tipos-atendimento${incluirInativos ? "?incluir_inativos=true" : ""}`,
    );
  } catch (e) {
    // sem isso, o redirect de sessão expirada (que o Next faz jogando um erro
    // interno) seria engolido aqui e a pessoa veria a tela sem login em vez de ir
    // para /entrar.
    unstable_rethrow(e);
    return [] as TipoAtendimento[];
  }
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
  desconto_valor?: number | null;
  desconto_percentual?: number | null;
  desconto_motivo?: string | null;
  paciente_id: number;
  paciente_nome: string;
  paciente_telefone?: string | null;
  paciente_desconto_percentual?: number | null;
  paciente_valor_personalizado?: number | null;
  tipo_atendimento_id?: number | null;
  tipo_atendimento_nome?: string | null;
  tipo_atendimento_cobranca?: string | null;
  tipo_atendimento_valor?: number | null;
};

export type SessaoPagaFinanceiro = {
  id: number;
  data_hora: string;
  data_pagamento?: string | null;
  modalidade: string;
  status: string;
  status_pagamento: string | null;
  forma_pagamento?: string | null;
  valor_cobrado: number | null;
  desconto_valor?: number | null;
  desconto_percentual?: number | null;
  desconto_motivo?: string | null;
  paciente_id: number;
  paciente_nome: string;
  paciente_telefone?: string | null;
};

export type ResumoFinanceiro = {
  mes_referencia_atual: string;
  valor_consulta_padrao?: number;
  faturamento_mes: number;
  faturamento_ano: number;
  recebido_sessoes_mes?: number;
  recebido_pacotes_mes?: number;
  faturamento_recibos_mes?: number;
  qtd_recibos_mes: number;
  total_pendente: number;
  sessoes_pendentes: SessaoPendenteFinanceiro[];
  sessoes_pagas?: SessaoPagaFinanceiro[];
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

export type TransmissoesConfig = {
  profissional_id: number;
  aniversario_auto: boolean;
  aniversario_hora: number;
  aniversario_mensagem: string;
  natal_mensagem: string;
  ano_novo_mensagem: string;
  atualizado_em?: string;
};

export type AniversarianteItem = {
  id: number;
  nome: string;
  telefone?: string | null;
  telefone_valido: boolean;
  data_nascimento: string;
  dia: number;
  origem_pasta?: string | null;
  enviado_este_ano: boolean;
};

export type TransmissaoEnvioItem = {
  id: number;
  paciente_id?: number | null;
  tipo: "aniversario" | "natal" | "ano_novo" | "personalizada";
  ano_referencia: number;
  telefone: string;
  paciente_nome: string;
  mensagem: string;
  status: "enviado" | "erro";
  erro_detalhe?: string | null;
  enviado_em: string;
};

export type TransmissoesResumo = {
  whatsapp_conectado: boolean;
  whatsapp_estado: string;
  whatsapp_instance?: string | null;
  config: TransmissoesConfig;
  aniversariantes_hoje: AniversarianteItem[];
  aniversariantes_mes: AniversarianteItem[];
  destinatarios_resumo: {
    total_ativos: number;
    com_whatsapp: number;
    sem_whatsapp: number;
    pastas: Array<{ pasta: string; total: number; com_whatsapp: number }>;
    ja_enviados_natal: number;
    ja_enviados_ano_novo: number;
  };
  historico: TransmissaoEnvioItem[];
};

export function getTransmissoesResumo() {
  return apiFetch<TransmissoesResumo>("/transmissoes/resumo");
}


