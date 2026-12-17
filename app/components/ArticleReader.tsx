"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Link2, ArrowUp } from "lucide-react";
import { preloadUpcomingImages } from "@/app/lib/navigationPrefetch";
import { copyText } from "@/app/lib/clipboard";
import { Markdown } from "@/app/components/Markdown";
import { ArticleRail } from "./ArticleRail";
import { readingStopAt, readingStops, type ReadingStop } from "@/app/lib/readingRail";
import { ArticleNotes } from "./ArticleNotes";
import { useSession } from "./SessionProvider";
import { chapterView, keepOutlineEntryVisible, outlineLabel } from "@/app/lib/outlineScroll";

type OutlineItem = { id: string; text: string; level: 2 | 3; label?: ReturnType<typeof outlineLabel> };

export function readingMinutes(markdown: string) {
  const text = markdown.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, " ").replace(/[#>*_`~\-|[\]()]/g, " ");
  return Math.max(1, Math.round((text.match(/[\p{Script=Han}]/gu)?.length ?? 0) / 420 + (text.match(/[A-Za-z0-9]+/g)?.length ?? 0) / 220));
}

export function ArticleReader({ articleId, markdown, className = "markdown-body article-body", cover, leadImage }: {
  articleId: string; markdown: string; className?: string; cover?: React.ReactNode; leadImage?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { user, loading } = useSession();
  const notesKey = "uestc:article-notes:" + (user?.id || "guest") + ":" + articleId;
  // Keep rendered text nodes stable as progress and section highlighting change.
  const hasCover = Boolean(cover);
  const content = useMemo(() =>
    <Markdown className={className} reading leadImage={leadImage} hasCover={hasCover}>{markdown}</Markdown>,
  [className, markdown, leadImage, hasCover]);
  const outlineId = useId();
  const [rail, setRail] = useState<{ stops: ReadingStop[]; onJump: (block: HTMLElement) => void }>();
  const [activeStop, setActiveStop] = useState(-1);
  const menu = useRef<HTMLDetailsElement>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  useEffect(() => {
    if (copyState === "idle") return;
    const timer = window.setTimeout(() => setCopyState("idle"), 2300);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  async function copyArticle() {
    try {
      await copyText(window.location.origin + window.location.pathname);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [activeId, setActiveId] = useState("");
  const [progress, setProgress] = useState(0);
  const [chaptersOnly, setChaptersOnly] = useState(false);
  const { chapters, current } = useMemo(() => chapterView(outline, activeId), [outline, activeId]);
  const canFilter = outline.length >= 10 && chapters.length > 1 && chapters.length < outline.length;
  const filter = canFilter && chaptersOnly;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    // Read the rendered headings, so inline formatting and duplicate titles use
    // exactly the same IDs as the Markdown document, without a second parser.
    const body = element.querySelector<HTMLElement>(".article-reader-main > article");
    if (!body) return;
    const headings = Array.from(body.querySelectorAll<HTMLElement>("h2[id], h3[id]"));
    const stops = readingStops(body);
    const desktop = matchMedia("(min-width: 960px) and (hover: hover) and (pointer: fine)");
    const lead = element.querySelector<HTMLImageElement>('.reading-cover img, article img[fetchpriority="high"]');
    const figures = Array.from(body.querySelectorAll<HTMLImageElement>('img[loading]')).filter(image => image !== lead);
    const network = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    // A lazy image above the destination can move it during a smooth jump.
    // Re-align after scrolling settles, only until the reader takes control.
    let destination: HTMLElement | undefined;
    let settle: number | undefined;
    const cancelJump = () => {
      destination = undefined;
      window.clearTimeout(settle);
    };
    const settleJump = () => {
      if (!destination) return;
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        if (!destination?.isConnected) return;
        const offset = parseFloat(getComputedStyle(destination).scrollMarginTop) || 0;
        if (Math.abs(destination.getBoundingClientRect().top - offset) > 2) {
          destination.scrollIntoView({ behavior: "instant", block: "start" });
        }
        // The browser scrollbar may not deliver pointerdown to the document.
        // Once aligned, subsequent scrolling must not snap back to this anchor.
        destination = undefined;
      }, 120);
    };
    const followHash = () => {
      destination = headings.find(heading => "#" + encodeURIComponent(heading.id) === window.location.hash);
      // A smooth scroll may travel through dozens of headings. Keep the chosen
      // link highlighted until the reader interrupts or resumes scrolling.
      if (destination) setActiveId(destination.id);
      settleJump();
    };
    const followLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link) return;
      const menu = link.closest("details");
      if (menu?.classList.contains("article-toc-mobile")) menu.open = false;
      if (link.hash === window.location.hash) followHash();
    };
    const dismissMenu = (event: Event) => {
      if (menu.current?.open && event.target instanceof Node && !menu.current.contains(event.target)) {
        menu.current.open = false;
      }
    };
    const gestures = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const update = () => {
      const top = headings.length ? parseFloat(getComputedStyle(headings[0]).scrollMarginTop) : 120;
      if (!destination || !destination.id) {
        let section = headings[0]?.id ?? "";
        for (const heading of headings) {
          if (heading.getBoundingClientRect().top > top + 16) break;
          section = heading.id;
        }
        setActiveId(section);
      }
      if (!document.hidden && (!destination || destination.getBoundingClientRect().top < window.innerHeight)) {
        preloadUpcomingImages(figures, window.innerHeight, lead, network.connection);
      }
      const bounds = body.getBoundingClientRect();
      // Follow the actual text even during a jump, independently of the menu's selected anchor.
      const visible = desktop.matches && bounds.bottom > window.innerHeight * .3;
      setActiveStop(visible ? readingStopAt(stops, top + 16) : -1);
      const distance = bounds.height - Math.max(1, window.innerHeight - top);
      setProgress(distance > 0 ? Math.round(Math.min(1, Math.max(0, (top - bounds.top) / distance)) * 100) : bounds.top < window.innerHeight ? 100 : 0);
    };
    let frame = window.requestAnimationFrame(() => {
      frame = 0;
      setRail({ stops, onJump(block) {
        destination = block;
        block.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
        schedule();
      } });
      let chapter = 0;
      setOutline(headings.map(heading => {
        const text = heading.textContent?.trim() ?? "";
        const level = heading.tagName === "H3" ? 3 : 2;
        return { id: heading.id, text, level, label: level === 2 ? outlineLabel(text, ++chapter) : undefined };
      }));
      update();
    });
    const schedule = () => {
      settleJump();
      if (!frame) frame = window.requestAnimationFrame(() => { frame = 0; update(); });
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(body);
    desktop.addEventListener("change", schedule);
    lead?.addEventListener("load", schedule);
    lead?.addEventListener("error", schedule);
    document.addEventListener("visibilitychange", schedule);
    followHash();
    element.addEventListener("click", followLink);
    document.addEventListener("pointerdown", dismissMenu);
    document.addEventListener("focusin", dismissMenu);
    window.addEventListener("hashchange", followHash);
    for (const gesture of gestures) window.addEventListener(gesture, cancelJump, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelJump();
      window.cancelAnimationFrame(frame);
      resize.disconnect();
      desktop.removeEventListener("change", schedule);
      lead?.removeEventListener("load", schedule);
      lead?.removeEventListener("error", schedule);
      document.removeEventListener("visibilitychange", schedule);
      element.removeEventListener("click", followLink);
      document.removeEventListener("pointerdown", dismissMenu);
      document.removeEventListener("focusin", dismissMenu);
      window.removeEventListener("hashchange", followHash);
      for (const gesture of gestures) window.removeEventListener(gesture, cancelJump);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [markdown, leadImage, hasCover]);

  useEffect(() => {
    const list = menu.current?.querySelector("ol");
    const entry = list?.querySelector<HTMLElement>("a[aria-current]");
    if (menu.current?.open && list && entry) keepOutlineEntryVisible(list, entry);
  }, [filter, activeId]);

  function sections() {
    const items = filter ? chapters : outline;
    const selected = filter ? current : activeId;
    return <ol id={outlineId}>
      {items.map(item => {
        const label = item.label;
        return <li key={item.id} className={item.level === 3 ? "level-3" : "level-2"}>
          <a href={`#${encodeURIComponent(item.id)}`} aria-current={selected === item.id ? "location" : undefined}
            aria-label={label ? item.text : undefined}>
            {label ? <>
              <span className="toc-number" aria-hidden="true">{label.number}</span>
              <span>{label.title}{label.detail && <span className="toc-detail">{label.detail}</span>}</span>
            </> : item.text}
          </a>
        </li>;
      })}
    </ol>;
  }

  return <div className="article-reader" ref={root}>
    <div className="article-reader-main">
      <div className="article-reader-meta">
        {outline.length > 1 && <details ref={menu} className="article-toc-mobile" onToggle={event => {
          const list = event.currentTarget.querySelector("ol");
          const entry = list?.querySelector<HTMLElement>("a[aria-current]");
          if (event.currentTarget.open && list && entry) keepOutlineEntryVisible(list, entry);
        }} onKeyDown={event => {
          if (event.key === "Escape") {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}>
          <summary>文章目录<ChevronDown size={15} aria-hidden="true" /></summary>
          <div className="article-toc-panel">
            <div className="toc-filter">
              <span role="progressbar" aria-label="文章阅读进度" aria-valuenow={progress}>
                已读 {progress}% · {filter ? chapters.length + " 章" : outline.length + " 节"}
              </span>
              {canFilter && <button type="button" aria-controls={outlineId} aria-pressed={filter}
                onClick={() => setChaptersOnly(only => !only)}>只看章节<Check size={14} aria-hidden="true" /></button>}
            </div>
            {sections()}
          </div>
        </details>}
        {!loading && <ArticleNotes key={notesKey} reader={root} storageKey={notesKey} />}
        <button type="button" onClick={copyArticle} aria-live="polite">
          {copyState === "copied" ? <Check size={15} aria-hidden="true" /> : <Link2 size={15} aria-hidden="true" />}
          {copyState === "copied" ? "已复制" : copyState === "error" ? "请复制地址栏链接" : "复制链接"}
        </button>
      </div>
      {cover}
      {content}
      <footer className="article-reader-end"><span>读到这里，下一次探索刚刚开始。</span><button className="text-button" onClick={() => root.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" })}>回到正文顶部<ArrowUp size={15} aria-hidden="true" /></button></footer>
    </div>
    {rail && activeStop >= 0 && rail.stops.length > 1 && <ArticleRail key={notesKey} {...rail} active={activeStop} storageKey={notesKey + ":bookmarks"} />}
  </div>;
}
