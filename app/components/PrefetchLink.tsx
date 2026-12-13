"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, type ComponentProps } from "react";
import { api } from "@/app/lib/api";
import { fetchResource, isResourceSessionChanging } from "@/app/lib/resourceCache";
import { allowsPrefetch, getPrefetchResource, schedulePrefetch } from "@/app/lib/navigationPrefetch";

function connection() {
  return (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
}

export function PrefetchLink({ href, onMouseEnter, onFocus, onTouchStart, prefetch, ref: linkRef, ...props }: ComponentProps<typeof Link>) {
  const router = useRouter();
  const element = useRef<HTMLAnchorElement | null>(null);
  const warm = useCallback(() => {
    const resource = getPrefetchResource(href);
    if (prefetch === false || !resource || document.hidden || !allowsPrefetch(connection()) || isResourceSessionChanging()) return;
    schedulePrefetch(resource, async () => {
      // A queued task may start after a connection or account change.
      if (!allowsPrefetch(connection()) || isResourceSessionChanging() || document.hidden) return;
      router.prefetch(href as string);
      await fetchResource(resource, () => api(resource));
    });
  }, [href, prefetch, router]);
  useEffect(() => {
    const anchor = element.current;
    if (prefetch === false || !getPrefetchResource(href) || !anchor || !window.matchMedia("(pointer: coarse)").matches || !("IntersectionObserver" in window)) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (!timer) timer = window.setTimeout(() => { observer.disconnect(); warm(); }, 200);
      } else { window.clearTimeout(timer); timer = 0; }
    });
    observer.observe(anchor);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [href, prefetch, warm]);
  return <Link {...props} href={href} prefetch={false} ref={(node) => {
    element.current = node;
    if (typeof linkRef === "function") return linkRef(node);
    if (linkRef) linkRef.current = node;
  }} onMouseEnter={(event) => { onMouseEnter?.(event); if (!event.defaultPrevented) warm(); }}
    onFocus={(event) => { onFocus?.(event); if (!event.defaultPrevented) warm(); }}
    onTouchStart={(event) => { onTouchStart?.(event); if (!event.defaultPrevented) warm(); }} />;
}
