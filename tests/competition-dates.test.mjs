import assert from "node:assert/strict";

import { readFile } from "node:fs/promises";

import { createRequire } from "node:module";

import ts from "typescript";

import { createElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";

import test from "node:test";



const require = createRequire(import.meta.url);

const timeSource = await readFile(new URL("../app/lib/time.ts", import.meta.url), "utf8");

const rulesSource = await readFile(new URL("../app/lib/teamRules.ts", import.meta.url), "utf8");

const factsSource = await readFile(new URL("../app/components/CompetitionFacts.tsx", import.meta.url), "utf8");

const source = await readFile(new URL("../app/components/CompetitionDates.tsx", import.meta.url), "utf8");

function load(contents) {

  const evaluatedModule = { exports: {} };

  const code = ts.transpileModule(contents, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;

  new Function("require", "module", "exports", code)(name => name === "@/app/lib/time" ? load(timeSource) : name === "@/app/lib/teamRules" ? load(rulesSource) : name === "@/app/components/CompetitionFacts" ? load(factsSource) : require(name), evaluatedModule, evaluatedModule.exports);

  return evaluatedModule.exports;

}

const { CompetitionDates } = load(source);

const { CompetitionFacts } = load(factsSource);

const render = competition => renderToStaticMarkup(createElement(CompetitionDates, { competition }));

const renderFacts = competition => renderToStaticMarkup(createElement(CompetitionFacts, { competition }));



test("homepage keeps the finish date while omitting the selected four date facts", () => {

  const html = render({ starts_at: "2026-10-13T04:00:00Z", ends_at: "2026-11-20T15:59:00Z", registration_closes_at: null });

  assert.match(html, /赛事结束/);

  assert.match(html, /date[Tt]ime="2026-11-20T15:59:00Z" title="2026年11月20日">11\/20<\/time>/);

  assert.doesNotMatch(html, /报名开放|报名截止|比赛开始|比赛结束|2026-10-13/);

  assert.equal((html.match(/<dt>/g) ?? []).length, 2);

});



test("public dates use Beijing calendar days even when UTC is the previous day", () => {

  const html = render({ ends_at: "2026-11-19T16:30:00Z", registration_closes_at: "2026-11-01T16:30:00Z" });

  assert.match(html, /title="2026年11月20日">11\/20<\/time>/);

  assert.match(renderFacts({ registration_closes_at: "2026-11-01T16:30:00Z" }), /dateTime="2026-11-01T16:30:00Z">2026年11月2日<\/time>/);

  assert.doesNotMatch(html, /data-pending/);

});



test("an unknown finish date never borrows the registration deadline", () => {

  const html = render({ ends_at: null, registration_closes_at: "2026-11-01T16:30:00Z" });

  assert.match(html, /赛事结束<\/span><strong data-pending="true">待公布<\/strong>/);

  assert.equal((html.match(/<time /g) ?? []).length, 0);

});



test("homepage retains only team rules while the detail page shows configured dates", () => {

  const html = render({ ends_at: "2026-11-20T15:59:00Z", registration_closes_at: null, config: { team_size: { min: 1, max: 3 }, max_tracks: 1 } });

  assert.equal((html.match(/competition-date-item/g) ?? []).length, 2);

  assert.match(html, /class="competition-facts-list"/);

  assert.equal((html.match(/<dt>/g) ?? []).length, 2);

  assert.match(html, /队伍人数<\/dt><dd>1–3 人<\/dd>/);

  assert.match(html, /每队限报<\/dt><dd>最多 1 条<\/dd>/);

  const changed = render({ config: { team_size: { min: 2, max: 2 }, max_tracks: 3 } });

  assert.match(changed, /队伍人数<\/dt><dd>2 人<\/dd>/);

  assert.match(changed, /每队限报<\/dt><dd>最多 3 条<\/dd>/);

  const detail = renderFacts({ starts_at: "2026-10-13T04:00:00Z", ends_at: "2026-11-20T15:59:00Z", config: { team_size: { min: 1, max: 3 }, max_tracks: 1 } });

  assert.equal((detail.match(/<dt>/g) ?? []).length, 4);

  for (const label of ["比赛开始", "比赛结束"]) assert.ok(detail.includes(`<dt>${label}</dt>`));

  assert.doesNotMatch(detail, /报名开放|报名截止|待公布/);
  assert.match(detail, />2026年10月13日<\/time>/);

});
