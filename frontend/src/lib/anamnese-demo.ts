import type { Area } from "./radar";

/** Paciente fictícia. Nada aqui vem de pessoa real. */
export const AREAS_DEMO: Area[] = [
  { nome: "Humor", valor: 6 },
  { nome: "Ansiedade", valor: 8 },
  { nome: "Sono", valor: 4 },
  { nome: "Relações", valor: 6 },
  { nome: "Trabalho", valor: 7 },
  { nome: "Energia", valor: 3 },
];

export const RESPOSTAS_DEMO = [
  { p: "O que te trouxe até aqui?", r: "Tenho me sentido sobrecarregada no trabalho." },
  { p: "Como tem dormido?", r: "Acordo várias vezes durante a noite." },
  { p: "Como está sua energia ao longo do dia?", r: "Bem baixa depois do almoço." },
  { p: "Já fez terapia antes?", r: "Sim, por cerca de um ano." },
];
