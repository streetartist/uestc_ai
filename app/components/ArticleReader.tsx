"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Link2, List, ArrowUp } from "lucide-react";
import { copyText } from "@/app/lib/clipboard";
import { Markdown } from "@/app/components/Markdown";
import { ArticleNotes } from "./ArticleNotes";
import { useSession } from "./SessionProvider";
import { keepOutlineEntryVisible } from "@/app/lib/outlineScroll";

type OutlineItem = { id: string; text: string; level: 2 | 3 };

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
  const content = useMemo(() => <Markdown className={className} reading leadImage={leadImage}>{markdown}</Markdown>, [className, markdown, leadImage]);
  const desktopOutline = useRef<HTMLOListElement>(null);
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

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    // Read the rendered headings, so inline formatting and duplicate titles use
    // exactly the same IDs as the Markdown document, without a second parser.
    const body = element.querySelector<HTMLElement>(".article-reader-main > article");
    if (!body) return;
    const headings = Array.from(body.querySelectorAll<HTMLElement>("h2[id], h3[id]"));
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
      }, 120);
    };
    const followHash = () => {
      destination = headings.find(heading => "#" + encodeURIComponent(heading.id) === window.location.hash);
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
      const top = window.innerWidth <= 820 ? 88 : 120;
      let current = headings[0]?.id ?? "";
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top > top + 16) break;
        current = heading.id;
      }
      setActiveId(current);
      const bounds = body.getBoundingClientRect();
      const distance = bounds.height - Math.max(1, window.innerHeight - top);
      setProgress(distance > 0 ? Math.round(Math.min(1, Math.max(0, (top - bounds.top) / distance)) * 100) : bounds.top < window.innerHeight ? 100 : 0);
    };
    let frame = window.requestAnimationFrame(() => {
      frame = 0;
      setOutline(headings.map(heading => ({ id: heading.id, text: heading.textContent?.trim() ?? "", level: heading.tagName === "H3" ? 3 : 2 })));
      update();
    });
    const schedule = () => {
      settleJump();
      if (!frame) frame = window.requestAnimationFrame(() => { frame = 0; update(); });
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(body);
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
      element.removeEventListener("click", followLink);
      document.removeEventListener("pointerdown", dismissMenu);
      document.removeEventListener("focusin", dismissMenu);
      window.removeEventListener("hashchange", followHash);
      for (const gesture of gestures) window.removeEventListener(gesture, cancelJump);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [markdown, leadImage]);

  useEffect(() => {
    const list = desktopOutline.current;
    const entry = list?.querySelector<HTMLElement>('a[aria-current="location"]');
    if (list && entry) keepOutlineEntryVisible(list, entry);
  }, [activeId, outline]);

  function sections(desktop = false) {
    return <ol ref={desktop ? desktopOutline : undefined}>{outline.map(item => <li key={item.id} className={item.level === 3 ? "level-3" : "level-2"}><a href={`#${encodeURIComponent(item.id)}`} aria-current={activeId === item.id ? "location" : undefined}>{item.text}</a></li>)}</ol>;
  }

  return <div className="article-reader" ref={root}>
    <div className="article-reader-main">
      <div className="article-reader-meta">
        {outline.length > 1 && <details ref={menu} className="article-toc-mobile" onKeyDown={event => {
          if (event.key === "Escape") {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}>
          <summary>文章目录<ChevronDown size={15} aria-hidden="true" /></summary>
          {sections()}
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
    <aside className="article-reading-aside">
      {outline.length > 1 && <nav className="article-toc" aria-label="文章目录"><strong><List size={16} aria-hidden="true" />本篇目录<span>{outline.length} 节</span></strong>{sections(true)}</nav>}
      <div className="article-reading-progress"><div><span>阅读进度</span><span>{progress}%</span></div><div className="article-progress-track" role="progressbar" aria-label="文章阅读进度" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div></div>
    </aside>
  </div>;
}
