/** Business-data prefetch is restricted to public browsing routes. */
export function getPrefetchResource(href: unknown): string | null {
  if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return null;
  const path = href.split(/[?#]/)[0];
  for (const segment of path.split("/")) {
    try {
      const decoded = decodeURIComponent(segment);
      if (decoded === "." || decoded === ".." || /[/\\]/.test(decoded)) return null;
    } catch { return null; }
  }
  if (path === "/" || path === "/news") return "/content";
  if (path === "/competitions" || path === "/problems") return path;
  const article = path.match(/^\/news\/([^/]+)$/);
  if (article) return `/content/${article[1]}`;
  const problem = path.match(/^\/competitions\/[^/]+\/tracks\/[^/]+\/problems\/([^/]+)$/);
  if (problem) return `/problems/${problem[1]}`;
  const competition = path.match(/^\/competitions\/[^/]+(?:\/tracks\/[^/]+)?$/);
  return competition ? path : null;
}

type Connection = { saveData?: boolean; effectiveType?: string };
export function allowsPrefetch(connection?: Connection) {
  return !connection?.saveData && !["slow-2g", "2g"].includes(connection?.effectiveType ?? "");
}

/** At most two in flight and eight starts per 30 seconds, including failures. */
export function createPrefetchScheduler(now = () => Date.now()) {
  const queued = new Map<string, () => Promise<unknown>>();
  const running = new Set<string>();
  const recent = new Map<string, number>();
  let startedAt = now(), starts = 0;
  function resetWindow() {
    if (now() - startedAt >= 30_000) { startedAt = now(); starts = 0; recent.clear(); }
  }
  function drain() {
    resetWindow();
    while (running.size < 2 && queued.size && starts < 8) {
      const [key, job] = queued.entries().next().value!;
      queued.delete(key); running.add(key); recent.set(key, now()); starts += 1;
      void Promise.resolve().then(job).catch(() => {}).finally(() => { running.delete(key); drain(); });
    }
  }
  return (key: string, job: () => Promise<unknown>) => {
    resetWindow();
    if (running.has(key) || queued.has(key) || now() - (recent.get(key) ?? -Infinity) < 15_000 || starts + queued.size >= 8) return false;
    queued.set(key, job); drain(); return true;
  };
}

export const schedulePrefetch = createPrefetchScheduler();
