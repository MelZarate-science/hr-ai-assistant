export type Block =
  | { kind: "title" | "section" | "subsection" | "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] };

/** Convierte el texto plano de una política en bloques, sin alterar su contenido. */
export function parsePolicy(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^-{3,}$/.test(line)) continue;

    const bullet = line.match(/^-\s+(.*)$/);
    const numbered = /^\s/.test(raw) ? line.match(/^\d+\.\s+(.*)$/) : null;
    const item = bullet ?? numbered;
    if (item) {
      const ordered = !bullet;
      const last = blocks.at(-1);
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(item[1]);
      else blocks.push({ kind: "list", ordered, items: [item[1]] });
    } else if (!blocks.length) blocks.push({ kind: "title", text: line });
    else if (/^\d+\.\d+\.?\s/.test(line)) blocks.push({ kind: "subsection", text: line });
    else if (/^\d+\.\s/.test(line)) blocks.push({ kind: "section", text: line });
    else blocks.push({ kind: "paragraph", text: line });
  }
  return blocks;
}

export const documentIdOf = (source: string) => source.replace(/\.[a-z]+$/i, "");
