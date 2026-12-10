import type { Roast } from "../../types";
import { CALLBACKS, LEGACY_CALLBACKS, type CallbackRule } from "./callbacks";
import { nWords, one, twoSwaps } from "./core";
import { makeCtx, type Finding, type Registered, type RoastInput } from "./ctx";
import { DETECTORS, LEGACY_DETECTORS } from "./detectors";
import { grades } from "./grades";
import { picks } from "./picks";
import { buildPlan } from "./plan";
import { buildFates } from "./oracle";
import { buildProfile } from "./profile";
import { CLOSERS, CONNECT, OPENERS, OPENERS2 } from "./voice";

/* The roast engine: no AI. Detectors turn the list, the interview answers and (when available) MyAnimeList's data into
   findings; the composer ranks them by how damning they are and writes them up in the house voice. Same seed, same roast. */

export interface BuildOptions {
  detectors?: Registered[]; callbacks?: CallbackRule[];
  /** Profile, rescue plan and fates. Off in legacy mode. */
  extras?: boolean;
}
/** The v1 engine exactly: original detectors and callbacks, no extras. The golden test pins this to the old output. */
export const LEGACY: BuildOptions = { detectors: LEGACY_DETECTORS, callbacks: LEGACY_CALLBACKS, extras: false };

export function buildRoast(inp: RoastInput, opts: BuildOptions = {}): Roast {
  const c = makeCtx(inp), { r, v } = c;
  const found: Finding[] = [];
  for (const d of opts.detectors ?? DETECTORS) { const out = d.run(c); if (out) found.push(...(Array.isArray(out) ? out : [out])); }
  const all = found.sort((a, b) => b.w - a.w);
  const take = (pool: Finding[], limit: number, min: number) => {
    const chosen: Finding[] = []; let w = 0;
    for (const f of pool) { const n = nWords(f.text); if (chosen.length >= min && w + n > limit) continue; chosen.push(f); w += n; if (chosen.length >= 3) break; }
    return chosen;
  };
  const p1pool = all.filter(f => f.para === 1), p2pool = all.filter(f => f.para === 2 && !f.good);
  let f1 = take(p1pool, 46, 2);
  if (f1.length < 2) f1 = [...f1, ...p2pool.slice(0, 2 - f1.length)];
  const f2 = take(p2pool.filter(f => !f1.includes(f)), 34, 2).slice(0, 2);
  const good = all.filter(f => f.good)[0];
  const pool = (opts.callbacks ?? CALLBACKS).map(rule => rule(c)).filter((t): t is string => !!t);
  const cb = pool.length ? one(r, pool) : "";
  const join = (parts: [string, boolean][]) => parts.map(([t, cn], i) => (i && cn ? `${one(r, CONNECT)} ${t}` : t)).join("\n");
  const p1 = join([[one(r, OPENERS), false], ...f1.map((f, i): [string, boolean] => [f.text, i > 0])]);
  const p2 = join([[one(r, OPENERS2), false], ...f2.map((f, i): [string, boolean] => [f.text, i > 0]),
    ...(good ? [[good.text, false] as [string, boolean]] : []), ...(cb ? [[cb, false] as [string, boolean]] : []), [CLOSERS(v, r), false]]);
  const labels = [...new Set([...f1, ...f2].sort((a, b) => b.w - a.w).map(f => f.label).filter((l): l is string => !!l))];
  let title = `${labels.slice(0, 2).join("-") || "mildly-disappointing"} bad`;
  if (title.length > 50) title = `${labels[0] ?? "mildly-disappointing"} bad`;
  const roast: Roast = { source: "engine", title, body: [twoSwaps(p1), twoSwaps(p2)], grades: grades(c), picks: picks(c) };
  if (opts.extras !== false) {
    const profile = buildProfile(c), plan = buildPlan(c), fates = buildFates(c);
    if (profile) roast.profile = profile;
    if (plan) roast.plan = plan;
    if (fates) roast.fates = fates;
  }
  return roast;
}
