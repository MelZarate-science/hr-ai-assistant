"use client";

import { useEffect, useMemo, useRef } from "react";
import { markPhrases, parsePolicy, type Block } from "@/lib/policy";
import type { PolicyDocument } from "@/lib/types";

const TAGS = { title: "h2", section: "h3", subsection: "h4", paragraph: "p" } as const;

export default function DocumentPane({
  documents,
  currentId,
  phrases,
  open,
  onClose,
  onSelect,
}: {
  documents: PolicyDocument[];
  currentId: string;
  phrases: string[];
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const page = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const doc = documents.find((d) => d.id === currentId) ?? documents[0];
  const blocks = useMemo(() => parsePolicy(doc.text), [doc]);

  // Solo se desplaza el documento, nunca la página completa.
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const mark = el.querySelector("mark");
    const top = mark
      ? mark.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop
      : 0;
    el.scrollTo({ top: Math.max(0, top - el.clientHeight / 3) });
  }, [doc, phrases, open]);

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
        <button ref={closeButton} className="quiet only-small" onClick={onClose}>
          Cerrar
        </button>
      </div>
      <div className="page" ref={page} tabIndex={0} role="region" aria-label={doc.name}>
        {blocks.map((block, i) => (
          <PolicyBlock key={i} block={block} phrases={phrases} />
        ))}
      </div>
    </aside>
  );
}

function PolicyBlock({ block, phrases }: { block: Block; phrases: string[] }) {
  if (block.kind === "list") {
    const List = block.ordered ? "ol" : "ul";
    return (
      <List>
        {block.items.map((item, i) => (
          <li key={i}>
            <Marked text={item} phrases={phrases} />
          </li>
        ))}
      </List>
    );
  }
  const Tag = TAGS[block.kind];
  return (
    <Tag>
      <Marked text={block.text} phrases={phrases} />
    </Tag>
  );
}

function Marked({ text, phrases }: { text: string; phrases: string[] }) {
  return markPhrases(text, phrases).map((s, i) =>
    s.hit ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>,
  );
}
