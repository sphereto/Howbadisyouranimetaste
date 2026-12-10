import { test } from "node:test";
import assert from "node:assert/strict";
import { DETECTORS } from "../src/lib/engine";
import { buildRoast } from "../src/lib/engine";
import { crunch } from "../src/lib/stats";
import { VOCAB } from "../src/lib/vocab";
import { buildFates } from "../src/lib/engine/oracle";
import { buildPlan } from "../src/lib/engine/plan";
import { buildProfile } from "../src/lib/engine/profile";
import { ctxOf, iso, mkRow, safe, soft } from "./helpers/builders";
import type { MetaMap } from "../src/lib/meta";
import type { Row } from "../src/types";

const run = (id: string, c: ReturnType<typeof ctxOf>) => { const d = DETECTORS.find(x => x.id === id)!; const o = d.run(c); return o ? [o].flat() : []; };

/** 4 short finished, 4 long dropped: a clean "finishes short, drops long" list. */
function lengthList(): { rows: Row[]; meta: MetaMap } {
  const rows: Row[] = [], meta: MetaMap = {};
  for (let i = 0; i < 4; i++) { rows.push(mkRow(i, "C", 12, 12)); meta[9000 + i] = safe({ len: 12, mean: 7.5 }); }
  for (let i = 4; i < 8; i++) { rows.push(mkRow(i, "D", 2, 200)); meta[9000 + i] = safe({ len: 200, mean: 7.5 }); }
  return { rows, meta };
}

test("cross-tab: finishing short and dropping long is called out with both rates", () => {
  const { rows, meta } = lengthList(), [f] = run("length-gap", ctxOf(rows, meta));
  assert.ok(f, "should fire");
  assert.match(soft(f.text), /100 percent.*0 percent|0 percent.*100 percent/);
  assert.equal(f.label, "length-allergic");
});

test("cross-tab: silent without enough history on both sides", () => {
  const { rows, meta } = lengthList();
  assert.equal(run("length-gap", ctxOf(rows.slice(0, 6), meta)).length, 0, "only 2 resolved long ones left");
});

test("cross-tab: works from the export alone, because the lengths come from the totals", () => {
  const { rows } = lengthList();
  assert.equal(run("length-gap", ctxOf(rows, {})).length, 1);
});

test("SAFETY: genre findings use an allow list, so adult genres never get named", () => {
  const rows: Row[] = [], meta: MetaMap = {};
  for (let i = 0; i < 4; i++) { rows.push(mkRow(i, "C", 12, 12)); meta[9000 + i] = safe({ genres: ["Ecchi", "Action"] }); }
  for (let i = 4; i < 8; i++) { rows.push(mkRow(i, "D", 1, 12)); meta[9000 + i] = safe({ genres: ["Romance", "Comedy"] }); }
  const c = ctxOf(rows, meta);
  assert.deepEqual(c.ins.genres.map(g => g.key).sort(), ["Action", "Comedy"]);
  const text = run("genre-gap", c).map(f => soft(f.text)).join(" ");
  assert.match(text, /action/); assert.match(text, /comedy/);
  assert.doesNotMatch(text + JSON.stringify(c.ins.genres), /ecchi|romance/i);
});

test("temporal: stale in-progress titles, weekend binges and lying priorities are caught", () => {
  const rows: Row[] = [
    ...[0, 1, 2].map(i => mkRow(i, "R", 5, 24, { s: iso(i) })),                          // started in early 2021, never finished
    ...[3, 4, 5].map(i => mkRow(i, "C", 24, 24, { s: iso(700 + i), f: iso(701 + i) })),  // started and finished within a day
    ...[6, 7, 8].map(i => mkRow(i, "P", 0, 12, { pr: "high" })),
  ];
  const c = ctxOf(rows, {}, "anime", 1, Date.UTC(2024, 0, 1));
  assert.match(soft(run("graveyard", c)[0].text), /^3 things marked watching were started over two years ago/);
  assert.match(soft(run("binge", c)[0].text), /^you finished 3 long ones in three days/);
  assert.match(soft(run("priority-lying", c)[0].text), /^3 titles are marked high priority/);
});

test("temporal: nothing fires when the export has no dates, tags or comments", () => {
  const rows = Array.from({ length: 12 }, (_, i) => mkRow(i, (["C", "D", "R", "P"] as const)[i % 4], i, 24));
  for (const id of ["graveyard", "binge", "slow-finish", "slow-quit", "phase", "rewatch", "tag-theatre", "quit-commentary", "priority-lying"]) assert.equal(run(id, ctxOf(rows)).length, 0, id);
});

test("temporal: dated findings are deterministic when `now` is given and fall back to the newest date when not", () => {
  const rows = [0, 1, 2].map(i => mkRow(i, "R", 5, 24, { s: iso(i) }));
  assert.equal(run("graveyard", ctxOf(rows)).length, 0, "newest date is the reference, so nothing is two years old");
  assert.equal(run("graveyard", ctxOf(rows, {}, "anime", 1, Date.UTC(2024, 0, 1))).length, 1);
});

