export type ThemePreference = "light" | "dark" | "system";
export const THEME_STORAGE_KEY = "uestc-ai-appearance";
const THEME_EVENT = "uestc-ai-appearance-change";

export function parseThemePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): "light" | "dark" {
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}

// Runs in the HTML head before paint, independently of hydration and API requests.
// Only a fixed storage key is interpolated; no user content enters this script.
export const themeInitScript = `(()=>{const r=document.documentElement;let p="system";try{const s=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(s==="light"||s==="dark")p=s}catch{}r.dataset.themePreference=p;r.dataset.theme=p==="system"?(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p})()`;

export function getThemePreference(): ThemePreference {
  return typeof document === "undefined" ? "system" : parseThemePreference(document.documentElement.dataset.themePreference);
}

export function getActiveTheme(): "light" | "dark" {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function applyTheme(preference: ThemePreference) {
  const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  document.documentElement.dataset.theme = resolveTheme(preference, systemDark);
  document.documentElement.dataset.themePreference = preference;
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function setThemePreference(preference: ThemePreference) {
  try {
    if (preference === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch { /* Storage may be blocked; the choice still works for this page. */ }
  applyTheme(preference);
}

export function subscribeThemePreference(listener: () => void) {
  const target = window;
  target.addEventListener(THEME_EVENT, listener);
  return () => target.removeEventListener(THEME_EVENT, listener);
}

export function startThemeSync() {
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  const onSystemChange = () => { if (getThemePreference() === "system") applyTheme("system"); };
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) applyTheme(parseThemePreference(event.newValue));
  };
  // The bootstrap already resolved the first paint; publish its preference to controls.
  applyTheme(getThemePreference());
  media?.addEventListener("change", onSystemChange);
  window.addEventListener("storage", onStorage);
  return () => {
    media?.removeEventListener("change", onSystemChange);
    window.removeEventListener("storage", onStorage);
  };
}
