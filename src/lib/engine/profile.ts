import type { Profile, Trait, Vocab } from "../../types";
import { clamp } from "./core";
import type { Ctx } from "./ctx";

/* Archetype: not one finding but a classification. Every dimension is scored 0 to 100 from the whole list, each archetype
   scores itself from those, and the highest wins. The runner-up is shown too, because you are usually two kinds of bad. */

export interface Dimensions {
  finishing: number; impatience: number; backlog: number; juggling: number;
  /** The rest need MyAnimeList data or dates, so they can be absent. */
  conformity?: number; generosity?: number; bingeing?: number; nostalgia?: number; devotion?: number; rewatching?: number;
}

export function dimensions(c: Ctx): Dimensions {
  const { D, M, ins, tl } = c;
  const d: Dimensions = {
    finishing: D.rate,
    impatience: D.dropped.length >= 2 ? Math.round(D.quick / D.dropped.length * 100) : 0,
    backlog: D.total ? clamp(Math.round((D.planned.length + D.hold.length) / D.total * 160)) : 0,
    juggling: clamp(D.reading.length * 10),
  };
  const pops = D.all.map(x => M(x)?.pop).filter((p): p is number => !!p);
  if (pops.length >= 8) d.conformity = Math.round(pops.filter(p => p <= 250).length / pops.length * 100);
  const scored = D.all.filter(x => x.score > 0);
  if (scored.length >= 10) d.generosity = clamp(Math.round(((scored.reduce((n, x) => n + x.score, 0) / scored.length) - 5.5) / 3.5 * 100));
  const datedDone = D.done.filter(x => x.start !== undefined && x.finish !== undefined);
  if (datedDone.length >= 3) d.bingeing = Math.round(tl.fast.length / datedDone.length * 100);
  if (ins.era) d.nostalgia = Math.round(ins.era.classic * 100);
  const withGenre = D.all.filter(x => ins.bands.genre(x).length);
  if (withGenre.length >= 8 && ins.genres.length) d.devotion = Math.round(Math.max(...ins.genres.map(g => g.n)) / withGenre.length * 100);
  if (tl.rewatched.length) d.rewatching = clamp(Math.round(tl.rewatched.length / Math.max(1, D.done.length) * 100));
  return d;
}

interface Archetype { id: string; name: (v: Vocab) => string; line: (c: Ctx) => string; score: (d: Dimensions, c: Ctx) => number }
const unit = (x: number, lo: number, hi: number) => clamp((x - lo) / (hi - lo), 0, 1);

