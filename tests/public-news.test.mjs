import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../app/news/publicNews.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
} }).outputText;
const published = { id: "1", slug: "hello", title: "Hello", status: "published", kind: "blog",
  body_md: "published copy", review_note: "editor only", cover_image_url: "/api/markdown-assets/photo" };

function fixture(result, origin = "https://api.example.org") {
  const calls = [];
  const api = {};
  const fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (result instanceof Error) throw result;
    return result instanceof Response ? result : Response.json(result);
  };
  new Function("exports", "process", "fetch", code)(api, { env: { UESTC_NEWS_ORIGIN: origin } }, fetch);
  return { calls, ...api };
}

test("public journal requests omit credentials, unpublished items, works, bodies and review data", async () => {
  const news = fixture([published, { ...published, status: "draft" }, { ...published, kind: "work" }, null]);
  const items = await news.publicNewsList();
  assert.equal(items.length, 1);
  assert.equal(items[0].cover_image_url, published.cover_image_url);
  assert.ok(!("review_note" in items[0]) && !("body_md" in items[0]));
  const [{ url, options }] = news.calls;
  assert.equal(url, "https://api.example.org/api/content");
  assert.equal(options.credentials, "omit");
  assert.equal(options.headers, undefined);
  assert.equal(options.cache, "no-store");
  assert.equal(options.redirect, "error");
  assert.ok(options.signal instanceof AbortSignal);
});

test("anonymous article rendering is limited to a matching published slug", async () => {
  const news = fixture(published);
  for (const slug of ["../account", "hello?draft=true", "a/b", "%2e%2e", ""]) {
    assert.equal(await news.publicNewsArticle(slug), null);
  }
  assert.equal(news.calls.length, 0);
  const post = await news.publicNewsArticle("hello");
  assert.equal(news.calls[0].url, "https://api.example.org/api/content/hello");
  assert.equal(post.body_md, published.body_md);
  assert.ok(!("review_note" in post));
  assert.equal(await news.publicNewsArticle("another"), null);
  assert.equal(await fixture({ ...published, status: "draft" }).publicNewsArticle("hello"), null);
});

test("missing origin, server errors and timeouts leave loading to the existing client", async () => {
  const disabled = fixture(published, "");
  assert.equal(await disabled.publicNewsList(), null);
  assert.equal(disabled.calls.length, 0);
  assert.equal(await fixture(new Error("timeout")).publicNewsList(), null);
  assert.equal(await fixture(new Response("", { status: 403 })).publicNewsArticle("hello"), null);
});
