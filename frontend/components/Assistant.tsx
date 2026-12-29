"use client";

import { useEffect, useRef, useState } from "react";
import { displayAnswer, verdictOf } from "@/lib/audit";
import { documentIdOf } from "@/lib/policy";
import { STARTERS, nextQuestions } from "@/lib/suggestions";
import type { AskResponse, PolicyDocument, Turn } from "@/lib/types";
import Answer from "./Answer";
import DocumentPane from "./DocumentPane";

interface Exchange {
  id: number;
  question: string;
  response?: AskResponse;
  error?: string;
}

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("es", { dateStyle: "long", timeZone: "UTC" });

export default function Assistant({
  documents,
  recordedOn,
}: {
  documents: PolicyDocument[];
  recordedOn: string | null;
}) {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [draft, setDraft] = useState("");
  // Documentos que usó la respuesta que se está mirando; sin ninguno no hay panel.
  const [shownDocs, setShownDocs] = useState<PolicyDocument[]>([]);
  const [docId, setDocId] = useState("");
  const [shown, setShown] = useState<AskResponse | null>(null);
  const [docOpen, setDocOpen] = useState(false); // solo importa en pantallas chicas
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLElement>(null);

  const last = exchanges.at(-1);
  const pending = !!last && !last.response && !last.error;
  const started = exchanges.length > 0;
  const suggestions = !started
    ? STARTERS
    : pending
      ? []
      : nextQuestions(
          exchanges.map((e) => e.question),
          last!.question,
        );

  useEffect(() => {
    latest.current?.scrollIntoView({ block: "start" });
  }, [last?.id]);

  function showSources(response: AskResponse, source = response.sources[0]) {
    const used = response.sources.map(documentIdOf);
    const docs = documents.filter((d) => used.includes(d.id));
    setShownDocs(docs);
    setDocId(source ? documentIdOf(source) : "");
    setShown(response);
  }

  function closeDocuments() {
    setDocOpen(false);
    // En pantallas chicas alcanza con ocultarlo: el botón Documentos lo reabre.
    if (!window.matchMedia("(max-width: 60rem)").matches) setShownDocs([]);
  }

  async function ask(question: string, previous = exchanges) {
    const query = question.trim();
    if (!query || pending) return;

    const history: Turn[] = previous
      .filter((e) => e.response)
      .flatMap((e) => [
        { role: "user" as const, content: e.question },
        { role: "assistant" as const, content: e.response!.answer },
      ]);
    const id = Date.now();
    const settle = (result: Partial<Exchange>) =>
      setExchanges((all) => all.map((e) => (e.id === id ? { ...e, ...result } : e)));

    setExchanges([...previous, { id, question: query }]);
    setDraft("");
    const abort = new AbortController();
    controller.current = abort;

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query, history: history.slice(-10) }),
        signal: abort.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        settle({ error: data?.error ?? "El asistente no respondió. Vuelve a intentarlo." });
        return;
      }
      settle({ response: data });
      // "No figura en los documentos" no tiene nada que comprobar en el panel.
      if (["refused", "blocked", "unavailable"].includes(verdictOf(data))) setShownDocs([]);
      else showSources(data);
    } catch {
      settle({
        error: abort.signal.aborted
          ? "Cancelaste la consulta."
          : "No hay conexión. Revisa tu red y vuelve a intentarlo.",
      });
    }
  }

  function reset() {
    controller.current?.abort();
    setExchanges([]);
    setShownDocs([]);
    setDocOpen(false);
    setDraft("");
    input.current?.focus();
  }

  return (
    <div className="app" data-document={shownDocs.length > 0}>
      <main className="conversation" data-started={started}>
        <header className="bar">
          <h1>Asistente de RRHH</h1>
          <div className="bar-actions">
            {shownDocs.length > 0 && (
              <button className="quiet only-small" onClick={() => setDocOpen(true)}>
                Documentos
              </button>
            )}
            {started && (
              <button className="quiet" onClick={reset}>
                Reiniciar
              </button>
            )}
          </div>
        </header>

        {recordedOn && (
          <p className="notice">
            Demo: respuestas grabadas el {longDate(recordedOn)}, no en vivo.
          </p>
        )}

        <div className="thread">
          {!started ? (
            <h2 className="start">Pregunta y comprueba la respuesta en el documento oficial</h2>
          ) : (
            exchanges.map((e) => (
              <article key={e.id} ref={e === last ? latest : undefined}>
                <h2 className="question">{e.question}</h2>
                <div aria-live="polite">
                  {e.response && (
                    <Answer
                      response={e.response}
                      documents={documents}
                      onOpenSource={(source) => {
                        showSources(e.response!, source);
                        setDocOpen(true);
                      }}
                    />
                  )}
                  {e.error && (
                    <p className="error">
                      {e.error}{" "}
                      {e === last && !recordedOn && (
                        <button
                          className="link"
                          onClick={() => ask(e.question, exchanges.slice(0, -1))}
                        >
                          Reintentar
                        </button>
                      )}
                    </p>
                  )}
                </div>
                {e === last && pending && (
                  <Waiting key={e.id} onCancel={() => controller.current?.abort()} />
                )}
              </article>
            ))
          )}

          {started && <Suggestions questions={suggestions} onAsk={ask} />}
        </div>

        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            ask(draft);
          }}
        >
          <label htmlFor="query">Tu pregunta</label>
          <textarea
            id="query"
            ref={input}
            rows={1}
            maxLength={500}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                ask(draft);
              }
            }}
          />
          <button type="submit" disabled={!draft.trim() || pending}>
            Preguntar
          </button>
        </form>

        {!started && <Suggestions questions={suggestions} onAsk={ask} />}
      </main>

      {shown && shownDocs.length > 0 && (
        <DocumentPane
          documents={shownDocs}
          currentId={docId}
          answer={displayAnswer(shown)}
          fragments={shown.telemetry?.fragments}
          open={docOpen}
          onClose={closeDocuments}
          onSelect={setDocId}
        />
      )}
    </div>
  );
}

function Suggestions({
  questions,
  onAsk,
}: {
  questions: string[];
  onAsk: (question: string) => void;
}) {
  if (!questions.length) return null;
  return (
    <nav className="suggestions" aria-label="Preguntas de ejemplo">
      {questions.map((q) => (
        <button key={q} onClick={() => onAsk(q)}>
          {q}
        </button>
      ))}
    </nav>
  );
}

function Waiting({ onCancel }: { onCancel: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="waiting">
      <p role="status">
        {seconds < 30
          ? "Buscando en los documentos y verificando la respuesta. Suele tardar unos 15 segundos."
          : "Está tardando más de lo habitual. Pasa cuando la respuesta se corrige antes de mostrarse."}
      </p>
      <span aria-hidden="true">{seconds} s</span>
      <button className="link" onClick={onCancel}>
        Cancelar
      </button>
    </div>
  );
}
