import { plain } from "../text";
import { analyse, timeline, type Insight, type Timeline } from "../analysis";
import type { Entry, Stats } from "../stats";
import type { Meta, MetaMap } from "../meta";
import type { Answers, Kind, Vocab } from "../../types";
import { cut, fork, rng, type Rnd } from "./core";

/** Everything the engine needs. `now` (ms) is optional: dated findings count from it, else from the newest date in the export. */
export interface RoastInput { D: Stats; meta: MetaMap; answers: Answers; v: Vocab; kind: Kind; seed: number; now?: number }

/** One damning observation, already written up. `w` is how damning it is, `para` where it goes, `label` feeds the verdict title. */
export interface Finding { id: string; w: number; text: string; para: 1 | 2; label?: string; good?: boolean }

export interface Ctx extends RoastInput {
  /** The shared stream. Only the original detectors draw from it; everything newer uses `fork`. */
  r: Rnd;
  fork: (id: string) => Rnd;
  M: (x: Entry) => Meta | undefined;
  mean: (x: Entry) => number | undefined;
  /** A title may only be named if it is on the known list or MyAnimeList marks it safe. */
  ok: (x: Entry) => boolean;
  nm: (x: Entry) => string;
  verb: string;
  started: number;
  /** Cross-tab analysis and the dated timeline: computed on first use, so legacy-only runs never pay for them. */
  readonly ins: Insight;
  readonly tl: Timeline;
}

/** A detector looks at the list and returns zero, one or several findings. Registered in `detectors/index.ts`. */
export type Detector = (c: Ctx) => Finding | Finding[] | undefined;
export interface Registered { id: string; run: Detector }

export function tools(meta: MetaMap) {
  const M = (x: Entry): Meta | undefined => (x.id ? meta[x.id] : undefined);
  const mean = (x: Entry) => M(x)?.mean;
  const ok = (x: Entry) => !!x.k || M(x)?.nsfw === "white";
  const nm = (x: Entry) => (ok(x) ? cut(plain(x.t)) : "something i will not name");
  return { M, mean, ok, nm };
}

export function makeCtx(inp: RoastInput): Ctx {
  const { D, meta, kind, seed } = inp;
  let ins: Insight | undefined, tl: Timeline | undefined;
  return {
    ...inp, r: rng(seed), fork: id => fork(seed, id), ...tools(meta),
    verb: kind === "anime" ? "watch" : "read", started: D.total - D.planned.length,
    get ins() { return (ins ??= analyse(D, meta, kind)); },
    get tl() { return (tl ??= timeline(D, kind, inp.now)); },
  };
}

/** The one entry the interview and the roast pick on: nearly finished, unmarked, or dropped late. */
export const stuckOn = (D: Stats): Entry | undefined => D.closeNamed[0] || D.unmarked.find(x => x.k) || D.dropped.filter(x => x.k && x.read > 0).sort((a, b) => b.read - a.read)[0];
