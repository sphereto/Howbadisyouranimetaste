import { genreWords, DIMS, type Dim } from "../analysis";
import { TROPES, type Entry } from "../stats";
import type { Fate } from "../../types";
import { median } from "./core";
import type { Ctx } from "./ctx";

/* The drop oracle. For each title you have not started it predicts the chance you drop it, from your own history:
   how you fare on titles like it (same length, era, popularity, rating, media type, genre, trope). Smoothed so a
   handful of cases cannot swing it, and silent until there is enough history to say anything. */

const logit = (p: number) => Math.log(p / (1 - p)), inv = (z: number) => 1 / (1 + Math.exp(-z));
const MIN_HISTORY = 6, MIN_BUCKET = 3, PRIOR = 2, MAX_SHIFT = 2.4;
/* The slices overlap (a long show is often also an old one), so the strongest signal counts in full and the rest at half. */
const ECHO = 0.5;

const MEDIA_WORDS: Record<string, string> = { tv: "tv shows", movie: "movies", ova: "ovas", ona: "onas", special: "specials", tv_special: "tv specials", one_shot: "one shots", novel: "novels", light_novel: "light novels", manhwa: "manhwa", manhua: "manhua", manga: "manga" };
const BAND_PHRASE: Record<Dim, (band: string) => string> = {
  length: b => `${b === "mid" ? "mid length" : b} things`,
  era: b => `${b === "fresh" ? "recent" : b === "middle" ? "middle era" : "classic"} stuff`,
  pop: b => `${b === "known" ? "middling" : b} stuff`,
  rating: b => (b === "great" ? "things rated over 7.8" : b === "weak" ? "things rated under 6.9" : "things rated in the middle"),
  media: b => MEDIA_WORDS[b] ?? b.replace(/_/g, " "),
};

interface Factor { phrase: string; dropRate: number; shift: number }

export function buildFates(c: Ctx): Fate[] | undefined {
  const { D, ins, ok } = c, base = ins.base;
  if (base.resolved < MIN_HISTORY) return;
  const p0 = (base.dropped + 2) / (base.resolved + 4), z0 = logit(p0);
  const factor = (phrase: string, dropped: number, resolved: number, prior: number): Factor => {
    const p = (dropped + prior * p0) / (resolved + prior);
    return { phrase, dropRate: Math.round(p * 100), shift: logit(Math.min(0.97, Math.max(0.03, p))) - z0 };
  };
  const factorsOf = (x: Entry): Factor[] => {
    const out: Factor[] = [];
    for (const d of DIMS) { const band = ins.bands.fns[d](x), b = band && ins.dims[d][band]; if (b && b.resolved >= MIN_BUCKET) out.push(factor(BAND_PHRASE[d](band!), b.dropped, b.resolved, PRIOR)); }
    for (const g of ins.bands.genre(x)) { const b = ins.genres.find(s => s.key === g); if (b && b.resolved >= MIN_BUCKET) out.push(factor(`your ${genreWords(g)}`, b.dropped, b.resolved, PRIOR)); }
    for (const [k, re] of TROPES) if (re.test(x.raw)) {
      const m = D.all.filter(y => re.test(y.raw)), done = m.filter(y => y.st === "C").length, dr = m.filter(y => y.st === "D").length;
      if (done + dr >= 2) out.push(factor(`the ${k} ones`, dr, done + dr, 2));
    }
    return out;
  };
  const scored = D.planned.filter(ok).map(x => {
    const fs = factorsOf(x).sort((a, b) => Math.abs(b.shift) - Math.abs(a.shift)), total = fs.reduce((n, f, i) => n + f.shift * (i ? ECHO : 1), 0);
    const p = Math.min(0.95, Math.max(0.04, inv(z0 + Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, total)))));
    return { x, p, fs };
  });
  if (!scored.length) return;
  const at = Math.max(1, median(D.dropped.map(x => x.read).filter(n => n > 0)) || 3);
  const usedPhrases = new Set<string>();
  /* Explain the call with a factor that pushes the same way as the call, and vary it across the list. */
  const why = (fs: Factor[], p: number) => {
    const ranked = fs.filter(f => (p >= 0.5 ? f.shift >= 0.2 : f.shift <= -0.2)).sort((a, b) => Math.abs(b.shift) - Math.abs(a.shift));
    const lead = ranked.find(f => !usedPhrases.has(f.phrase)) ?? ranked[0];
    if (lead) usedPhrases.add(lead.phrase);
    return lead;
  };
  const line = (lead: Factor | undefined) => !lead
    ? `you drop ${Math.round(p0 * 100)} percent of everything that ends so why would this be different`
    : lead.shift >= 0 ? `you drop ${lead.dropRate} percent of ${lead.phrase}` : `you finish ${100 - lead.dropRate} percent of ${lead.phrase}`;
  const make = (s: typeof scored[number], kind: Fate["kind"]): Fate => ({ title: s.x.t, kind, dropP: Math.round(s.p * 100), at, why: line(why(s.fs, s.p)).slice(0, 80) });
  const sorted = scored.slice().sort((a, b) => b.p - a.p || a.x.t.localeCompare(b.x.t));
  const doomed = sorted.filter(s => s.p >= 0.5).slice(0, 4).map(s => make(s, "doomed"));
  const lucky = sorted.filter(s => s.p <= 0.45 && !doomed.some(d => d.title === s.x.t)).slice(-1).map(s => make(s, "lucky"));
  const out = [...doomed, ...lucky];
  return out.length ? out : undefined;
}