const ARCHETYPES: Archetype[] = [
  { id: "tourist", name: v => `the first ${v.unit1} tourist`, line: c => `you walk into every ${c.v.noun} like a free sample table and leave before the main course`,
    score: (d, c) => (c.D.dropped.length >= 3 ? d.impatience / 100 * 0.55 + (100 - d.finishing) / 100 * 0.45 : 0) },
  { id: "landlord", name: () => "the backlog landlord", line: () => "you own a whole building of titles you will never enter and you keep adding rooms",
    score: (d, c) => (c.D.planned.length >= 8 ? d.backlog / 100 * 0.75 + Math.min(0.25, c.D.planned.length / 60) : 0) },
  { id: "octopus", name: () => "the bookmark octopus", line: () => "eight arms eight bookmarks and not one of them has ever reached the end",
    score: (d, c) => (c.D.reading.length >= 5 ? d.juggling / 100 : 0) },
  { id: "parrot", name: () => "the front page parrot", line: () => "your taste is whatever the front page said last week repeated back with confidence",
    score: d => (d.conformity !== undefined && d.conformity >= 55 ? d.conformity / 100 * 1.05 : 0) },
  { id: "fountain", name: () => "the rating fountain", line: () => "everything gets a nine because you cannot stand to disappoint a cartoon",
    score: d => (d.generosity !== undefined && d.generosity >= 55 ? unit(d.generosity, 40, 100) : 0) },
  { id: "coward", name: () => "the finish line coward", line: c => `you walk right up to the last few ${c.v.unit} and turn around like the ending owes you money`,
    score: (_, c) => (c.D.close.length >= 2 ? Math.min(1, (c.D.close.length + c.D.unmarked.length * 0.5) / 4) : 0) },
  { id: "binger", name: () => "the weekend binger", line: () => "a weekend of devotion then months of silence you treat stories like a bender",
    score: d => (d.bingeing !== undefined && d.bingeing >= 35 ? Math.min(1, d.bingeing / 100 * 1.1) : 0) },
  { id: "boxchecker", name: () => "the box checker", line: () => "you finish everything which is not taste its a compulsion with a progress bar",
    score: (d, c) => (d.finishing >= 65 && c.started >= 8 ? unit(d.finishing, 45, 100) : 0) },
  { id: "fugitive", name: () => "the quality fugitive", line: () => "you run from anything good and settle down with whatever is left over",
    score: (_, c) => { const { great, weak } = c.ins.dims.rating; return great && weak && great.resolved >= 3 && weak.resolved >= 3 && weak.rate - great.rate >= 25 ? Math.min(1, (weak.rate - great.rate) / 50) : 0; } },
  { id: "gravekeeper", name: () => "the grave keeper", line: () => "your in progress pile is a cemetery and you keep lighting candles",
    score: (_, c) => (c.tl.graveyard.length >= 3 ? Math.min(1, c.tl.graveyard.length / 6) : 0) },
  { id: "cultist", name: () => "the one genre cultist", line: () => "one genre one shrine and you have never once looked left",
    score: d => (d.devotion !== undefined && d.devotion >= 40 ? unit(d.devotion, 20, 70) : 0) },
  { id: "fossil", name: () => "the nostalgic fossil", line: () => "your taste froze years ago and you keep it in the freezer like leftovers",
    score: d => (d.nostalgia !== undefined && d.nostalgia >= 60 ? d.nostalgia / 100 : 0) },
  { id: "rerun", name: () => "the rerun addict", line: c => `you re${c.verb} the old ones to avoid being surprised by anything new`,
    score: d => (d.rewatching !== undefined && d.rewatching >= 25 ? Math.min(1, d.rewatching / 60) : 0) },
];
const DEFAULT = { id: "average", name: () => "the average disaster", line: () => "not bad enough to be a type and not good enough to be an exception" };

/* What each trait means at low, middle and high, in the house voice. */
const NOTES: Record<string, [string, string, string]> = {
  Finishing: ["you quit more than you finish", "half measures but sure", "suspiciously complete"],
  Impatience: ["you actually give things a chance", "you leave early sometimes", "you leave before the opening ends"],
  Backlog: ["a pile you could clear", "the pile is getting ideas", "a pile with its own weather"],
  Juggling: ["one thing at a time", "a few plates in the air", "plates everywhere and all of them falling"],
  Conformity: ["weird on purpose", "some trends some taste", "the front page is your personality"],
  Generosity: ["a harsh critic or just bitter", "reasonable marks", "everything is a masterpiece"],
  Bingeing: ["slow and steady", "some weekend sprints", "all or nothing"],
  Nostalgia: ["very current", "mixed decades", "living in the past"],
  Devotion: ["a varied diet", "a favorite or two", "one genre one god"],
};
const trait = (name: string, value: number): Trait => ({ name, value, note: NOTES[name][value < 35 ? 0 : value < 65 ? 1 : 2] });

export function buildProfile(c: Ctx): Profile | undefined {
  if (c.D.total < 5) return;
  const d = dimensions(c);
  const ranked = ARCHETYPES.map(a => ({ a, s: a.score(d, c) })).sort((x, y) => y.s - x.s);
  const best = ranked[0].s >= 0.35 ? ranked[0].a : DEFAULT, runner = ranked[1]?.s >= 0.35 && ranked[1].a !== best ? ranked[1].a : undefined;
  const optional: [string, number | undefined][] = [["Conformity", d.conformity], ["Generosity", d.generosity], ["Bingeing", d.bingeing], ["Nostalgia", d.nostalgia], ["Devotion", d.devotion]];
  const extra = optional.find((e): e is [string, number] => e[1] !== undefined);
  const traits = [trait("Finishing", d.finishing), trait("Impatience", d.impatience), trait("Backlog", d.backlog), trait("Juggling", d.juggling), ...(extra ? [trait(extra[0], extra[1])] : [])];
  return { id: best.id, name: best.name(c.v), line: best.line(c), traits, runnerUp: runner?.name(c.v) };
}
