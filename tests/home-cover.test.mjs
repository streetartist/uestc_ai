import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import * as runtime from "react/jsx-runtime";
import ts from "typescript";
import * as markdown from "mdast-util-from-markdown";

const catalog = {};
vm.runInNewContext(ts.transpileModule(await readFile(new URL("../app/lib/catalog.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: catalog, require: () => markdown });

const source = await readFile(new URL("../app/home/HomeCover.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function mount() {
  let index = 0;
  const exports = {};
  const imports = {
    react: { useState: () => [index, (value) => { index = value; }] },
    "react/jsx-runtime": runtime,
    "@/app/lib/catalog": catalog,
    "@/app/components/StatusMascot": { StatusMascot: "picture" },
    "@/app/lib/api": { resolveMarkdownUrl: (src) => src },
    "./cover.css": {},
    "./PaperCover": { PaperCover: "poster" },
  };
  vm.runInNewContext(compiled, { exports, require: (id) => imports[id] });
  return (src, alternates, options) => exports.HomeCover({ src, alternates, ...options });
}

test("a broken cover tries each distinct fallback in order, without a loop", () => {
  const file = mount()("/gone", ["/gone", "/first", "/first", "/second"]);
  for (const url of ["/gone", "/first", "/second"]) {
    const image = file.type(file.props);
    assert.equal(image.props.src, url);
    image.props.onError();
  }
  assert.equal(file.type(file.props).props.broken, true);
});

test("empty covers use the folder mascot without an image request", () => {
  const cover = mount();
  for (const src of [undefined, null, "", "  "]) {
    const state = cover(src);
    const [mascot, label] = state.type(state.props).props.children;
    assert.equal(mascot.props.mood, "empty");
    assert.equal(label.props.children, "图片未上传");
  }
});

test("image failures switch to the repair mascot and new URLs remount the image", () => {
  const cover = mount();
  const file = cover("/uploads/cover.webp");
  const img = file.type(file.props);
  assert.equal(img.props.src, "/uploads/cover.webp");
  img.props.onError();
  const state = file.type(file.props);
  const [mascot, label] = state.type(state.props).props.children;
  assert.equal(mascot.props.mood, "fixing");
  assert.equal(label.props.children, "图片未找到");
  assert.notEqual(cover("/uploads/updated.webp").key, file.key);
});

test("sample layouts are distinct from image URLs", () => {
  const cover = mount();
  assert.equal(cover({ poster: "postcard" }).type, "poster");
  const userImage = cover("/uploads/postcard.webp");
  assert.equal(userImage.type(userImage.props).type, "img");
});

test("small article cards request previews only for owned uploads and retry the original", () => {
  const url = "/api/markdown-assets/00000000-0000-4000-a123-000000000000";
  const file = mount()(url, [], { preview: "card", eager: true });
  const img = file.type(file.props);
  assert.equal(img.props.src, url + "?preview=card");
  assert.equal(img.props.loading, "eager");
  assert.equal(img.props.srcSet, url + "?preview=thumb 512w, " + url + "?preview=card 800w");
  img.props.onError();
  assert.equal(file.type(file.props).props.src, url);
  assert.equal(file.type(file.props).props.srcSet, undefined);
  for (const src of [url + "?token=demo", "https://example.org" + url, "/uploads/cover.png"]) {
    const unchanged = mount()(src, [], { preview: "card" });
    assert.equal(unchanged.type(unchanged.props).props.src, src);
  }
  const hero = mount()(url, [], { preview: "article", eager: true });
  const main = hero.type(hero.props);
  assert.equal(main.props.src, url + "?preview=article");
  assert.equal(main.props.fetchPriority, "high");
  assert.equal(main.props.srcSet, url + "?preview=card 800w, " + url + "?preview=reader 1080w, " + url + "?preview=article 1440w");
  main.props.onError();
  assert.equal(hero.type(hero.props).props.src, url);
  const large = mount()(url);
  assert.equal(large.type(large.props).props.src, url);
});
