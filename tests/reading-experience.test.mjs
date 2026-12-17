import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(path, bindings = {}) {
  const source = readFileSync(new URL("../app/" + path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } });
  const result = {};
  new Function("exports", "require", outputText)(result, key => bindings[key] ?? require(key));
  return result;
}

const headings = load("lib/markdownHeadings.ts");
const { Markdown, ReaderCode } = load("components/Markdown.tsx", {
  "@/app/lib/api": { resolveMarkdownUrl: url => url },
  "@/app/lib/catalog": load("lib/catalog.ts"),
  "@/app/home/HomeCover": { MissingCover: () => null },
  "@/app/lib/markdownHeadings": headings,
  "@/app/lib/markdownMathPlugins": load("lib/markdownMathPlugins.ts", { "./markdownHeadings": headings }),
  "./ReadingDialog": { ReadingDialog: () => null },
});

test("reading formats preserve sanitized footnote links in both directions, tables, math and code", () => {
  const md = [
    "## 标准格式", "正文[^1]，再次引用[^1]。", "", "> [!TIP]", "> 提示内容", "",
    "| 模型 | 得分 |", "| --- | ---: |", "| A | 86 |", "", "- [x] 训练", "",
    "~~~python", "print(123)", "~~~", "", "$x^2$", "", "![示例](/demo.webp)", "",
    "[^1]: 我是注释", "", "<script>alert(1)</script>",
  ].join("\n");
  const html = renderToStaticMarkup(createElement(Markdown, { reading: true }, md));
  assert.match(html, /data-callout="tip"/);
  assert.match(html, /markdown-table-scroll/);
  assert.match(html, /type="checkbox"/);
  assert.match(html, /复制代码/);
  assert.match(html, /放大图片 示例/);
  assert.match(html, /class="katex"/);
  assert.doesNotMatch(html, /<script>/);
  const hrefs = [...html.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
  assert.equal(hrefs.length, 4);
  for (const id of hrefs) assert.ok(html.includes('id="' + id + '"'), id);
  assert.match(html, /查看注释 1/);
  assert.match(html, /注释<\/h2>/);
});

function renderWork({ readme = "作品说明", publicView = false, fields = {} } = {}) {
  const { WorkDetail } = load("works/WorkDetail.tsx", {
    "next/link": { __esModule: true, default: "a" },
    "@/app/components/Markdown": { Markdown, ReaderCode },
    "@/app/components/UserLink": { UserLinks: () => "成员" },
    "@/app/components/ui": { StatusPill: ({ children }) => children },
    "@/app/lib/api": { assetUrl: id => "/api/assets/" + id },
    "@/app/lib/time": load("lib/time.ts"),
    "./work-detail.css": {},
  });
  return renderToStaticMarkup(createElement(WorkDetail, { work: {
    view: publicView ? "public" : "review",
    team_name: "示例队", track_name: "实验赛道", problem_code: "A-01", team_members: [],
    competition: { name: "示例赛事", slug: "demo" }, track: { name: "实验赛道", slug: "t" },
    problem: { title: "模型训练", slug: "task", code: "A-01" },
    version: { created_at: "2026-12-05T01:53:00Z", fields, readme_md: readme },
    assets: [{ original_name: "report.pdf", size: 4096, id: "report" }],
  } }));
}

test("work details retain links and only show populated submission fields in the review view", () => {
  const empty = renderWork({ fields: { report: "  " } });
  assert.doesNotMatch(empty, /提交字段|没有补充字段/);
  assert.match(empty, /href="\/competitions\/demo\/tracks\/t\/problems\/task"/);
  assert.match(empty, /href="\/api\/assets\/report"/);
  assert.match(empty, /href="#work-attachments"/);
  assert.match(empty, /id="work-attachments"/);
  assert.match(empty, /正式提交/);
  const fields = { repository: "https://example.org/repo" };
  assert.match(renderWork({ fields }), /代码仓库.*href="https:\/\/example.org\/repo"/s);
  const publicPage = renderWork({ publicView: true, fields });
  assert.match(publicPage, /赛后展示/);
  assert.doesNotMatch(publicPage, /提交字段|example.org/);
});

test("work README preserves table scrolling, command line breaks and Markdown prose", () => {
  const commands = "python -u prepare.py\npython3 train.py --epochs 30";
  const readme = ["## 说明", "", "| 文件 | 用途 |", "| --- | --- |", "| `train.py` | 训练 |",
    "", commands, "", "使用 **Python** 运行 train.py。", "", "~~~js", "const value = 1", "~~~"].join("\n");
  const html = renderWork({ readme });
  assert.match(html, /markdown-table-scroll/);
  assert.ok(html.includes('<code class="language-shell work-command">' + commands + '</code>'));
  assert.match(html, /复制代码/);
  assert.match(html, /<p>使用 <strong>Python<\/strong> 运行 train.py。<\/p>/);
  assert.match(html, /language-js/);
  assert.doesNotMatch(renderToStaticMarkup(createElement(Markdown, null, commands)), /work-command/);
});

test("notes remain anchored after unrelated edits and do not jump to ambiguous or removed text", () => {
  const { parseReadingNotes, locateQuote } = load("lib/readingNotes.ts");
  const note = { id: "note-1", start: 2, quote: "模型", text: "回去看一下实验设置" };
  assert.deepEqual(parseReadingNotes(JSON.stringify([note])), [note]);
  assert.deepEqual(parseReadingNotes(null), []);
  assert.throws(() => parseReadingNotes('[{"quote":"旧记录"}]'));
  assert.equal(locateQuote("原始模型与模型", note), 2);
  assert.equal(locateQuote("改动后的模型", note), 4);
  assert.equal(locateQuote("新模型与旧模型", note), -1);
  assert.equal(locateQuote("已经删去", note), -1);
});

test("the arena replay list links to its match and preserves both scores, rating changes and total steps", () => {
  const { MatchList } = load("arena/components/MatchList.tsx", {
    "next/link": { __esModule: true, default: "a" },
    "../types": load("arena/types.ts"),
  });
  const html = renderToStaticMarkup(createElement(MatchList, { matches: [{
    id: "round-a", game_slug: "gomoku", mode: "pve", p1_name: "甲", p2_name: "乙",
    p1_score: 1, p2_score: 0, total_steps: 29, p1_tag: "rule", p2_tag: "search",
    p1_rating_before: 1560, p1_rating_after: 1569, p2_rating_before: 1500, p2_rating_after: 1491,
    termination_reason: "黑方胜",
  }] }));
  assert.match(html, /href="\/arena\/matches\/round-a"/);
  for (const label of ["五子棋大师赛", "1 : 0", "甲", "乙", "+9", "-9", "黑方胜", "29 步"]) assert.ok(html.includes(label));
  assert.match(renderToStaticMarkup(createElement(MatchList, { matches: [] })), /role="status"/);
});

function renderHomepage(event, count = 9) {
  const articles = Array.from({ length: count }, (_, i) => ({ id: String(i), kind: "blog", slug: "a-" + i, title: "文章" + i }));
  if (articles.length) articles[0].title = "科研主题周 第13期 | 虚实迁移开源与国产算力：Real2SimHub、Loop Behind";
  const { HomeSections } = load("home/HomeSections.tsx", {
    "@/app/lib/markdownDisplay": load("lib/markdownDisplay.ts"),
    "next/link": { __esModule: true, default: "a" },
    "@/app/lib/catalog": load("lib/catalog.ts"),
    "@/app/lib/time": { beijingDateTimeLocal: () => "" },
    "@/app/lib/useApiResource": { useApiResource: path => ({
      data: path === "/content" ? articles : path === "/competitions/" + event.slug ? event : [event],
    }) },
    "@/app/components/RevealSection": { RevealSection: "section" },
    "@/app/components/TrackVideo": load("components/TrackVideo.tsx", {
      "@/app/lib/trackVideoPlayback": load("lib/trackVideoPlayback.ts"),
    }),
    "./HomeCover": { HomeCover: ({src}) => typeof src === "string" ? src : null, ArticleCover: () => createElement("span", null, "封面") },
  });
  return renderToStaticMarkup(createElement(HomeSections));
}

test("homepage groups the pinned heading with one lead and keeps the next four articles in order", () => {
  const event = { id: "c", slug: "c", config: {}, name: "赛事", tracks: [] };
  const html = renderHomepage(event);
  const [lead, rest] = html.split('class="lab-news-stream"');
  assert.match(lead, /lab-news-focus.*最新动态.*href="\/news\/a-0"/);
  assert.match(lead, /虚实迁移开源与国产算力<\/h3><p>Real2SimHub、Loop Behind<\/p>/);
  assert.deepEqual(rest.split('class="lab-headlines"')[0].match(/href="\/news\/a-\d"/g),
    [1, 2, 3, 4].map(index => `href="/news/a-${index}"`));
  for (const count of [0, 1, 2]) {
    const small = renderHomepage(event, count);
    assert.doesNotMatch(small, /lab-news-focus|lab-news-stream/);
    assert.equal(small.match(/最新动态<\/h2>/g)?.length, 1);
  }
});

test("homepage shows a lead and four more illustrated items, and expands up to three tracks", () => {
  const event = { id: "c", slug: "c", config: {}, name: "赛事", tracks: [] };
  for (const count of [1, 2, 3, 4]) {
    event.tracks = Array.from({ length: count }, (_, i) => ({
      id: String(i), slug: "track-" + i, name: "赛道" + i, problems: [{ id: String(i), slug: "q-" + i, title: "题目" + i }],
    }));
    const html = renderHomepage(event);
    assert.equal(html.match(/封面/g)?.length, 5);
    assert.equal(html.match(/class="lab-problem"/g)?.length, count > 3 ? 1 : count);
    assert.equal(html.includes('aria-label="选择赛道"'), count > 3);
    assert.equal(html.match(/href="\/problems"/g)?.length, 1);
  }
});

test("homepage track demos use the original muted loops with separate controls and respect custom images", () => {
  const slugs = ["wujie-human-activity-recognition", "wujie-open-world-agent", "wujie-robot-arm-agent"];
  const event = { id: "c", slug: "wujie-cup-2026", config: {}, name: "无界杯", tracks: slugs.map((slug, i) => ({
    id: String(i), slug: "track-" + i, name: "赛道" + i, problems: [{ id: String(i), slug, title: "题目" + i }],
  })) };
  const html = renderHomepage(event);
  const videos = html.match(/<video [^>]*>/g);
  assert.equal(videos.length, 3);
  for (const [i, key] of ["deep-learning", "world-exploration", "embodied-agent"].entries()) {
    for (const attr of ['src="/visuals/videos/' + key + '.mp4"', 'poster="/visuals/videos/' + key + '-poster.jpg"',
      'muted=""', 'loop=""', 'playsinline=""', 'preload="none"']) assert.ok(videos[i].toLowerCase().includes(attr), attr);
    assert.ok(html.includes('aria-label="播放赛道' + i + '演示视频"'));
    assert.ok(html.includes('/problems/' + slugs[i] + '"'));
  }
  assert.doesNotMatch(html, /<a\b[^>]*>[^<]*<button/);
  event.tracks[0].problems[0].cover_url = "/my-demo.gif";
  event.tracks[1].problems[0].statement_md = "![截图](/screenshot.png)";
  const custom = renderHomepage(event);
  assert.equal(custom.match(/<video /g).length, 1);
  assert.ok(custom.includes("/my-demo.gif") && custom.includes("/screenshot.png"));
});

test("member credits link each public article author once, excluding internal and unpublished names", () => {
  const { articleAuthors } = load("lib/siteCredits.ts");
  const item = { kind: "blog", status: "published", author: "青叶", slug: "first" };
  assert.deepEqual(articleAuthors([
    item, { ...item, slug: "older", author: " 青叶 " }, { ...item, author: "平台管理员" },
    { ...item, author: null }, { ...item, author: "sample@example.invalid" },
    { ...item, author: "甲", status: "draft" }, { ...item, author: "乙", kind: "work" },
    { ...item, author: "丙", kind: "event", slug: "event" },
  ]), [{ name: "青叶", slug: "first" }, { name: "丙", slug: "event" }]);
});

test("article figures select mobile and desktop previews without requesting both or changing external URLs", () => {
  const url = "/api/markdown-assets/d7211006-8ac5-4e9e-92ac-8d51b702a794";
  const other = url.replace("d721", "a111");
  const text = ["![图一](" + url + ")", "![图二](" + other + ")", "![外链](https://example.org" + url + ")",
    "![签名](" + url + "?key=test)"].join("\n\n");
  const html = renderToStaticMarkup(createElement(Markdown, { reading: true, leadImage: url }, text));
  const images = [...html.matchAll(/<img [^>]*>/g)].map(m => m[0]);
  assert.equal(images.length, 4);
  assert.equal((html.match(/<picture>/g) ?? []).length, 2);
  const sources = [...html.matchAll(/<source [^>]*>/g)].map(m => m[0]);
  const hints = [...html.matchAll(/<link rel="preload" as="image" [^>]*>/g)].map(m => m[0]);
  assert.equal(hints.length, 3);
  assert.match(sources[0], /preview=thumb 512w, .*preview=card 800w/);
  assert.match(images[0], /preview=card 800w, .*preview=reader 1080w, .*preview=article 1440w/);
  assert.match(sources[1], /preview=reader 1080w/);
  assert.doesNotMatch(sources[1], /preview=article/);
  const mediaQueries = ["(max-width: 600px)", "(width &gt; 600px) and (max-resolution: 1.5dppx)",
    "(width &gt; 600px) and (resolution &gt; 1.5dppx)"];
  for (const [index, source] of [sources[0], sources[1], images[0]].entries()) {
    const media = mediaQueries[index];
    if (index < 2) assert.ok(source.includes('media="' + media + '"'));
    const hint = hints.find(tag => tag.includes('media="' + media + '"'));
    assert.match(hint, /fetchPriority="high"/i);
    assert.equal(hint.match(/imageSrcSet="([^"]+)"/i)[1], source.match(/srcSet="([^"]+)"/i)[1]);
    assert.equal(hint.match(/imageSizes="([^"]+)"/i)[1], source.match(/sizes="([^"]+)"/i)[1]);
  }
  assert.ok(images[0].includes('src="' + url + '?preview=article"'));
  assert.match(images[0], /loading="eager"/);
  assert.match(images[0], /fetchPriority="high"/i);
  assert.match(images[1], /loading="lazy"/);
  assert.ok(images[2].includes('src="https://example.org' + url + '"'));
  assert.ok(images[3].includes('src="' + url + '?key=test"'));
  assert.doesNotMatch(renderToStaticMarkup(createElement(Markdown, {}, text)), /\?preview=/);
});

test("only an opening picture without a separate cover gets the high priority hints", () => {
  const image = "![封面](/api/markdown-assets/d7211006-8ac5-4e9e-92ac-8d51b702a794)";
  const render = (text, hasCover = false) => renderToStaticMarkup(createElement(Markdown, { reading: true, hasCover }, text));
  assert.match(render(image), /<link rel="preload" as="image"/);
  for (const html of [render(image, true), render("正文\n\n" + image), render("![外链](https://example.org/test.png)", true)]) {
    assert.doesNotMatch(html, /rel="preload"/);
    assert.match(html, /loading="lazy"/);
  }
});
