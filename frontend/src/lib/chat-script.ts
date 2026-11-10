import { DIAS, horariosLivres } from "./agenda-demo";

export type Conversa = {
  etapa: "inicio" | "dia" | "hora" | "fim";
  dia?: number;
  hora?: string;
};

export type Resposta = { conversa: Conversa; mensagens: string[]; sugestoes: string[] };

export const MENSAGEM_INICIAL = "Oi! Aqui é o assistente do consultório. Como posso ajudar? 😊";
export const SUGESTOES_INICIAIS = [
  "Quero marcar uma consulta",
  "Preciso remarcar",
  "Qual o valor?",
] as const;

const DIAS_CHAVE = ["segunda", "terca", "quarta", "quinta", "sexta"];

export function conversaInicial(): Conversa {
  return { etapa: "inicio" };
}

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function acharDia(t: string): number | undefined {
  const i = DIAS_CHAVE.findIndex((d) => new RegExp(`\\b${d}`).test(t));
  return i >= 0 ? i : undefined;
}

function acharHora(t: string, livres: string[]): string | undefined {
  const m = t.match(/(\d{1,2})\s*(?:[:h]\s*(\d{2}))?/);
  if (!m) return undefined;
  const hh = m[1].padStart(2, "0");
  const mm = m[2];
  return livres.find((h) => h.startsWith(`${hh}:`) && (mm === undefined || h.endsWith(`:${mm}`)));
}

function listaPt(itens: string[]): string {
  return itens.length <= 1 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`;
}

function sugestoesDe(c: Conversa): string[] {
  if (c.etapa === "dia") return [...DIAS];
  if (c.etapa === "hora" && c.dia !== undefined) return horariosLivres(c.dia);
  if (c.etapa === "fim") return ["Recomeçar"];
  return [...SUGESTOES_INICIAIS];
}

function perguntarHora(dia: number): Resposta {
  const livres = horariosLivres(dia);
  return {
    conversa: { etapa: "hora", dia },
    mensagens: [`${DIAS[dia]} eu tenho ${listaPt(livres)}. Qual prefere?`],
    sugestoes: livres,
  };
}

export function responder(c: Conversa, entrada: string): Resposta {
  const t = normalizar(entrada);
  if (t === "") return { conversa: c, mensagens: [], sugestoes: sugestoesDe(c) };

  switch (c.etapa) {
    case "inicio": {
      // "remarcar" vem antes de "marcar", que também está contido nele
      if (/remarc|mudar|trocar|adiar/.test(t)) {
        return {
          conversa: { etapa: "dia" },
          mensagens: ["Sem problema, a gente remarca! Qual dia fica melhor pra você?"],
          sugestoes: [...DIAS],
        };
      }
      if (/marc|agend|consulta|sess|horario/.test(t)) {
        return {
          conversa: { etapa: "dia" },
          mensagens: ["Que bom! Qual dia da semana funciona melhor pra você?"],
          sugestoes: [...DIAS],
        };
      }
      if (/valor|preco|quanto|custa|pag/.test(t)) {
        return {
          conversa: c,
          mensagens: [
            "Os valores são combinados direto na primeira conversa 😊",
            "Quer que eu já veja um horário pra você?",
          ],
          sugestoes: ["Quero marcar uma consulta"],
        };
      }
      return {
        conversa: c,
        mensagens: ["Hmm, essa eu não peguei 😅 Posso ajudar a marcar, remarcar ou tirar dúvidas."],
        sugestoes: [...SUGESTOES_INICIAIS],
      };
    }

    case "dia": {
      const dia = acharDia(t);
      if (dia !== undefined) return perguntarHora(dia);
      return {
        conversa: c,
        mensagens: ["Me diz o dia da semana (de segunda a sexta) 🙂"],
        sugestoes: [...DIAS],
      };
    }

    case "hora": {
      const novoDia = acharDia(t);
      if (novoDia !== undefined) return perguntarHora(novoDia);
      const dia = c.dia ?? 0;
      const livres = horariosLivres(dia);
      const hora = acharHora(t, livres);
      if (hora) {
        return {
          conversa: { etapa: "fim", dia, hora },
          mensagens: [`Pronto! ${DIAS[dia]} às ${hora} está reservado ✅`, "Vou te lembrar na véspera. Até lá! 💛"],
          sugestoes: ["Recomeçar"],
        };
      }
      return {
        conversa: c,
        mensagens: [`Não achei esse horário. Tenho ${listaPt(livres)} em ${DIAS[dia].toLowerCase()}.`],
        sugestoes: livres,
      };
    }

    case "fim": {
      if (/recome|nova|de novo|outra/.test(t)) {
        return {
          conversa: conversaInicial(),
          mensagens: [MENSAGEM_INICIAL],
          sugestoes: [...SUGESTOES_INICIAIS],
        };
      }
      return {
        conversa: c,
        mensagens: ["Tudo certo por aqui! Quer simular de novo?"],
        sugestoes: ["Recomeçar"],
      };
    }
  }
}
