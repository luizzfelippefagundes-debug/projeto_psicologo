export type Pergunta = { id: string; pergunta: string; resposta: string };

export const PERGUNTAS: Pergunta[] = [
  {
    id: "dados",
    pergunta: "Meus dados ficam seguros?",
    resposta:
      "Segurança e privacidade fazem parte da conversa na demonstração, onde mostramos o que o produto faz hoje. Nesta página, usamos só o que você preencher na lista de espera, apenas para falar com você.",
  },
  {
    id: "plaud",
    pergunta: "Preciso do Plaud?",
    resposta:
      "Não. O Plaud é um módulo opcional. Agenda, WhatsApp, anamnese e prontuário funcionam sem ele.",
  },
  {
    id: "whatsapp",
    pergunta: "Funciona com meu número de WhatsApp?",
    resposta:
      "Essa é uma das coisas que vemos juntos na demonstração, porque depende do tipo de número e de como você usa o WhatsApp hoje.",
  },
  {
    id: "preco",
    pergunta: "Quanto custa?",
    resposta: "Tratamos na demonstração, olhando o que faz sentido para o seu consultório.",
  },
];
