import { test } from "node:test";
import assert from "node:assert/strict";
import { board, fatesList, gradesGrid, list, minutesText, planList, profileWords, traitList, words } from "../src/ui/views";
import { buildScenes } from "../src/ui/scenes";
import { VOCAB } from "../src/lib/vocab";
import type { Roast } from "../src/types";

const HOSTILE = `<img src=x onerror=alert(1)>"&`;

test("every builder escapes titles and reasons that came from the user's file", () => {
  const html = [
    list([[1, HOSTILE, HOSTILE, HOSTILE]]),
    planList({ queue: [{ title: HOSTILE, action: "finish", left: 2, minutes: 48, reason: HOSTILE }], cut: [{ title: HOSTILE, reason: HOSTILE }], minutes: 48, line: "x" }, VOCAB.anime),
    fatesList([{ title: HOSTILE, kind: "doomed", dropP: 90, at: 3, why: HOSTILE }]),
    traitList({ id: "x", name: HOSTILE, line: HOSTILE, traits: [{ name: HOSTILE, value: 50, note: HOSTILE }] }),
    profileWords({ id: "x", name: HOSTILE, line: HOSTILE, traits: [], runnerUp: HOSTILE }),
    board([{ k: HOSTILE, a: HOSTILE, b: HOSTILE, win: "a" }], [HOSTILE, HOSTILE]),
    gradesGrid([{ name: "x", grade: HOSTILE, reason: HOSTILE }]),
  ].join("");
  assert.doesNotMatch(html, /<img/);   // the text may survive, but only with its angle brackets escaped
  assert.match(html, /&lt;img/);
});

test("trait meters are clamped and the scoreboard highlights the better side", () => {
  const p = { id: "x", name: "n", line: "l", traits: [{ name: "a", value: 250, note: "n" }, { name: "b", value: -5, note: "n" }] };
  assert.match(traitList(p), /width:100%/); assert.match(traitList(p), /width:3%/);
  const b = board([{ k: "Finish rate", a: "60%", b: "0%", win: "a" }, { k: "Backlog", a: "3", b: "3", win: "tie" }], ["you", "them"]);
  assert.equal((b.match(/class="win"/g) ?? []).length, 1);
  assert.match(b, /<b class="win">60%<\/b><b>0%<\/b>/);
});

test("plan lists show the cut section only when there is something to cut", () => {
  const base = { queue: [{ title: "T", action: "mark done" as const, left: 0, minutes: 1, reason: "r" }], minutes: 1, line: "l" };
  assert.doesNotMatch(planList({ ...base, cut: [] }, VOCAB.manga), /cut these/);
  assert.match(planList({ ...base, cut: [{ title: "X", reason: "y" }] }, VOCAB.manga), /cut these/);
  assert.match(planList({ ...base, cut: [] }, VOCAB.manga), /1 min/);
});

test("minutes read naturally", () => { assert.equal(minutesText(1), "1 minute"); assert.equal(minutesText(45), "45 minutes"); assert.equal(minutesText(480), "8 hours"); });
test("words builds heading, sub line and extra markup", () => assert.equal(words("H", "p", "<i></i>"), `<h1>H</h1><p class="sub">p</p><i></i>`));

test("scenes: each scene appears only when the roast has what it needs, in a fixed order", () => {
  const roast = (over: Partial<Roast>): Roast => ({ source: "engine", title: "t", body: ["a", "b"], grades: [], picks: [], ...over });
  const S = buildScenes({ roast: () => null, vocab: () => VOCAB.anime, gallery: () => "", second: () => ({ phase: "idle" }) });
  const shown = (r: Roast | null) => S.filter(s => !s.need || s.need(r)).map(s => s.id);
  assert.deepEqual(shown(null), ["start", "chat", "judge"]);
  assert.deepEqual(shown(roast({})), ["start", "chat", "judge", "versus"]);
  assert.deepEqual(shown(roast({ grades: [{ name: "a", grade: "A", reason: "" }], picks: [{ title: "t", reason: "r" }], profile: { id: "x", name: "n", line: "l", traits: [] }, fates: [{ title: "t", kind: "doomed", dropP: 90, at: 3, why: "w" }], plan: { queue: [{ title: "t", action: "start", left: 1, minutes: 24, reason: "r" }], cut: [], minutes: 24, line: "l" } })),
    ["start", "chat", "judge", "grades", "profile", "fates", "plan", "picks", "versus"]);
  assert.ok(S.filter(s => s.nav).every(s => s.label));
  assert.equal(new Set(S.map(s => s.id)).size, S.length);
});

test("the versus scene walks idle, loaded, error, done", () => {
  let second: import("../src/ui/scenes").Second = { phase: "idle" };
  const S = buildScenes({ roast: () => null, vocab: () => VOCAB.anime, gallery: () => "", second: () => second }), vs = S.find(s => s.id === "versus")!;
  assert.match(vs.w(), /for="file2"/);
  second = { phase: "error", msg: HOSTILE }; assert.doesNotMatch(vs.w(), /<img/); assert.match(vs.w(), /&lt;img/);
  second = { phase: "loaded", stats: { total: 12 } as never }; assert.match(vs.w(), /data-act="duel"/); assert.match(vs.w(), /data-act="delta"/); assert.match(vs.v(), /12 titles loaded/);
  second = { phase: "done", result: { mode: "duel", title: HOSTILE, body: [], board: [], winner: "a" } }; assert.doesNotMatch(vs.w(), /<img/); assert.match(vs.v(), /id="versusBox"/);
});