test("profile: the archetype follows the list, and comes with traits and a runner-up", () => {
  const sampler: Row[] = [...Array.from({ length: 10 }, (_, i) => mkRow(i, "D", 1, 12)), ...Array.from({ length: 2 }, (_, i) => mkRow(20 + i, "C", 12, 12))];
  const p = buildProfile(ctxOf(sampler))!;
  assert.equal(p.id, "tourist"); assert.match(p.name, /first episode tourist/);
  assert.ok(p.traits.length >= 4 && p.traits.every(t => t.value >= 0 && t.value <= 100 && /^[a-z ]+$/.test(t.note)));
  const hoard: Row[] = Array.from({ length: 30 }, (_, i) => mkRow(i, "P", 0, 12));
  assert.equal(buildProfile(ctxOf(hoard))!.id, "landlord");
  const complete: Row[] = Array.from({ length: 14 }, (_, i) => mkRow(i, "C", 12, 12));
  assert.equal(buildProfile(ctxOf(complete))!.id, "boxchecker");
  assert.equal(buildProfile(ctxOf(complete.slice(0, 3))), undefined, "too small a list gets no profile");
});

test("plan: cheapest wins first, only nameable titles, harsh reasons stay short", () => {
  const rows: Row[] = [mkRow(0, "R", 12, 12), mkRow(1, "R", 22, 24), mkRow(2, "R", 15, 24), mkRow(3, "P", 0, 12), mkRow(4, "P", 0, 400), mkRow(5, "H", 1, 24), mkRow(6, "P", 0, 12)];
  const meta: MetaMap = { 9000: safe(), 9001: safe(), 9002: safe(), 9003: safe({ mean: 8.1, len: 12 }), 9004: safe({ mean: 6.1, len: 400 }), 9005: safe({ mean: 7 }), 9006: safe({ mean: 9, len: 12, nsfw: "black" }) };
  const plan = buildPlan(ctxOf(rows, meta))!;
  assert.deepEqual(plan.queue.map(s => s.action), ["mark done", "finish", "resume", "start"]);
  assert.equal(plan.queue[0].minutes, 1); assert.equal(plan.queue[1].left, 2); assert.equal(plan.queue[1].minutes, 48);
  assert.ok(!plan.queue.some(s => s.title === "Test Title 6") && !plan.cut.some(s => s.title === "Test Title 6"), "unsafe titles never appear");
  assert.ok(plan.cut.some(s => s.title === "Test Title 4"), "a 6.1 with 400 episodes gets cut");
  assert.ok([...plan.queue, ...plan.cut].every(s => s.reason.length <= 80));
  assert.equal(plan.minutes, plan.queue.reduce((n, s) => n + s.minutes, 0));
  assert.equal(buildPlan(ctxOf([mkRow(0, "C", 12, 12)])), undefined);
});

test("oracle: predicts from your own history, and stays quiet without any", () => {
  const { rows, meta } = lengthList();
  rows.push(mkRow(20, "P", 0, 200), mkRow(21, "P", 0, 12)); meta[9020] = safe({ len: 200, mean: 7 }); meta[9021] = safe({ len: 12, mean: 7 });
  const fates = buildFates(ctxOf(rows, meta))!;
  const doomed = fates.find(f => f.kind === "doomed")!, lucky = fates.find(f => f.kind === "lucky")!;
  assert.equal(doomed.title, "Test Title 20"); assert.ok(doomed.dropP >= 80, `${doomed.dropP}`);
  assert.equal(lucky.title, "Test Title 21"); assert.ok(lucky.dropP <= 30, `${lucky.dropP}`);
  assert.ok(fates.every(f => f.why.length <= 80 && /^[a-z0-9 .]+$/.test(f.why)));
  assert.equal(buildFates(ctxOf([...rows.slice(0, 3), mkRow(20, "P", 0, 12)], meta)), undefined, "not enough history");
});

test("interview: the two answers that used to be thrown away now come back, but only for known titles", () => {
  const D = crunch([mkRow(0, "C", 12, 12), mkRow(1, "D", 1, 12), mkRow(2, "D", 1, 12), mkRow(3, "D", 1, 12), mkRow(4, "D", 1, 12)]);
  const base = { D, meta: {}, v: VOCAB.anime, kind: "anime" as const };
  const said = (answers: object) => Array.from({ length: 12 }, (_, s) => soft(buildRoast({ ...base, answers, seed: s + 1 }).body.join(" "))).join(" ");
  assert.match(said({ stopped: { title: "Death Note", reply: "I forgot" } }), /you forgot death note existed/);
  assert.match(said({ really: { title: "Death Note", reply: "I mostly watched the clips" } }), /the clips carried death note/);
  assert.doesNotMatch(said({ stopped: { title: "Some Unlisted Thing", reply: "I forgot" } }), /unlisted/);
  assert.doesNotMatch(said({ stopped: { title: "Death Note", reply: "not a real reply" } }), /death note/);
});

test("oracle: the explanation always points the same way as the prediction, and no call is a certainty", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const rows: Row[] = [], meta: MetaMap = {};
    for (let i = 0; i < 40; i++) {
      const st = (["C", "D", "D", "P", "R"] as const)[(i * 7 + seed) % 5], len = [12, 26, 220, 50, 13][i % 5];
      rows.push(mkRow(i, st, st === "C" ? len : st === "P" ? 0 : 1 + (i % 4), len)); meta[9000 + i] = safe({ len, mean: 5.5 + (i * 3 % 30) / 10, year: 1999 + (i * 5) % 26, pop: 1 + (i * 97) % 6000, genres: [["Action", "Comedy", "Drama"][i % 3]] });
    }
    for (const f of buildFates(ctxOf(rows, meta, "anime", seed)) ?? []) {
      assert.ok(f.dropP <= 95 && f.dropP >= 4, `${f.dropP}`);
      if (f.kind === "doomed") assert.doesNotMatch(f.why, /^you finish/, f.why);
      else assert.doesNotMatch(f.why, /^you drop \d+ percent of (?!everything)/, f.why);
    }
  }
});
