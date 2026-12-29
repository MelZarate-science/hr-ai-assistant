import { parsePolicy } from "./policy.ts";
import type { Fragment } from "./types.ts";

const STOPWORDS = new Set(
  "para como este esta esto estos estas donde cuando desde hasta sobre entre segun debe deben puede pueden puedes tiene tienes sera seran cada todo todos todas solo sino pero porque ademas mismo misma".split(" "),
);

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const squash = (s: string) => plain(s).replace(/[^a-z0-9]+/g, "");

/** Números enteros y raíces de palabras: "inscribirse" e "inscribirte" cuentan igual. */
function terms(s: string): Set<string> {
  const words = plain(s).replace(/(\d)[.,](?=\d)/g, "$1").match(/[a-z]+|\d+/g) ?? [];
  return new Set(
    words
      .filter((w) => /\d/.test(w) || (w.length > 3 && !STOPWORDS.has(w)))
      .map((w) => (/\d/.test(w) ? w : w.slice(0, 6))),
  );
}

/** La búsqueda corta los documentos en cualquier punto, incluso a mitad de línea. */
function isInside(line: string, fragments: string[]): boolean {
  const s = squash(line);
  return fragments.some(
    (f) => f.includes(s) || (s.length > 60 && (f.includes(s.slice(0, 40)) || f.includes(s.slice(-40)))),
  );
}

/**
 * Líneas del documento que respaldan la respuesta: están en los fragmentos que
 * leyó el modelo y comparten con ella al menos la mitad de sus términos,
 * ponderados por lo poco frecuentes que son en el documento. Los números de dos
 * cifras o más distinguen los casos: si no coincide ninguno la línea habla de otro,
 * y si coinciden todos alcanza con menos texto. Es una comparación de texto, no una cita del modelo. Sin fragmentos (respuestas grabadas o un
 * backend anterior) se busca en todo el documento.
 */
export function evidenceLines(
  documentText: string,
  answer: string,
  fragments?: Fragment[],
): string[] {
  const lines = parsePolicy(documentText).flatMap((b) =>
    b.kind === "list" ? b.items : b.kind === "paragraph" ? [b.text] : [],
  );
  const lineTerms = lines.map(terms);
  const weight = (term: string) =>
    Math.log(1 + lines.length / lineTerms.filter((t) => t.has(term)).length);
  const answerTerms = terms(answer);
  const read = fragments?.map((f) => squash(f.content));

  return lines.filter((line, i) => {
    const all = [...lineTerms[i]];
    const shared = all.filter((t) => answerTerms.has(t));
    if (shared.length < 2 || (read && !isInside(line, read))) return false;
    const sum = (ts: string[]) => ts.reduce((total, t) => total + weight(t), 0);
    const numbers = all.filter((t) => /^\d{2,}$/.test(t));
    const matched = numbers.filter((t) => answerTerms.has(t)).length;
    if (numbers.length > 0 && matched === 0) return false;
    const enough = numbers.length > 0 && matched === numbers.length ? 0.25 : 0.5;
    return sum(shared) / sum(all) >= enough;
  });
}
