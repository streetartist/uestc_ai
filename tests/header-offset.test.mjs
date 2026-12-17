import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../app/lib/headerOffset.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
function mount(width = 1426) {
  const values = new Map(), events = new Map(), frames = new Map(), observed = [];
  let notify, disconnected = false, frame = 0;
  const desktop = { height: 88, getBoundingClientRect() { return { height: this.height }; } };
  const mobile = { height: 58, getBoundingClientRect() { return { height: this.height }; } };
  const shell = { querySelector: s => s === ".app-sidebar" ? desktop : mobile, style: {
    getPropertyValue: p => values.get(p) ?? "", setProperty: (p, v) => values.set(p, v), removeProperty: p => values.delete(p),
  } };
  const window = { innerWidth: width, addEventListener: (k, fn) => events.set(k, fn), removeEventListener: k => events.delete(k),
    requestAnimationFrame: fn => { frames.set(++frame, fn); return frame; }, cancelAnimationFrame: id => frames.delete(id) };
  const record = { exports: {} };
  vm.runInNewContext(compiled, { exports: record.exports, window, ResizeObserver: class {
    constructor(fn) { notify = fn; } observe(header) { observed.push(header); } disconnect() { disconnected = true; }
  } });
  const cleanup = record.exports.bindHeaderOffset(shell);
  const flush = () => { const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn()); };
  return { values, events, frames, desktop, mobile, window, cleanup, flush, observed, notify: () => notify(), get disconnected() { return disconnected; } };
}
test("sticky offset follows the real header when navigation wraps", () => {
  const state = mount();
  assert.equal(state.values.get("--sticky-header-height"), "88px");
  state.desktop.height = 132.5; state.notify(); state.notify();
  assert.equal(state.frames.size, 1); state.flush();
  assert.equal(state.values.get("--sticky-header-height"), "133px");
  state.cleanup();
});
test("mobile uses the topbar rather than the offscreen full-height navigation", () => {
  const state = mount(426); state.desktop.height = 1162; state.notify(); state.flush();
  assert.equal(state.values.get("--sticky-header-height"), "58px");
  state.window.innerWidth = 1426; state.desktop.height = 88; state.events.get("resize")(); state.flush();
  assert.equal(state.values.get("--sticky-header-height"), "88px"); state.cleanup();
});
test("route cleanup removes resize observers, pending work and the inline offset", () => {
  const state = mount(); state.notify(); state.cleanup();
  assert.equal(state.frames.size, 0); assert.equal(state.events.size, 0);
  assert.equal(state.disconnected, true); assert.equal(state.values.size, 0);
  state.notify(); assert.equal(state.frames.size, 0);
});
