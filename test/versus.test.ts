import { test } from "node:test";
import assert from "node:assert/strict";
import { crunch } from "../src/lib/stats";
import { VOCAB } from "../src/lib/vocab";
import { delta, duel } from "../src/lib/engine";
import { mkRow, safe, soft } from "./helpers/builders";
import type { MetaMap } from "../src/lib/meta";
import type { Row } from "../src/types";

const meta: MetaMap = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [9000 + i, safe()]));
const inp = (a: Row[], b: Row[], seed = 1) => ({ a: crunch(a), b: crunch(b), meta, kind: "anime" as const, v: VOCAB.anime, seed });
const SWAP = /\{[^{}|]*\|[^{}|]*\}/g;
const house = (v: { body: string[]; title: string }) => { for (const p of v.body) { assert.match(soft(p), /^[a-z0-9 .\n]+$/, p); assert.ok((p.match(SWAP) ?? []).length <= 2); } assert.match(v.title, /^[a-z ]+$/); };

const you: Row[] = [mkRow(0, "C", 12, 12), mkRow(1, "C", 12, 12), mkRow(2, "C", 12, 12), mkRow(3, "D", 1, 12), mkRow(4, "P", 0, 12), mkRow(5, "D", 2, 12)];
const them: Row[] = [mkRow(0, "D", 1, 12), mkRow(1, "D", 2, 12), mkRow(2, "D", 1, 12), mkRow(3, "D", 1, 12), ...Array.from({ length: 12 }, (_, i) => mkRow(10 + i, "P", 0, 12)), mkRow(5, "D", 3, 12)];

test("duel: scoreboard, winner, shared titles and house voice", () => {
  const v = duel(inp(you, them));
  assert.equal(v.mode, "duel"); assert.equal(v.winner, "a"); assert.equal(v.title, "you win and its still bad");
  assert.deepEqual(v.board.map(r => r.k), ["Finish rate", "Drop rate", "Backlog", "In progress", "Quits after"]);
  assert.equal(v.board[0].win, "a");
  const text = soft(v.body.join(" "));
  assert.match(text, /you beat them \d to \d/);
  assert.match(text, /you finished test title \d and they dropped it/);
  house(v);
  for (const seed of [1, 2, 3, 4, 5]) house(duel(inp(you, them, seed)));
});

test("duel: swapping sides flips the winner, and an identical pair is a tie", () => {
  assert.equal(duel(inp(them, you)).winner, "b");
  assert.equal(duel(inp(you, you)).winner, "tie");
  assert.match(soft(duel(inp(you, you)).body.join(" ")), /tie between two (damn )?disasters/);
});

test("duel: lists that share nothing say so", () => {
  const other = you.map((r, i) => mkRow(50 + i, r[1], r[2], r[3]));
  assert.match(soft(duel(inp(you, other)).body.join(" ")), /you share zero titles/);
});

test("SAFETY: duel and delta never name a title that is not safe to name", () => {
  const bad: MetaMap = { 9000: safe({ nsfw: "black" }), 9001: safe({ nsfw: "gray" }) };
  const a: Row[] = [mkRow(0, "C", 12, 12), mkRow(1, "C", 12, 12)], b: Row[] = [mkRow(0, "D", 1, 12), mkRow(1, "D", 1, 12)];
  const i = { a: crunch(a), b: crunch(b), meta: bad, kind: "anime" as const, v: VOCAB.anime, seed: 1 };
  assert.doesNotMatch(soft(duel(i).body.join(" ")), /test title/);
  assert.doesNotMatch(soft(delta({ ...i, a: crunch(b), b: crunch(a) }).body.join(" ")), /test title/);
});

test("delta: counts what moved since the older export and judges the direction", () => {
  const before: Row[] = [mkRow(0, "R", 5, 12), mkRow(1, "R", 3, 12), mkRow(2, "R", 3, 12), mkRow(3, "P", 0, 12), mkRow(4, "P", 0, 12)];
  const now: Row[] = [mkRow(0, "C", 12, 12), mkRow(1, "R", 3, 12), mkRow(2, "R", 3, 12), mkRow(3, "P", 0, 12), mkRow(4, "P", 0, 12), mkRow(5, "P", 0, 12), mkRow(6, "P", 0, 12)];
  const v = delta(inp(now, before)), text = soft(v.body.join(" "));
  assert.equal(v.mode, "delta"); assert.match(text, /you finished 1 and added 2/); assert.match(text, /test title 0 got finished/);
  assert.match(text, /2 things sit at the exact same spot/);
  assert.equal(v.board[0].a, "33%"); assert.equal(v.board[0].b, "0%");
  house(v);
});

test("delta: a drop since the last export is named, with how far you got", () => {
  const before: Row[] = [mkRow(0, "R", 5, 12), mkRow(1, "R", 2, 12), mkRow(2, "P", 0, 12)], now: Row[] = [mkRow(0, "D", 5, 12), mkRow(1, "R", 4, 12), mkRow(2, "P", 0, 12)];
  assert.match(soft(delta(inp(now, before)).body.join(" ")), /you dropped test title 0 since last time after giving it 5 episodes/);
});

test("delta: no change, and files that are not the same list", () => {
  assert.match(soft(delta(inp(you, you)).body.join(" ")), /nothing moved since the last export/);
  assert.equal(delta(inp(you, you)).title, "nothing changed and thats the problem");
  const stranger = you.map((r, i) => mkRow(60 + i, r[1], r[2], r[3]));
  assert.match(soft(delta(inp(you, stranger)).body.join(" ")), /barely overlap/);
});

test("delta: the verdict agrees with the write-up, and a bigger list is not a regression", () => {
  const before: Row[] = [mkRow(0, "R", 5, 12), mkRow(1, "R", 3, 12), mkRow(2, "P", 0, 12)];
  const better: Row[] = [mkRow(0, "C", 12, 12), mkRow(1, "C", 12, 12), mkRow(2, "P", 0, 12), ...[3, 4, 5].map(i => mkRow(i, "P", 0, 12))];   // finished 2, added 3, backlog grew
  assert.equal(delta(inp(better, before)).title, "slightly less bad than before");
  const worse: Row[] = [mkRow(0, "D", 5, 12), mkRow(1, "D", 3, 12), mkRow(2, "P", 0, 12)];
  assert.equal(delta(inp(worse, before)).title, "worse than before somehow");
  const flood: Row[] = [mkRow(0, "C", 12, 12), mkRow(1, "R", 3, 12), mkRow(2, "P", 0, 12), ...[3, 4].map(i => mkRow(i, "P", 0, 12))];  // finished 1, added 2
  assert.equal(delta(inp(flood, before)).title, "the pile is winning");
});

test("delta: headline and verdict never disagree, across hundreds of random before-and-after pairs", () => {
  let s = 11; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const st = ["C", "D", "R", "P"] as const, mk = (n: number, off = 0): Row[] => Array.from({ length: n }, (_, i) => { const x = st[Math.floor(rnd() * 4)]; return mkRow(i + off, x, x === "C" ? 12 : x === "P" ? 0 : 1 + Math.floor(rnd() * 8), 12); });
  for (let k = 0; k < 300; k++) {
    const v = delta(inp(mk(5 + Math.floor(rnd() * 20)), mk(5 + Math.floor(rnd() * 20)), k + 1)), text = soft(v.body[0]);
    if (v.title === "slightly less bad than before") assert.doesNotMatch(text, /going backwards|pile is winning|cancelled|nothing moved/, text);
    if (v.title === "worse than before somehow") assert.doesNotMatch(text, /actual damn progress|cancelled itself/, text);
  }
});
