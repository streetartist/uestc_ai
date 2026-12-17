import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import test from "node:test";

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", String(process.pid) + "-" + String(Date.now()));
  const { default: worker } = await import(workerUrl.href);
  const request = new Request(new URL(pathname, "http://localhost/"), { headers: { accept: "text/html" } });
  if (typeof worker === "function") {
    return worker(request);
  }
  return worker.fetch(
    request,
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the UESTC AI community homepage", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<title>.*UESTC AI.*<\/title>/i);
  assert.match(html, /2026/);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<h1[^>]*>UESTC AI<\/h1>/);
  assert.match(html, /<a\b[^>]*aria-current="page"[^>]*>首页<span class="lab-nav-indicator" aria-hidden="true"><\/span><\/a>/);
  assert.match(html, /电子科技大学 AI 社/);
  for (const path of ["competitions", "news", "works", "problems", "about", "leaderboard", "arena", "dashboard", "contribute"]) {
    assert.ok(html.includes('href="/' + path + '"'), path);
  }
  assert.match(html, /正在读取动态/);
  assert.match(html, /正在读取赛事/);
  assert.match(html, /id="discover"[\s\S]*最新动态[\s\S]*id="competitions"[\s\S]*本期赛事/);
  assert.doesNotMatch(html, /lab-platform-intro|从一次 API 调用开始|进入 API 平台/);
  const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0] ?? "";
  assert.match(footer, /aria-label="页脚导航"/);
  assert.match(footer, /共同塑造[\s\S]*AI 的未来/);
  assert.match(footer, /从科学发现到艺术创作/);
  for (const label of ["探索", "社区", "参与", "工具", "账户"]) {
    assert.ok(footer.includes("<h2>" + label + "</h2>"), label);
  }
  for (const href of ["/about/members", "/about/changelog", "/about/links", "https://api.uestcai.top", "https://wiki.uestcai.top", "/dashboard", "/login"]) {
    assert.ok(footer.includes('href="' + href + '"'), href);
  }
  assert.doesNotMatch(html, /class="(?:scroll-film|kinetic-type-backdrop|manifesto-card)/);
});

test("starter preview infrastructure is removed", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /_sites-preview|SkeletonPreview|codex-preview/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview|_sites-preview/);
  await assert.rejects(access(new URL("../app/_sites-preview", import.meta.url)));
});

test("homepage pairs the mascot with an interactive neural network and links past the hero", async () => {
  const html = await (await render()).text();
  assert.doesNotMatch(html, /class="lab-scenes"|aria-label="AI 概念可视化"/);
  assert.match(html, /href="#discover"/);
  const mascot = html.match(/<img\b[^>]*class="lab-mascot"[^>]*>/)?.[0] ?? "";
  assert.match(mascot, /src="\/ai-mascot\.webp"/);
  assert.match(mascot, /alt="电子科技大学 AI 社吉祥物"/);
  assert.match(mascot, /srcSet="\/ai-mascot-560\.webp 560w, \/ai-mascot-1024\.webp 1024w"/i);
  assert.match(mascot, /fetchPriority="high"/i);
  for (const width of [560, 1024]) {
    const file = await readFile(new URL("../public/ai-mascot-" + width + ".webp", import.meta.url));
    assert.equal(file.toString("ascii", 8, 12), "WEBP");
    assert.ok(file.length < 180_000);
  }
  await access(new URL("../public/ai-mascot.webp", import.meta.url));
  assert.match(html, /aria-label="全连接神经网络演示"/);
  assert.equal((html.match(/class="dnn-node dnn-input"/g) ?? []).length, 3);
  assert.equal((html.match(/class="dnn-node dnn-hidden"/g) ?? []).length, 8);
  assert.equal((html.match(/class="dnn-node dnn-output"/g) ?? []).length, 1);
  assert.match(html, /aria-label="三位异或"/);
  assert.match(html, /aria-label="暂停自动演示"/);
});

test("home, about and catalog no longer ship the retired scene assets", async () => {
  const models = [
    "folding-bridge", "clockwork-window", "portable-kiosk", "rainy-market", "station-chimes",
    "quiet-alley", "lantern-wayfinding", "shopfront-letters", "postcard-route", "midnight-library",
  ];
  for (const relative of [
    "home/prism", "home/fold", "home/light", "home/paper-city", ...models.map(slug => "home/paper-city/" + slug),
    "about/avenue", "about/studio", "about/workspace", "mascot/scenes/hourglass", "mascot/scenes/flight",
  ]) {
    await assert.rejects(access(new URL("../public/" + relative + ".webp", import.meta.url)), { code: "ENOENT" });
  }
});

