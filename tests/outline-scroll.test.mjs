import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../app/lib/outlineScroll.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { chapterView, keepOutlineEntryVisible, outlineLabel } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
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

test("desktop outline separates a series chapter's topic and explanation", () => {
  assert.deepEqual(outlineLabel("二、Loop Behind：循环语言模型的额外循环，收益到底在哪？", 2),
    { number: "02", title: "Loop Behind", detail: "循环语言模型的额外循环，收益到底在哪？" });
  assert.deepEqual(outlineLabel("一、社员成果 | DrawScore：像工程师读图纸一样评测 CAD", 1),
    { number: "01", title: "社员成果", detail: "DrawScore：像工程师读图纸一样评测 CAD" });
});

test("outline labels retain technical titles and wording that is not a matching chapter number", () => {
  for (const line of ["1.2 安装与验证", "2026. 比赛规则", "https://example.org/a:b", "五、结论", "相关链接", "A|B"]) {
    assert.equal(outlineLabel(line, 4).title, line);
  }
  assert.equal(outlineLabel("1. WSL2 与 Docker 安装与使用", 1).title, "WSL2 与 Docker 安装与使用");
  assert.equal(outlineLabel("第十一章", 11).number, "11");
});

test("chapter mode tracks the correct parent without dropping ungrouped subsections", () => {
  const items = [3, 2, 3, 3, 2, 3].map((level, index) => ({ id: String(index), level }));
  const { chapters, current } = chapterView(items, "3");
  assert.deepEqual(chapters.map(item => item.id), ["0", "1", "4"]);
  assert.equal(current, "1");
  assert.equal(chapterView(items, "5").current, "4");
  assert.equal(chapterView(items, "0").current, "0");
  assert.equal(chapterView(items, "4").current, "4");
  assert.equal(items.length, 6);
});
