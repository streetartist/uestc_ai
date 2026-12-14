import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";

const source = await readFile(new URL("../app/lib/markdownHeadings.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { rehypeHeadingIds, rehypeLeadFigure } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const render = markdown => renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSanitize, rehypeHeadingIds] }, markdown));
const ids = html => [...html.matchAll(/<h[1-6] id="([^"]+)"/g)].map(match => match[1]);

test("formatted, linked and code headings retain their complete visible text in anchors", () => {
  assert.deepEqual(ids(render("## **训练** 与 [评测](https://example.com)\n\n### 使用 `model-A`\n\n## ![模型结构](chart.png)")), ["训练-与-评测", "使用-model-a", "模型结构"]);
});

test("duplicate heading IDs are unique, including suffix collisions, and reset per document", () => {
  const markdown = "## Summary\n\n## Summary\n\n## Summary-2\n\n### Summary";
  assert.deepEqual(ids(render(markdown)), ["summary", "summary-2", "summary-2-2", "summary-3"]);
  assert.deepEqual(ids(render("## Summary")), ["summary"]);
});

test("real Markdown parsing excludes fenced headings and supports setext headings", () => {
  assert.deepEqual(ids(render("```md\n## Not a heading\n```\n\nVisible section\n---\n\n~~~md\n## Also code\n~~~\n\n## Real section")), ["visible-section", "real-section"]);
});

test("heading IDs remain safe after sanitization and empty headings get usable anchors", () => {
  const html = render("## ***\n\n## ***\n\n<script>alert('x')</script>\n\n## 正常标题");
  assert.deepEqual(ids(html), ["section", "section-2", "正常标题"]);
  assert.doesNotMatch(html, /<script\b/i);
});

test("a series cover moves once, preserving linked images and later sections", () => {
  const series = markdown => renderToStaticMarkup(createElement(ReactMarkdown, {
    rehypePlugins: [rehypeSanitize, [rehypeLeadFigure, "/image"]],
  }, markdown));
  const html = series("Intro\n\n## Topic\n\n![caption](/image)\n\nEnd");
  assert.equal(html.match(/<img /g)?.length, 1);
  assert.ok(html.indexOf("<img ") < html.indexOf("Intro"));
  assert.match(html, /alt="caption"/);
  for (const markdown of ["Intro ![inline](/image)", "Intro\n\n[![link](/image)](/source)", "Intro\n\n## A\n\n## B\n\n![late](/image)"]) {
    const body = series(markdown);
    assert.ok(body.indexOf("Intro") < body.indexOf("<img "));
  }
});
