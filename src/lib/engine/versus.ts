import { norm } from "../text";
import type { Entry, Stats } from "../stats";
import type { MetaMap } from "../meta";
import type { BoardRow, Kind, Versus, Vocab } from "../../types";
import { fork, nWords, one, twoSwaps, units } from "./core";
import { tools, type Finding } from "./ctx";
import { CONNECT, DELTA_CLOSE, DELTA_OPEN, DELTA_OPEN2, DUEL_CLOSE, DUEL_OPEN, DUEL_OPEN2 } from "./voice";

/* Second-list modes. Both run entirely on this device and store nothing.
   duel: your list against someone else's. delta: your list now against an older export of it. */

export interface VersusInput { a: Stats; b: Stats; meta: MetaMap; kind: Kind; v: Vocab; seed: number }

const keyOf = (x: Entry) => (x.id > 0 ? `i${x.id}` : `t${norm(x.t)}`);
const index = (S: Stats) => new Map(S.all.map(x => [keyOf(x), x]));
const started = (S: Stats) => S.total - S.planned.length;
const dropShare = (S: Stats) => (started(S) ? Math.round(S.dropped.length / started(S) * 100) : 0);

/** One scoreboard row. `higher` says whether the bigger number is the better one. */
function row(k: string, a: number, b: number, at: string, bt: string, higher: boolean): BoardRow {
  return { k, a: at, b: bt, win: a === b ? "tie" : (a > b) === higher ? "a" : "b" };
}
const tally = (rows: BoardRow[]): "a" | "b" | "tie" => {
  const a = rows.filter(r => r.win === "a").length, b = rows.filter(r => r.win === "b").length;
  return a > b ? "a" : b > a ? "b" : "tie";
};

function write(seed: number, id: string, f: Finding[], open1: string[], open2: string[], close: string[]): string[] {
  const r = fork(seed, id), ranked = f.slice().sort((x, y) => y.w - x.w);
  const p1 = ranked.filter(x => x.para === 1).slice(0, 2), p2 = ranked.filter(x => x.para === 2);
  const budget: Finding[] = []; let w = 0;
  for (const x of p2) { const n = nWords(x.text); if (budget.length >= 1 && w + n > 34) continue; budget.push(x); w += n; if (budget.length >= 2) break; }
  /* Findings after the first get a connector; the opener and the closer stand alone, like in the roast. */
  const join = (open: string, fs: Finding[], end?: string) => [open, ...fs.map((x, i) => (i ? `${one(r, CONNECT)} ${x.text}` : x.text)), ...(end ? [end] : [])].join("\n");
  return [twoSwaps(join(one(r, open1), p1)), twoSwaps(join(one(r, open2), budget, one(r, close)))];
}

const fnd = (id: string, para: 1 | 2, w: number, text: string): Finding => ({ id, para, w, text });

