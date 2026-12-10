import { test } from "node:test";
import assert from "node:assert/strict";
import { crunch } from "../src/lib/stats";
import { loadMeta, pickIds } from "../src/lib/meta";
import type { Row } from "../src/types";

const rows: Row[] = [
  ["Bleach", "D", 4, 366, 0, "a", 269, 7], ["Naruto", "D", 40, 220, 0, "a", 20, 0], ["Death Note", "C", 37, 37, 0, "a", 1535, 10],
  ["Frieren", "R", 14, 28, 0, "a", 52991, 0], ["Cowboy Bebop", "P", 0, 26, 0, "a", 1, 0], ["No Id Show", "D", 1, 12, 0, "a", 0, 0],
];

test("picks ids by relevance, skips entries without an id, and respects the limit", () => {
  const D = crunch(rows);
  const ids = pickIds(D);
  assert.deepEqual(ids.slice(0, 2), [20, 269]);   // longest-watched drop first
  assert.ok(!ids.includes(0) && new Set(ids).size === ids.length);
  assert.equal(pickIds(D, 3).length, 3);
});

test("loads metadata in batches and merges the results", async () => {
  const calls: string[] = [];
  const fetchFn = (async (u: string) => { calls.push(u); const ids = new URL(u, "http://x").searchParams.get("ids")!.split(","); return { ok: true, json: async () => ({ items: Object.fromEntries(ids.map(i => [i, { mean: 8, genres: ["Action"] }])) }) }; }) as unknown as typeof fetch;
  const m = await loadMeta("anime", [1, 2, 3, 4, 5], { fetchFn, batch: 2 });
  assert.equal(calls.length, 3); assert.deepEqual(Object.keys(m).sort(), ["1", "2", "3", "4", "5"]);
});

test("fails soft: network errors and bad responses give an empty result, never a throw", async () => {
  assert.deepEqual(await loadMeta("anime", [1], { fetchFn: (async () => { throw new Error("down"); }) as unknown as typeof fetch }), {});
  assert.deepEqual(await loadMeta("anime", [1], { fetchFn: (async () => ({ ok: false })) as unknown as typeof fetch }), {});
});

test("the lookup sample is stratified: finished and in-progress titles are not crowded out by drops", () => {
  const big: Row[] = [];
  for (let i = 0; i < 60; i++) big.push([`D${i}`, "D", 1 + (i % 5), 12, 0, "a", 100 + i, 0]);
  for (let i = 0; i < 60; i++) big.push([`C${i}`, "C", 12, 12, 0, "a", 200 + i, 0]);          // finished, unscored
  for (let i = 0; i < 40; i++) big.push([`P${i}`, "P", 0, 12, 0, "a", 300 + i, 0]);
  const D = crunch(big), ids = pickIds(D), by = (lo: number, hi: number) => ids.filter(i => i >= lo && i < hi).length;
  assert.equal(ids.length, 100); assert.equal(new Set(ids).size, 100);
  assert.ok(by(200, 300) >= 20, `finished titles in the sample: ${by(200, 300)}`);       // the old sampler would have included none of them
  assert.ok(by(300, 400) >= 15 && by(100, 200) >= 20);
});

test("a caller that gives up early still keeps the batches that arrived", async () => {
  const into: Record<number, import("../src/lib/meta").Meta> = {};
  const fetchFn = (async (u: string) => {
    const ids = new URL(u, "http://x").searchParams.get("ids")!.split(",");
    if (ids[0] === "3") await new Promise(r => setTimeout(r, 200));
    return { ok: true, json: async () => ({ items: Object.fromEntries(ids.map(i => [i, { mean: 8, genres: [] }])) }) };
  }) as unknown as typeof fetch;
  const p = loadMeta("anime", [1, 2, 3, 4], { fetchFn, batch: 2, into });
  await new Promise(r => setTimeout(r, 50));
  assert.deepEqual(Object.keys(into).sort(), ["1", "2"]);                                  // the slow batch is still in flight
  await p; assert.equal(Object.keys(into).length, 4);
});
