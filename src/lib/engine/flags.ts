import { fx, median } from "./core";
import { tools, type RoastInput } from "./ctx";

/** Facts the scan screen can pin once MyAnimeList has answered. */
export function scanFlags(inp: RoastInput): string[] {
  const { D, meta } = inp, { M, mean } = tools(meta), out: string[] = [];
  const hi = D.dropped.filter(x => (mean(x) ?? 0) >= 7.8).length;
  if (hi >= 2) out.push(`${hi} dropped titles are rated 7.8 or higher`);
  const gaps = D.all.filter(x => x.score > 0 && mean(x)).map(x => x.score - mean(x)!);
  if (gaps.length >= 5) { const g = gaps.reduce((n, x) => n + x, 0) / gaps.length; if (Math.abs(g) >= 0.8) out.push(`you rate ${fx(Math.abs(g))} points ${g > 0 ? "above" : "below"} the crowd`); }
  const pops = D.all.map(x => M(x)?.pop).filter((p): p is number => !!p);
  if (pops.length >= 8) out.push(`median popularity rank ${median(pops)}`);
  return out.slice(0, 3);
}
