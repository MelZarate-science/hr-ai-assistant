import assert from "node:assert/strict";
import { test } from "node:test";
import documents from "../content/documents.json" with { type: "json" };
import { displayAnswer, parseStep, verdictOf } from "./audit.ts";
import { evidenceLines } from "./evidence.ts";
import { parsePolicy } from "./policy.ts";
import { recordedAnswer } from "./recorded.ts";
import { STARTERS, SUGGESTIONS } from "./suggestions.ts";
import type { AskResponse } from "./types.ts";

const base: AskResponse = {
  answer: "Son **14 días corridos**.\n\nFuente: HR_Knowledge[1]",
  sources: ["POLITICA_VACACIONES_V2.pdf"],
  is_grounded: true,
  groundedness_score: 1,
  is_repaired: false,
  grading: { relevance: 5, clarity: 5, usefulness: 5, total_score: 5 },
};

test("distingue los estados que la API no expone", () => {
  const v = (r: Partial<AskResponse>) => verdictOf({ ...base, ...r });
  assert.equal(v({}), "verified");
  assert.equal(v({ is_repaired: true }), "repaired");
  assert.equal(v({ is_grounded: false }), "unsupported");
  assert.equal(v({ answer: "Fuera de ámbito.", is_grounded: false }), "blocked");
  assert.equal(
    v({ answer: "No se encuentra información disponible en los documentos oficiales." }),
    "refused",
  );
  assert.equal(
    v({ is_grounded: false, reasoning: "No se pudo auditar la respuesta: timeout" }),
    "unmeasured",
  );
  assert.equal(
    v({ answer: "El asistente no está disponible en este momento. Por favor…", is_grounded: false }),
    "unavailable",
  );
});

test("lee los pasos de telemetría del orquestador", () => {
  assert.deepEqual(parseStep("3. Retrieval: 27 candidates | 0.41s"), {
    name: "Búsqueda",
    detail: "27 fragmentos",
    seconds: 0.41,
  });
  assert.deepEqual(parseStep("6b. Grading: no disponible"), {
    name: "Grading",
    detail: "no disponible",
    seconds: null,
  });
});

test("quita la línea de fuente solo cuando hay fuentes estructuradas", () => {
  assert.equal(displayAnswer(base), "Son **14 días corridos**.");
  assert.match(displayAnswer({ ...base, sources: [] }), /Fuente/);
});

const rse = documents.find((d) => d.id === "PROGRAMA_RSE_V2")!.text;
const requisitos =
  "Techo para Todos pide una **antigüedad mínima de 3 meses**. Cuidado Verde es para colaboradores activos **sin restricción de antigüedad**.";

test("marca las líneas que respaldan la respuesta", () => {
  assert.deepEqual(evidenceLines(rse, requisitos), [
    "Ser colaborador activo con una antigüedad mínima de 3 meses.",
    "Antigüedad mínima de 6 meses.",
    "Ser colaborador activo (sin restricción de antigüedad).",
  ]);
  assert.deepEqual(evidenceLines(rse, "El comedor subvenciona el almuerzo."), []);
});

test("solo marca lo que está en los fragmentos leídos", () => {
  const content = "**1. Ser colaborador activo (sin restricción de antigüedad).**";
  assert.deepEqual(evidenceLines(rse, requisitos, [{ source: "PROGRAMA_RSE_V2.pdf", content }]), [
    "Ser colaborador activo (sin restricción de antigüedad).",
  ]);
  assert.deepEqual(evidenceLines(rse, requisitos, []), []);
});

test("un número distinto es otro caso", () => {
  const vacaciones = documents.find((d) => d.id === "POLITICA_VACACIONES_V2")!.text;
  assert.deepEqual(evidenceLines(vacaciones, "Te corresponden 28 días corridos de licencia por antigüedad."), [
    "Antigüedad mayor a 10 años: 28 días corridos de licencia.",
  ]);
});

test("parsear un documento no pierde texto", () => {
  const squash = (s: string) => s.replace(/^[ \t]*(-[ \t]+|-{3,}$|[ \t]\d+\.[ \t]+)/gm, "").replace(/\s+/g, "");
  for (const doc of documents) {
    const parsed = parsePolicy(doc.text)
      .map((b) => (b.kind === "list" ? b.items.join("") : b.text))
      .join("");
    assert.equal(squash(parsed), squash(doc.text), doc.id);
  }
});

test("todas las sugerencias tienen respuesta grabada", () => {
  for (const q of [...STARTERS, ...SUGGESTIONS.flatMap((g) => g.questions)])
    assert.ok(recordedAnswer(q), q);
  assert.equal(recordedAnswer("¿Otra cosa?"), null);
});
