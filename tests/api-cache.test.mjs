import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

const moduleUrl = source => `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`;
const cacheUrl = moduleUrl(await readFile(new URL("../app/lib/resourceCache.ts", import.meta.url), "utf8"));
const cache = await import(cacheUrl);
const source = (await readFile(new URL("../app/lib/api.ts", import.meta.url), "utf8"))
  .replace('"@/app/lib/resourceCache"', JSON.stringify(cacheUrl));
const { api, ApiError } = await import(moduleUrl(source));

async function fixture(t) {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  globalThis.window = {};
  cache.clearResourceCache();
  t.after(() => { globalThis.fetch = originalFetch; globalThis.window = originalWindow; cache.clearResourceCache(); });
  await cache.fetchResource("/content", async () => "article");
  await cache.fetchResource("/me/teams", async () => "old team");
}

test("GET and captcha writes preserve browsing data and request credentials", async t => {
  await fixture(t);
  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({ url, init });
    return Response.json({ ok: true });
  };
  await api("/auth/me");
  await api("/auth/captcha", { method: "POST", body: "{}" });
  assert.equal(cache.peekResource("/content"), "article");
  assert.equal(cache.peekResource("/me/teams"), "old team");
  assert.equal(requests[1].url.endsWith("/auth/captcha"), true);
  assert.equal(requests[1].init.credentials, "include");
  assert.equal(requests[1].init.headers.get("Content-Type"), "application/json");
});

test("writes invalidate related caches even when their response is lost or malformed", async t => {
  await fixture(t);
  const responses = [
    async () => Response.json({ ok: true }),
    async () => { throw new TypeError("Failed to fetch"); },
    async () => new Response("invalid json", { headers: { "Content-Type": "application/json" } }),
    async () => Response.json({ error: "team not found" }, { status: 404 }),
  ];
  for (const response of responses) {
    await cache.fetchResource("/me/teams", async () => "old team");
    globalThis.fetch = response;
    await api("/teams/id/leave", { method: "POST" }).catch(() => {});
    assert.equal(cache.peekResource("/me/teams"), null);
    assert.equal(cache.peekResource("/content"), "article");
  }
  await assert.rejects(api("/teams/id/leave", { method: "POST" }), error => error instanceof ApiError && error.status === 404);
});

test("login pauses account reads until completion, including failed login and malformed headers", async t => {
  await fixture(t);
  const events = [];
  const unsubscribe = cache.subscribeResourceInvalidation("/works/private", paused => events.push(paused));
  t.after(unsubscribe);
  let finish;
  globalThis.fetch = () => new Promise(resolve => { finish = resolve; });
  const login = api("/auth/login", { method: "POST", body: "{}" });
  assert.equal(cache.isResourceSessionChanging(), true);
  assert.equal(cache.peekResource("/content"), null);
  finish(Response.json({ error: "invalid email or password" }, { status: 401 }));
  await assert.rejects(login, error => error instanceof ApiError && error.status === 401);
  assert.equal(cache.isResourceSessionChanging(), false);
  assert.deepEqual(events, [true, false]);
  await assert.rejects(api("/auth/login", { method: "POST", headers: { "bad\nheader": "invalid" } }));
  assert.equal(cache.isResourceSessionChanging(), false);
  assert.deepEqual(events, [true, false, true, false]);
});

test("unmapped writes conservatively clear caches", async t => {
  await fixture(t);
  globalThis.fetch = async () => Response.json({ ok: true });
  await api("/future-resource", { method: "PATCH" });
  assert.equal(cache.peekResource("/content"), null);
  assert.equal(cache.peekResource("/me/teams"), null);
});
