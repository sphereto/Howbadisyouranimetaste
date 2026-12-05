import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE } from "../src/lib/samples";
import { crunch } from "../src/lib/stats";
import { normalizeRoast, whyFrom } from "../src/lib/verdict";

const D = crunch(SAMPLE.map(r => [r[0], r[1], r[2], r[3], r[4] ?? 0, "m"] as never), true);
const good = { title: "x-y-z bad", body: ["one", "two"], grades: [{ name: "Finishing", grade: "F", reason: "r" }] };

test("accepts a valid roast and trims the title", () => {
  const r = normalizeRoast({ ...good, title: "a".repeat(80) }, D);
  assert.equal(r.source, "ai"); assert.equal(r.title.length, 50); assert.deepEqual(r.body, ["one", "two"]);
});
test("keeps only picks that are really in the plan pile", () => {
  const planned = D.planned.find(x => x.k)!.t;
  const r = normalizeRoast({ ...good, picks: [{ title: planned, reason: "x" }, { title: "Made Up Title", reason: "y" }] }, D);
  assert.deepEqual(r.picks?.map(p => p.title), [planned]);
});
test("rejects broken shapes", () => {
  for (const bad of [null, {}, { body: ["one"], grades: [] }, { body: ["a", "b"] }, "text"])
    assert.throws(() => normalizeRoast(bad, D), (e: { code: string }) => e.code === "invalid_json");
});
test("explains failures in plain words", () => {
  assert.equal(whyFrom({ code: "timeout", detail: "gemma timed out" }), "the models took too long. (gemma timed out)");
  assert.equal(whyFrom(undefined), "the ai did not answer.");
});
