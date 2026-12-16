export interface TextSegment {
  text: string;
  bold?: boolean;
}

export type DescriptionBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; segments: TextSegment[] }
  | { type: "list"; items: TextSegment[][] };

function parseInlineBold(input: string): TextSegment[] {
  const cleaned = input.replace(/\*{3,}/g, "**").trim();
  if (!cleaned) return [];
  const parts: TextSegment[] = [];
  const regex = /\*\*([^*]+?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const plain = cleaned.slice(lastIndex, match.index).replace(/\*/g, "");
      if (plain) parts.push({ text: plain });
    }
    const boldText = match[1].trim();
    if (boldText) parts.push({ text: boldText, bold: true });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < cleaned.length) {
    const rest = cleaned.slice(lastIndex).replace(/\*/g, "");
    if (rest) parts.push({ text: rest });
  }
  return parts;
}

function splitLongParagraph(text: string): string[] {
  if (text.length <= 280) return [text];
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡*])/);
  if (sentences.length <= 2) return [text];
  const chunks: string[] = [];
  let current = "";
  let count = 0;
  for (const s of sentences) {
    current = current ? `${current} ${s}` : s;
    count += 1;
    if (count >= 3 || current.length >= 260) {
      chunks.push(current);
      current = "";
      count = 0;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function parseJobDescription(raw: string): DescriptionBlock[] {
  if (!raw || !raw.trim()) return [];

  // 1. Strip HTML tags if present (e.g. Remotive/Arbeitnow) and unescape JobSpy markdown escapes
  let text = raw
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/?(p|div|section|h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<\s*li\b[^>]*>/gi, "\n• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\\([*_\-+.!()[\]#])/g, "$1")
    .replace(/\r\n/g, "\n");

  // 2. Collapse messy nested asterisks around headings like ****Responsabilidades**:** or **Requisitos:**
  text = text.replace(/\*{2,}\s*([^*\n]{2,60}?)\s*\*{0,4}:\s*\*{2,}/g, "\n## $1:\n");

  // 3. Split inline bullets like " * Liderar..." or " • Liderar..." onto separate lines
  text = text.replace(/(?:^|\s)[*•]\s+(?=[A-ZÁÉÍÓÚÑ0-9+*¿¡])/g, "\n• ");

  // 4. Split standalone markdown headings (### Title) or short bold-only lines ending in ":"
  const lines = text
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);

  const blocks: DescriptionBlock[] = [];
  let pendingList: TextSegment[][] = [];

  function flushList() {
    if (pendingList.length > 0) {
      blocks.push({ type: "list", items: pendingList });
      pendingList = [];
    }
  }

  for (const line of lines) {
    if (line.startsWith("## ") || /^#{1,4}\s+/.test(line)) {
      flushList();
      const heading = line.replace(/^#{1,4}\s+/, "").replace(/\*/g, "").trim();
      if (heading) blocks.push({ type: "heading", text: heading });
      continue;
    }

    if (/^[•\-–—]\s+/.test(line)) {
      const itemText = line.replace(/^[•\-–—]\s+/, "").trim();
      if (itemText) {
        // Check if a heading got attached at the start of a bullet like "Indispensable: ..."
        const shortHeaderMatch = itemText.match(/^\*\*([^*]{2,45}:)\*\*$/);
        if (shortHeaderMatch) {
          flushList();
          blocks.push({ type: "heading", text: shortHeaderMatch[1].trim() });
        } else {
          pendingList.push(parseInlineBold(itemText));
        }
      }
      continue;
    }

    // Standalone short heading ending in ":" (<= 55 chars, no period)
    const stripped = line.replace(/\*/g, "").trim();
    if (stripped.length >= 3 && stripped.length <= 55 && stripped.endsWith(":") && !stripped.includes(".")) {
      flushList();
      blocks.push({ type: "heading", text: stripped });
      continue;
    }

    flushList();
    for (const chunk of splitLongParagraph(line)) {
      const segments = parseInlineBold(chunk);
      if (segments.length > 0) {
        blocks.push({ type: "paragraph", segments });
      }
    }
  }

  flushList();
  return blocks;
}
