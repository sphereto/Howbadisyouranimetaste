import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE, SAMPLE_ANIME } from "../src/lib/samples";
import { crunch } from "../src/lib/stats";
import type { Row } from "../src/types";

const tag = (rows: Row[], ty: "m" | "a"): Row[] => rows.map(r => [r[0], r[1], r[2], r[3], r[4] ?? 0, ty]);

test("manga sample numbers", () => {
  const D = crunch(tag(SAMPLE, "m"), true);
  assert.equal(D.total, 19);
  assert.equal(D.done.length + D.reading.length + D.hold.length + D.dropped.length + D.planned.length, D.total);
  assert.equal(D.rate, 13);            // 2 finished of 16 started
  assert.equal(D.quick, 4);            // dropped by chapter 3
  assert.equal(D.dropAvg, 3);
  assert.deepEqual(D.close.map(x => x.t), ["Solo Leveling", "Tokyo Ghoul"]);
  assert.deepEqual(D.unmarked.map(x => x.t), ["Mirai Nikki"]);
  assert.deepEqual(D.tropes.map(x => x.k), ["isekai", "overpowered", "kicked out"]);
});

test("anime sample numbers", () => {
  const D = crunch(tag(SAMPLE_ANIME, "a"), true);
  assert.equal(D.total, 19);
  assert.equal(D.done.length, 4);
  assert.equal(D.rate, 27);
  assert.deepEqual(D.close.map(x => x.t), ["Jujutsu Kaisen", "Dandadan"]);
});

test("combined list keeps the type of every entry", () => {
  const D = crunch([...tag(SAMPLE, "m"), ...tag(SAMPLE_ANIME, "a")], false);
  assert.equal(D.total, 38);
  assert.equal(D.all.filter(x => x.ty === "a").length, 19);
});

test("handles an empty list without dividing by zero", () => {
  const D = crunch([], false);
  assert.equal(D.total, 0); assert.equal(D.rate, 0); assert.equal(D.dropAvg, 0); assert.equal(D.longest, null);
});

test("unknown titles are counted but never marked as named", () => {
  const D = crunch([["Some Obscure Title Nobody Lists", "D", 1, 10, 0, "a"]], false);
  assert.equal(D.total, 1); assert.equal(D.named.length, 0); assert.equal(D.all[0].k, undefined);
});
