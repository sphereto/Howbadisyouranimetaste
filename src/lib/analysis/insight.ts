import type { Entry, Stats } from "../stats";
import type { MetaMap } from "../meta";
import type { Kind } from "../../types";
import { DIMS, makeBands, type Bands, type Dim } from "./bands";

/** Outcomes for one slice of the list. `rate` is the finish rate among titles that ended (finished or dropped), 0 to 100. */
export interface Bucket { key: string; n: number; done: number; dropped: number; resolved: number; rate: number }

export function tally(key: string, xs: Entry[]): Bucket {
  const done = xs.filter(x => x.st === "C").length, dropped = xs.filter(x => x.st === "D").length, resolved = done + dropped;
  return { key, n: xs.length, done, dropped, resolved, rate: resolved ? Math.round(done / resolved * 100) : 0 };
}

function group(xs: Entry[], keys: (x: Entry) => string | string[] | undefined): Record<string, Bucket> {
  const g = new Map<string, Entry[]>();
  for (const x of xs) { const k = keys(x); for (const key of Array.isArray(k) ? k : k === undefined ? [] : [k]) (g.get(key) ?? g.set(key, []).get(key)!).push(x); }
  return Object.fromEntries([...g].map(([k, v]) => [k, tally(k, v)]));
}

export interface Insight {
  kind: Kind; bands: Bands;
  /** One record per slicing dimension, keyed by band name. */
  dims: Record<Dim, Record<string, Bucket>>;
  /** Safe genres only, most-resolved first. */
  genres: Bucket[];
  /** The overall finish rate among titles that ended. */
  base: Bucket;
  /** Share of the list MyAnimeList told us about (0 to 1). Every MAL-based finding is only as good as this. */
  coverage: number;
  /** How your scores line up with the crowd's, when enough titles have both. */
  corr?: { r: number; n: number };
  inflation?: { gap: number; n: number };
  /** Share of dated-by-MAL titles from the classic era and from the last three years. */
  era?: { classic: number; fresh: number; n: number };
}

const pearson = (xs: number[], ys: number[]): number | undefined => {
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : undefined;
};

export function analyse(D: Stats, meta: MetaMap, kind: Kind): Insight {
  const bands = makeBands(kind, meta);
  const dims = Object.fromEntries(DIMS.map(d => [d, group(D.all, bands.fns[d])])) as Insight["dims"];
  const genres = Object.values(group(D.all, bands.genre)).sort((a, b) => b.resolved - a.resolved || b.n - a.n || a.key.localeCompare(b.key));
  const known = D.all.filter(x => x.id && meta[x.id]);
  const pairs = D.all.filter(x => x.score > 0 && x.id && meta[x.id]?.mean);
  const out: Insight = { kind, bands, dims, genres, base: tally("all", D.all), coverage: D.total ? known.length / D.total : 0 };
  if (pairs.length >= 8) {
    const s = pairs.map(x => x.score), m = pairs.map(x => meta[x.id].mean!), r = pearson(s, m);
    if (r !== undefined) out.corr = { r, n: pairs.length };
    out.inflation = { gap: s.reduce((a, v, i) => a + v - m[i], 0) / pairs.length, n: pairs.length };
  }
  const era = Object.values(dims.era).reduce((n, b) => n + b.n, 0);
  if (era >= 8) out.era = { classic: (dims.era.classic?.n ?? 0) / era, fresh: (dims.era.fresh?.n ?? 0) / era, n: era };
  return out;
}