test("about shares the homepage navigation and presents the club mission and ways to participate", async () => {
  const response = await render("/about");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>关于我们 \| UESTC AI 社<\/title>/);
  assert.match(html, /<a\b[^>]*aria-current="page"[^>]*>关于我们<span class="lab-nav-indicator" aria-hidden="true"><\/span><\/a>/);
  assert.doesNotMatch(html, /<a\b[^>]*aria-current="page"[^>]*>首页<span class="lab-nav-indicator" aria-hidden="true"><\/span><\/a>|class="app-sidebar"/);
  assert.match(html, /<footer\b[\s\S]*aria-label="页脚导航"/);
  const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? "";
  assert.match(main, /<h1>关于我们<\/h1>/);
  assert.match(main, /电子科技大学 AI 社[\s\S]*认知与创造的边界/);
  assert.match(main, /src="\/mascot\/thinking\.webp"/);
  assert.match(main, /社团探索方向[\s\S]*模型研究[\s\S]*应用开发[\s\S]*互动创作/);
  assert.doesNotMatch(main, /鸟鸣|提取旋律|sound-study|播放进度/);
  assert.doesNotMatch(main, /AI 生成插画|src="\/(about|home)\//);
  for (const href of ["/works", "/news", "/competitions", "/api-platform", "/contribute", "/about/links", "https://wiki.uestcai.top"]) {
    assert.ok(main.includes('href="' + href + '"'), href);
  }
});

async function renderAboutSection(pathname, title) {
  const response = await render(pathname);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes("<title>" + title + " | UESTC AI 社</title>"));
  assert.match(html, /<a\b[^>]*aria-current="location"[^>]*>关于我们<span class="lab-nav-indicator" aria-hidden="true"><\/span><\/a>/);
  assert.match(html, /<footer\b[\s\S]*aria-label="页脚导航"/);
  const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? "";
  assert.equal((main.match(/<h1\b/g) ?? []).length, 1);
  assert.ok(main.includes("<h1>" + title + "</h1>"));
  return main;
}

