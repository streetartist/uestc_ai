"use client";

import { useEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { NotebookPen, PencilLine } from "lucide-react";
import { parseReadingNotes, quoteRange, type ReadingNote } from "@/app/lib/readingNotes";
import { ReadingDialog } from "./ReadingDialog";

type SelectionAnchor = Pick<ReadingNote, "quote" | "start"> & { left: number; top: number };
type Props = { reader: RefObject<HTMLDivElement | null>; storageKey: string };

function selectedPassage(body: HTMLElement): SelectionAnchor | undefined {
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  if (!body.contains(range.commonAncestorContainer)) return;
  const text = range.toString();
  const quote = text.trim();
  if (!quote) return;
  const before = document.createRange();
  before.selectNodeContents(body);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length + text.indexOf(quote);
  const box = range.getBoundingClientRect();
  return {
    start, quote, left: Math.min(innerWidth - 65, Math.max(65, box.left + box.width / 2)),
    top: box.top > 128 ? box.top - 48 : Math.min(innerHeight - 52, box.bottom + 8),
  };
}

export function ArticleNotes({ reader, storageKey }: Props) {
  const [notes, setNotes] = useState<ReadingNote[]>(() => {
    try { return parseReadingNotes(localStorage.getItem(storageKey)); } catch { return []; }
  });
  const [anchor, setAnchor] = useState<SelectionAnchor>();
  const [panel, setPanel] = useState<"list" | "edit" | null>(null);
  const [draft, setDraft] = useState<ReadingNote>({ id: "", start: 0, quote: "", text: "" });
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  function close() { setPanel(null); setError(""); setConfirmDelete(false); }
  function edit(note: ReadingNote) {
    setDraft(note);
    setPanel("edit");
    setAnchor(undefined);
    setConfirmDelete(false);
    setError("");
    window.getSelection()?.removeAllRanges();
  }

  useEffect(() => {
    const body = reader.current?.querySelector<HTMLElement>(".article-reader-main > article");
    if (!body) return;
    const marks = notes.flatMap(note => {
      const range = quoteRange(body, note);
      return range ? [{ note, range }] : [];
    });
    if (typeof Highlight !== "undefined" && CSS.highlights) {
      CSS.highlights.set("reading-note", new Highlight(...marks.map(mark => mark.range)));
    }
    const select = () => setAnchor(selectedPassage(body));
    const dismiss = () => setAnchor(undefined);
    const openMark = (event: MouseEvent) => {
      if (!window.getSelection()?.isCollapsed || (event.target as Element).closest("a,button,img")) return;
      const mark = marks.find(({ range }) => Array.from(range.getClientRects()).some(box =>
        event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom));
      if (mark) edit(mark.note);
    };
    document.addEventListener("selectionchange", select);
    window.addEventListener("scroll", dismiss, { passive: true });
    window.addEventListener("resize", dismiss);
    body.addEventListener("click", openMark);
    return () => {
      CSS.highlights?.delete("reading-note");
      document.removeEventListener("selectionchange", select);
      window.removeEventListener("scroll", dismiss);
      window.removeEventListener("resize", dismiss);
      body.removeEventListener("click", openMark);
    };
  }, [reader, notes]);

  function save(remove = false) {
    try {
      const current = parseReadingNotes(localStorage.getItem(storageKey));
      const next = current.filter(note => note.id !== draft.id);
      if (!remove) next.push({ ...draft, id: draft.id || crypto.randomUUID(), text: draft.text.trim() });
      next.sort((a, b) => a.start - b.start);
      if (next.length) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setNotes(next);
      close();
    } catch { setError("无法写入浏览器存储，请先复制保留你的批注。"); }
  }
  function locate() {
    const body = reader.current?.querySelector<HTMLElement>(".article-reader-main > article");
    const range = body && quoteRange(body, draft);
    if (!range) { setError("原文已变动，无法准确定位这段文字。"); return; }
    close();
    requestAnimationFrame(() => {
      window.scrollBy({ top: range.getBoundingClientRect().top - innerHeight * .35 });
    });
  }

  return <>
    <button className="reader-notes-open" type="button" onClick={() => setPanel("list")}>
      <NotebookPen size={15} />我的批注{notes.length ? " · " + notes.length : ""}
    </button>
    {anchor && !panel && createPortal(<button type="button" className="reader-add-note"
      style={{ left: anchor.left, top: anchor.top }} onPointerDown={event => event.preventDefault()}
      onClick={() => edit({ id: "", start: anchor.start, quote: anchor.quote, text: "" })}>
      <PencilLine size={15} />写批注
    </button>, document.body)}
    {panel && <ReadingDialog title={panel === "list" ? "我的批注" : draft.id ? "编辑批注" : "写批注"} close={close}>
      <p className="reader-notes-help">选中正文即可写批注。批注只保存在此浏览器中。</p>
      {panel === "list" ? <div className="reader-note-list">
        {!notes.length && <p>这篇文章还没有批注。</p>}
        {notes.map(note => <button type="button" key={note.id} onClick={() => edit(note)}>
          <q>{note.quote}</q><span>{note.text}</span>
        </button>)}
      </div> : <form className="reader-note-form" onSubmit={event => { event.preventDefault(); save(); }}>
        <blockquote>{draft.quote}</blockquote>
        <textarea aria-label="批注内容" placeholder="记下你的想法…" value={draft.text} rows={5} maxLength={2000}
          onChange={event => setDraft({ ...draft, text: event.target.value })} />
        {error && <p role="alert">{error}</p>}
        <footer>
          {draft.id && <button type="button" onClick={locate}>定位原文</button>}
          {draft.id && <button type="button" className="reader-note-delete"
            onClick={() => confirmDelete ? save(true) : setConfirmDelete(true)}>{confirmDelete ? "确认删除" : "删除"}</button>}
          <button type="submit" disabled={!draft.text.trim()}>保存批注</button>
        </footer>
      </form>}
    </ReadingDialog>}
  </>;
}
