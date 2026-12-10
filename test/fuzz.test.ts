import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRoast, delta, duel } from "../src/lib/engine";
import { crunch } from "../src/lib/stats";
import { VOCAB } from "../src/lib/vocab";
import { SAMPLE, SAMPLE_ANIME } from "../src/lib/samples";
import { lcg, iso, soft } from "./helpers/builders";
import { richMeta } from "./helpers/legacy-inputs";
import type { Extra, Kind, Row, Status } from "../src/types";

/* Known titles keep their hyphens (One Punch-Man): a quirk of the original title handling, which the golden test pins. Everything else is plain.
   Throw randomized lists (sizes from 0 to 140, with and without ids, dates, tags and MyAnimeList data) at the whole engine.
   Nothing may throw, and every house-style rule must hold on everything it writes. */
const SWAP = /\{[^{}|]*\|[^{}|]*\}/g, STATUS: Status[] = ["R", "C", "H", "D", "P"];
const NAMES: Record<Kind, string[]> = { anime: SAMPLE_ANIME.map(r => r[0]), manga: SAMPLE.map(r => r[0]) };

function randomList(seed: number, kind: Kind): Row[] {
  const rnd = lcg(seed), n = Math.floor(rnd() * rnd() * 140), ids = rnd() < 0.8, dates = rnd() < 0.5, out: Row[] = [];
  for (let i = 0; i < n; i++) {
    const st = STATUS[Math.floor(rnd() * 5)], total = rnd() < 0.15 ? 0 : 1 + Math.floor(rnd() * (rnd() < 0.2 ? 500 : 30));
    const read = st === "C" ? total : st === "P" ? 0 : Math.floor(rnd() * (total + 3));
    const x: Extra = {};
    if (dates && rnd() < 0.7) { x.s = iso(Math.floor(rnd() * 1500)); if (st === "C" && rnd() < 0.7) x.f = iso(Math.floor(rnd() * 1500) + 10); }
    if (rnd() < 0.2) x.tg = 1 + Math.floor(rnd() * 4); if (rnd() < 0.1) x.cm = 40; if (rnd() < 0.1) x.n = 1; if (rnd() < 0.1) x.pr = "high"; if (kind === "anime" && rnd() < 0.2) x.mt = "movie";
    const title = rnd() < 0.5 ? NAMES[kind][Math.floor(rnd() * NAMES[kind].length)] : `Random Show ${i}`;
    out.push([title, st, read, total, 0, kind === "anime" ? "a" : "m", ids ? 7000 + i : 0, rnd() < 0.5 ? 1 + Math.floor(rnd() * 10) : 0, ...(Object.keys(x).length ? [x] : [])] as unknown as Row);
  }
  return out;
}

test("fuzz: 400 random lists never break the engine or the house style", () => {
  let withProfile = 0, withPlan = 0, withFates = 0;
  for (let s = 1; s <= 400; s++) {
    const kind: Kind = s % 2 ? "anime" : "manga", rows = randomList(s, kind), meta = s % 3 ? richMeta(rows, s) : {}, D = crunch(rows);
    const r = buildRoast({ D, meta, answers: {}, v: VOCAB[kind], kind, seed: s, now: Date.UTC(2025, 5, 1) });
    assert.equal(r.body.length, 2);
    for (const p of r.body) { assert.match(soft(p), /^[a-z0-9 .\n-]+$/, p); assert.ok((p.match(SWAP) ?? []).length <= 2, p); assert.ok(soft(p).split(/\s+/).length <= 110, p); }
    assert.match(r.title, /^[a-z-]+ bad$/); assert.ok(r.title.length <= 50, r.title);
    assert.doesNotMatch(soft(r.body.join(" ")), /romance|ecchi|hentai|harem|kiss|marry|sex/i);
    if (kind === "manga") assert.doesNotMatch(soft(r.body.join(" ")), /\b(watch|watching|rewatch\w*|episodes?)\b/, "anime wording leaked into a manga roast");
    if (r.profile) { withProfile++; assert.match(r.profile.name + r.profile.line + r.profile.traits.map(t => t.note).join(" "), /^[a-z0-9 ]+$/); assert.ok(r.profile.traits.every(t => Number.isFinite(t.value) && t.value >= 0 && t.value <= 100)); }
    if (r.plan) { withPlan++; assert.ok(r.plan.queue.length >= 1 && r.plan.queue.length <= 6 && r.plan.cut.length <= 4); assert.match(r.plan.line, /^[a-z0-9 ]+$/); assert.ok(r.plan.queue.every(q => q.minutes >= 0 && Number.isFinite(q.minutes) && q.reason.length <= 80)); }
    if (r.fates) { withFates++; assert.ok(r.fates.every(f => f.dropP >= 4 && f.dropP <= 97 && f.at >= 1 && /^[a-z0-9 .]+$/.test(f.why))); }
    assert.deepEqual(r, buildRoast({ D, meta, answers: {}, v: VOCAB[kind], kind, seed: s, now: Date.UTC(2025, 5, 1) }), "deterministic");
    if (s % 5 === 0) {
      const other = crunch(randomList(s + 1000, kind));
      for (const v of [duel({ a: D, b: other, meta, kind, v: VOCAB[kind], seed: s }), delta({ a: D, b: other, meta, kind, v: VOCAB[kind], seed: s })]) {
        assert.equal(v.body.length, 2); for (const p of v.body) assert.match(soft(p), /^[a-z0-9 .\n-]+$/, p);
        assert.equal(v.board.length, 5);
        if (kind === "manga") assert.doesNotMatch(soft(v.body.join(" ")), /\b(watch|watching|episodes?)\b/, "anime wording leaked into a manga comparison");
      }
    }
  }
  assert.ok(withProfile > 100 && withPlan > 50 && withFates > 20, `coverage: profile ${withProfile}, plan ${withPlan}, fates ${withFates}`);
});
