import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../app/home/usePageMotion.ts", import.meta.url), "utf8");
const script = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

// Recreate a React shell unmounting and the destination mounting without
// involving real router state, timers, account information or an API.
function fixture({ legacy = false, reduced = false } = {}) {
  const location = new URL("http://localhost/");
  const media = Object.assign(new EventTarget(), { matches: reduced });
  const navigation = Object.assign(new EventTarget(), { currentEntry: { index: 4 } });
  const document = Object.assign(new EventTarget(), { documentElement: { dataset: {} } });
  const timers = new Set();
  const window = Object.assign(new EventTarget(), {
    location, innerHeight: 900, navigation: legacy ? undefined : navigation, matchMedia: () => media,
    setTimeout: callback => { timers.add(callback); return callback; },
    clearTimeout: timer => timers.delete(timer),
  });
  class Anchor {
    closest() { return this; }
    hasAttribute(key) { return key === "download" && this.download; }
    classList = { contains: () => false };
  }
  const animations = [];
  const animate = (frames, options) => {
    const animation = { frames, options, cancel() { this.cancelled = true; } };
    animations.push(animation);
    return animation;
  };
  let cleanup, main;
  const exports = {};
  runInNewContext(script, {
    document, window, location, Element: Anchor, URL, exports,
    require: name => name === "react" ? {
      useRef: () => ({ current: main }),
      useLayoutEffect: run => { cleanup = run(); },
    } : { usePathname: () => location.pathname },
  });
  function mount(path, x = 20) {
    cleanup?.();
    location.pathname = path;
    const marker = { animate, getBoundingClientRect: () => ({ x, width: 32 }) };
    main = { animate, dataset: {}, parentElement: { querySelector: () => marker } };
    exports.usePageMotion();
    return main;
  }
  function click(path, attributes = {}, keys = {}) {
    const target = Object.assign(new Anchor(), { href: new URL(path, location).href }, attributes);
    // A minimal EventTarget cannot override target. Use a link for the document's
    // capture callback by temporarily emulating the browser's composed target.
    const event = Object.assign(new Event("click"), { button: 0 }, keys);
    Object.defineProperty(event, "target", { value: target });
    document.dispatchEvent(event);
  }
  function travel(path, index) {
    if (legacy) {
      location.pathname = path;
      window.dispatchEvent(new Event("popstate"));
    } else {
      navigation.dispatchEvent(Object.assign(new Event("navigate"), {
        navigationType: "traverse", destination: { url: new URL(path, location).href, index },
      }));
      navigation.currentEntry.index = index;
    }
    return mount(path);
  }
  mount("/");
  return { animations, mount, click, travel, timers, media, root: document.documentElement.dataset };
}

test("direct loads use CSS, client routes move only the main and active marker", () => {
  const { animations, click, mount, root, timers } = fixture();
  assert.equal(animations.length, 0);
  click("/news");
  assert.equal(root.routePending, "");
  const main = mount("/news", 120);
  assert.equal(main.dataset.clientRoute, "");
  assert.ok(animations[0].cancelled);
  assert.equal(animations[1].options.duration, 720);
  assert.equal(animations[1].frames[0].translate, "0 70px");
  assert.match(animations[2].frames[0].transform, /translateX\(-100px\)/);
  assert.equal(root.routePending, undefined);
  assert.equal(timers.size, 0);
  mount("/news/article", 120);
  assert.equal(animations.at(-1).frames[0].translate, "0 70px");
});

test("back and forward traverse in opposite directions even after a delayed pushState", () => {
  const { travel, animations } = fixture();
  const previous = travel("/news", 3);
  assert.equal(animations.at(-1).frames[0].translate, "0 -70px");
  assert.equal(previous.dataset.returning, "");
  animations.at(-1).onfinish();
  assert.equal(previous.dataset.returning, undefined);
  travel("/competitions", 4);
  assert.equal(animations.at(-1).frames[0].translate, "0 70px");
  const old = fixture({ legacy: true });
  old.travel("/works", 1);
  assert.equal(old.animations.at(-1).frames[0].translate, "0 -70px");
});

test("filters, hashes, modifier clicks, downloads and new tabs do not dim the page", () => {
  const { click, animations, timers } = fixture();
  for (const url of ["/?kind=work", "/#discover", "https://example.com/news"]) click(url);
  click("/news", { target: "_blank" });
  click("/file", { download: true });
  click("/works", {}, { ctrlKey: true });
  assert.equal(animations.length, 0);
  assert.equal(timers.size, 0);
});

test("rapid switching, cancelled navigation and reduced motion release pending effects", () => {
  const { click, mount, animations, root, timers, media } = fixture();
  click("/problems");
  click("/competitions");
  assert.ok(animations[0].cancelled);
  assert.equal(timers.size, 1);
  for (const expire of timers) expire();
  assert.equal(root.routePending, undefined);
  assert.ok(animations[1].cancelled);
  click("/dashboard");
  media.matches = true;
  media.dispatchEvent(new Event("change"));
  assert.equal(timers.size, 0);
  assert.equal(root.routePending, undefined);
  assert.ok(animations[2].cancelled);
  mount("/login");
  click("/news");
  mount("/news");
  assert.equal(animations.length, 3);
});
