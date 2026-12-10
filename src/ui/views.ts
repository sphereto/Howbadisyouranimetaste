import { esc } from "../lib/text";
import type { BoardRow, Fate, Grade, Plan, Profile, Vocab } from "../types";

/* Pure HTML builders for the scenes: data in, markup out, nothing touches the page. Everything that came from the user's file
   or from MyAnimeList goes through esc(), and every builder has a test, so a hostile title cannot become markup. */

export type ListRow = [n: string | number, title: string, sub: string, value: string];

export const list = (rows: ListRow[]) =>
  `<ol class="list">${rows.map(([n, t, s, v]) => `<li>${n === "" ? "" : `<span class="n">${esc(String(n))}</span>`}<span class="t"><span class="clamp">${esc(t)}</span>${s ? `<small>${esc(s)}</small>` : ""}</span><span class="v">${esc(v)}</span></li>`).join("")}</ol>`;

/** Heading, sub line and optional extra markup. `h` is trusted markup (the callers build it with esc()). */
export const words = (h: string, p: string, extra = "") => `<h1>${h}</h1><p class="sub">${p}</p>${extra}`;

export const gradesGrid = (grades: Grade[], names = ["Finishing", "Variety", "Patience", "Restraint"]) =>
  `<div class="grid2">${names.map((n, i) => { const g = grades[i] ?? ({} as Partial<Grade>); return `<div>${esc(n)}<b>${esc(String(g.grade || "-").slice(0, 3))}</b><small>${esc(String(g.reason || "").slice(0, 70))}</small></div>`; }).join("")}</div>`;

/** Traits as rows with a meter under each name. Values are 0 to 100. */
export const traitList = (profile: Profile) =>
  `<ol class="list">${profile.traits.map(t => `<li><span class="t"><span class="clamp">${esc(t.name)}</span><small>${esc(t.note)}</small><i class="meter grow-x" style="width:${Math.max(3, Math.min(100, Math.round(t.value)))}%"></i></span><span class="v">${Math.round(t.value)}</span></li>`).join("")}</ol>`;

export const profileWords = (p: Profile) =>
  words(`You are <span>${esc(p.name)}</span>`, esc(p.line) + (p.runnerUp ? ` with a side of ${esc(p.runnerUp)}` : ""));

export const minutesText = (m: number) => (m < 2 ? "1 minute" : m < 90 ? `${m} minutes` : `${Math.round(m / 60)} hours`);

export function planList(plan: Plan, _v?: Vocab) {
  const q = list(plan.queue.map((s, i) => [i + 1, s.title, `${s.action}: ${s.reason}`, s.action === "mark done" ? "1 min" : minutesText(s.minutes)]));
  const c = plan.cut.length ? `<p class="lh">cut these</p>${list(plan.cut.map(s => ["", s.title, s.reason, "cut"]))}` : "";
  return q + c;
}

export const fatesList = (fates: Fate[]) =>
  list(fates.map((f, i) => [f.kind === "lucky" ? "ok" : i + 1, f.title, f.why, f.kind === "lucky" ? `${f.dropP}% drop` : `${f.dropP}% drop at ${f.at}`]));

/** Scoreboard. `names` are the two column headings. The better side of each row is highlighted. */
export const board = (rows: BoardRow[], names: [string, string]) =>
  `<div class="board"><div class="bh"><span></span><span>${esc(names[0])}</span><span>${esc(names[1])}</span></div>${rows.map(r =>
    `<div><span>${esc(r.k)}</span><b${r.win === "a" ? ' class="win"' : ""}>${esc(r.a)}</b><b${r.win === "b" ? ' class="win"' : ""}>${esc(r.b)}</b></div>`).join("")}</div>`;
