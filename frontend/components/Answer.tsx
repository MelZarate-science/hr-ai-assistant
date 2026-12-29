import Markdown from "react-markdown";
import { displayAnswer, parseStep, verdictOf, wasGraded, type Verdict } from "@/lib/audit";
import { documentIdOf } from "@/lib/policy";
import type { AskResponse, PolicyDocument } from "@/lib/types";

const VERDICTS: Record<Verdict, { label: string; tone: "ok" | "warn" | "bad" | "none" }> = {
  verified: { label: "Respaldada por los documentos", tone: "ok" },
  repaired: { label: "Corregida y respaldada por los documentos", tone: "ok" },
  unsupported: { label: "La auditoría no la dio por respaldada", tone: "bad" },
  refused: { label: "Los documentos no lo dicen", tone: "none" },
  blocked: { label: "No es una consulta de RRHH", tone: "none" },
  unmeasured: { label: "No se pudo auditar", tone: "warn" },
  unavailable: { label: "Asistente no disponible", tone: "warn" },
};

const BLOCKED_TEXT =
  "Solo puedo responder sobre las políticas de RRHH: vacaciones y licencias, beneficios y programas de responsabilidad social.";

const number = (n: number, digits = 0) =>
  n.toLocaleString("es-AR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export default function Answer({
  response,
  documents,
  onOpenSource,
}: {
  response: AskResponse;
  documents: PolicyDocument[];
  onOpenSource: (source: string) => void;
}) {
  const verdict = verdictOf(response);
  const { label, tone } = VERDICTS[verdict];
  const { grading } = response;
  const metrics: [name: string, value: string, hint: string][] = [];
  if (["verified", "repaired", "unsupported"].includes(verdict)) {
    metrics.push([
      "Veracidad",
      `${number(response.groundedness_score * 100)} %`,
      "Groundedness: cuánto de la respuesta está respaldado por los fragmentos leídos",
    ]);
    if (wasGraded(response)) {
      metrics.push(
        ["Relevancia", `${grading.relevance}/5`, "Si contesta lo que se preguntó"],
        ["Claridad", `${grading.clarity}/5`, "Si se entiende"],
        ["Utilidad", `${grading.usefulness}/5`, "Si sirve para resolver la consulta"],
      );
    }
  }

  return (
    <>
      <div className="answer">
        {verdict === "blocked" ? (
          <p>{BLOCKED_TEXT}</p>
        ) : (
          <Markdown>{displayAnswer(response)}</Markdown>
        )}
      </div>

      {response.sources.length > 0 && (
        <p className="sources">
          {response.sources.map((source) => {
            const doc = documents.find((d) => d.id === documentIdOf(source));
            return doc ? (
              <button key={source} onClick={() => onOpenSource(source)}>
                Ver en {doc.name}
              </button>
            ) : (
              <span key={source}>{source}</span>
            );
          })}
        </p>
      )}

      {metrics.length > 0 && (
        <dl className="metrics" aria-label="Métricas de la respuesta">
          {metrics.map(([name, value, hint]) => (
            <div key={name} title={hint}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <details className="audit" data-tone={tone}>
        <summary>
          <span className="verdict">{label}</span>
        </summary>
        <Audit response={response} />
      </details>
    </>
  );
}

function Audit({ response }: { response: AskResponse }) {
  const { telemetry, reasoning } = response;
  const stages = (telemetry?.steps ?? []).map(parseStep);
  const slowest = Math.max(...stages.map((s) => s.seconds ?? 0), 0.01);
  const total = telemetry?.total_time ? parseFloat(telemetry.total_time) : NaN;

  return (
    <div className="audit-body">
      {response.is_repaired && (
        <p>La primera versión no pasó la auditoría, así que se reescribió antes de mostrarla.</p>
      )}
      {reasoning && <p>{reasoning}</p>}

      {stages.length > 0 && (
        <table className="trace">
          <caption>Recorrido de la consulta</caption>
          <tbody>
            {stages.map((s, i) => (
              <tr key={i}>
                <th scope="row">{s.name}</th>
                <td>{s.detail}</td>
                <td className="bar-cell" aria-hidden="true">
                  {s.seconds !== null && (
                    <i style={{ width: `${(s.seconds / slowest) * 100}%` }} />
                  )}
                </td>
                <td className="num">{s.seconds !== null && `${number(s.seconds, 1)} s`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="totals">
        {Number.isFinite(total) && `${number(total, 1)} s en total`}
        {telemetry?.total_tokens ? `, unos ${number(telemetry.total_tokens)} tokens` : ""}
        {response.recorded_on && ". Medido cuando se grabó la respuesta."}
      </p>
    </div>
  );
}
