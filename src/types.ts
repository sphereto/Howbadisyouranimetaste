export type Status = "R" | "C" | "H" | "D" | "P"; // reading/watching, completed, on hold, dropped, planned
export type Kind = "manga" | "anime";

/** Extra facts from the export. All optional and all kept on this device. Comment and tag text is never kept, only counts. */
export interface Extra {
  s?: string;   // start date, YYYY-MM-DD
  f?: string;   // finish date, YYYY-MM-DD
  tg?: number;  // how many tags the entry carries
  cm?: number;  // length of the comment (the words themselves are dropped)
  n?: number;   // times it was watched or read again
  pr?: string;  // priority: low, medium or high
  mt?: string;  // media type from the export, lowercase (tv, movie, ova...)
}
/** One list entry: title, status, units consumed, units total, volumes, which list it came from, MAL id, your score, and the extras. */
export type Row = [title: string, status: Status, read: number, total: number, vol?: number, ty?: "m" | "a", id?: number, score?: number, x?: Extra];

export interface Known { c: string; cl: string; al: string }
export interface Cast { t: string; c: string; kill: string; marry: string }
export interface Vocab { noun: string; unit: string; unit1: string; ing: string; plan: string; doer: string; list: string; go: string; advice: string }
export interface Answers {
  finishing?: string; reading?: string; expo?: string;
  stopped?: { title: string; reply: string };
  really?: { title: string; reply: string };
  kmk?: { kiss: string; marry: string; kill: string };
}

export interface Grade { name: string; grade: string; reason: string }
export interface Pick { title: string; reason: string }

/** One scored trait on the profile card, 0 to 100. */
export interface Trait { name: string; value: number; note: string }
/** What kind of consumer the engine decided you are. */
export interface Profile { id: string; name: string; line: string; traits: Trait[]; runnerUp?: string }

/** One step of the rescue plan. `left` is units still to go, `minutes` the time it costs. */
export interface PlanStep { title: string; action: "mark done" | "finish" | "resume" | "start"; left: number; minutes: number; reason: string }
export interface CutItem { title: string; reason: string }
export interface Plan { queue: PlanStep[]; cut: CutItem[]; minutes: number; line: string }

/** The oracle's call on a title you have not started. `dropP` is the chance you drop it, `at` where you probably quit. */
export interface Fate { title: string; kind: "doomed" | "lucky"; dropP: number; at: number; why: string }

export interface Roast {
  source: "engine"; title: string; body: string[]; grades: Grade[]; picks: Pick[];
  profile?: Profile; plan?: Plan; fates?: Fate[];
}

/** A row of the head-to-head or before-and-after scoreboard. */
export interface BoardRow { k: string; a: string; b: string; win: "a" | "b" | "tie" }
export interface Versus { mode: "duel" | "delta"; title: string; body: string[]; board: BoardRow[]; winner: "a" | "b" | "tie" }
