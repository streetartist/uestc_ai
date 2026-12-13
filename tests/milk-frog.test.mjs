import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../app/lib/milkFrog.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const renderer = {};
const surface = { fillText() {}, measureText() { return { width: 7 }; }, drawImage() {} };
const mask = { getContext: () => surface };
vm.runInNewContext(outputText, { exports: renderer, document: { createElement: () => mask } });

function scene(time, calm, width = 960, height = 540) {
  const glyphs = [], images = [];
  const portrait = {};
  let x = 0, y = 0, scale = 1;
  renderer.drawPond({
    clearRect() {}, save() {}, restore() {}, beginPath() {}, ellipse() {}, clip() {},
    moveTo() {}, quadraticCurveTo() {}, stroke() {}, fillRect() {},
    scale(factor) { scale = factor; }, translate(dx, dy) { x = dx; y = dy; },
    drawImage(src, dx, dy, w, h) {
      assert.equal(src, portrait);
      images.push({ x: x + dx, y: y + dy, w: scale * w, h: scale * h });
    },
    fillText(char, dx, dy) { glyphs.push({ char, x: x + scale * dx, y: y + scale * dy, color: this.fillStyle }); },
  }, width, height, time, calm, portrait);
  return { glyphs, images };
}

test("the supplied 512px alpha portrait provides the full silhouette and the colour of the letters", async () => {
  const png = await readFile(new URL("../public/terminal/naiwa.png", import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [512, 512, 6]);
  const ink = [], photo = {};
  surface.fillText = row => ink.push(row);
  const layers = [];
  surface.drawImage = src => { assert.equal(src, photo); layers.push(surface.globalCompositeOperation); };
  assert.equal(renderer.makePortrait(photo, 1024, 560, 1.5), mask);
  assert.ok(ink.length > 50 && ink[0].length > 60);
  assert.equal(layers[0], "source-in");
});

test("tears start beneath the visible eye, clear the hands and land on the ripple", () => {
  const { tearPosition } = renderer;
  const start = tearPosition(0);
  assert.deepEqual([start.x, start.y], [222, 104]);
  for (let i = 1; i <= 100; i++) {
    const prior = tearPosition((i - 1) / 100), next = tearPosition(i / 100);
    assert.ok(next.x < prior.x && next.y > prior.y);
  }
  assert.equal(tearPosition(1).y, 512);
  assert.equal(tearPosition(1).x, 35);
  const tears = frame => frame.glyphs.filter(g => g.color === "#64dcff");
  const hearts = frame => frame.glyphs.filter(g => g.color === "#ff8195");
  const rainy = scene(0, 0), later = scene(.3, 0), calm = scene(.3, 1);
  assert.ok(tears(later).at(-1).y > tears(rainy).at(-1).y);
  assert.equal(hearts(rainy).length, 0);
  assert.equal(tears(calm).length, 0);
  assert.ok(hearts(calm).length > 0);
});

test("desktop and phone show one uncropped portrait at the original aspect ratio", () => {
  for (const [w,h] of [[960,540], [360,560], [780,275]]) {
    const { images } = scene(.25, 0, w, h);
    assert.equal(images.length, 1);
    const frame = images[0];
    assert.equal(frame.w, frame.h);
    assert.ok(frame.x >= 0 && frame.y >= 0 && frame.x + frame.w <= w && frame.y + frame.h <= h);
  }
});
