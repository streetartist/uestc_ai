import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function loadModule(file) {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
}
const { chapterView, keepOutlineEntryVisible, outlineLabel } = await loadModule("../app/lib/outlineScroll.ts");
const { readingStops, readingStopAt, nextReadingTick, readingMarkKeys } = await loadModule("../app/lib/readingRail.ts");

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

test("reading ticks target actual text and figures, using the nearest heading for previews", () => {
  const block = (tagName, textContent, caption) => ({
    tagName, textContent, querySelector: selector => caption && selector.includes("figcaption") ? { textContent: caption } : null,
  });
  const blocks = [block("P", "开场"), block("P", " "), block("H2", "一、成果"), block("P", "第一段\n 文字"),
    block("FIGURE", "展开图片", "图 1：评测"), block("H3", "小结"), block("PRE", "x".repeat(200))];
  const stops = readingStops({ querySelectorAll: () => blocks });
  assert.deepEqual(stops.map(stop => stop.element), blocks.filter((_, index) => index !== 1));
  assert.deepEqual(stops.map(stop => stop.title), ["开篇", "一、成果", "一、成果", "一、成果", "小结", "小结"]);
  assert.deepEqual(stops.filter(stop => stop.heading).map(stop => stop.excerpt), ["第一段 文字", "x".repeat(180)]);
  assert.equal(stops[3].excerpt, "图 1：评测");
});

test("bookmarks distinguish repeated blocks and follow text after earlier insertions", () => {
  const heading = { heading: true, title: "开篇", excerpt: "正文" };
  const paragraph = { ...heading, heading: false };
  const marks = readingMarkKeys([heading, paragraph, paragraph]);
  assert.equal(new Set(marks).size, 3);
  assert.deepEqual(readingMarkKeys([{ ...paragraph, excerpt: "插图" }, heading, paragraph, paragraph]).slice(1), marks);
  assert.equal(readingMarkKeys([{ ...heading, excerpt: "新摘要" }])[0], marks[0]);
  assert.notEqual(readingMarkKeys([{ ...paragraph, title: "第二章" }])[0], marks[1]);
});

test("ticks follow the reading line as images resize and readers scroll in either direction", () => {
  let offset = 0;
  const stops = [40, 100, 180].map(top => ({
    element: { getBoundingClientRect: () => ({ top: top + offset }) },
  }));
  assert.equal(readingStopAt([], 0), -1);
  assert.equal(readingStopAt(stops, 10), 0);
  assert.equal(readingStopAt(stops, 100), 1);
  assert.equal(readingStopAt(stops, 320), 2);
  offset = 50;
  assert.equal(readingStopAt(stops, 100), 0);
});

test("a fast scrollbar drag visits each intervening tick, including after a reversal", () => {
  let position = 0;
  const seen = new Set();
  for (const target of [27, 0]) {
    seen.clear();
    seen.add(position);
    for (let frame = 0; position !== target && frame < 120; frame++) {
      const next = nextReadingTick(position, target, frame % 2 ? 8 : 45);
      assert.ok(Math.abs(next - position) <= 1.00001);
      assert.ok(Math.abs(target - next) < Math.abs(target - position));
      position = next;
      seen.add(Math.round(position));
    }
    assert.equal(position, target);
    assert.equal(seen.size, 28);
  }
  const halfway = nextReadingTick(10, 24, 16);
  assert.ok(nextReadingTick(halfway, 3, 16) < halfway);
  assert.equal(nextReadingTick(3, 3, 8), 3);
});

test("dense reading rails keep the first and last blocks, chapters and subsections in article order", () => {
  const blocks = Array.from({ length: 318 }, (_, i) => ({
    tagName: i % 24 === 1 ? "H2" : i % 6 === 1 ? "H3" : "P",
    textContent: "Block " + i,
    querySelector: () => null,
  }));
  const ticks = readingStops({ querySelectorAll: () => blocks }).map(stop => stop.element);
  assert.equal(ticks.length, 56);
  assert.equal(ticks[0], blocks[0]);
  assert.equal(ticks.at(-1), blocks.at(-1));
  assert.deepEqual(ticks.filter(block => block.tagName !== "P"), blocks.filter(block => block.tagName !== "P"));
  assert.deepEqual(ticks, blocks.filter(block => ticks.includes(block)));
});
