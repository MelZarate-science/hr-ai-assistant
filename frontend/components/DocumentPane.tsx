"use client";

import { useEffect, useMemo, useRef } from "react";
import { evidenceLines } from "@/lib/evidence";
import { parsePolicy, type Block } from "@/lib/policy";
import type { Fragment, PolicyDocument } from "@/lib/types";

const TAGS = { title: "h2", section: "h3", subsection: "h4", paragraph: "p" } as const;

export default function DocumentPane({
  documents,
  currentId,
  answer,
  fragments,
  open,
  onClose,
  onSelect,
}: {
  documents: PolicyDocument[];
  currentId: string;
  answer: string;
  fragments?: Fragment[];
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const page = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const doc = documents.find((d) => d.id === currentId) ?? documents[0];
  const blocks = useMemo(() => parsePolicy(doc.text), [doc]);
  const evidence = useMemo(
    () => new Set(evidenceLines(doc.text, answer, fragments)),
    [doc, answer, fragments],
  );

  // Solo se desplaza el documento, nunca la página completa.
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const mark = el.querySelector("mark");
    const top = mark
      ? mark.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop
      : 0;
    el.scrollTo({ top: Math.max(0, top - el.clientHeight / 3) });
  }, [doc, evidence, open]);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
    // onClose cambia en cada render; volver a correr el efecto robaría el foco.
  }, [open]);

  return (
    <aside className="document" data-open={open} aria-label="Documentos oficiales">
      <div className="document-bar">
        <div className="picker">
          {documents.map((d) => (
            <button key={d.id} aria-pressed={d.id === doc.id} onClick={() => onSelect(d.id)}>
              {d.name}
            </button>
          ))}
        </div>
        <button ref={closeButton} className="quiet" onClick={onClose}>
          Cerrar
        </button>
      </div>
      {evidence.size > 0 && (
        <p className="legend">
          <mark>Subrayado</mark>: lo que respalda la respuesta.
        </p>
      )}
      <div className="page" ref={page} tabIndex={0} role="region" aria-label={doc.name}>
        {blocks.map((block, i) => (
          <PolicyBlock key={i} block={block} evidence={evidence} />
        ))}
      </div>
    </aside>
  );
}

function PolicyBlock({ block, evidence }: { block: Block; evidence: Set<string> }) {
  if (block.kind === "list") {
    const List = block.ordered ? "ol" : "ul";
    return (
      <List>
        {block.items.map((item, i) => (
          <li key={i}>{evidence.has(item) ? <mark>{item}</mark> : item}</li>
        ))}
      </List>
    );
  }
  const Tag = TAGS[block.kind];
  const marked = block.kind === "paragraph" && evidence.has(block.text);
  return <Tag>{marked ? <mark>{block.text}</mark> : block.text}</Tag>;
}
