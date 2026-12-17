import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";

// Render the real controls with synthetic data, isolating router and media playback.
// Existing playback tests cover video behavior separately.
const root = new URL("../", import.meta.url);
const require = createRequire(import.meta.url);
const componentSource = await readFile(new URL("app/components/CompetitionTracks.tsx", root), "utf8");
const uiSource = await readFile(new URL("app/components/ui.tsx", root), "utf8");
function loadComponent(contents) {
  const evaluatedModule = { exports: {} };
  const code = ts.transpileModule(contents, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  function dependency(name) {
    if (name.endsWith("/StatusMascot")) return { StatusMascot: () => null };
    if (name === "@/app/components/PrefetchLink") return { PrefetchLink: props => createElement("a", props) };
    if (name === "@/app/components/ClubVisuals") return { TrackVisual: () => null, trackVisualKey: () => undefined };
    if (name === "@/app/components/ui") return loadComponent(uiSource).exports;
    return require(name);
  }
  new Function("require", "module", "exports", code)(dependency, evaluatedModule, evaluatedModule.exports);
  return evaluatedModule;
}
const componentModule = loadComponent(componentSource);
const { CompetitionTracks } = componentModule.exports;
const problem = index => ({ id: `p${index}`, slug: `problem-${index}`, code: `P-${index}`, title: `题目 ${index}`, summary: `说明 ${index}`, difficulty: 3, status: "published" });
const track = (id, problems = []) => ({ id, slug: id, name: `赛道 ${id}`, description: "公开赛道说明", problems });

test("video cards link directly to their tracks without an inline problem panel", () => {
  const html = renderToStaticMarkup(createElement(CompetitionTracks, { competition: { slug: "test-event", tracks: [track("a", Array.from({ length: 7 }, (_, index) => problem(index))), track("b", [problem(20)])] } }));
  assert.equal((html.match(/class="track-card-destination"/g) ?? []).length, 2);
  assert.match(html, /href="\/competitions\/test-event\/tracks\/a"/);
  assert.match(html, /href="\/competitions\/test-event\/tracks\/b"/);
  assert.match(html, /aria-label="赛道 a，查看 7 道题目"/);
  assert.doesNotMatch(html, /problem-track-panel|track-problem-tile|aria-pressed|aria-controls|已选赛道/);
});

test("a track without problems remains available through its detail link", () => {
  const html = renderToStaticMarkup(createElement(CompetitionTracks, { competition: { slug: "test-event", tracks: [track("empty")] } }));
  assert.match(html, /href="\/competitions\/test-event\/tracks\/empty"/);
  assert.match(html, /aria-label="赛道 empty，查看 0 道题目"/);
  assert.doesNotMatch(html, /role="region"/);
});

test("missing competition data and loading data have distinct fallbacks", () => {
  const loading = renderToStaticMarkup(createElement(CompetitionTracks, { loading: true }));
  const empty = renderToStaticMarkup(createElement(CompetitionTracks, {}));
  assert.match(loading, /正在读取赛道/);
  assert.doesNotMatch(loading, /赛道正在整理/);
  assert.match(empty, /赛道正在整理/);
});
