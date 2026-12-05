import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE, SAMPLE_ANIME } from "../src/lib/samples";
import { crunch } from "../src/lib/stats";
import { VOCAB } from "../src/lib/vocab";
import { KNOWN } from "../src/lib/known";
import { norm } from "../src/lib/text";
import { backup, buildPrompt, facts, stuckOn } from "../src/lib/prompt";
import type { Mode, Row } from "../src/types";

const tag = (rows: Row[], ty: "m" | "a"): Row[] => rows.map(r => [r[0], r[1], r[2], r[3], r[4] ?? 0, ty]);
const lists: Record<Mode, Row[]> = { manga: tag(SAMPLE, "m"), anime: tag(SAMPLE_ANIME, "a"), both: [...tag(SAMPLE, "m"), ...tag(SAMPLE_ANIME, "a")] };

for (const mode of ["manga", "anime", "both"] as Mode[]) {
  test(`prompt is well formed and fits the server limit (${mode})`, () => {
    const D = crunch(lists[mode], true), p = buildPrompt(D, VOCAB[mode], {});
    assert.ok(p.includes("satirical comedy roast") && p.includes("FACTS:"), "server requires these markers");
    assert.ok(p.length < 12000, `prompt is ${p.length} chars`);
  });
}

test("SAFETY: only titles from the known list are ever sent to the model", () => {
  // An unknown title mixed into a real list must never appear in the facts.
  const rows: Row[] = [...lists.both, ["Totally Unlisted Hentai Title", "D", 1, 12, 0, "a"], ["Another Unlisted One", "P", 0, 12, 0, "m"]];
  const D = crunch(rows, false), f = facts(D, VOCAB.both, {}), json = JSON.stringify(f);
  assert.ok(!json.includes("Unlisted"), "unlisted titles leaked into the prompt facts");
  for (const s of f.series) assert.ok(KNOWN.has(norm(s.title)), `${s.title} is not a known title`);
  for (const t of f.planToRead) assert.ok(KNOWN.has(norm(t)), `${t} is not a known title`);
});

test("facts use anime wording for anime entries", () => {
  const f = facts(crunch(lists.anime, true), VOCAB.anime, {});
  assert.equal(f.listType, "anime"); assert.equal(f.unitName, "episodes");
  assert.ok(f.series.every(s => s.type === "anime" && s.unit === "episodes"));
});

test("stuckOn picks a nearly finished entry", () => {
  assert.equal(stuckOn(crunch(lists.manga, true))?.t, "Solo Leveling");
});

test("fallback roast has two paragraphs and a hyphenated verdict", () => {
  const r = backup(crunch(lists.both, true), VOCAB.both, { finishing: "Finishing is for quitters", kmk: { kiss: "a", marry: "b", kill: "Shinji" } });
  assert.equal(r.source, "written"); assert.equal(r.body.length, 2);
  assert.match(r.title, /^[a-z-]+ bad$/);
  assert.ok(r.body[0].includes("38 manga and anime"));
});
