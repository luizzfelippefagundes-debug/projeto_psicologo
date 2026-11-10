export type Modulo = {
  id: string;
  nome: string;
  descricao: string;
  opcional?: boolean;
  ligadoPorPadrao: boolean;
  bloco: string;
};

export const MODULOS: Modulo[] = [
  {
    id: "agenda",
    nome: "Agenda Inteligente",
    descricao: "Horários, remarcações e cancelamentos automáticos num só calendário.",
    ligadoPorPadrao: true,
    bloco: "Agenda da semana",
  },
  {
    id: "whatsapp",
    nome: "Secretária WhatsApp 24/7",
    descricao: "Atende pacientes, tira dúvidas de horários e envia lembretes pelo seu próprio número.",
    ligadoPorPadrao: true,
    bloco: "Conversas do dia",
  },
  {
    id: "anamnese",
    nome: "Anamnese Digital",
    descricao: "O paciente responde antes da consulta pelo celular; você recebe tudo mapeado no prontuário.",
    ligadoPorPadrao: true,
    bloco: "Anamnese recebida",
  },
  {
    id: "prontuario",
    nome: "Prontuário com IA (CFP)",
    descricao: "Resuma sessões por voz em 1 minuto e a IA redige a evolução clínica no padrão do Conselho.",
    ligadoPorPadrao: true,
    bloco: "Prontuário com IA",
  },
  {
    id: "cobranca",
    nome: "Cobrança Automática Pix",
    descricao: "Receba o sinal ou valor total ao agendar e dispare cobranças mensais sem constrangimento.",
    opcional: true,
    ligadoPorPadrao: false,
    bloco: "Financeiro & Pix",
  },
  {
    id: "plaud",
    nome: "Gravador Plaud (Opcional)",
    descricao: "Grave suas sessões com o dispositivo Plaud e receba transcrições automáticas.",
    opcional: true,
    ligadoPorPadrao: false,
    bloco: "Rascunho de resumo",
  },
];
