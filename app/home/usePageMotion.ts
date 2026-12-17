"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

const motionQuery = "(prefers-reduced-motion: reduce)";
const easing = "cubic-bezier(.28,.64,.2,1)";
const entryDuration = 720;
type Navigation = {
  from: string;
  back: boolean;
  marker?: DOMRect;
  outgoing?: Animation;
  expires: number;
};
// A different LabShell can mount for each route. Keep only transient motion data
// between shells, never the old page, focus state or any form contents.
let pending: Navigation | undefined;
let lastRoute: string | undefined;

function clearPending() {
  if (!pending) return;
  window.clearTimeout(pending.expires);
  pending.outgoing?.cancel();
  delete document.documentElement.dataset.routePending;
  pending = undefined;
}

export function usePageMotion() {
  const pathname = usePathname();
  const main = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const body = main.current;
    if (!body) return;
    const media = window.matchMedia(motionQuery);
    const canAnimate = typeof body.animate === "function";
    const active = () => body.parentElement?.querySelector<HTMLElement>(".lab-nav [aria-current] .lab-nav-indicator");
    const entering: Animation[] = [];
    const stop = () => {
      for (const animation of entering) animation.cancel();
      entering.length = 0;
      delete body.dataset.returning;
    };
    const transition = pending;
    const previous = transition?.from ?? lastRoute;
    clearPending();
    lastRoute = pathname;
    // The first document gets a CSS entry before hydration. On client navigations
    // the measured transition below owns the same element, never both at once.
    const changed = previous && previous !== pathname;
    if (changed && canAnimate) body.dataset.clientRoute = "";

    if (changed && !media.matches && canAnimate) {
      // Leave the sticky header, footer, focus and native scroll restoration alone.
      const distance = Math.round(Math.min(88, Math.max(56, window.innerHeight * .078)));
      const offset = transition?.back ? -distance : distance;
      if (transition?.back) body.dataset.returning = "";
      const arrival = body.animate([
        { opacity: .14, translate: "0 " + offset + "px" },
        { opacity: 1, translate: "0 0" },
      ], { duration: entryDuration, easing });
      arrival.onfinish = () => { delete body.dataset.returning; };
      entering.push(arrival);
      const line = active();
      const start = transition?.marker;
      const end = line?.getBoundingClientRect();
      if (line && start?.width && end?.width && Math.abs(start.x - end.x) > 1) {
        entering.push(line.animate([
          { transform: "translateX(" + (start.x - end.x) + "px) scaleX(" + start.width / end.width + ")" },
          { transform: "translateX(0px) scaleX(1)" },
        ], { duration: 610, easing }));
      }
    }

    const begin = (destination: string, back: boolean) => {
      if (destination === pathname || media.matches || !canAnimate) return;
      stop();
      clearPending();
      document.documentElement.dataset.routePending = "";
      pending = {
        from: pathname, back, marker: active()?.getBoundingClientRect(),
        outgoing: body.animate([
          { opacity: 1, translate: "0 0" },
          { opacity: .62, translate: back ? "0 22px" : "0 -22px" },
        ], { duration: 240, easing: "ease-out", fill: "forwards" }),
        expires: window.setTimeout(clearPending, 2600),
      };
    };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const next = new URL(link.href, window.location.href);
      if (next.origin !== location.origin || next.pathname === location.pathname) return;
      begin(next.pathname, link.classList.contains("site-back") || pathname.startsWith(next.pathname + "/"));
    };
    // The router may commit React before pushState. Compare indices at the
    // start of a traversal, not against the index when the shell mounted.
    type TraverseEvent = Event & {
      navigationType: string;
      destination: { url: string; index: number };
    };
    const navigation = (window as Window & {
      navigation?: EventTarget & { currentEntry?: { index: number } };
    }).navigation;
    const navigate = (event: Event) => {
      const { navigationType, destination } = event as TraverseEvent;
      if (navigationType !== "traverse" || !destination.url) return;
      const next = new URL(destination.url);
      if (next.origin !== location.origin) return;
      const index = navigation?.currentEntry?.index;
      begin(next.pathname, index == null || destination.index < index);
    };
    const traverse = () => begin(location.pathname, true);
    const cancel = () => { clearPending(); stop(); };
    document.addEventListener("click", click, true);
    if (navigation) navigation.addEventListener("navigate", navigate);
    else window.addEventListener("popstate", traverse, true);
    window.addEventListener("pagehide", cancel);
    media.addEventListener("change", cancel);
    return () => {
      stop();
      document.removeEventListener("click", click, true);
      if (navigation) navigation.removeEventListener("navigate", navigate);
      else window.removeEventListener("popstate", traverse, true);
      window.removeEventListener("pagehide", cancel);
      media.removeEventListener("change", cancel);
    };
  }, [pathname]);
  return main;
}
