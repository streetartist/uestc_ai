"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Bookmark } from "lucide-react";
import { keepOutlineEntryVisible } from "@/app/lib/outlineScroll";
import { nextReadingTick, readingMarkKeys, type ReadingStop } from "@/app/lib/readingRail";
import "./article-rail.css";

type RailProps = {
  stops: ReadingStop[];
  active: number;
  storageKey: string;
  onJump: (target: HTMLElement) => void;
};

export function ArticleRail({ stops, active, storageKey, onJump }: RailProps) {
  const track = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<{ index: number; y: number } | null>(null);
  const item = preview && stops[preview.index];
  const keys = useMemo(() => readingMarkKeys(stops), [stops]);
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(saved) ? keys.filter(key => saved.includes(key)) : [];
    } catch { return []; }
  });
  const [temporary, setTemporary] = useState(false);
  const marked = !!preview && bookmarks.includes(keys[preview.index]);
  const action = marked ? "移除书签" : "添加书签";

  function toggleBookmark() {
    if (!preview) return;
    const key = keys[preview.index];
    const next = marked ? bookmarks.filter(value => value !== key) : [...bookmarks, key];
    setBookmarks(next);
    try {
      if (next.length) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setTemporary(false);
    } catch { setTemporary(true); }
  }

  const follow = useRef<(index: number) => void>(() => {});

  useLayoutEffect(() => {
    const list = track.current;
    if (!list) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let position = -1;
    let target = -1;
    let frame = 0;
    let last = 0;

    const paint = (time: number) => {
      const next = reduced.matches ? target : nextReadingTick(position, target, time - last);
      last = time;
      // Keep the long rail moving with the highlight, not the distant target.
      if (list.scrollHeight > list.clientHeight && !list.matches(":hover") && !list.querySelector(":focus-visible")) {
        const row = list.scrollHeight / list.children.length;
        const y = row * next;
        const top = list.scrollTop;
        if (y < top + row) list.scrollTop = y - row;
        else if (y + row * 2 > top + list.clientHeight) list.scrollTop = y + row * 2 - list.clientHeight;
      }
      // Only two adjacent markers share the highlight. Keep this animation out
      // of React so a scrollbar drag doesn't re-render every link on each paint.
      for (const i of [Math.floor(position), Math.ceil(position)]) {
        if (Math.abs(next - i) >= 1) (list.children[i] as HTMLElement).style.removeProperty("--reading");
      }
      for (let i = Math.floor(next); i <= Math.ceil(next); i++) {
        (list.children[i] as HTMLElement).style.setProperty("--reading", String(1 - Math.abs(next - i)));
      }
      position = next;
      frame = next === target ? 0 : requestAnimationFrame(paint);
    };
    follow.current = index => {
      target = index;
      if (position < 0) position = index;
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(paint);
    };
    const resize = new ResizeObserver(() => follow.current(target));
    resize.observe(list);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [stops]);

  useLayoutEffect(() => { follow.current(active); }, [active, stops]);

  function show(index: number, target: HTMLElement) {
    const rect = target.getBoundingClientRect();
    setPreview({ index, y: rect.top + rect.height / 2 });
  }

  const moveFocus = useCallback((event: KeyboardEvent<HTMLElement>, index: number) => {
    if (event.key === "Escape") {
      setPreview(null);
      return;
    }
    const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: stops.length - 1 }[event.key];
    const list = track.current;
    if (!list || next === undefined) return;
    event.preventDefault();
    const target = list.children[Math.max(0, Math.min(stops.length - 1, next))] as HTMLElement;
    keepOutlineEntryVisible(list, target);
    target.focus({ preventScroll: true });
  }, [stops.length]);

  const ticks = useMemo(() => stops.map(({ element, heading, title, excerpt }, index) => {
    const saved = bookmarks.includes(keys[index]);
    const props = {
      "aria-label": (saved ? "已加书签 · " : "") + (heading ? title : title + " · " + excerpt.slice(0, 52)),
      "data-bookmarked": saved || undefined,
      "aria-current": active === index ? "location" as const : undefined,
      "data-heading": heading || undefined,
      "data-distance": preview ? Math.abs(preview.index - index) : undefined,
      tabIndex: (preview?.index ?? active) === index ? 0 : -1,
      onMouseEnter: (event: React.MouseEvent<HTMLElement>) => show(index, event.currentTarget),
      onFocus: (event: React.FocusEvent<HTMLElement>) => show(index, event.currentTarget),
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => moveFocus(event, index),
    };
    return heading && element.id
      ? <a key={index} {...props} href={`#${encodeURIComponent(element.id)}`} />
      : <button key={index} {...props} type="button" onClick={() => onJump(element)} />;
  }), [active, bookmarks, keys, moveFocus, onJump, preview, stops]);

  return <nav className="article-rail" aria-label="按段落浏览" onMouseLeave={() => setPreview(null)}
    onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setPreview(null);
    }}>
    <div className="article-rail-track" ref={track} style={{ "--tick-count": stops.length } as React.CSSProperties}>
      {ticks}
    </div>
    {item && <div className="article-rail-preview" style={{ "--tick-y": preview.y + "px" } as React.CSSProperties}>
      <div>
        <strong>{item.title}</strong>
        <button type="button" aria-label={action} title={action} aria-pressed={marked}
          onClick={toggleBookmark} onKeyDown={event => {
            if (event.key !== "Escape") return;
            (track.current?.children[preview.index] as HTMLElement)?.focus({ preventScroll: true });
            setPreview(null);
          }}>
          <Bookmark size={18} fill={marked ? "currentColor" : "none"} aria-hidden="true" />
        </button>
        {item.excerpt && <p>{item.excerpt}</p>}
        {temporary && <small role="status">浏览器无法保存，书签仅本次有效</small>}
      </div>
    </div>}
  </nav>;
}
