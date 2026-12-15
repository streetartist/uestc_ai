import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
const source = await readFile(new URL("../app/lib/navigationPrefetch.ts", import.meta.url), "utf8");
const { getPrefetchResource: resource, allowsPrefetch, createPrefetchScheduler, preloadUpcomingImages } = await import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`);
const flush = () => new Promise(resolve => setImmediate(resolve));

test("only public browsing routes map to API prefetch targets", () => {
  assert.equal(resource("/competitions"), "/competitions");
  assert.equal(resource("/competitions/c/tracks/t"), "/competitions/c/tracks/t");
  assert.equal(resource("/competitions/c/tracks/t/problems/p"), "/problems/p");
  assert.equal(resource("/news/story#section"), "/content/story");
  assert.equal(resource("/news?kind=blog"), "/content");
  for (const path of ["/submit/p", "/works", "/works/id", "/dashboard", "/admin/users", "/api-platform", "/people/id", "//evil.example", "https://example.com/", "/news/%2fadmin", "/news/..", "/news/%zz", {pathname:"/news"}]) assert.equal(resource(path), null);
  assert.equal(allowsPrefetch({saveData:true,effectiveType:"4g"}), false);
  assert.equal(allowsPrefetch({effectiveType:"2g"}), false);
  assert.equal(allowsPrefetch(), true);
});

test("prefetch deduplicates requests and bounds active, queued, and repeated work", async () => {
  let now = 100_000, active = 0, maximum = 0, calls = 0;
  const schedule = createPrefetchScheduler(() => now);
  const finish = [];
  const job = () => { calls++; active++; maximum=Math.max(maximum,active); return new Promise(resolve=>finish.push(()=>{active--;resolve();})); };
  for (let index=0;index<20;index++) schedule("key-"+index, job);
  assert.equal(schedule("key-0", job), false);
  await flush();
  assert.equal(calls,2);
  while (finish.length) { finish.shift()(); await flush(); }
  assert.equal(calls,8);
  assert.equal(maximum,2);
  assert.equal(schedule("new",job),false);
  now+=30_000;
  assert.equal(schedule("new",job),true);
  await flush(); finish.shift()(); await flush();
});

test("failed prefetch does not retry in a loop or block subsequent navigation work", async () => {
  let now=100_000,calls=0;
  const schedule=createPrefetchScheduler(()=>now);
  assert.equal(schedule("article",async()=>{calls++;throw new Error("offline");}),true);
  await flush();
  assert.equal(schedule("article",async()=>{calls++;}),false);
  now+=30_000;
  assert.equal(schedule("article",async()=>{calls++;}),true);
  await flush();
  assert.equal(calls,2);
});

function figure(top) {
  return { isConnected: true, complete: false, loading: "lazy", dataset: {},
    getBoundingClientRect: () => ({ top, bottom: top + 200 }) };
}

test("a long article stays two images ahead even across long text gaps and jumps", () => {
  const lead = figure(50);
  const images = [500, 3000, 5600, 8300, 9500, 11700].map(figure);
  const eager = () => images.filter(image => image.loading === "eager");
  preloadUpcomingImages(images, 800, lead);
  assert.deepEqual(eager(), []);
  lead.complete = true;
  preloadUpcomingImages(images, 800, lead);
  assert.deepEqual(eager(), [images[1], images[2]]);
  assert.equal(images[1].dataset.readAhead, "");
  images[1].complete = images[2].complete = true;
  preloadUpcomingImages(images, 800, lead);
  assert.deepEqual(eager(), [images[1], images[2]]);
  preloadUpcomingImages(images, 3100, lead);
  assert.equal(images[3].loading, "eager");
  assert.equal(images[4].loading, "lazy");
  const jumped = [10, 200, 1200, 3500, 4400].map(figure);
  preloadUpcomingImages(jumped, 800, null);
  assert.deepEqual(jumped.map(img => img.loading), ["lazy", "lazy", "eager", "eager", "lazy"]);
});

test("image read-ahead respects data saving and does not block after leaving a slow lead", () => {
  const images = [1000, 2000, 3000, 4000].map(figure);
  images[0].isConnected = false;
  images[1].complete = true;
  for (const connection of [{ saveData: true }, { effectiveType: "2g" }]) {
    preloadUpcomingImages(images, 800, null, connection);
    assert.ok(images.every(img => img.loading === "lazy"));
  }
  preloadUpcomingImages(images, 800, figure(-500));
  assert.deepEqual(images.map(img => img.loading), ["lazy", "lazy", "eager", "lazy"]);
});
