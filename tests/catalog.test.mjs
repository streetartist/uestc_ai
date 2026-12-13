import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as markdown from "mdast-util-from-markdown";

const source = await readFile(new URL("../app/lib/catalog.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const catalog = {};
vm.runInNewContext(compiled.outputText, { exports: catalog, require: id => {
  assert.equal(id, "mdast-util-from-markdown");
  return markdown;
} });

test("article and event covers follow real image order, skipping examples and download links", () => {
  const body_md = [
    "<!-- ![comment](/hidden) -->", "`![sample](/inline)`", "~~~", "![sample](/code)", "~~~",
    "[报名表](/api/markdown-assets/file)", "![图一][First]", "![图二](/uploads/second.png)",
    "", '[first]: </uploads/图 (1).jpg> "test"',
  ].join("\n");
  const url = "/uploads/图 (1).jpg";
  assert.equal(catalog.storyCover({ body_md }), url);
  assert.equal(catalog.hasInlineCover(encodeURI(url), body_md), true);
  assert.equal(catalog.competitionArt({ config: { overview_md: body_md }, cover_url: " " }).cover, url);
  assert.deepEqual([...catalog.storyImages({ body_md, cover_image_url: encodeURI(url) }, encodeURI(url))], ["/uploads/second.png"]);
});

test("explicit covers win, then distinct usable images, then only the matching local poster", () => {
  const body_md = '![x](javascript:alert(1)) ![invalid](//untrusted.invalid/x) ![A](/a(1).jpg "图") ![B](/b)';
  assert.equal(catalog.storyCover({ cover_url: "/custom", body_md }), "/custom");
  assert.equal(catalog.storyCover({ body_md: '<img data-src="/no" src="/a?x=1&amp;y=2">' }), "/a?x=1&y=2");
  const event = { slug: "wujie-cup-2026", config: { overview_md: body_md } };
  assert.equal(catalog.competitionArt(event).cover, "/a(1).jpg");
  assert.deepEqual([...catalog.competitionArt({ ...event, cover_url: "/custom" }).alternates],
    ["/a(1).jpg", "/b", "/visuals/wujie-poster.webp"]);
  assert.equal(catalog.competitionArt({ slug: event.slug }).cover, "/visuals/wujie-poster.webp");
  assert.equal(catalog.competitionArt({ slug: "other" }).cover, null);
  assert.equal(catalog.problemCover(event.slug, { slug: "wujie-open-world-agent", statement_md: body_md }), "/a(1).jpg");
});

test("competition phase follows the registration window and the actual competition dates", () => {
  const event = {
    status: "published", registration_opens_at: "2027-03-01T00:00Z", registration_closes_at: "2027-04-12T00:00Z",
    starts_at: "2027-04-18T00:00Z", ends_at: "2027-05-24T00:00Z",
  };
  for (const [day, expected] of [
    ["02-28", "报名未开始"], ["03-01", "报名中"], ["04-12", "报名已截止"], ["04-18", "比赛中"], ["05-24", "已结束"],
  ]) {
    assert.equal(catalog.competitionPhase(event, Date.parse("2027-" + day + "T08:00:00+08:00")), expected);
  }
  assert.equal(catalog.competitionPhase({ ...event, status: "draft" }, Date.parse("2027-03-05")), "筹备中");
  assert.equal(catalog.competitionPhase({ status: "published" }, 0), "已发布");
});

test("only known demo slugs get sample art and uploaded covers have priority", () => {
  const sample = { slug: "paper-city-2027", name: "纸城创作节（虚构样例）" };
  const problem = { slug: "folding-bridge", code: "PM-001" };
  assert.equal(catalog.competitionArt(sample).cover.poster, "festival");
  assert.equal(catalog.competitionArt({ ...sample, cover_url: "/uploaded" }).cover, "/uploaded");
  assert.deepEqual({ ...catalog.problemCover(sample.slug, problem) },
    { poster: "challenge", code: "PM-001", mood: "thinking", series: "fold" });
  assert.equal(catalog.trackCover(sample.slug, [problem, { slug: "later", cover_url: "/user/image.png" }]), "/user/image.png");
  assert.equal(catalog.storyCover({ slug: "paper-city-demo-open" }).poster, "notice");
  assert.equal(catalog.storyCover({ slug: "paper-city-postcards", cover_url: "/upload.jpeg" }), "/upload.jpeg");
  assert.equal(catalog.storyCover({ slug: "normal-story" }), undefined);
  assert.equal(catalog.problemCover(sample.slug, { ...problem, cover_url: "/image" }), "/image");
  assert.equal(catalog.problemCover("unrelated", problem), null);
  assert.equal(catalog.problemCover(sample.slug, { slug: "another" }), null);
});

test("problem search, track, competition, status and difficulty combine without reordering the source", () => {
  const base = { track: { name: "纸艺机关" }, competition_slug: "a", title: "桥梁", summary: "承重", status: "candidate" };
  const items = [
    { ...base, code: "PM-10", difficulty: 2 }, { ...base, code: "PM-2", difficulty: 3, status: "published" },
    { ...base, code: "NS-1", difficulty: 1, track: { name: "夜间招牌" }, competition_slug: "b", status: "draft" },
  ];
  const defaults = { query: "", order: "code", statuses: [], difficulties: [] };
  const codes = filters => catalog.filterProblems(items, { ...defaults, ...filters }).map(item => item.code);
  assert.deepEqual(codes({ query: " pm- " }), ["PM-2", "PM-10"]);
  assert.deepEqual(codes({ query: "纸艺", statuses: ["published", "candidate"], difficulties: [2] }), ["PM-10"]);
  assert.deepEqual(codes({ query: "承重", track: "纸艺机关", competition: "a", order: "easiest" }), ["PM-10", "PM-2"]);
  assert.deepEqual(codes({ query: "桥梁", order: "hardest" }), ["PM-2", "PM-10", "NS-1"]);
  assert.deepEqual(codes({ competition: "b", track: "纸艺机关" }), []);
  assert.deepEqual(items.map(item => item.code), ["PM-10", "PM-2", "NS-1"]);
});

test("a problem library link preserves the view, search and combined filters on return", () => {
  const params = new URLSearchParams("competition=paper-city-2027");
  const settings = {
    track: "纸艺机关", query: "桥 + 纸", statuses: ["candidate", "published"],
    difficulties: [2, 3], order: "hardest", view: "list",
  };
  catalog.updateLibraryParams(params, settings);
  const restored = catalog.librarySettings(new URLSearchParams(params.toString()));
  assert.deepEqual(structuredClone(restored), { competition: "paper-city-2027", ...settings });
  catalog.updateLibraryParams(params, catalog.librarySettings(new URLSearchParams()));
  assert.equal(params.toString(), "");
  const unknown = catalog.librarySettings(new URLSearchParams("order=none&view=other&difficulties=9"));
  assert.equal(unknown.order, "code");
  assert.equal(unknown.view, "grid");
  assert.equal(unknown.difficulties.length, 0);
});

test("paper city challenges have distinct local sticker poses in each of the four tracks", () => {
  const slugs = [
    "folding-bridge", "clockwork-window", "portable-kiosk", "rainy-market", "station-chimes",
    "quiet-alley", "lantern-wayfinding", "shopfront-letters", "postcard-route", "midnight-library",
  ];
  const covers = slugs.map(slug => catalog.problemCover("paper-city-2027", { slug }));
  assert.equal(new Set(covers.map(cover => cover.series)).size, 4);
  assert.equal(new Set(covers.map(cover => cover.mood)).size, slugs.length);
});

test("detail pages keep an uploaded cover at its original position in the Markdown", () => {
  const url = "/api/markdown-assets/8fbdaeba-5942-42a0-a9c2-3bea687f8af6";
  const body = `第一段\n\n![实验结果](${url})\n\n第二段`;
  assert.equal(catalog.hasInlineCover(url, body), true);
  assert.equal(catalog.hasInlineCover(url, `[附件](${url})`), false);
  assert.equal(catalog.hasInlineCover(url, "![图片](/other)"), false);
  assert.equal(catalog.hasInlineCover(url, undefined), false);
  assert.equal(catalog.hasInlineCover({ poster: "notice" }, body), false);
  assert.equal(catalog.hasInlineCover(null, body), false);
});
