import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

const cacheSource = stripTypeScriptTypes(await readFile(new URL("../app/lib/resourceCache.ts", import.meta.url), "utf8"));
const cacheUrl = `data:text/javascript;base64,${Buffer.from(cacheSource).toString("base64")}`;
const source = stripTypeScriptTypes(await readFile(new URL("../app/lib/api.ts", import.meta.url), "utf8")).replace('"@/app/lib/resourceCache"', JSON.stringify(cacheUrl));
const { api, formatApiError } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

test("public data reads have a bounded timeout and a useful retry message", async () => {
  const originalFetch = globalThis.fetch, originalTimeout = AbortSignal.timeout;
  let budget;
  AbortSignal.timeout = ms => { budget = ms; return originalTimeout(10); };
  globalThis.fetch = (_, { signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
  const keepAlive = setTimeout(() => {}, 100);
  try {
    await assert.rejects(api("/content"), error => {
      assert.equal(error.name, "TimeoutError");
      assert.equal(formatApiError(error), "服务响应超时，请重试。");
      return true;
    });
    assert.equal(budget, 12_000);
  } finally { clearTimeout(keepAlive); globalThis.fetch = originalFetch; AbortSignal.timeout = originalTimeout; }
});

test("public read deadlines preserve caller cancellation and do not shorten long-running writes", async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  globalThis.fetch = (_, { signal }) => {
    assert.notEqual(signal, controller.signal);
    controller.abort(); assert.equal(signal.aborted, true);
    return Promise.reject(signal.reason);
  };
  try {
    await assert.rejects(api("/competitions/cup", { signal: controller.signal }), { name: "AbortError" });
    globalThis.fetch = (_, { signal }) => { assert.equal(signal, undefined); return Promise.resolve(Response.json({ ok: true })); };
    assert.deepEqual(await api("/ai/chat/completions", { method: "POST" }), { ok: true });
  } finally { globalThis.fetch = originalFetch; }
});
