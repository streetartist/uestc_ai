import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

const source = stripTypeScriptTypes(readFileSync(new URL("../app/home/linkedPanels.ts", import.meta.url), "utf8"));
const { swipeStep } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

test("horizontal swipes advance one category, short drags spring back", () => {
  assert.equal(swipeStep(-92, 5, 340, 400), 1);
  assert.equal(swipeStep(220, 6, 520, 960), -1);
  assert.equal(swipeStep(-24, 0, 15, 500), 0);
  assert.equal(swipeStep(34, -1, 46, 960), -1);
  assert.equal(swipeStep(34, -1, 360, 960), 0);
});

test("vertical scrolling and diagonal gestures never select a different panel", () => {
  for (const dy of [-120, 120, 240]) {
    for (const dx of [0, -45, 90, 120]) assert.equal(swipeStep(dx, dy, 100, 390), 0);
  }
});

test("the shared layout scales geometry without shrinking font metrics", () => {
  const css = readFileSync(new URL("../app/layout-scale.css", import.meta.url), "utf8");
  assert.match(css, /--ui-scale:\s*\.75/);
  assert.match(css, /\.lab-header \.lab-bar\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*none;/);
  assert.doesNotMatch(css, /\b(?:font|font-size|line-height|zoom|transform)\s*:/);
});
