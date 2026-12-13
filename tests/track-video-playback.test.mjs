import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

const source = await readFile(new URL("../app/lib/trackVideoPlayback.ts", import.meta.url), "utf8");
const { bindTrackVideoPlayback } = await import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`);

function setup({ reduced = false, reject = false, deferred = false } = {}) {
  let intersection, disconnected = false;
  const visibility = new Set(), preferences = new Set();
  const preference = { matches: reduced, addEventListener: (_, fn) => preferences.add(fn), removeEventListener: (_, fn) => preferences.delete(fn) };
  class Observer {
    constructor(callback) { intersection = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  }
  globalThis.IntersectionObserver = Observer;
  globalThis.window = { matchMedia: () => preference, IntersectionObserver: Observer };
  globalThis.document = { hidden: false, addEventListener: (_, fn) => visibility.add(fn), removeEventListener: (_, fn) => visibility.delete(fn) };
  const events = new Map();
  const pending = [];
  let finish;
  const video = { paused: true, plays: 0,
    addEventListener(type, fn) { events.set(type, fn); },
    removeEventListener(type) { events.delete(type); },
    play() { this.plays++; if (reject) return Promise.reject(new Error("Autoplay denied"));
      if (deferred) return new Promise(resolve => { finish = () => { this.paused = false; resolve(); }; });
      this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; } };
  const controller = bindTrackVideoPlayback(video, value => pending.push(value));
  return { video, controller, pending,
    finish() { finish(); },
    event(type) { events.get(type)?.(); },
    visible(...ratios) { intersection(ratios.map(ratio => ({ isIntersecting: ratio > 0, intersectionRatio: ratio }))); },
    hidden(value) { document.hidden = value; for (const fn of visibility) fn(); },
    reduced(value) { preference.matches = value; for (const fn of preferences) fn(); },
    clean() { assert.equal(disconnected, true); assert.equal(visibility.size + preferences.size + events.size, 0); },
  };
}

test("only visible videos play; manual pause survives scrolling and tab visibility changes", () => {
  const h = setup();
  assert.equal(h.video.plays, 0);
  h.visible(.1); assert.equal(h.video.plays, 0);
  h.visible(.5); assert.equal(h.video.paused, false);
  h.controller.toggle(); assert.equal(h.video.paused, true);
  h.visible(0); h.visible(1); h.hidden(true); h.hidden(false);
  assert.equal(h.video.plays, 1);
  h.controller.toggle(); assert.equal(h.video.paused, false);
  h.hidden(true); assert.equal(h.video.paused, true);
  h.hidden(false); assert.equal(h.video.paused, false);
  h.visible(0); assert.equal(h.video.paused, true);
  h.controller.dispose(); h.clean();
  const plays = h.video.plays;
  h.controller.toggle(); assert.equal(h.video.plays, plays);
});

test("rapid viewport changes use the final visibility without restarting a manual pause", () => {
  const h = setup();
  h.visible(0, .1, .8);
  assert.equal(h.video.paused, false);
  h.visible(.8, .15, 0);
  assert.equal(h.video.paused, true);
  h.visible(0, .9);
  h.controller.toggle();
  h.visible(0, 1);
  assert.equal(h.video.paused, true);
  h.controller.dispose(); h.clean();
});

test("reduced motion requires explicit play and changing the preference stops autoplay", () => {
  const h = setup({ reduced: true });
  h.visible(1); assert.equal(h.video.plays, 0);
  h.controller.toggle(); assert.equal(h.video.paused, false);
  h.reduced(true); assert.equal(h.video.paused, true);
  h.reduced(false); assert.equal(h.video.paused, false);
  h.controller.dispose(); h.clean();
});

test("an autoplay rejection is handled and manual play remains usable", async () => {
  const h = setup({ reject: true });
  h.visible(1);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.video.paused, true);
  assert.equal(h.pending.at(-1), false);
  h.controller.toggle();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.video.plays, 2);
  h.controller.dispose(); h.clean();
});

test("a pending play can be cancelled before the first frame arrives", async () => {
  const h = setup({ deferred: true });
  h.visible(1);
  assert.equal(h.pending.at(-1), true);
  h.visible(.8);
  assert.equal(h.video.plays, 1);
  h.controller.toggle();
  assert.equal(h.pending.at(-1), false);
  h.finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.video.paused, true);
  h.visible(0); h.visible(1);
  assert.equal(h.video.plays, 1);
  h.controller.dispose(); h.clean();
});

test("buffering feedback follows media events and stops when the card leaves the viewport", async () => {
  const h = setup();
  h.visible(1);
  await new Promise(resolve => setImmediate(resolve));
  h.event("waiting"); assert.equal(h.pending.at(-1), true);
  h.event("playing"); assert.equal(h.pending.at(-1), false);
  h.event("waiting"); h.visible(0);
  assert.equal(h.pending.at(-1), false);
  h.event("waiting"); assert.equal(h.pending.at(-1), false);
  h.controller.dispose(); h.clean();
});
