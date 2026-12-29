// Genera content/*.json a partir de los documentos y de una corrida de evaluación
// del repo. Se ejecuta a mano (npm run sync) y el resultado se versiona, para que
// el build en Vercel no dependa de archivos fuera de frontend/.
import { readFile, writeFile } from "node:fs/promises";

const repo = new URL("../../", import.meta.url);
const out = new URL("../content/", import.meta.url);

const DOCS = [
  ["POLITICA_VACACIONES_V2", "Vacaciones y licencias"],
  ["PROGRAMA_BENEFICIOS_V2", "Beneficios"],
  ["PROGRAMA_RSE_V2", "Responsabilidad social"],
];
const RUN = "2026-08-22_run8_full_postfix.json";

const documents = await Promise.all(
  DOCS.map(async ([id, name]) => ({
    id,
    name,
    text: await readFile(new URL(`data/raw/hr_docs_extended/${id}.txt`, repo), "utf8"),
  })),
);

const run = JSON.parse(await readFile(new URL(`evaluation/runs/${RUN}`, repo), "utf8"));
// Las conversacionales quedan afuera: su respuesta dependía de un historial previo.
const answers = run
  .filter((r) => r.answer && r.grading && r.categoria !== "conversacional")
  .map((r) => ({
    question: r.pregunta,
    answer: r.answer,
    sources: r.fuentes_obtenidas,
    is_grounded: r.is_grounded,
    groundedness_score: r.groundedness_score,
    is_repaired: r.is_repaired,
    grading: r.grading,
    total_tokens: r.tokens,
    duration_s: r.duration_s,
  }));

const write = (name, data) =>
  writeFile(new URL(name, out), JSON.stringify(data, null, 2) + "\n");
await write("documents.json", documents);
await write("recorded.json", { date: RUN.slice(0, 10), answers });
console.log(`${documents.length} documentos, ${answers.length}/${run.length} respuestas`);
