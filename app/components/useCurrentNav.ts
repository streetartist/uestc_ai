import { useEffect, useRef } from "react";

// Scroll only the tab row. scrollIntoView would also move the document.
export function useCurrentNav(pathname: string, enabled = true) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = ref.current;
    const current = row?.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]');
    if (!enabled || !row || !current) return;
    const center = () => {
      const offset = current.getBoundingClientRect().left - row.getBoundingClientRect().left;
      row.scrollLeft += offset - (row.clientWidth - current.offsetWidth) / 2;
    };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(row);
    return () => observer.disconnect();
  }, [pathname, enabled]);
  return ref;
}