test("members identifies the website team, preserves credits and links to the changelog", async () => {
  const main = await renderAboutSection("/about/members", "认识成员");
  assert.match(main, /内容团队[\s\S]*专题编辑[\s\S]*朱柏帆[\s\S]*闻家贤[\s\S]*李在希[\s\S]*王浩宇/);
  for (const slug of ["research-week-2026-13", "club-topics-2026-03"]) {
    assert.ok(main.includes('href="/news/' + slug + '"'));
  }
  assert.doesNotMatch(main, /平台管理员/);
  assert.match(main, /网站制作团队[\s\S]*作者[\s\S]*UESTC 闻家贤[\s\S]*前端协助[\s\S]*Flash/);
  assert.match(main, /href="https:\/\/github\.com\/flash555588"/);
  assert.match(main, /href="\/about"/);
  assert.match(main, /href="\/about\/changelog"/);
  assert.equal((main.match(/href="\/preview\/mascot\?mood=/g) ?? []).length, 9);
  assert.match(main, /src="\/mascot\/love\.webp"/);
});

test("friend links are available before hydration with local artwork and safe external anchors", async () => {
  const main = await renderAboutSection("/about/links", "友情链接");
  assert.match(main, /src="\/mascot\/love-still\.webp"/);
  assert.doesNotMatch(main, /<(?:img|source)\b[^>]*src(?:set)?="https?:/i);
  assert.match(main, /aria-label="搜索友链"/);
  assert.match(main, /aria-pressed="true">全部<\/button>[\s\S]*校园社区[\s\S]*开源项目[\s\S]*社团站点/);
  const directory = main.match(/<section\b[^>]*aria-label="站点列表"[\s\S]*?<\/section>/)?.[0] ?? "";
  const links = directory.match(/<a\b[^>]*>/g) ?? [];
  assert.equal(links.length, 9);
  assert.equal((directory.match(/class="friend-mark" aria-hidden="true"/g) ?? []).length, links.length);
  assert.equal((directory.match(/<h2>[^<]+<\/h2><p>[^<]+<\/p>/g) ?? []).length, links.length);
  const urls = links.map(link => link.match(/href="([^"]+)"/)?.[1]);
  assert.equal(new Set(urls).size, links.length);
  for (const link of links) {
    assert.match(link, /href="https:\/\//);
    assert.match(link, /target="_blank"/);
    assert.match(link, /rel="noopener noreferrer"/);
  }
  assert.match(main, /交换友链[\s\S]*复制本站信息[\s\S]*github\.com\/streetartist\/uestc_ai\/issues\/new\?/);
});

test("changelog links to each feature even before the interactive preview loads", async () => {
  const main = await renderAboutSection("/about/changelog", "更新日志");
  assert.match(main, /poster-festival/);
  assert.match(main, /<span class="release-brand">UESTC AI<\/span>/);
  assert.doesNotMatch(main, /poster-notice/);
  assert.match(main, /<time datetime="2026-12-12"/i);
  for (const [href, title] of [
    ["/#competitions", "在首页浏览赛道和题目"],
    ["/preview/mascot#covers", "AI 娘提示封面状态"],
    ["/#footer", "首页页脚重新分组"],
  ]) {
    const link = main.match(/<a\b[^>]*>[\s\S]*?<\/a>/g)?.find(item => item.includes('href="' + href + '"'));
    assert.ok(link?.includes(title), href);
  }
});

test("changelog groups major and minor updates by day and keeps the earlier notes accessible", async () => {
  const main = await renderAboutSection("/about/changelog", "更新日志");
  const dates = Array.from(main.matchAll(/<time datetime="([\d-]+)"/gi), match => match[1]);
  assert.deepEqual(dates, [...new Set(dates)].sort().reverse());
  for (const date of ["2026-12-16", "2026-12-15", "2026-12-14", "2026-12-12", "2026-11-08", "2026-11-07", "2026-10-18", "2026-09-21"]) {
    assert.ok(dates.includes(date), date);
  }
  for (const month of new Set(dates.map(date => date.slice(0, 7)))) {
    assert.ok(main.includes('href="#month-' + month + '"') && main.includes('id="month-' + month + '"'), month);
  }
  const days = main.match(/<section class="release-day"[\s\S]*?<\/section>/g) ?? [];
  assert.equal(days.length, dates.length);
  days.forEach((day, index) => {
    const id = "release-" + dates[index];
    assert.ok(day.includes('aria-controls="' + id + '-changes"'));
    assert.ok(day.includes('id="' + id + '-changes"'));
    assert.ok(day.includes('id="' + id + '-headline"'));
    assert.match(day, /class="release-toggle"[^>]*aria-expanded="false"/);
  });
  const byDate = date => days.find(day => day.includes('datetime="' + date + '"') || day.includes('dateTime="' + date + '"')) ?? "";
  assert.equal(dates[0], "2026-12-17");
  assert.match(byDate("2026-12-17"), /给文章里的段落加书签[\s\S]*小圆点[\s\S]*当前浏览器[\s\S]*href="\/#discover"[\s\S]*小更新[\s\S]*配图/);
  assert.match(byDate("2026-12-16"), /新增友情链接[\s\S]*href="\/about\/links"/);
  assert.doesNotMatch(main, /本地预览|本地副本/);
  assert.match(byDate("2026-12-15"), /大更新[\s\S]*两张插图[\s\S]*小更新[\s\S]*省流量/);
  assert.match(byDate("2026-11-08"), /认识社区，也看见每一步变化。[\s\S]*公开成员与详情[\s\S]*让首页的每一次滚动，更自然。[\s\S]*会流动的 Q 版水印/);
  assert.match(byDate("2026-11-07"), /把下一场挑战，放到眼前。[\s\S]*斜向层叠的赛道卡片/);
  assert.doesNotMatch(main, /<img\b[^>]*src="https?:/i);
});

for (const [path, title, resource] of [
  ["/competitions", "比赛", "赛事"], ["/problems", "题库", "赛题"],
  ["/works", "作品", "作品"], ["/leaderboard", "榜单", "榜单"],
]) {
  test(path + " renders the public navigation, title and loading state", async () => {
    const response = await render(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes("<title>" + title + " | UESTC AI 社</title>"));
    assert.ok(html.includes("<h1>" + title + "</h1>"));
    assert.ok(html.includes("正在读取" + resource));
    assert.equal(html.match(/<a\b[^>]*aria-current="page"[^>]*>([^<]+)<span class="lab-nav-indicator"/)?.[1], title);
    assert.match(html, /aria-label="页脚导航"/);
    assert.doesNotMatch(html, /class="app-sidebar"/);
    if (path === "/problems") assert.match(html, /aria-label="搜索题目"/);
    if (path === "/competitions") assert.match(html, /组队与报名/);
    if (path === "/works") assert.match(html, /aria-label="搜索作品"[\s\S]*参赛作品[\s\S]*社区作品/);
    if (path === "/leaderboard") assert.match(html, /刷新[\s\S]*\/mascot\/waiting\.webp/);
  });
}

test("the mascot collection shows all 40 choices together, including the 32 original poses", async () => {
  const response = await render("/preview/mascot?mood=waiting");
  const html = await response.text();
  const collection = html.match(/<section class="emote-collection"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(html, /<h1>AI娘表情集<\/h1>/);
  assert.doesNotMatch(html, /emote-editions/);
  assert.match(collection, /<h2 aria-live="polite">请稍等<\/h2>/);
  assert.equal((collection.match(/aria-pressed=/g) ?? []).length, 40);
  assert.equal((collection.match(/aria-pressed="true"/g) ?? []).length, 1);
  assert.match(collection, /src="\/mascot\/extras\/ranking-still\.webp"/);
  assert.match(html, /id="covers"/);
  const names = new Set([...collection.matchAll(/src="\/mascot\/([a-z-]+)-still\.webp"/g)].map(match => match[1]));
  assert.equal(names.size, 32);
  for (const name of names) {
    const file = await readFile(new URL("../public/mascot/" + name + ".webp", import.meta.url));
    assert.ok(file.includes("ANIM"), name);
    const still = await readFile(new URL("../public/mascot/" + name + "-still.webp", import.meta.url));
    assert.ok(!still.includes("ANIM"), name);
  }
});

test("the mascot gallery links to both QQ packs and the WeChat pack from a shared sticker", async () => {
  const html = await (await render("/preview/mascot?extra=result")).text();
  const packs = html.match(/<nav[^>]*aria-label="添加表情包"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
  const links = [...packs.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)];
  assert.equal(links.length, 3);
  for (const [tag] of links) {
    assert.match(tag, /target="_blank"/);
    assert.match(tag, /rel="noopener noreferrer"/);
  }
  const [first, second, wechat] = links.map(([, href]) => new URL(href.replaceAll("&amp;", "&")));
  for (const [url, id] of [[first, "249463"], [second, "249459"]]) {
    assert.equal(url.origin, "https://gxh.vip.qq.com");
    const detail = new URL(url.searchParams.get("qrcode_url"));
    assert.equal(detail.origin + detail.pathname, "https://zb.vip.qq.com/hybrid/emoticonmall/detail");
    assert.equal(detail.searchParams.get("id"), id);
  }
  assert.equal(wechat.origin, "https://sticker.weixin.qq.com");
  assert.match(wechat.search, /&productid=aL2PCfwK\/89qO7sF6\/\+I\+.*VbYo2DCA=$/);
  assert.match(html, /href="\/mascot\/extras\/result\.webp" download/);
});

test("a club sticker link opens the same 40 choices with the requested animation selected", async () => {
  const html = await (await render("/preview/mascot?extra=ranking")).text();
  const collection = html.match(/<section class="emote-collection"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(collection, /<h2 aria-live="polite">等揭榜<\/h2>/);
  assert.match(collection, /href="\/mascot\/extras\/ranking\.webp" download/);
  assert.match(collection, /src="\/mascot\/waiting-still\.webp"/);
  assert.equal((collection.match(/aria-pressed=/g) ?? []).length, 40);
  assert.equal((collection.match(/aria-pressed="true"/g) ?? []).length, 1);
  const variants = new Set([...collection.matchAll(/src="\/mascot\/extras\/([a-z-]+)-still\.webp"/g)].map(match => match[1]));
  assert.equal(variants.size, 8);
  for (const variant of variants) {
    const base = "../public/mascot/extras/" + variant;
    const animation = await readFile(new URL(base + ".webp", import.meta.url));
    const still = await readFile(new URL(base + "-still.webp", import.meta.url));
    assert.equal(animation.toString("latin1").split("ANMF").length - 1, 12, variant);
    assert.ok(!still.includes("ANIM"), variant);
  }
});

test("login, registration and recovery keep separate URL entry points", async () => {
  for (const path of ["/login", "/login?mode=register", "/login?mode=reset"]) {
    const html = await (await render(path)).text();
    const form = html.match(/<form\b[\s\S]*?<\/form>/)?.[0] ?? "";
    const guide = html.match(/<dl\b[^>]*aria-label="注册说明"[^>]*>[\s\S]*?<\/dl>/)?.[0] ?? "";
    assert.match(form, /<button[^>]*>登录<\/button>[\s\S]*<button[^>]*>注册<\/button>/);
    if (path !== "/login?mode=register") assert.doesNotMatch(form, /姓名或昵称|注册邀请码/);
    if (path === "/login?mode=reset") {
      assert.equal(guide, "");
      assert.match(form, /新密码[\s\S]*确认密码[\s\S]*数字验证码[\s\S]*邮箱验证码[\s\S]*重置密码/);
    } else {
      assert.match(guide, /成电教育邮箱[\s\S]*免邀请码[\s\S]*@std\.uestc\.edu\.cn/);
      assert.match(guide, /其他邮箱[\s\S]*向社团管理员获取 12 位一次性邀请码/);
      if (path === "/login?mode=register") {
        assert.match(guide, /填写学号/);
        assert.match(form, /姓名或昵称[\s\S]*确认密码[\s\S]*数字验证码[\s\S]*邮箱验证码[\s\S]*创建账户/);
      } else {
        assert.match(form, /进入工作台[\s\S]*忘记密码/);
        assert.doesNotMatch(form, /确认密码|邮箱验证码/);
      }
    }
  }
});

test("all page routes use the shared animated shell or redirect to their original destination", async () => {
  const files = await readdir(new URL("../app", import.meta.url), { recursive: true });
  const pages = files.map(file => file.replaceAll("\\", "/")).filter(file => /(^|\/)page\.tsx$/.test(file));
  assert.ok(pages.length >= 43);
  const redirects = {
    "/api-platform": "https://api.uestcai.top",
    "/manage/autodl": "/admin/autodl",
    "/manage/reviews": "/review",
    "/manage/scores": "/review",
  };
  for (const page of pages) {
    const path = "/" + page.replace(/\/?page\.tsx$/, "").replace(/\[\w+\]/g, "sample");
    const response = await render(path);
    if (redirects[path]) {
      assert.equal(response.status, 307, path);
      assert.equal(new URL(response.headers.get("location"), "http://localhost/").href, new URL(redirects[path], "http://localhost/").href, path);
      continue;
    }
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.equal((html.match(/<header class="lab-header"/g) ?? []).length, 1, path);
    assert.equal((html.match(/<main id="main-content"/g) ?? []).length, 1, path);
    assert.match(html, /<div class="lab">[\s\S]*?<header class="lab-header"[\s\S]*?<\/header><main id="main-content"/, path);
    assert.equal((html.match(/<footer class="lab-footer"/g) ?? []).length, 1, path);
    assert.ok(!html.includes("app-sidebar"), path);
  }
});

test("the missing page keeps navigation and returns a real 404", async () => {
  const response = await render("/missing-page-for-navigation-test");
  assert.equal(response.status, 404);
  const html = await response.text();
  assert.match(html, /class="lab-header"/);
  assert.match(html, /<h1>找不到这个页面<\/h1>/);
  assert.match(html, /<a\b[^>]*href="\/"[^>]*>返回首页<\/a>/);
  assert.match(html, /class="lab-footer"/);
});

test("public detail pages keep actions available on mobile and use readable type", async () => {
  const shell = await readFile(new URL("../app/components/AppShell.tsx", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../app/public-detail.css", import.meta.url), "utf8");
  const paths = [
    "../app/news/[slug]/NewsArticle.tsx",
    "../app/works/[id]/page.tsx",
    "../app/competitions/[competitionSlug]/page.tsx",
    "../app/competitions/[competitionSlug]/tracks/[trackSlug]/page.tsx",
    "../app/competitions/[competitionSlug]/tracks/[trackSlug]/problems/[problemSlug]/page.tsx",
  ];
  for (const path of paths) {
    assert.match(await readFile(new URL(path, import.meta.url), "utf8"), /<AppShell variant="detail"/);
  }
  assert.match(shell, /className="page-title-actions"/);
  assert.match(layout, /import "\.\/public-detail\.css"/);
  assert.match(css, /\.public-detail-shell \.page-title-actions \{/);
  assert.match(css, /@media \(max-width: 820px\) \{[\s\S]*\.page-title-actions \{[^}]*flex-wrap: wrap;/);
  assert.doesNotMatch(css, /\.page-title-actions \{[^}]*display:\s*none/);
  assert.match(css, /\.public-detail-shell \.markdown-body p,[^{}]*\{[^}]*font-size: var\(--copy-lg\)/);
});

test("homepage film has no skip button or trailing scroll cue", async () => {
  const film = await readFile(new URL("../app/components/ScrollFilmIntro.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../app/components/scroll-film-intro.css", import.meta.url), "utf8");
  assert.doesNotMatch(film, /进入首页 \/ 跳过|继续下滑，进入社区|SCROLL TO EXPAND|scrollIntoView/);
  assert.doesNotMatch(film, /scroll-film__prelude-action|scroll-film__scroll-cue/);
  assert.doesNotMatch(css, /scroll-film__prelude-action|scroll-film__scroll-cue/);
});

test("homepage film resynchronizes its visual layers after navigation", async () => {
  const film = await readFile(new URL("../app/components/ScrollFilmIntro.tsx", import.meta.url), "utf8");
  assert.match(film, /useLayoutEffect\(\(\) => \{/);
  assert.match(film, /bounds\.top < headerHeight && bounds\.bottom > headerHeight/);
  assert.match(film, /window\.scrollTo\(\{ top: 0, behavior: "instant" \}\)/);
  assert.match(film, /addEventListener\("pageshow", restoreEntrance\)/);
  assert.match(film, /addEventListener\("popstate", restoreEntrance\)/);
});

test("appearance controls and theme initialization ship with the first HTML and CSS", async () => {
  const response = await render();
  const html = await response.text();
  const head = html.slice(0, html.indexOf("</head>"));
  assert.match(head, /<meta name="color-scheme" content="light dark"/);
  assert.match(head, /<script[^>]*>[^<]*uestc-ai-appearance[^<]*<\/script>/);
  const header = html.match(/<header class="lab-header"[\s\S]*?<\/header>/)?.[0] ?? "";
  assert.match(header, /aria-label="外观模式"/);
  assert.match(header, /type="radio"[^>]*aria-label="浅色模式"/);
  assert.match(header, /type="radio"[^>]*aria-label="跟随系统"/);
  assert.equal(html.match(/aria-label="外观模式"/g)?.length, 1);
  assert.match(html, /role="radiogroup" aria-label="外观模式"/);
  assert.match(html, /type="radio"[^>]*aria-label="深色模式"/);
  const css = (await Promise.all([...head.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map(async ([tag]) => {
    const href = tag.match(/\bhref="([^"]+)"/)?.[1];
    return readFile(new URL(`../dist/client${new URL(href, "http://localhost").pathname}`, import.meta.url), "utf8");
  }))).join("\n");
  assert.ok(css.includes(".theme-switch"));
  assert.match(css, /color-scheme:\s*light only/);
  assert.match(css, /color-scheme:\s*dark only/);
});

test("Node sends the public journal and lead picture in the first HTML without client scripts", {
  skip: process.env.DEPLOY_TARGET !== "node",
}, async t => {
  const cover = "/api/markdown-assets/d7211006-8ac5-4e9e-92ac-8d51b702a794";
  const item = { id: "article-id", slug: "test-story", title: "科研主题周 第13期 | 测试文章",
    kind: "blog", author: "社员", excerpt: "摘要", body_md: "![首图](" + cover + ")\n\n公开正文",
    cover_image_url: cover, status: "published", review_note: "internal-review-note" };
  const server = createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(req.url === "/api/content" ? [item] : item));
  });
  const before = process.env.UESTC_NEWS_ORIGIN;
  t.after(() => {
    if (before === undefined) delete process.env.UESTC_NEWS_ORIGIN;
    else process.env.UESTC_NEWS_ORIGIN = before;
    server.close();
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  process.env.UESTC_NEWS_ORIGIN = "http://127.0.0.1:" + server.address().port;
  const index = await (await render("/news")).text();
  const detail = await (await render("/news/test-story")).text();
  assert.ok(index.split("</main>")[0].includes(cover + "?preview=thumb"));
  assert.ok(!index.includes("公开正文"));
  const head = detail.split("</head>")[0];
  const firstHint = head.indexOf(cover + "?preview=reader 1080w");
  assert.ok(firstHint >= 0 && (head.indexOf('rel="modulepreload"') < 0 || firstHint < head.indexOf('rel="modulepreload"')));
  assert.ok(head.includes(cover + "?preview=thumb 512w"));
  assert.ok(detail.split("</main>")[0].includes(cover + "?preview=article"));
  assert.ok(detail.split("</main>")[0].includes("公开正文"));
  assert.ok(!index.includes("internal-review-note") && !detail.includes("internal-review-note"));
});
