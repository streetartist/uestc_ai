export type ReadingNote = { id: string; start: number; quote: string; text: string };

export function parseReadingNotes(raw: string | null): ReadingNote[] {
  if (!raw) return [];
  const notes = JSON.parse(raw);
  if (!Array.isArray(notes) || !notes.every(note => note && typeof note.id === "string"
    && Number.isSafeInteger(note.start) && note.start >= 0 && typeof note.quote === "string"
    && typeof note.text === "string")) throw new Error("Invalid notes");
  return notes;
}

// If an article was edited, move a note only when its quote is unambiguous.
export function locateQuote(text: string, { start, quote }: Pick<ReadingNote, "start" | "quote">) {
  if (!quote) return -1;
  if (text.startsWith(quote, start)) return start;
  const found = text.indexOf(quote);
  return found !== -1 && found === text.lastIndexOf(quote) ? found : -1;
}

export function quoteRange(body: HTMLElement, note: ReadingNote) {
  const start = locateQuote(body.textContent ?? "", note);
  if (start < 0) return;
  const end = start + note.quote.length;
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const next = offset + (node.textContent?.length ?? 0);
    if (start >= offset && start < next) range.setStart(node, start - offset);
    if (end <= next) {
      range.setEnd(node, end - offset);
      return range;
    }
    offset = next;
  }
}
