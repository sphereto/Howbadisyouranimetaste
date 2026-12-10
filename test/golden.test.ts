import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crunch } from "../src/lib/stats";
import { VOCAB } from "../src/lib/vocab";
import { buildRoast, LEGACY, scanFlags, stuckOn } from "../src/lib/engine";
import { CASES, SEEDS } from "./helpers/legacy-inputs";

/* test/fixtures/legacy-golden.json was written by the v1.1.0 engine, before the engine was split into modules.
   In legacy mode the modular engine must reproduce it character for character. Do not regenerate it to make this pass:
   a change here means the original wording or ordering moved, which should be a deliberate decision. */
const golden = JSON.parse(readFileSync(new URL("./fixtures/legacy-golden.json", import.meta.url), "utf8"));

for (const c of CASES) {
  test(`legacy mode is byte-identical to v1.1.0: ${c.name}`, () => {
    const D = crunch(c.rows), base = { D, meta: c.meta, answers: c.answers, v: VOCAB[c.kind], kind: c.kind };
    for (const seed of SEEDS) assert.deepEqual(buildRoast({ ...base, seed }, LEGACY), golden[c.name].roasts[seed], `seed ${seed}`);
    assert.deepEqual(scanFlags({ ...base, answers: {}, seed: 0 }), golden[c.name].flags);
    assert.equal(stuckOn(D)?.t ?? null, golden[c.name].stuck);
  });
}
