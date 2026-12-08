import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_ANIME, SAMPLE } from "../src/lib/samples";
import { crunch } from "../src/lib/stats";
import { VOCAB } from "../src/lib/vocab";
import { buildRoast, scanFlags, stuckOn, type RoastInput } from "../src/lib/engine";
import type { MetaMap } from "../src/lib/meta";
import type { Answers, Row } from "../src/types";

const withIds = (rows: Row[], ty: "m" | "a", scores: Record<string, number> = {}): Row[] =>
  rows.map((r, i) => [r[0], r[1], r[2], r[3], r[4] ?? 0, ty, 1000 + i, scores[r[0]] ?? 0]);
const input = (over: Partial<RoastInput> = {}, rows = withIds(SAMPLE_ANIME, "a")): RoastInput =>
  ({ D: crunch(rows), meta: {}, answers: {}, v: VOCAB.anime, kind: "anime", seed: 1, ...over });
const idOf = (rows: Row[], title: string) => rows.find(r => r[0] === title)![6]!;
const SWAP = /\{[^{}|]*\|[^{}|]*\}/g, soft = (s: string) => s.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, "$2");

test("same seed gives the same roast, different seeds give variety", () => {
  assert.deepEqual(buildRoast(input({ seed: 7 })), buildRoast(input({ seed: 7 })));
  assert.ok(new Set([1, 2, 3, 4, 5, 6].map(seed => buildRoast(input({ seed })).body.join("|"))).size >= 3);
});

test("shape: two paragraphs with exactly two second thoughts, house voice, hyphenated verdict", () => {
  for (const kind of ["anime", "manga"] as const) {
    const rows = kind === "anime" ? withIds(SAMPLE_ANIME, "a") : withIds(SAMPLE, "m");
    for (let seed = 1; seed <= 12; seed++) {
      const r = buildRoast(input({ seed, kind, v: VOCAB[kind] }, rows));
      assert.equal(r.body.length, 2);
      for (const p of r.body) {
        assert.equal((p.match(SWAP) ?? []).length, 2, p);
        const n = soft(p).split(/\s+/).length;
        assert.ok(n >= 25 && n <= 85, `${n} words: ${p}`);
        assert.match(soft(p), /^[a-z0-9 .\n]+$/, "lowercase, no punctuation");
      }
      assert.match(r.title, /^[a-z-]+ bad$/); assert.ok(r.title.length <= 50);
      assert.equal(r.grades.length, 4);
      assert.ok(r.grades.every(g => /^[A-F]$/.test(g.grade) && g.reason.split(" ").length <= 10));
      assert.ok(r.picks.length <= 3);
    }
  }
});

test("it swears, because that is the brief", () => {
  for (let seed = 1; seed <= 12; seed++) for (const p of buildRoast(input({ seed })).body) assert.match(soft(p), /\b(damn|hell|shit|shitshow|fuck)\b/, p);
});

test("uses MyAnimeList data: a dropped masterpiece is called out by name", () => {
  const rows = withIds(SAMPLE_ANIME, "a", { "Naruto": 9 });
  const meta: MetaMap = { [idOf(rows, "Bleach")]: { mean: 8.4, rank: 120, pop: 30, genres: ["Action"], nsfw: "white" }, [idOf(rows, "Naruto")]: { mean: 6.1, genres: ["Action"], nsfw: "white" } };
  for (let seed = 1; seed <= 10; seed++) {
    const r = buildRoast(input({ seed, meta }, rows)), text = soft(r.body.join(" "));
    assert.ok(text.includes("bleach") && text.includes("myanimelist"), text);
  }
  const over = soft(buildRoast(input({ seed: 3, meta: { [idOf(rows, "Naruto")]: { mean: 6.1, genres: [], nsfw: "white" } } }, rows)).body.join(" "));
  assert.ok(over.includes("a 9") && over.includes("6.1"), over);
});

test("SAFETY: titles that are not known and not marked safe are never named", () => {
  const rows: Row[] = [...withIds(SAMPLE_ANIME, "a"), ["Totally Unlisted Show", "D", 5, 12, 0, "a", 5001, 10], ["Another Unlisted Show", "P", 0, 12, 0, "a", 5002, 0]];
  const meta: MetaMap = { 5001: { mean: 8.9, rank: 5, pop: 3, genres: ["Action"], nsfw: "gray" }, 5002: { mean: 8.7, genres: [], nsfw: "black" } };
  for (let seed = 1; seed <= 12; seed++) {
    const r = buildRoast(input({ seed, meta }, rows)), text = JSON.stringify(r).toLowerCase();
    assert.ok(!text.includes("unlisted"), "an unsafe title leaked into the roast");
    assert.ok(!/\b(kiss|marry|sex|romance|ecchi|hentai|harem)\b/.test(text), "romantic or sexual wording");
  }
});

test("MAL-safe titles can be named even if not on the known list", () => {
  const rows: Row[] = [["Totally Unlisted Show", "D", 5, 12, 0, "a", 5001, 0]];
  const meta: MetaMap = { 5001: { mean: 8.9, genres: ["Action"], nsfw: "white" } };
  const text = soft(buildRoast(input({ seed: 1, meta }, rows)).body.join(" "));
  assert.ok(text.includes("totally unlisted show"), text);
});

test("one sentence per line, correct articles, and distinct pick reasons", () => {
  const rows = withIds(SAMPLE_ANIME, "a", { "Naruto": 9 });
  const meta: MetaMap = Object.fromEntries(rows.map(r => [r[6]!, { mean: 8.4, genres: ["Action"], nsfw: "white" }]));
  const r = buildRoast(input({ seed: 4, meta }, rows));
  assert.ok(r.body.every(p => p.split("\n").length >= 3));
  assert.ok(!/\ba 8\./.test(soft(r.body.join(" "))), "should say an 8.x");
  assert.equal(new Set(r.picks.map(p => p.reason.replace(/[\d.]+/g, "#"))).size, r.picks.length);
});

test("references the interview answers", () => {
  const answers: Answers = { finishing: "Finishing is for quitters", kmk: { kiss: "a", marry: "b", kill: "Shinji" } };
  assert.ok(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(seed => /quitters|shinji/.test(soft(buildRoast(input({ seed, answers })).body[1])))).has(true));
});

test("works on an empty list without crashing", () => {
  const r = buildRoast(input({}, []));
  assert.equal(r.body.length, 2); assert.match(r.title, / bad$/);
});

test("scan flags and the stuck entry", () => {
  const rows = withIds(SAMPLE_ANIME, "a", { "Naruto": 10, "Bleach": 10, "Overlord": 10, "Chainsaw Man": 10, "Death Note": 10 });
  const meta: MetaMap = Object.fromEntries(rows.map(r => [r[6]!, { mean: 7, pop: 500, genres: ["Action"], nsfw: "white" }]));
  const flags = scanFlags(input({ meta }, rows));
  assert.ok(flags.some(f => /above the crowd/.test(f)) && flags.length <= 3);
  assert.equal(stuckOn(crunch(withIds(SAMPLE, "m")))?.t, "Solo Leveling");
});
