import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";

const source = stripTypeScriptTypes(await readFile(new URL("../app/lib/theme.ts", import.meta.url), "utf8"));
const theme = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

test("first-paint bootstrap resolves saved, system and blocked-storage preferences", () => {
  for (const [saved, systemDark, expected] of [["dark", false, "dark"], ["light", true, "light"], [null, true, "dark"], ["invalid", false, "light"]]) {
    const document = { documentElement: { dataset: {} } };
    runInNewContext(theme.themeInitScript, { document, localStorage: { getItem: () => saved }, window: { matchMedia: () => ({ matches: systemDark }) } });
    assert.equal(document.documentElement.dataset.theme, expected);
    assert.equal(document.documentElement.dataset.themePreference, theme.parseThemePreference(saved));
  }
  const document = { documentElement: { dataset: {} } };
  runInNewContext(theme.themeInitScript, { document, get localStorage() { throw new Error("blocked"); }, window: {} });
  assert.equal(document.documentElement.dataset.theme, "light");
});

function fixture(t) {
  const previousWindow = globalThis.window, previousDocument = globalThis.document;
  const values = new Map();
  const media = new EventTarget(); media.matches = false;
  globalThis.window = new EventTarget();
  window.localStorage = { setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  window.matchMedia = () => media;
  globalThis.document = { documentElement: { dataset: { themePreference: "system", theme: "light" } } };
  const stop = theme.startThemeSync();
  t.after(() => { stop(); globalThis.window = previousWindow; globalThis.document = previousDocument; });
  return { media, values, stop, get mode() { return document.documentElement.dataset.theme; } };
}

test("manual choice persists, system changes respect overrides, and system mode resumes live updates", t => {
  const host = fixture(t);
  let changes = 0;
  const unsubscribe = theme.subscribeThemePreference(() => changes++);
  t.after(unsubscribe);
  theme.setThemePreference("dark");
  assert.equal(host.mode, "dark");
  assert.equal(host.values.get(theme.THEME_STORAGE_KEY), "dark");
  host.media.dispatchEvent(new Event("change"));
  assert.equal(host.mode, "dark");
  theme.setThemePreference("light");
  host.media.matches = true; host.media.dispatchEvent(new Event("change"));
  assert.equal(host.mode, "light");
  theme.setThemePreference("system");
  assert.equal(host.mode, "dark");
  assert.equal(host.values.has(theme.THEME_STORAGE_KEY), false);
  host.media.matches = false; host.media.dispatchEvent(new Event("change"));
  assert.equal(host.mode, "light");
  assert.equal(changes, 4);
});

test("storage events sync tabs, ignore other keys, and remove listeners on cleanup", t => {
  const host = fixture(t);
  const storage = (key, value) => { const event = new Event("storage"); event.key = key; event.newValue = value; window.dispatchEvent(event); };
  storage(theme.THEME_STORAGE_KEY, "dark");
  assert.equal(host.mode, "dark");
  storage("unrelated", "light"); assert.equal(host.mode, "dark");
  storage(null, null); assert.equal(host.mode, "light");
  host.stop();
  host.media.matches = true; host.media.dispatchEvent(new Event("change"));
  storage(theme.THEME_STORAGE_KEY, "dark"); assert.equal(host.mode, "light");
});

test("storage failures do not prevent manual changes", t => {
  const host = fixture(t);
  window.localStorage.setItem = () => { throw new Error("quota"); };
  theme.setThemePreference("dark");
  assert.equal(host.mode, "dark");
  assert.equal(theme.getThemePreference(), "dark");
});

test("light and dark text and status palettes meet normal-text contrast", async () => {
  const css = await readFile(new URL("../app/night-mode.css", import.meta.url), "utf8");
  const luminance = hex => {
    const rgb = hex.match(/[\da-f]{2}/gi).map(value => { const c = parseInt(value, 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
    return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  };
  const globals = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const light = globals.match(/:root\[data-theme="light"\]\s*\{([^}]+)\}/)[1];
  const palette = Object.fromEntries([...light.matchAll(/--([\w-]+):\s*#([a-f0-9]{6});/g)].map(([, key, color]) => [key, color]));
  for (const text of ["ink", "ink-2", "muted", "quiet", "coral", "sage", "danger", "sand"]) {
    for (const surface of ["paper", "paper-2", "surface"]) {
      assert.ok((luminance(palette[surface]) + .05) / (luminance(palette[text]) + .05) >= 4.5, text + " on " + surface);
    }
  }
  for (const [text, background] of [["f1f1f3", "141416"], ["aaabb3", "1c1c1f"], ["9698a1", "242427"], ["202024", "e5e5e9"], ["c0c1c9", "222226"], ["bcd7b9", "263f30"], ["efd3a0", "3b3222"], ["f3b1a8", "432c2d"]]) {
    assert.ok(css.includes(`#${text}`) && css.includes(`#${background}`), "Check the palette used in the stylesheet");
    const [a, b] = [luminance(text), luminance(background)].sort((x, y) => y - x);
    assert.ok((a + .05) / (b + .05) >= 4.5, `${text} on ${background}`);
  }
});