export function duel({ a, b, meta, v, seed }: VersusInput): Versus {
  const { ok, nm } = tools(meta), A = index(a), B = index(b);
  const quit = (S: Stats) => (S.dropped.length ? S.dropAvg : 1e9), quitText = (S: Stats) => (S.dropped.length ? `${S.dropAvg}` : "never");
  const board = [
    row("Finish rate", a.rate, b.rate, `${a.rate}%`, `${b.rate}%`, true),
    row("Drop rate", dropShare(a), dropShare(b), `${dropShare(a)}%`, `${dropShare(b)}%`, false),
    row("Backlog", a.planned.length, b.planned.length, `${a.planned.length}`, `${b.planned.length}`, false),
    row("In progress", a.reading.length, b.reading.length, `${a.reading.length}`, `${b.reading.length}`, false),
    row("Quits after", quit(a), quit(b), quitText(a), quitText(b), true),
  ];
  const winner = tally(board), wa = board.filter(r => r.win === "a").length, wb = board.filter(r => r.win === "b").length;
  const shared = [...A].filter(([k]) => B.has(k)).map(([k, ea]) => ({ ea, eb: B.get(k)! }));
  const smaller = Math.max(1, Math.min(a.total, b.total)), pct = Math.round(shared.length / smaller * 100);
  const f: Finding[] = [];

  f.push(fnd("verdict", 1, 10, winner === "a" ? `you beat them ${wa} to ${wb} and thats the only {win|damn win} either of you will get today`
    : winner === "b" ? `they beat you ${wb} to ${wa} so you lost to someone who {also|also damn well} has a problem`
    : `${wa} to ${wb} so this is a tie between two {disasters|damn disasters}`));
  f.push(fnd("overlap", 1, 5, shared.length === 0 ? "you share zero titles so you are not rivals you are strangers with the same {hobby|damn hobby}"
    : `you share ${shared.length} titles which is ${pct} percent of the smaller list so your overlap is ${pct < 20 ? "{thin|damn thin}" : "{real|real and still damn sad}"}`));

  const named = shared.filter(s => ok(s.ea) || ok(s.eb));
  const split = named.filter(s => (s.ea.st === "C") !== (s.eb.st === "C") && (s.ea.st === "D" || s.eb.st === "D"));
  const bothD = named.filter(s => s.ea.st === "D" && s.eb.st === "D"), bothP = named.filter(s => s.ea.st === "P" && s.eb.st === "P");
  for (const s of split.slice(0, 2)) f.push(fnd(`split-${keyOf(s.ea)}`, 1, 8, s.ea.st === "C" ? `you finished ${nm(s.ea)} and they dropped it so you win that round and nothing else` : `they finished ${nm(s.ea)} and you dropped it which is {embarrassing|damn embarrassing}`));
  if (bothD[0]) f.push(fnd("both-dropped", 1, 7, `you both dropped ${nm(bothD[0].ea)} which is the only thing you agree on`));
  if (bothP[0]) f.push(fnd("both-planned", 2, 6, `${nm(bothP[0].ea)} is in both of your ${v.plan} piles so neither of you will touch it`));
  if (Math.abs(a.planned.length - b.planned.length) >= 5) {
    const you = a.planned.length > b.planned.length;
    f.push(fnd("backlog-gap", 2, 6.5, `you have ${a.planned.length} in ${v.plan} and they have ${b.planned.length} so ${you ? "you are" : "they are"} the {hoarder here|damn hoarder here}`));
  }
  if (started(a) >= 4 && started(b) >= 4 && Math.abs(a.rate - b.rate) >= 15) {
    const hi = Math.max(a.rate, b.rate), lo = Math.min(a.rate, b.rate), you = a.rate > b.rate;
    f.push(fnd("rate-gap", 2, 7, `${you ? "you finish" : "they finish"} ${hi} percent and ${you ? "they" : "you"} finish ${lo} percent so one of you is {trying|actually trying}`));
  }
  const title = winner === "a" ? "you win and its still bad" : winner === "b" ? "you lost to someone bad" : "a tie between two disasters";
  return { mode: "duel", title, body: write(seed, "duel", f, DUEL_OPEN, DUEL_OPEN2, DUEL_CLOSE), board, winner };
}

