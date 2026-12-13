import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import test from "node:test";

const source = await readFile(new URL("../app/lib/useApiResource.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const tick = () => new Promise(resolve => setImmediate(resolve));

// Exercise the real hook's effect and state transitions without a browser/router.
function mount(t) {
  const oldWindow = globalThis.window, oldDocument = globalThis.document;
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  document.hidden = false;
  let state, effect, invalidation, resolve, reject;
  const evaluatedModule = { exports: {} };
  const react = {
    useState: initial => { state = initial(); return [state, next => { state = typeof next === "function" ? next(state) : next; }]; },
    useRef: initial => ({ current: initial }), useCallback: callback => callback,
    useEffect: callback => { effect = callback; },
  };
  const api = { api: () => new Promise((yes, no) => { resolve = yes; reject = no; }), formatApiError: () => "temporary failure" };
  const cache = {
    peekResource: () => null, isResourceSessionChanging: () => false, isCacheableResource: () => true,
    fetchResource: (_path, load) => load(),
    subscribeResourceInvalidation: (_path, callback) => { invalidation = callback; return () => {}; },
  };
  new Function("require", "module", "exports", code)(name => name === "react" ? react : name.endsWith("/api") ? api : cache, evaluatedModule, evaluatedModule.exports);
  const hook = evaluatedModule.exports.useApiResource("/content");
  const cleanup = effect();
  t.after(() => { cleanup(); globalThis.window = oldWindow; globalThis.document = oldDocument; });
  return { hook, state: () => state, succeed: data => resolve(data), fail: error => reject(error), invalidate: () => invalidation(false) };
}

test("expired cache revalidation and manual retries keep rendered content on transient failures", async t => {
  const host = mount(t);
  await tick();
  host.succeed([{ title: "published" }]);
  await tick();
  window.dispatchEvent(new Event("focus"));
  assert.equal(host.state().loading, false);
  assert.equal(host.state().data[0].title, "published");
  host.fail({ status: 503 });
  await tick();
  assert.equal(host.state().error, "");
  assert.equal(host.state().refreshError, "temporary failure");
  const retry = host.hook.reload();
  host.fail({ status: 503 });
  await retry;
  assert.equal(host.state().data[0].title, "published");
  assert.equal(host.state().error, "");
});

test("permission revocation and explicit invalidation still clear rendered content", async t => {
  const host = mount(t);
  await tick(); host.succeed([{ title: "published" }]); await tick();
  window.dispatchEvent(new Event("focus"));
  host.fail({ status: 403 }); await tick();
  assert.equal(host.state().data, null);
  assert.equal(host.state().error, "temporary failure");
  const retry = host.hook.reload(); host.succeed([{ title: "new" }]); await retry;
  host.invalidate();
  assert.equal(host.state().data, null);
  assert.equal(host.state().loading, true);
  await tick(); host.succeed([]); await tick();
  assert.deepEqual(host.state().data, []);
});
