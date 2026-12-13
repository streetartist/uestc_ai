// Tab-local read cache. Never share SSR data or persist account data.
type Entry = { data?: unknown; updatedAt: number; pending?: Promise<unknown> };
type Family = "catalog" | "content" | "teams" | "registrations" | "submissions" | "works" | "other";
type Listener = { path: string; notify: (paused: boolean) => void };
const entries = new Map<string, Entry>();
const listeners = new Set<Listener>();
const freshForMs = 15_000;
const retainForMs = 60_000;
let generation = 0;
let identity: string | null | undefined;
let sessionChanging = false;

function family(path: string): Family {
  const value = path.split("?")[0];
  if (/^\/(competitions|problems)(\/|$)/.test(value)) return "catalog";
  if (/^\/content(\/|$)/.test(value)) return "content";
  if (/^\/works(\/|$)/.test(value)) return "works";
  if (value === "/me/teams") return "teams";
  if (value === "/me/registrations") return "registrations";
  if (value === "/me/submissions") return "submissions";
  return "other";
}

export function isCacheableResource(path: string) {
  // Works contain private submissions and live metrics; always read them afresh.
  if (new URLSearchParams(path.split("?")[1]).get("scope") === "all") return false;
  return /^\/(?:competitions(?:\/[^/?]+(?:\/tracks\/[^/?]+)?)?|problems(?:\/[^/?]+)?|content(?:\/[^/?]+)?)(?:\?.*)?$/.test(path)
    || /^\/me\/(?:teams|registrations|submissions)$/.test(path);
}

export function subscribeResourceInvalidation(path: string, notify: Listener["notify"]) {
  if (typeof window === "undefined") return () => {};
  const listener = { path, notify };
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function isResourceSessionChanging() { return sessionChanging; }

export function clearResourceCache(paused = false) {
  generation += 1;
  sessionChanging = paused;
  entries.clear();
  for (const listener of [...listeners]) listener.notify(paused);
}

export function setResourceIdentity(next: string | null) {
  if (identity !== undefined && identity !== next) clearResourceCache();
  identity = next;
}

export function isSessionMutation(path: string) {
  return /^\/auth\/(?:login|logout|register|password|reset-password)$/.test(path.split("?")[0]);
}

export function beginResourceSessionChange() {
  identity = undefined;
  clearResourceCache(true);
}

function affectedFamilies(path: string): Family[] | null {
  const value = path.split("?")[0];
  if (isSessionMutation(value) || /^\/admin\/users(?:\/|$)/.test(value)) return null;
  if (/^\/auth\//.test(value) || value === "/markdown-assets" || /^\/submission-assets\//.test(value)
    || value === "/manage/problem-packages/preview") return [];
  if (/^\/(?:content|me\/contributions)(?:\/|$)/.test(value)) return ["content"];
  // Benefit actions refresh their own team data without unmounting the card.
  // Clearing teams here would remount its sync effect and hide revealed secrets.
  if (/^\/teams\/[^/]+\/benefits\/(?:sync|autodl\/credentials)$/.test(value)) return [];
  if (/^\/teams(?:\/|$)/.test(value)) return ["teams", "registrations", "submissions", "works"];
  if (/^\/registrations(?:\/|$)/.test(value)) return ["registrations", "teams"];
  if (/^\/(?:submissions|submission-versions)(?:\/|$)/.test(value)
    || /^\/problems\/[^/]+\/evaluation-runs$/.test(value)) return ["submissions", "works"];
  if (/^\/(?:competitions|tracks|manage\/(?:competitions|tracks|problems))(?:\/|$)/.test(value)) {
    return ["catalog", "teams", "registrations", "submissions", "works"];
  }
  if (/^\/(?:reviews|scores|manage\/score-batches)(?:\/|$)/.test(value)) return ["submissions", "works"];
  // These APIs bypass this cache; their screens explicitly reload their data.
  if (/^\/(?:ai|compute|admin\/registration-invites|manage\/mail)(?:\/|$)/.test(value)
    || /^\/problems\/[^/]+\/checkpoints\//.test(value) || /^\/manage\/checkpoints\//.test(value)) return [];
  return null; // Unknown writes remain conservative until their effects are mapped.
}

export function invalidateResourcesForMutation(path: string) {
  const affected = affectedFamilies(path);
  if (affected === null) { clearResourceCache(); return; }
  if (!affected.length) return;
  for (const key of entries.keys()) if (affected.includes(family(key))) entries.delete(key);
  for (const listener of [...listeners]) if (affected.includes(family(listener.path))) listener.notify(false);
}

export function peekResource<T>(path: string | null): T | null {
  if (typeof window === "undefined" || sessionChanging || !path || !isCacheableResource(path)) return null;
  const entry = entries.get(path);
  return entry?.data !== undefined && Date.now() - entry.updatedAt < retainForMs ? entry.data as T : null;
}

export function fetchResource<T>(path: string, loader: () => Promise<T>, force = false): Promise<T> {
  if (typeof window === "undefined" || !isCacheableResource(path) || sessionChanging) return loader();
  const previous = entries.get(path);
  if (previous?.pending) return previous.pending as Promise<T>;
  if (!force && previous?.data !== undefined && Date.now() - previous.updatedAt < freshForMs) return Promise.resolve(previous.data as T);
  const version = generation;
  const entry: Entry = { data: previous?.data, updatedAt: previous?.updatedAt ?? 0 };
  const pending = Promise.resolve().then(loader).then((data) => {
    if (generation === version && entries.get(path) === entry) { entry.data = data; entry.updatedAt = Date.now(); }
    return data;
  }).catch((error: unknown) => {
    const status = (error as { status?: number } | null)?.status;
    if (entries.get(path) === entry && (status === 401 || status === 403 || status === 404)) entries.delete(path);
    throw error;
  }).finally(() => {
    if (entries.get(path) === entry) { entry.pending = undefined; if (entry.data === undefined) entries.delete(path); }
  });
  entry.pending = pending;
  entries.set(path, entry);
  if (entries.size > 100) {
    for (const [key, value] of entries) {
      if (key !== path && !value.pending) { entries.delete(key); break; }
    }
  }
  return pending;
}
