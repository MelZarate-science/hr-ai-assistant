import type { AskResponse } from "./types.ts";

export type Verdict =
  | "verified"
  | "repaired"
  | "unsupported"
  | "refused"
  | "blocked"
  | "unmeasured"
  | "unavailable";

// Textos que emite el backend (core/constants.py y core/orchestrator.py). La API
// no expone un campo de estado, así que hay que reconocerlos por su contenido.
const REFUSAL = "no se encuentra información disponible en los documentos oficiales";
const BLOCKED = "fuera de ámbito.";
const UNAVAILABLE = "el asistente no está disponible en este momento";
const NOT_AUDITED = "no se pudo auditar la respuesta";

export function verdictOf(r: AskResponse): Verdict {
  const answer = r.answer.trim().toLowerCase();
  if (answer === BLOCKED) return "blocked";
  if (answer.startsWith(UNAVAILABLE)) return "unavailable";
  if (answer.includes(REFUSAL)) return "refused";
  if (r.reasoning?.toLowerCase().startsWith(NOT_AUDITED)) return "unmeasured";
  if (!r.is_grounded) return "unsupported";
  return r.is_repaired ? "repaired" : "verified";
}

/** El backend devuelve ceros cuando no pudo calificar; la escala real es 1 a 5. */
export const wasGraded = (r: AskResponse) => r.grading.relevance > 0;

const STAGES: Record<string, string> = {
  Rewriting: "Reescritura",
  Guardrail: "Control de ámbito",
  Retrieval: "Búsqueda",
  Reranking: "Selección",
  Generation: "Redacción",
  Audit: "Auditoría",
};

export interface Stage {
  name: string;
  detail: string;
  seconds: number | null;
}

/** "3. Retrieval: 27 candidates | 0.41s" → { name, detail, seconds } */
export function parseStep(step: string): Stage {
  const m = step.match(/^\d+\w?\.\s*([^:]+):\s*(.*?)(?:\s*\|\s*([\d.]+)s)?$/s);
  if (!m) return { name: step, detail: "", seconds: null };
  return {
    name: STAGES[m[1]] ?? m[1],
    detail: m[2].replace("candidates", "fragmentos"),
    seconds: m[3] ? Number(m[3]) : null,
  };
}

/**
 * El modelo cierra con "Fuente: …", a veces con el nombre interno del contexto
 * ("HR_Knowledge[1]"). Si hay fuentes estructuradas, esa línea sobra.
 */
export function displayAnswer(r: AskResponse): string {
  if (!r.sources.length) return r.answer.trim();
  return r.answer.trim().replace(/\n+[*_\s]*fuentes?:[^\n]*$/i, "").trim();
}

/** Frases en negrita de la respuesta: son las que se buscan en el documento. */
export function keyPhrases(answer: string): string[] {
  const found = [...answer.matchAll(/\*\*(.+?)\*\*/g)]
    .map((m) => m[1].replace(/^[\s"“]+|[\s"”.:,;]+$/g, ""))
    .filter((p) => p.length >= 3);
  return [...new Set(found)];
}
