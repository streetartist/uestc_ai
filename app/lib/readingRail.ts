/** Reading stops come from rendered blocks, so a tick always has a real destination. */
export type ReadingStop = {
  element: HTMLElement;
  heading: boolean;
  title: string;
  excerpt: string;
};

// Keep saved marks attached to their text when another section is inserted.
// Store only a compact identifier, never a copy of the article.
export function readingMarkKeys(stops: ReadingStop[]) {
  const counts = new Map<number, number>();
  return stops.map(({ heading, title, excerpt }) => {
    const text = heading ? "h:" + title : "p:" + title + "\n" + excerpt;
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 31) + text.charCodeAt(i)) >>> 0;
    const occurrence = counts.get(hash) ?? 0;
    counts.set(hash, occurrence + 1);
    return hash.toString(36) + "-" + occurrence;
  });
}

export function readingStops(body: HTMLElement) {
  const stops: ReadingStop[] = [];
  let title = "开篇";
  for (const element of body.querySelectorAll<HTMLElement>(":scope > :not(hr, style, script)")) {
    const heading = /^H[1-6]$/.test(element.tagName);
    const text = (element.querySelector("figcaption, pre")?.textContent || element.textContent ||
      element.querySelector("img")?.alt || (element.tagName === "FIGURE" ? "插图" : "")).trim().replace(/\s+/g, " ");
    if (!text) continue;
    if (heading) title = text;
    const excerpt = heading ? "" : text.slice(0, 180);
    const previous = stops.at(-1);
    if (previous?.heading && excerpt) previous.excerpt = excerpt;
    stops.push({ element, heading, title, excerpt });
  }
  // Limit catch-up time after a full-page drag. Retain the ends and prioritize
  // chapters over paragraphs. The full outline is independent of this sample.
  const limit = 56;
  if (stops.length <= limit) return stops;
  const keep = new Set([stops[0], stops[stops.length - 1]]);
  const headings = stops.filter(stop => stop.heading);
  for (const group of [headings.filter(stop => /^H[12]$/.test(stop.element.tagName)), headings, stops]) {
    const candidates = group.filter(stop => !keep.has(stop));
    const count = Math.min(candidates.length, limit - keep.size);
    for (let i = 0; i < count; i++) {
      keep.add(candidates[Math.floor((i + .5) * candidates.length / count)]);
    }
    if (keep.size === limit) break;
  }
  return stops.filter(stop => keep.has(stop));
}

// Block heights change when figures load. Search their current positions without
// measuring every paragraph on each scroll frame.
export function readingStopAt(stops: ReadingStop[], line: number) {
  let start = 0;
  let end = stops.length;
  while (start < end) {
    const mid = (start + end) >>> 1;
    if (stops[mid].element.getBoundingClientRect().top <= line) start = mid + 1;
    else end = mid;
  }
  return stops.length ? Math.max(0, start - 1) : -1;
}

// Move at most one tick per paint even when a scrollbar drag skips several
// short paragraphs in a single scroll event. Reversing never queues old targets.
export function nextReadingTick(position: number, target: number, elapsed: number) {
  const distance = target - position;
  const speed = Math.max(0, Math.min(1, elapsed / 16));
  const step = Math.min(1, .22 + Math.abs(distance) * .18) * speed;
  return Math.abs(distance) <= step ? target : position + Math.sign(distance) * step;
}
