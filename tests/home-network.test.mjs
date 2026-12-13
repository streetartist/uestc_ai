import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../app/home/network.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const network = {};
vm.runInNewContext(compiled.outputText, { exports: network });

test("the mascot's four-layer network computes XOR for all eight inputs", () => {
  for (let bits = 0; bits < 8; bits++) {
    const layers = network.forward(bits);
    const [inputs, first, second, [output]] = layers;
    assert.deepEqual(Array.from(layers, layer => layer.length), [3, 4, 4, 1]);
    assert.equal(inputs.join(""), bits.toString(2).padStart(3, "0"));
    const expected = inputs.reduce((a, b) => a ^ b, 0);
    assert.equal(first.reduce((a, b) => a + b, 0), 6);
    assert.equal(second.reduce((a, b) => a + b, 0), expected ? 5 : 3);
    assert.equal(output, expected);
    assert.ok(layers.every(layer => layer.every(n => Number.isFinite(n) && n >= 0)));
  }
});

test("automatic playback visits each input once and changes one bit at a time", () => {
  const start = network.examples[0];
  let bits = start;
  const seen = new Set();
  for (let step = 0; step < 8; step++) {
    seen.add(bits);
    const next = network.nextExample(bits);
    assert.ok([1, 2, 4].includes(bits ^ next));
    bits = next;
  }
  assert.equal(seen.size, 8);
  assert.equal(bits, start);
});
