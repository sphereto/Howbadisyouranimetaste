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
