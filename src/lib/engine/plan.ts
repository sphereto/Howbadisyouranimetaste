import type { Plan, PlanStep, CutItem } from "../../types";
import type { Entry } from "../stats";
import { fx, one } from "./core";
import type { Ctx } from "./ctx";

/* Rescue plan: the roast turned into advice. A queue ordered by how cheaply each thing can be turned into a finished
   thing (a button press first, then the nearly done, then the half done, then the short and good), and a cut list of
   what to delete from the pile. Only titles that may be named appear. */

const UNIT_MIN = { anime: 24, manga: 5 } as const;
const LIMITS = { queue: 6, cut: 4 };

function hours(minutes: number) { return minutes >= 90 ? `${Math.round(minutes / 60)} hours` : `${minutes} minutes`; }

export function buildPlan(c: Ctx): Plan | undefined {
  const { D, v, kind, mean, ok, M, ins } = c, r = c.fork("plan"), perUnit = UNIT_MIN[kind];
  const total = (x: Entry) => M(x)?.len ?? x.total;
  const step = (x: Entry, action: PlanStep["action"], left: number, reason: string): PlanStep => ({ title: x.t, action, left, minutes: action === "mark done" ? 1 : left * perUnit, reason: reason.slice(0, 80) });
  const used = new Set<Entry>();
  const queue: PlanStep[] = [];
  const add = (xs: PlanStep[], n: number) => { for (const s of xs.slice(0, n)) if (queue.length < LIMITS.queue) queue.push(s); };

  const unmarked = D.unmarked.filter(ok).slice(0, 2); unmarked.forEach(x => used.add(x));
  add(unmarked.map(x => step(x, "mark done", 0, one(r, ["you finished it so press the button", "done in real life and open on paper", "the cheapest win you will ever get"]))), 2);

  const close = D.close.filter(x => ok(x) && !used.has(x)).slice(0, 3); close.forEach(x => used.add(x));
  add(close.map(x => step(x, "finish", x.total - x.read, one(r, [`${x.total - x.read} ${x.total - x.read === 1 ? v.unit1 : v.unit} from a finished thing`, `${x.read} deep so ${x.total - x.read} more is nothing`, "right at the line so walk across it"]))), 3);

  const half = [...D.reading, ...D.hold].filter(x => ok(x) && !used.has(x) && total(x) > 0 && x.read > 0 && total(x) > x.read && x.read / total(x) >= 0.5)
    .sort((a, b) => (total(a) - a.read) - (total(b) - b.read)).slice(0, 3); half.forEach(x => used.add(x));
  add(half.map((x, i) => step(x, "resume", total(x) - x.read, [
    `${Math.round(x.read / total(x) * 100)} percent in so quitting now is waste`, `${total(x) - x.read} ${v.unit} left in a thing you call active`, "past halfway and somehow not done"][(i + Math.floor(r() * 3)) % 3])), 3);

  const [short] = kind === "anime" ? [13] : [40];
  const fresh = D.planned.filter(x => ok(x) && !used.has(x) && (mean(x) ?? 0) >= 7.4 && (total(x) || 999) <= short)
    .sort((a, b) => (mean(b) ?? 0) - (mean(a) ?? 0) || total(a) - total(b)).slice(0, 3);
  add(fresh.map((x, i) => step(x, "start", total(x), [`${fx(mean(x)!)} for ${total(x)} ${v.unit} so no excuses`, `short and rated ${fx(mean(x)!)} whats the problem`, `${total(x)} ${v.unit} is one weekend`][i % 3])), 3);

  const cut: CutItem[] = [];
  const longAt = kind === "anime" ? 100 : 300;
  const candidates = [...D.hold, ...D.planned].filter(x => ok(x) && !used.has(x))
    .map(x => {
      const m = mean(x), n = total(x);
      if (m !== undefined && m < 6.5) return { x, sev: 7 - m, reason: `rated ${fx(m)} so you are not curious just collecting` };
      if (x.st === "P" && n >= longAt && D.rate < 40) return { x, sev: 3 + n / 1000, reason: `${n} ${v.unit} and a ${D.rate} percent finish rate so no` };
      if (x.st === "H" && x.read <= 3) return { x, sev: 2, reason: `on hold at ${x.read} which is a polite word for dead` };
    }).filter((s): s is { x: Entry; sev: number; reason: string } => !!s).sort((a, b) => b.sev - a.sev);
  for (const s of candidates.slice(0, LIMITS.cut)) cut.push({ title: s.x.t, reason: s.reason.slice(0, 80) });

  void ins;
  if (!queue.length) return;
  const minutes = queue.reduce((n, s) => n + s.minutes, 0);
  const line = one(r, [
    `${hours(minutes)} of work stands between you and a list you can look at without flinching`,
    `that is ${hours(minutes)} to clear ${queue.length} things you already half did${cut.length ? ` plus ${cut.length} you should just delete` : ""}`]);
  return { queue, cut, minutes, line };
}
