import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

// Run the public pages against fixed API results without publishing test submissions.
const require = createRequire(import.meta.url);
const compiled = new Map();
async function load(file, bindings) {
  if (!compiled.has(file)) {
    const input = await readFile(new URL("../app/" + file, import.meta.url), "utf8");
    compiled.set(file, ts.transpileModule(input, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
    }).outputText);
  }
  const exports = {};
  vm.runInNewContext(compiled.get(file), {
    exports, require: key => key.endsWith(".css") ? {} : bindings[key] ?? require(key),
  });
  return exports;
}

async function render(route, data, search = "") {
  const bindings = {
    "next/navigation": { useSearchParams: () => new URLSearchParams(search) },
    "next/link": { default: "a" },
    "@/app/components/PrefetchLink": { PrefetchLink: "a" },
    "next/image": { default: ({ src, alt }) => createElement("img", { src, alt }) },
    "@/app/catalog/CatalogState": { CatalogState: ({ empty }) => empty },
    "@/app/home/HomeCover": { HomeCover: ({ src }) => src || "图片未上传" },
    "@/app/lib/useApiResource": { useApiResource: path => {
      if (path === null) return { loading: false, data: null, error: "" };
      assert.ok(Object.hasOwn(data, path), path);
      return { data: data[path], loading: false, error: "" };
    } },
  };
  for (const file of ["lib/mascot.ts", "components/StatusMascot.tsx", "catalog/CatalogScene.tsx",
    "catalog/CatalogTools.tsx", "components/UserLink.tsx", "lib/time.ts", "lib/workCatalog.ts"]) {
    bindings["@/app/" + file.split(".")[0]] = await load(file, bindings);
  }
  const component = route === "works" ? "WorkGallery" : "Leaderboard";
  const page = await load(route + "/" + component + ".tsx", bindings);
  return renderToStaticMarkup(createElement(page[component]));
}

test("published rankings keep the supplied rank and link to authors and submission", async () => {
  const event = { slug: "meet", name: "创作节", status: "published", tracks: [{ slug: "art", name: "艺术" }] };
  const data = {
    "/competitions?status=published": [event], "/competitions/meet": event,
    "/leaderboards/meet?track=art": [{
      rank: 3, team: "星光", team_members: [{ id: "one", name: "小雨" }], work: "夜市",
      submission_id: "work", problem: "A-1", track: "艺术", version: 2,
      total_score: 89.3, batch: "online-review", source: "online-review",
    }],
  };
  const page = await render("leaderboard", data, "track=art");
  assert.match(page, /data-place="3">3</);
  assert.match(page, /href="\/works\/work"/);
  assert.match(page, /href="\/people\/one"/);
  assert.match(page, /89\.30/);
  assert.doesNotMatch(page, /榜单尚未公布/);
  const waiting = await render("leaderboard", { ...data, "/leaderboards/meet?track=art": [] }, "track=art");
  assert.match(waiting, /src="\/mascot\/extras\/ranking\.webp"/);
  assert.match(waiting, /href="\/preview\/mascot\?extra=ranking"/);
  assert.match(waiting, /等揭榜/);
  assert.match(await render("leaderboard", { "/competitions?status=published": [] }), /暂无已发布的赛事/);
});

test("public works replace the invitation, with an author link and an optional cover", async () => {
  const data = {
    "/works": [],
    "/content?kind=work": [{
      title: "一张图", author_id: "one", author: "小雨", slug: "sketch",
      published_at: "2026-11-02T09:00:00Z", cover_url: "/cover.webp",
    }],
  };
  const page = await render("works", data);
  assert.match(page, /data-view="grid"/);
  assert.match(page, /href="\/news\/sketch"/);
  assert.match(page, /href="\/people\/one"/);
  assert.match(page, /cover\.webp/);
  assert.doesNotMatch(page, /让想法成为作品/);
  assert.doesNotMatch(await render("works", data, "view=list"), /cover\.webp/);
  assert.match(await render("works", data, "kind=competition"), /从一道赛题出发/);
  assert.match(await render("works", data, "query=unknown"), /没有找到匹配作品/);
});

test("each empty gallery opens the matching local sticker collection", async () => {
  for (const [query, variant] of [["", "insight"], ["kind=competition", "team"], ["kind=community", "publish"]]) {
    const html = await render("works", { "/works": [], "/content?kind=work": [] }, query);
    assert.ok(html.includes('src="/mascot/extras/' + variant + '.webp"'));
    assert.ok(html.includes('href="/preview/mascot?extra=' + variant + '"'));
    assert.match(html, /上一个表情[\s\S]*下一个表情/);
  }
});
