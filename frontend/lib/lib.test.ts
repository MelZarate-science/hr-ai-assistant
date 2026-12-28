import assert from "node:assert/strict";
import { test } from "node:test";
import documents from "../content/documents.json" with { type: "json" };
import { displayAnswer, keyPhrases, parseStep, verdictOf } from "./audit.ts";
import { markPhrases, parsePolicy } from "./policy.ts";
import { recordedAnswer } from "./recorded.ts";
import { SUGGESTIONS } from "./suggestions.ts";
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

test("marca coincidencias literales y respeta palabras completas", () => {
  assert.deepEqual(keyPhrases("**Días:** son **14 días**."), ["Días", "14 días"]);
  const hits = markPhrases("Son 14 días, no 114 días.", ["14 días"]).filter((s) => s.hit);
  assert.equal(hits.length, 1);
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
  for (const q of SUGGESTIONS.flatMap((g) => g.questions)) assert.ok(recordedAnswer(q), q);
  assert.equal(recordedAnswer("¿Otra cosa?"), null);
});
