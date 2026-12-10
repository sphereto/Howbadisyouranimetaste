import type { Entry, Stats } from "../stats";
import type { Kind } from "../../types";

const DAY = 864e5, MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
export const monthName = (day: number) => { const d = new Date(day * DAY); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

/** Everything the dates, tags, comments, rewatch counts and priorities in the export can say. All empty when the export has none. */
export interface Timeline {
  /** The day the age maths counts from: the caller's "now", else the newest date in the list. */
  ref?: number;
  /** Marked as in progress, started over two years before `ref`, never finished. */
  graveyard: Entry[];
  /** Finished within three days of starting, on something long enough for that to be a binge. */
  fast: Entry[];
  slowDone?: { x: Entry; days: number };
  slowQuit?: { x: Entry; days: number };
  /** The month most of the list was started in, when that is lopsided. */
  phase?: { month: string; share: number };
  rewatched: Entry[]; tagged: Entry[]; commentedDrops: Entry[]; highPri: Entry[];
}

export function timeline(D: Stats, kind: Kind, now?: number): Timeline {
  const ref = now !== undefined ? Math.floor(now / DAY) : D.latest;
  const span = (x: Entry) => (x.start !== undefined && x.finish !== undefined && x.finish >= x.start ? x.finish - x.start : undefined);
  const minBinge = kind === "anime" ? 12 : 40;
  const graveyard = ref === undefined ? [] : D.all.filter(x => (x.st === "R" || x.st === "H") && x.start !== undefined && x.finish === undefined && ref - x.start >= 730);
  const fast = D.done.filter(x => (span(x) ?? 99) <= 3 && x.total >= minBinge);
  const best = (xs: Entry[]) => xs.map(x => ({ x, days: span(x) ?? -1 })).filter(s => s.days >= 0).sort((a, b) => b.days - a.days)[0];
  const slowDone = best(D.done), slowQuit = best(D.dropped.filter(x => x.read > 0));
  const months = new Map<number, number>();
  for (const x of D.all) if (x.start !== undefined) { const d = new Date(x.start * DAY), k = d.getUTCFullYear() * 12 + d.getUTCMonth(); months.set(k, (months.get(k) ?? 0) + 1); }
  const dated = [...months.values()].reduce((a, b) => a + b, 0), top = [...months].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return {
    ref, graveyard, fast, slowDone, slowQuit,
    phase: dated >= 6 && top && top[1] / dated >= 0.35 ? { month: monthName(Math.floor(Date.UTC(Math.floor(top[0] / 12), top[0] % 12, 1) / DAY)), share: Math.round(top[1] / dated * 100) } : undefined,
    rewatched: D.all.filter(x => x.times >= 1), tagged: D.all.filter(x => x.tags > 0),
    commentedDrops: D.dropped.filter(x => x.cm > 0), highPri: D.planned.filter(x => x.pri === "high"),
  };
}
