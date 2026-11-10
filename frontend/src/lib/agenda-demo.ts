/** Dados todos inventados. Nenhum nome ou horário real de paciente. */
export const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"] as const;
export const HORAS = ["09:00", "14:30", "16:00"] as const;

export type Consulta = { dia: number; hora: string; nome: string; nota?: string };

export const AGENDA_BASE: Consulta[] = [
  { dia: 0, hora: "09:00", nome: "Ana", nota: "Confirmou pelo WhatsApp" },
  { dia: 0, hora: "16:00", nome: "Carlos" },
  { dia: 1, hora: "14:30", nome: "Marina", nota: "Remarcada de quinta, sem trabalho manual" },
  { dia: 2, hora: "09:00", nome: "João" },
  { dia: 3, hora: "16:00", nome: "Paula", nota: "Veio da lista de espera e ocupou o horário vago" },
  { dia: 4, hora: "14:30", nome: "Rafael" },
];

export function horariosLivres(dia: number): string[] {
  return HORAS.filter((h) => !AGENDA_BASE.some((a) => a.dia === dia && a.hora === h));
}
