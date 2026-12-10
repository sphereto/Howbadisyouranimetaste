import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE, SAMPLE_ANIME } from "../src/lib/samples";
import { crunch } from "../src/lib/stats";
import type { Row } from "../src/types";

const tag = (rows: Row[], ty: "m" | "a"): Row[] => rows.map(r => [r[0], r[1], r[2], r[3], r[4] ?? 0, ty]);

test("manga sample numbers", () => {
  const D = crunch(tag(SAMPLE, "m"));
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
  const D = crunch(tag(SAMPLE_ANIME, "a"));
  assert.equal(D.total, 19);
  assert.equal(D.done.length, 4);
  assert.equal(D.rate, 27);
  assert.deepEqual(D.close.map(x => x.t), ["Jujutsu Kaisen", "Dandadan"]);
});

test("handles an empty list without dividing by zero", () => {
  const D = crunch([]);
  assert.equal(D.total, 0); assert.equal(D.rate, 0); assert.equal(D.dropAvg, 0); assert.equal(D.longest, null);
});

test("unknown titles are counted but never marked as named", () => {
  const D = crunch([["Some Obscure Title Nobody Lists", "D", 1, 10, 0, "a"]]);
  assert.equal(D.total, 1); assert.equal(D.named.length, 0); assert.equal(D.all[0].k, undefined);
});

test("keeps MAL ids and the user's scores on every entry", () => {
  const D = crunch([["X", "C", 5, 5, 0, "a", 1234, 9]]);
  assert.equal(D.all[0].id, 1234); assert.equal(D.all[0].score, 9);
});

test("dates become day numbers, junk dates are ignored, and the newest date is exposed", async () => {
  const { dayNum } = await import("../src/lib/stats");
  assert.equal(dayNum("1990-01-02")! - dayNum("1990-01-01")!, 1); assert.equal(dayNum("1970-01-02"), undefined); assert.equal(dayNum("0000-00-00"), undefined); assert.equal(dayNum("2021-13-01"), undefined); assert.equal(dayNum(undefined), undefined);
  const D = crunch([["A", "C", 1, 1, 0, "a", 1, 0, { s: "2021-01-01", f: "2021-01-05", tg: 2, n: 1 }], ["B", "P", 0, 1]]);
  assert.equal(D.all[0].finish! - D.all[0].start!, 4); assert.equal(D.all[0].tags, 2); assert.equal(D.all[0].times, 1);
  assert.equal(D.dated, 1); assert.equal(D.latest, D.all[0].finish); assert.equal(crunch([["B", "P", 0, 1]]).latest, undefined);
});
