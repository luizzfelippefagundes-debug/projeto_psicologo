export type Paciente = {
  id: number;
  nome: string;
  telefone: string;
  email: string | null;
  cpf?: string | null;
  data_nascimento: string | null;
  tipo_atendimento: "individual" | "casal" | "pais";
  tipo_procedimento: string | null;
  status: "ativo" | "inativo";
  criado_em: string;
  proxima_sessao: string | null;
  consentimento_lgpd: boolean;
  consentimento_lgpd_data: string | null;
  tags: string[];
  origem_pasta?: string | null;
  anotacoes: string | null;
  token_diario?: string | null;
  desconto_padrao_percentual?: number | null;
  valor_sessao_personalizado?: number | null;
  tipo_atendimento_padrao_id?: number | null;
};

export function formatTelefoneExibicao(telefone?: string | null): string {
  if (!telefone) return "Sem telefone";
  const limpo = telefone.trim();
  if (!limpo || limpo.startsWith("sem-tel-") || limpo === "00000000000") {
    return "Sem telefone";
  }
  const d = limpo.replace(/\D/g, "");
  if (d.length === 13 && d.startsWith("55")) {
    return `(${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  }
  if (d.length === 12 && d.startsWith("55")) {
    return `(${d.slice(2, 4)}) ${d.slice(4, 8)}-${d.slice(8)}`;
  }
  if (d.length === 11) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  if (d.length === 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return limpo;
}

export const PROCEDIMENTOS = [
  {
    value: "consulta_psicologica",
    label: "Consulta Psicológica",
    badge: "Sessão individual",
    desc: "Atendimento psicoterapêutico clínico",
  },
  {
    value: "avaliacao_neuropsicologica",
    label: "Avaliação Neuropsicológica",
    badge: "5 sessões",
    desc: "Bateria completa de testes e laudo pericial",
  },
  {
    value: "plano_neurodesenvolvimento",
    label: "Acompanhamento Neurodesenvolvimento",
    badge: "4 sessões",
    desc: "Estimulação para TEA, TDAH e funções executivas",
  },
  {
    value: "plano_casal",
    label: "Terapia de Casal",
    badge: "6 sessões",
    desc: "Acompanhamento e mediação conjugal",
  },
  {
    value: "plano_terapeutico",
    label: "Acompanhamento Terapêutico (AT)",
    badge: "8 sessões",
    desc: "Plano continuado de intervenções clínicas",
  },
  {
    value: "neuromodulacao",
    label: "Neuromodulação",
    badge: "Protocolo clínico",
    desc: "Estimulação e treino neurológico especializado",
  },
] as const;

export function labelProcedimento(value: string | null): string {
  const conhecido = PROCEDIMENTOS.find((p) => p.value === value);
  if (conhecido) return conhecido.label;
  if (!value) return "—";
  // Valor legado (ex: "terapia") que não é mais oferecido como opção nova no
  // cadastro, mas ainda existe em pacientes já cadastrados — mostra algo
  // legível em vez de "—".
  return value
    .split("_")
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(" ");
}

export type SessaoHoje = {
  id: number;
  data_hora: string;
  duracao_minutos: number;
  modalidade: "presencial" | "teleconsulta";
  status: "confirmada" | "concluida";
  paciente_nome: string;
  local_nome: string;
};

export type SessaoHistorico = {
  id: number;
  data_hora: string;
  duracao_minutos: number;
  modalidade: "presencial" | "teleconsulta";
  status: "confirmada" | "concluida" | "cancelada" | "reservado" | "nao_compareceu";
  observacoes: string | null;
  local_nome: string;
  status_pagamento?: string | null;
  valor_cobrado?: number | null;
  forma_pagamento?: string | null;
  data_pagamento?: string | null;
  desconto_valor?: number | null;
  desconto_percentual?: number | null;
  desconto_motivo?: string | null;
  tipo_atendimento_id?: number | null;
  tipo_atendimento_nome?: string | null;
  tipo_atendimento_cobranca?: string | null;
  tipo_atendimento_valor?: number | null;
};

export type DashboardStats = {
  consultas_hoje: number;
  pacientes_ativos: number;
  pacientes_inativos?: number;
  novos_pacientes_30d: number;
  sessoes_mes: number;
};

export type DashboardAnalytics = {
  sessoes_por_dia_semana: { dia_semana: number; total: number }[];
  sessoes_por_modalidade: { presencial: number; teleconsulta: number };
  sessoes_por_status: { confirmada: number; concluida: number; cancelada: number };
  novos_pacientes_por_semana: { semana_inicio: string; total: number }[];
  periodo_dias: number;
};

export type Local = {
  id: number;
  nome: string;
  endereco: string | null;
  criado_em: string;
};

export type SessaoPeriodo = {
  id: number;
  data_hora: string;
  duracao_minutos: number;
  modalidade: "presencial" | "teleconsulta";
  status: "confirmada" | "concluida" | "nao_compareceu";
  observacoes: string | null;
  paciente_id: number;
  paciente_nome: string;
  local_id: number;
  local_nome: string;
  plaud_gravacao_id: number | null;
  tipo_atendimento_id?: number | null;
  tipo_atendimento_nome?: string | null;
  tipo_atendimento_cor?: string | null;
};

export type Bloqueio = {
  id: number;
  local_id: number | null;
  data_inicio: string;
  data_fim: string;
  motivo: string | null;
  google_event_id: string | null;
  provavel_paciente_nome: string | null;
};

export function formatDataBrasilia(isoDate: string) {
  if (!isoDate) return "";
  if (isoDate.includes("T")) {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(isoDate));
  }
  const partes = isoDate.split("-");
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return isoDate;
}

export function formatHoraBrasilia(isoDateTime: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(isoDateTime));
}

export function formatDataHoraBrasilia(isoDateTime: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(isoDateTime));
}

export type RegraHorario = {
  id: number;
  local_id: number;
  local_nome: string;
  dia_semana: number; // 0=domingo .. 6=sábado
  hora_inicio: string; // "HH:MM:SS"
  hora_fim: string;
  ativo: boolean;
};

export const DIAS_SEMANA = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

export function formatHoraCurta(horaHHMMSS: string) {
  return horaHHMMSS.slice(0, 5);
}

export function iniciais(nome: string) {
  return nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join("");
}

const WEEKDAY_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

function brazilParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    dateISO: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    weekdayIndex: WEEKDAY_INDEX[get("weekday")] ?? 0,
  };
}

export function getTodayISO(): string {
  return brazilParts(new Date()).dateISO;
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function addMonthsISO(dateISO: string, months: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d, 12));
  return dt.toISOString().slice(0, 10);
}

// Grade de calendário do mês de referência: null nas células vazias antes do dia 1,
// e uma data ISO por dia do mês, sem preencher os dias do mês seguinte no fim da grade.
export function getMonthGrid(mesReferenciaISO: string): (string | null)[] {
  const [y, m] = mesReferenciaISO.split("-").map(Number);
  const primeiroDia = new Date(Date.UTC(y, m - 1, 1, 12));
  const diaSemanaPrimeiro = primeiroDia.getUTCDay(); // 0 = domingo
  const diasNoMes = new Date(Date.UTC(y, m, 0, 12)).getUTCDate();

  const celulas: (string | null)[] = Array(diaSemanaPrimeiro).fill(null);
  for (let dia = 1; dia <= diasNoMes; dia++) {
    celulas.push(`${y}-${String(m).padStart(2, "0")}-${String(dia).padStart(2, "0")}`);
  }
  return celulas;
}

export function formatMesAno(mesReferenciaISO: string): string {
  const dt = new Date(`${mesReferenciaISO}T12:00:00-03:00`);
  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(dt);
  return label.replace(/^\w/, (c) => c.toUpperCase());
}

export function formatDiaSemanaCurto(dateISO: string): string {
  const dt = new Date(`${dateISO}T12:00:00-03:00`);
  const label = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    timeZone: "America/Sao_Paulo",
  }).format(dt);
  return label.replace(".", "").replace(/^\w/, (c) => c.toUpperCase());
}

export function formatDiaMesCurto(dateISO: string): string {
  const dt = new Date(`${dateISO}T12:00:00-03:00`);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(dt);
}

export type ConversaEscalonada = {
  id: number;
  telefone_paciente: string | null;
  paciente_nome: string | null;
  previa_conversa: string;
  motivo: "crise" | "fora_do_escopo" | "pedido_especial";
  resolvido: boolean;
  notificado_em: string;
};

export type ContatoBot = {
  telefone_paciente: string;
  nome_whatsapp: string | null;
  atualizado_em: string;
};

export type AnamneseListaItem = {
  id: number;
  nome: string;
  telefone: string;
  enviado_em: string | null;
  respondido_em: string | null;
};

export type AnamneseDetalhe = {
  tipo_formulario: "adulto" | "infantil";
  respostas: Record<string, string | boolean> | null;
  enviado_em: string;
  respondido_em: string | null;
} | null;
