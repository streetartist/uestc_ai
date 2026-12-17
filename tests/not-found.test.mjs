import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("unknown routes return the custom 404 with a usable home link and first-paint styles", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const request = new Request("http://localhost/unknown-page-for-404-check", { headers: { accept: "text/html" } });
  const response = typeof worker === "function" ? await worker(request) : await worker.fetch(request,
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} });
  const html = await response.text();
  assert.equal(response.status, 404);
  assert.match(html, /找不到这个页面/);
  assert.match(html, /name="robots" content="noindex"/);
  assert.match(html, /<a[^>]*class="primary-button"[^>]*href="\/"|<a[^>]*href="\/"[^>]*class="primary-button"/);
  assert.match(html, /src="\/mascot\/not-found\.webp"/);
  assert.match(html, /<source media="\(prefers-reduced-motion: reduce\)"[^>]*not-found-still\.webp/);
  assert.match(html, /role="radiogroup" aria-label="外观模式"/);
  assert.match(html, /aria-label="浅色模式"/);
  const head = html.slice(0, html.indexOf("</head>"));
  const css = (await Promise.all([...head.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map(async ([tag]) => {
    const href = tag.match(/\bhref="([^"]+)"/)?.[1];
    return readFile(new URL(`../dist/client${new URL(href, "http://localhost").pathname}`, import.meta.url), "utf8");
  }))).join("\n");
  assert.ok(css.includes(".site-prompt"), "404 styling must load before hydration");
  assert.ok(css.includes(".status-mascot"));
  assert.ok(css.includes(".lab-nav-indicator"));
  assert.ok(css.includes('prefers-reduced-motion:reduce') || css.includes('prefers-reduced-motion: reduce'));
  const artwork = await readFile(new URL("../public/mascot/not-found.webp", import.meta.url));
  assert.equal(artwork.subarray(8, 12).toString("ascii"), "WEBP");
});
