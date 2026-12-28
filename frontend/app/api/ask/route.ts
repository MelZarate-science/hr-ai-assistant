import { recordedAnswer } from "@/lib/recorded";
import type { Turn } from "@/lib/types";

// Con reparación, el pipeline puede superar el minuto (EXPERIMENTS.md).
export const maxDuration = 120;
const UPSTREAM_TIMEOUT_MS = 110_000;

const MAX_QUERY = 500;
const MAX_TURNS = 10; // el backend solo usa los últimos 10
const MAX_TURN_CHARS = 4000;

const fail = (status: number, error: string) => Response.json({ error }, { status });

const isTurn = (t: unknown): t is Turn => {
  const turn = t as Turn | null;
  return (
    (turn?.role === "user" || turn?.role === "assistant") && typeof turn.content === "string"
  );
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  if (!query) return fail(400, "Escribe una pregunta.");
  if (query.length > MAX_QUERY) {
    return fail(400, `La pregunta puede tener hasta ${MAX_QUERY} caracteres.`);
  }
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter(isTurn)
    .slice(-MAX_TURNS)
    .map((t: Turn) => ({ role: t.role, content: t.content.slice(0, MAX_TURN_CHARS) }));

  const backend = process.env.BACKEND_URL?.replace(/\/+$/, "");
  if (!backend) {
    const answer = recordedAnswer(query);
    return answer
      ? Response.json(answer)
      : fail(404, "Esa pregunta no está entre las respuestas grabadas. Elige una de la lista.");
  }

  try {
    const upstream = await fetch(`${backend}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, history }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)]),
      cache: "no-store",
    });
    if (!upstream.ok) {
      console.error(`El backend respondió ${upstream.status}`);
      return fail(502, "El asistente falló al procesar la consulta. Vuelve a intentarlo.");
    }
    return Response.json(await upstream.json());
  } catch (error) {
    console.error("No se pudo consultar el backend:", error);
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    return timedOut
      ? fail(504, "La consulta tardó demasiado. Prueba con una pregunta más concreta.")
      : fail(502, "No hay conexión con el asistente. Vuelve a intentarlo en unos minutos.");
  }
}
