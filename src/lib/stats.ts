import { KNOWN } from "./known";
import { norm } from "./text";
import type { Known, Row, Status } from "../types";

export interface Entry {
  id: number; score: number; t: string; raw: string; st: Status; read: number; total: number; vol: number; k: Known | undefined; ty: "m" | "a" | undefined;
  /** Dates as days since 1970-01-01 (UTC), when the export has them. */
  start?: number; finish?: number;
  tags: number; cm: number; times: number; pri?: string; mt?: string;
}

export const TROPES: [string, RegExp][] = [
  ["isekai", /isekai|tensei|tenisha|\bteni\b|reincarnat|shoukan|umarekawa/i],
  ["overpowered", /saikyou|musou|cheat|strongest|\bl(v|evel) ?\d{2,}|s-?rank/i],
  ["heroes", /maou|yuusha|eiyuu|demon lord|\bhero\b/i],
  ["dungeons", /dungeon|meikyuu|\bskill\b|\blevel\b/i],
  ["kicked out", /tsuihou|ridatsu|oharaibako|oidasare|kaiko sareta/i],
  ["villainess", /akuyaku rei|villainess/i],
];

const DAY = 864e5;
/** "2021-03-14" to a day number. Anything else (MAL writes 0000-00-00 for unset) is no date. */
export function dayNum(iso: string | undefined): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!m) return undefined;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return undefined;
  return Math.floor(Date.UTC(y, mo - 1, d) / DAY);
}

const DROP_BUCKETS: [string, (x: Entry) => boolean][] = [
  ["at 0", x => x.read === 0], ["at 1", x => x.read === 1], ["2 to 3", x => x.read > 1 && x.read < 4],
  ["4 to 10", x => x.read > 3 && x.read < 11], ["11 plus", x => x.read > 10],
];

export function crunch(rows: Row[]) {
  const all: Entry[] = rows.map(([title, st, read, total, vol = 0, ty, id = 0, score = 0, x]) => ({
    t: title.replace(/^\[(.*)\]$/, "$1").replace(/(\S):(?=\S)/g, "$1 "), raw: title, st, read, total, vol, k: KNOWN.get(norm(title)), ty, id, score,
    start: dayNum(x?.s), finish: dayNum(x?.f), tags: x?.tg ?? 0, cm: x?.cm ?? 0, times: x?.n ?? 0, pri: x?.pr, mt: x?.mt,
  }));
  const by = (s: Status) => all.filter(x => x.st === s);
  const named = all.filter(x => x.k), chapters = all.reduce((n, x) => n + x.read, 0);
  const done = by("C"), reading = by("R"), hold = by("H"), dropped = by("D"), planned = by("P"), started = all.length - planned.length;
  const left = (x: Entry) => x.total - x.read;
  const close = all.filter(x => x.st !== "C" && x.total > 0 && x.read > 0 && left(x) > 0 && left(x) <= 15 && x.read / x.total >= 0.9)
    .sort((a, b) => left(a) - left(b) || b.read - a.read);
  const unmarked = all.filter(x => x.st !== "C" && x.total > 0 && x.read >= x.total);
  const faked = done.filter(x => x.total > 0 && x.read < x.total);
  const tropes = TROPES.map(([k, re]) => ({ k, n: all.filter(x => re.test(x.raw)).length })).filter(x => x.n).sort((a, b) => b.n - a.n);
  const top = named.filter(x => x.read > 0).sort((a, b) => b.read - a.read);
  const longest = named.slice().sort((a, b) => b.t.length - a.t.length)[0];
  const days = all.flatMap(x => [x.start, x.finish]).filter((d): d is number => d !== undefined);
  return {
    all, total: all.length, chapters, hours: Math.round(chapters * 5 / 60), done, reading, hold, dropped, planned,
    rate: started ? Math.round(done.length / started * 100) : 0,
    quick: dropped.filter(x => x.read <= 3).length,
    dropAvg: dropped.length ? Math.round(dropped.reduce((n, x) => n + x.read, 0) / dropped.length) : 0,
    drops: DROP_BUCKETS.map(([k, f]) => ({ k, n: dropped.filter(f).length })),
    close, closeNamed: close.filter(x => x.k), unmarked, faked, tropes,
    tropeAny: all.filter(x => TROPES.some(([, re]) => re.test(x.raw))).length,
    top, longest: longest && longest.t.length > 30 ? longest : null,
    avgLen: all.length ? Math.round(all.reduce((n, x) => n + x.t.length, 0) / all.length) : 0,
    sneaky: planned.filter(x => x.read > 0).length, named,
    /** How many entries carry any date, and the most recent date in the list (the best guess at "now" for an old export). */
    dated: all.filter(x => x.start !== undefined || x.finish !== undefined).length,
    latest: days.length ? Math.max(...days) : undefined as number | undefined,
  };
}
export type Stats = ReturnType<typeof crunch>;
