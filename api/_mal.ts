import type { Meta } from "../src/lib/meta";

export type MalType = "anime" | "manga";
const API = "https://api.myanimelist.net/v2";
const FIELDS: Record<MalType, string> = {
  anime: "mean,rank,popularity,num_list_users,nsfw,genres,media_type,num_episodes,start_season",
  manga: "mean,rank,popularity,num_list_users,nsfw,genres,media_type,num_chapters,start_date",
};

/** Public title data only, so a warm instance may keep it for a few hours. Nothing about the person is stored. */
const cache = new Map<string, { at: number; meta: Meta }>();
const TTL = 6 * 3600e3;
export const cacheSize = () => cache.size;

export function toMeta(type: MalType, j: any): Meta {
  const len = type === "anime" ? j.num_episodes : j.num_chapters;
  const year = j.start_season?.year ?? (j.start_date ? parseInt(String(j.start_date).slice(0, 4), 10) : undefined);
  return {
    mean: typeof j.mean === "number" ? j.mean : undefined, rank: j.rank || undefined, pop: j.popularity || undefined, users: j.num_list_users || undefined,
    genres: Array.isArray(j.genres) ? j.genres.map((g: { name: string }) => g.name) : [], nsfw: j.nsfw, type: j.media_type,
    len: len > 0 ? len : undefined, year: Number.isFinite(year) ? year : undefined,
  };
}

export interface One { meta?: Meta; status: number; ms: number }

export async function fetchOne(type: MalType, id: number, clientId: string, fetchFn: typeof fetch = fetch): Promise<One> {
  const key = `${type}:${id}`, hit = cache.get(key), t0 = Date.now();
  if (hit && Date.now() - hit.at < TTL) return { meta: hit.meta, status: 200, ms: 0 };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetchFn(`${API}/${type}/${id}?fields=${FIELDS[type]}`, { headers: { "X-MAL-CLIENT-ID": clientId }, signal: AbortSignal.timeout(8000) });
      if (r.status === 429 && attempt === 0) { await new Promise(res => setTimeout(res, 700)); continue; }
      if (!r.ok) return { status: r.status, ms: Date.now() - t0 };
      const meta = toMeta(type, await r.json());
      if (cache.size > 5000) cache.clear();
      cache.set(key, { at: Date.now(), meta });
      return { meta, status: 200, ms: Date.now() - t0 };
    } catch { return { status: 0, ms: Date.now() - t0 }; }
  }
  return { status: 429, ms: Date.now() - t0 };
}

/** A small worker pool so one request never floods MAL, with a total time budget under the function limit. */
export async function fetchMany(type: MalType, ids: number[], clientId: string, opts: { concurrency?: number; budgetMs?: number; fetchFn?: typeof fetch } = {}) {
  const { concurrency = 5, budgetMs = 22000, fetchFn = fetch } = opts, start = Date.now();
  const items: Record<number, Meta> = {}, failed: number[] = [];
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      if (Date.now() - start > budgetMs) { failed.push(id); continue; }
      const r = await fetchOne(type, id, clientId, fetchFn);
      if (r.meta) items[id] = r.meta; else failed.push(id);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, worker));
  return { items, failed };
}
