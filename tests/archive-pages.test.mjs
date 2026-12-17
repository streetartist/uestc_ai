import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const link = ({ children, ...props }) => React.createElement("a", props, children);
const resource = (data, extra = {}) => ({ data, loading: false, error: "", refreshError: "", reload: async () => {}, ...extra });

function page(file, resources, query = "") {
  const changes = [];
  const paths = [];
  function load(relative) {
    const source = readFileSync(new URL(relative, import.meta.url), "utf8");
    const js = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
    const unit = { exports: {} };
    const customRequire = (name) => {
      if (name.endsWith(".css")) return {};
      if (name === "react") return { ...React, useState: initial => [initial, () => {}], useMemo: callback => callback() };
      if (name === "next/navigation") return { useSearchParams: () => new URLSearchParams(query) };
      if (name === "next/link") return { __esModule: true, default: link };
      if (name.endsWith("/CatalogState")) return load("../app/catalog/CatalogState.tsx");
      if (name.endsWith("/CatalogScene")) return { CatalogScene: () => null, CatalogGuide: () => null };
      if (name.endsWith("/CatalogTools")) return { ...load("../app/catalog/CatalogTools.tsx"), changeCatalog: options => changes.push(options) };
      if (name.endsWith("/StatusMascot")) return { StatusMascot: () => null };
      if (name.endsWith("/HomeCover")) return { HomeCover: () => null };
      if (name.endsWith("/workCatalog")) return load("../app/lib/workCatalog.ts");
      if (name.endsWith("/UserLink")) return { UserLink: ({ name }) => name, UserLinks: () => null };
      if (name.endsWith("/useApiResource")) return { useApiResource: path => { paths.push(path); return resources[path] ?? resource(null); } };
      if (name.endsWith("/ui")) return load("../app/components/ui.tsx");
      if (name.endsWith("/CommunityContent")) return load("../app/components/CommunityContent.tsx");
      if (name.endsWith("/time")) return { formatBeijing: value => value };
      return require(name);
    };
    new Function("require", "module", "exports", js)(customRequire, unit, unit.exports);
    return unit.exports;
  }
  const tree = load(file)[file.includes("leaderboard") ? "Leaderboard" : "WorkGallery"]();
  return { tree, html: renderToStaticMarkup(tree), changes, paths };
}
function find(node, predicate) {
  if (!React.isValidElement(node)) return null;
  if (predicate(node)) return node;
  if (typeof node.type === "function") return find(node.type(node.props), predicate);
  for (const child of React.Children.toArray(node.props.children)) {
    const result = find(child, predicate);
    if (result) return result;
  }
  return null;
}
const competition = { id: "a", slug: "cup", name: "测试赛" };

test("an empty competition catalog settles into an empty state instead of loading forever", () => {
  const { html, paths } = page("../app/leaderboard/Leaderboard.tsx", { "/competitions?status=published": resource([]) });
  assert.match(html, /暂无已发布的赛事/);
  assert.doesNotMatch(html, /正在读取榜单/);
  assert.deepEqual(paths, ["/competitions?status=published", null, null]);
});

test("leaderboard refresh reloads catalog, detail and scores, and failures expose a retry", async () => {
  const calls = [];
  const fixtures = {
    "/competitions?status=published": resource([competition], { reload: async () => calls.push("catalog") }),
    "/competitions/cup": resource({ ...competition, tracks: [] }, { reload: async () => calls.push("detail") }),
    "/leaderboards/cup": resource([], { reload: async () => calls.push("scores") }),
  };
  const { tree } = page("../app/leaderboard/Leaderboard.tsx", fixtures);
  await find(tree, node => node.type === "button").props.onClick();
  assert.deepEqual(calls.sort(), ["catalog", "detail", "scores"]);
  const failed = page("../app/leaderboard/Leaderboard.tsx", { "/competitions?status=published": resource(null, { error: "连接失败" }) });
  assert.match(failed.html, /连接失败/);
  assert.match(failed.html, /重新载入/);
});

test("changing competition clears its track and scores load in parallel with detail", () => {
  const fixtures = { "/competitions?status=published": resource([competition, { id: "b", slug: "next", name: "测试赛二" }]), "/leaderboards/cup?track=deep%20learning": resource([]) };
  const { paths, tree, changes } = page("../app/leaderboard/Leaderboard.tsx", fixtures, "track=deep+learning");
  assert.ok(paths.includes("/leaderboards/cup?track=deep%20learning"));
  const select = find(tree, node => node.type === "select" && node.props.value === "cup");
  select.props.onChange({ target: { value: "next" } });
  assert.deepEqual(changes, [{ competition: "next", track: "" }]);
});

test("rankings render semantic headers and keep unranked scores unranked", () => {
  const row = { rank: null, total_score: 88.5, team: "探索队", work: "实践项目", version: 1, problem: "P-1", track: "DL", batch: "online-review", source: "online-review", submission_id: "s1" };
  const { html } = page("../app/leaderboard/Leaderboard.tsx", { "/competitions?status=published": resource([competition]), "/leaderboards/cup": resource([row]) });
  assert.match(html, /<table/);
  assert.match(html, /scope="col"/);
  assert.match(html, /88.50/);
  assert.match(html, /ranking-position">—/);
  assert.match(html, /href="\/works\/s1"/);
});

test("works keep available content visible when the other source fails", () => {
  const { html } = page("../app/works/WorkGallery.tsx", {
    "/works": resource([], { error: "连接失败" }),
    "/content?kind=work": resource([{ id: "w1", slug: "project", title: "社区小工具", excerpt: "项目介绍", author: "作者", published_at: null }]),
  });
  assert.match(html, /社区小工具/);
  assert.match(html, /部分作品暂未更新/);
  assert.doesNotMatch(html, /暂时无法显示/);
});
