import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../app/lib/workCatalog.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const catalog = {};
vm.runInNewContext(compiled.outputText, { exports: catalog });
const items = catalog.collectWorks([{
  id: "submitted", title: "展览", team_name: "回声", team_members: [{ id: "m1", name: "小雨" }],
  competition_name: "创作节", track_slug: "sound", track_name: "声音", problem_code: "SW-001",
  version: { created_at: "2026-11-01T15:00:00Z" },
}], [{
  slug: "sketch", title: "一张图", author: "小文", excerpt: "构图练习",
  published_at: "2026-11-02T01:00:00+08:00", cover_url: "/cover.webp",
}]);
const results = text => Array.from(catalog.filterWorks(items, new URLSearchParams(text)).list, item => item.href);

test("works link to the correct pages and use a single chronological order", () => {
  assert.deepEqual(results(""), ["/news/sketch", "/works/submitted"]);
  assert.deepEqual(results("order=oldest"), ["/works/submitted", "/news/sketch"]);
  assert.equal(items[1].cover, "/cover.webp");
  assert.equal(items[0].authors[0].id, "m1");
});

test("work categories, tracks, team members and authors stay searchable", () => {
  for (const q of ["回声", "小雨", "sw-001", "声音", "创作节", "展览"]) {
    assert.deepEqual(results("track=sound&query=" + q), ["/works/submitted"]);
  }
  assert.deepEqual(results("kind=community&track=sound&query=小文"), ["/news/sketch"]);
  assert.deepEqual(results("kind=competition&query=构图"), []);
  assert.deepEqual(results("query=构图"), ["/news/sketch"]);
  assert.deepEqual(results("query=missing"), []);
});
