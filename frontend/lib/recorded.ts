import recorded from "../content/recorded.json" with { type: "json" };
import type { AskResponse } from "./types.ts";

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Respuesta real de la corrida de evaluación, solo si la pregunta coincide. */
export function recordedAnswer(query: string): AskResponse | null {
  const hit = recorded.answers.find((a) => normalize(a.question) === normalize(query));
  if (!hit) return null;
  const { question: _question, duration_s, total_tokens, ...response } = hit;
  return {
    ...response,
    telemetry: { steps: [], total_tokens, total_time: `${duration_s.toFixed(2)}s` },
    recorded_on: recorded.date,
  };
}
