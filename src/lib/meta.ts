import type { Entry, Stats } from "./stats";
import type { Kind } from "../types";

/** What MyAnimeList knows about a title (fetched through /api/mal). */
export interface Meta { mean?: number; rank?: number; pop?: number; users?: number; genres: string[]; nsfw?: string; type?: string; len?: number; year?: number }
export type MetaMap = Record<number, Meta>;

/** Default lookup budget. Big enough for the cross-tab analysis to mean something, small enough to stay quick. */
export const LOOKUP_LIMIT = 100;

/**
 * The titles worth looking up.
 * 1. The roast-relevant ones first (long drops, near-finishes, top scores, the pile).
 * 2. Then a stratified fill, round robin across every status, so the sample that the cross-tabs and
 *    "percent of your list" findings run on is not just the dropped titles.
 */
export function pickIds(D: Stats, limit = LOOKUP_LIMIT): number[] {
  const byRead = (a: Entry, b: Entry) => b.read - a.read;
  const priority: Entry[][] = [
    D.dropped.slice().sort(byRead).slice(0, 20), D.close.slice(0, 6), D.unmarked.slice(0, 3),
    D.done.filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 10),
    D.hold.slice(0, 5), D.planned.slice(0, 15), D.reading.slice().sort(byRead).slice(0, 6),
  ];
  const seen = new Set<number>(), out: number[] = [];
  const take = (x: Entry) => { if (x.id > 0 && !seen.has(x.id) && out.length < limit) { seen.add(x.id); out.push(x.id); } };
  for (const g of priority) for (const x of g) take(x);
  const lanes = [D.done, D.dropped, D.planned, D.reading, D.hold].map(l => l.filter(x => x.id > 0 && !seen.has(x.id)));
  for (let i = 0; out.length < limit && lanes.some(l => i < l.length); i++) for (const l of lanes) if (i < l.length) take(l[i]);
  return out;
}

export interface LoadOptions {
  fetchFn?: typeof fetch; batch?: number; timeoutMs?: number;
  /** Fill this map as batches arrive, so a caller that gives up early still keeps what came back. */
  into?: MetaMap;
}

/** Looks the ids up in small batches. Never throws: if MAL is unreachable the roast just has fewer facts. */
export async function loadMeta(kind: Kind, ids: number[], opts: LoadOptions = {}): Promise<MetaMap> {
  const { batch = 20, timeoutMs = 15000 } = opts, fetchFn = opts.fetchFn ?? globalThis.fetch;
  const out: MetaMap = opts.into ?? {};
  if (!fetchFn) return out;
  const chunks: number[][] = [];
  for (let i = 0; i < ids.length; i += batch) chunks.push(ids.slice(i, i + batch));
  await Promise.all(chunks.map(async c => {
    try {
      const r = await fetchFn(`/api/mal?type=${kind}&ids=${c.join(",")}`, { signal: AbortSignal.timeout(timeoutMs) });
      if (!r.ok) return;
      const j = await r.json() as { items?: Record<string, Meta> };
      for (const [k, m] of Object.entries(j.items ?? {})) out[Number(k)] = m;
    } catch { /* fail soft */ }
  }));
  return out;
}
