import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

const url = source => `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`;
const cacheUrl = url(await readFile(new URL("../app/lib/resourceCache.ts", import.meta.url), "utf8"));
const cache = await import(cacheUrl);
const { api } = await import(url((await readFile(new URL("../app/lib/api.ts", import.meta.url), "utf8")).replace('"@/app/lib/resourceCache"', JSON.stringify(cacheUrl))));

function fixture(t) {
  const originalFetch = globalThis.fetch, originalTimer = globalThis.setTimeout;
  const delays = [];
  globalThis.setTimeout = (fn, ms) => { delays.push(ms); queueMicrotask(fn); return 0; };
  t.after(() => { globalThis.fetch = originalFetch; globalThis.setTimeout = originalTimer; });
  return delays;
}

test("cold-cache BUSY retries follow Retry-After and share one in-flight resource", async t => {
  const delays = fixture(t);
  const previousWindow = globalThis.window;
  globalThis.window = {};
  cache.clearResourceCache();
  t.after(() => { cache.clearResourceCache(); globalThis.window = previousWindow; });
  let calls = 0;
  globalThis.fetch = async () => ++calls === 1
    ? Response.json({ error: "busy" }, { status: 503, headers: { "Retry-After": "2" } })
    : Response.json([{ slug: "published" }]);
  const results = await Promise.all(Array.from({ length: 20 }, () => cache.fetchResource("/content", () => api("/content"))));
  assert.equal(calls, 2);
  assert.equal(delays.length, 1);
  assert.ok(delays[0] >= 2000 && delays[0] < 2150);
  assert.ok(results.every(value => value[0].slug === "published"));
});

test("temporary gateway, malformed JSON and network errors can recover", async t => {
  fixture(t);
  for (const fail of [
    () => new Response("Bad Gateway", { status: 502 }),
    () => new Response("HTML instead of JSON"),
    () => new Response("{", { headers: { "Content-Type": "application/json" } }),
    () => { throw new TypeError("Failed to fetch"); },
  ]) {
    let calls = 0;
    globalThis.fetch = async () => ++calls === 1 ? fail() : Response.json({ tracks: [] });
    assert.deepEqual(await api("/competitions/cup"), { tracks: [] });
    assert.equal(calls, 2);
  }
});

test("persistent failure stops after three attempts and long server cooldowns are respected", async t => {
  const delays = fixture(t);
  let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({}, { status: 503 }); };
  await assert.rejects(api("/content"), { status: 503 });
  assert.equal(calls, 3);
  assert.equal(delays.length, 2);
  calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({}, { status: 429, headers: { "Retry-After": "60" } }); };
  await assert.rejects(api("/content"), { status: 429 });
  assert.equal(calls, 1);
  assert.equal(delays.length, 2);
});

test("permission failures, private reads and writes are never retried", async t => {
  const delays = fixture(t);
  for (const [path, init, status] of [["/content", {}, 403], ["/content/missing", {}, 404], ["/auth/me", {}, 503], ["/content", { method: "POST" }, 503]]) {
    let calls = 0;
    globalThis.fetch = async () => { calls++; return Response.json({}, { status }); };
    await assert.rejects(api(path, init), { status });
    assert.equal(calls, 1);
  }
  assert.deepEqual(delays, []);
});

test("caller cancellation interrupts the retry wait without sending another request", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let calls = 0;
  const controller = new AbortController();
  globalThis.fetch = async () => { calls++; return Response.json({}, { status: 503 }); };
  const pending = api("/content", { signal: controller.signal });
  await new Promise(resolve => setTimeout(resolve, 20));
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(calls, 1);
});
