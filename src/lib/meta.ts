import type { Entry, Stats } from "./stats";
import type { Kind } from "../types";

/** What MyAnimeList knows about a title (fetched through /api/mal). */
export interface Meta { mean?: number; rank?: number; pop?: number; users?: number; genres: string[]; nsfw?: string; type?: string; len?: number; year?: number }
export type MetaMap = Record<number, Meta>;

/** The titles worth looking up, most roast-relevant first. Capped so the lookup stays quick. */
export function pickIds(D: Stats, limit = 40): number[] {
  const byRead = (a: Entry, b: Entry) => b.read - a.read;
  const groups: Entry[][] = [
    D.dropped.slice().sort(byRead).slice(0, 12), D.close.slice(0, 6), D.unmarked.slice(0, 3),
    D.done.filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8),
    D.hold.slice(0, 4), D.planned.slice(0, 10), D.reading.slice().sort(byRead).slice(0, 5),
  ];
  const seen = new Set<number>(), out: number[] = [];
  for (const g of groups) for (const x of g) if (x.id > 0 && !seen.has(x.id)) { seen.add(x.id); out.push(x.id); }
  return out.slice(0, limit);
}

/** Looks the ids up in small batches. Never throws: if MAL is unreachable the roast just has fewer facts. */
export async function loadMeta(kind: Kind, ids: number[], opts: { fetchFn?: typeof fetch; batch?: number; timeoutMs?: number } = {}): Promise<MetaMap> {
  const { batch = 20, timeoutMs = 15000 } = opts, fetchFn = opts.fetchFn ?? globalThis.fetch;
  const out: MetaMap = {};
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