/** `a` is the current export, `b` the older one. */
export function delta({ a, b, meta, v, seed }: VersusInput): Versus {
  const { ok, nm } = tools(meta), now = index(a), before = index(b);
  const pairs = [...now].filter(([k]) => before.has(k)).map(([k, e]) => ({ e, p: before.get(k)! }));
  const finished = pairs.filter(({ e, p }) => e.st === "C" && p.st !== "C"), dropped = pairs.filter(({ e, p }) => e.st === "D" && p.st !== "D");
  const stuck = pairs.filter(({ e, p }) => (e.st === "R" || e.st === "H") && (p.st === "R" || p.st === "H") && e.read > 0 && e.read === p.read);
  const added = [...now].filter(([k]) => !before.has(k)).length, removed = [...before].filter(([k]) => !now.has(k)).length;
  const progress = pairs.reduce((n, { e, p }) => n + Math.max(0, e.read - p.read), 0);
  const board = [
    row("Finish rate", a.rate, b.rate, `${a.rate}%`, `${b.rate}%`, true),
    row("Finished", a.done.length, b.done.length, `${a.done.length}`, `${b.done.length}`, true),
    row("Dropped", a.dropped.length, b.dropped.length, `${a.dropped.length}`, `${b.dropped.length}`, false),
    row("Backlog", a.planned.length, b.planned.length, `${a.planned.length}`, `${b.planned.length}`, false),
    row("In progress", a.reading.length, b.reading.length, `${a.reading.length}`, `${b.reading.length}`, false),
  ];
  const f: Finding[] = [], fin = finished.length;
  /* Who "won" a before-and-after is about what you did, not how big the list got: finishing counts for you, quitting and
     adding faster than you finish count against. The scoreboard stays purely informational. */
  const net = fin - dropped.length - Math.max(0, added - fin), winner: "a" | "b" | "tie" = net > 0 ? "a" : net < 0 ? "b" : "tie";
  /* The headline and the verdict both come from `net`, so they cannot disagree. */
  const d = dropped.length;
  f.push(fnd("headline", 1, 10,
    pairs.length < 3 ? "these two files barely overlap so either this is not your old list or you {started over|burned it all down}"
    : fin === 0 && d === 0 && progress === 0 && added === 0 ? "nothing moved since the last export so you have been {busy|damn busy} doing absolutely nothing"
    : net > 0 ? `you finished ${fin} and added ${added} which is {progress|actual damn progress} and i hate admitting that`
    : net < 0 && d > fin ? `you dropped ${d} and finished ${fin} so you are {going backwards|damn well going backwards}`
    : added > fin ? `you finished ${fin} and added ${added} so the pile is winning and you are {losing|damn losing}`
    : `you finished ${fin} and dropped ${d} since the last export so your progress {cancelled|damn well cancelled} itself out`));
  const nf = finished.find(({ e }) => ok(e)), nd = dropped.find(({ e }) => ok(e));
  if (nf) f.push(fnd("named-finish", 1, 8, `${nm(nf.e)} got finished since last time so one thing in this list {works|actually damn works}`));
  if (nd) f.push(fnd("named-drop", 1, 7, `you dropped ${nm(nd.e)} since last time after giving it ${units(v, nd.e.read)}`));
  if (stuck.length >= 2) f.push(fnd("stuck", 2, 7, `${stuck.length} things sit at the exact same spot as last time so they were not in progress they were {decor|damn decor}`));
  if (Math.abs(a.rate - b.rate) >= 3) f.push(fnd("rate", 2, 6, `your finish rate went from ${b.rate} percent to ${a.rate} percent so you are ${a.rate > b.rate ? "improving" : "getting worse"} {slowly|damn slowly}`));
  const dp = a.planned.length - b.planned.length;
  if (Math.abs(dp) >= 3) f.push(fnd("backlog", 2, 5.5, `the ${v.plan} pile ${dp > 0 ? "grew" : "shrank"} by ${Math.abs(dp)} so ${dp > 0 ? "you keep adding faster than you {finish|damn finish}" : "at least one thing is {moving|actually damn moving}"}`));
  if (removed >= 3) f.push(fnd("removed", 2, 4, `you deleted ${removed} titles which is a cleanup not a {finish|damn finish}`));
  const title = winner === "a" ? "slightly less bad than before" : winner === "b" ? "worse than before somehow" : added > fin ? "the pile is winning" : "nothing changed and thats the problem";
  return { mode: "delta", title, body: write(seed, "delta", f, DELTA_OPEN, DELTA_OPEN2, DELTA_CLOSE), board, winner };
}
