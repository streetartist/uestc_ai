import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../app/lib/outlineScroll.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { keepOutlineEntryVisible } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
function list(overrides = {}) {
  return { clientHeight: 300, clientTop: 0, scrollHeight: 1200, scrollTop: 200, getBoundingClientRect: () => ({ top: 100 }), ...overrides };
}
const entry = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom }) });

test("reading through a long outline reveals the current entry in either direction", () => {
  const down = list(); keepOutlineEntryVisible(down, entry(380, 425));
  assert.equal(down.scrollTop, 237);
  const up = list(); keepOutlineEntryVisible(up, entry(70, 105));
  assert.equal(up.scrollTop, 158);
});
test("visible entries do not disturb the user's position in the outline", () => {
  const container = list(); keepOutlineEntryVisible(container, entry(140, 180));
  assert.equal(container.scrollTop, 200);
});
test("hidden mobile sidebar is untouched and list boundaries are respected", () => {
  const hidden = list({ clientHeight: 0 }); keepOutlineEntryVisible(hidden, entry(0, 40));
  assert.equal(hidden.scrollTop, 200);
  const start = list({ scrollTop: 0 }); keepOutlineEntryVisible(start, entry(0, 40));
  assert.equal(start.scrollTop, 0);
  const end = list({ scrollTop: 890 }); keepOutlineEntryVisible(end, entry(400, 440));
  assert.equal(end.scrollTop, 900);
});
