import { plain } from "./text";
import type { Entry, Stats } from "./stats";
import type { Meta, MetaMap } from "./meta";
import type { Answers, Grade, Kind, Pick, Roast, Vocab } from "../types";

/* The roast engine: no AI. It turns your list stats, your chat answers and (when available) MyAnimeList's
   data into findings, ranks them by how damning they are, and writes them up from templates in the house
   voice (lowercase, no punctuation, {harsh|softer} second thoughts). Same seed, same roast. */

export type Rnd = () => number;
export const rng = (seed: number): Rnd => {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const one = <T>(r: Rnd, a: readonly T[]): T => a[Math.floor(r() * a.length)];
const SWAP = /\{([^{}|]*)\|([^{}|]*)\}/g;
const nWords = (s: string) => s.replace(SWAP, "$2").split(/\s+/).filter(Boolean).length;
const fx = (n: number) => n.toFixed(1);
/** "a 6.1" but "an 8.4". */
const art = (n: string | number) => (/^(8|11|18)/.test(String(n)) ? "an" : "a");
const GENRE_SKIP = new Set(["Romance", "Ecchi", "Hentai", "Erotica", "Harem", "Reverse Harem", "Boys Love", "Girls Love"]);

export interface RoastInput { D: Stats; meta: MetaMap; answers: Answers; v: Vocab; kind: Kind; seed: number }
interface Finding { w: number; text: string; para: 1 | 2; label?: string; good?: boolean }

/** The one entry the interview and the roast pick on: nearly finished, unmarked, or dropped late. */
export const stuckOn = (D: Stats): Entry | undefined => D.closeNamed[0] || D.unmarked.find(x => x.k) || D.dropped.filter(x => x.k && x.read > 0).sort((a, b) => b.read - a.read)[0];

function tools(meta: MetaMap) {
  const M = (x: Entry): Meta | undefined => (x.id ? meta[x.id] : undefined);
  const mean = (x: Entry) => M(x)?.mean;
  /** A title may only be named if it is on the known list or MAL marks it safe. */
  const ok = (x: Entry) => !!x.k || M(x)?.nsfw === "white";
  const nm = (x: Entry) => (ok(x) ? cut(plain(x.t)) : "something i will not name");
  return { M, mean, ok, nm };
}

/** Shortens long titles at a word boundary. */
const cut = (s: string, n = 40) => (s.length <= n ? s.trim() : s.slice(0, n).replace(/\s+\S*$/, "").trim());
const median = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

function findings({ D, meta, answers, v, kind }: RoastInput, r: Rnd): Finding[] {
  const { M, mean, ok, nm } = tools(meta), out: Finding[] = [];
  const add = (f: Finding) => out.push(f);
  const verb = kind === "anime" ? "watch" : "read";
  const started = D.total - D.planned.length;

  /* ---- specific titles (paragraph 1) ---- */
  const over = D.all.filter(x => x.score > 0 && mean(x) && ok(x)).map(x => ({ x, gap: x.score - mean(x)! })).sort((a, b) => b.gap - a.gap)[0];
  if (over && over.gap >= 2) add({ para: 1, w: 7 + Math.min(3, over.gap), label: "rating-inflating", text: one(r, [
    `you gave ${nm(over.x)} ${art(over.x.score)} ${over.x.score} and the rest of myanimelist gave it ${art(fx(mean(over.x)!))} ${fx(mean(over.x)!)}`,
    `${nm(over.x)} got ${art(over.x.score)} ${over.x.score} from you and ${art(fx(mean(over.x)!))} ${fx(mean(over.x)!)} from everyone else {with eyes|with taste}`]) });

  const mp = D.dropped.filter(x => ok(x) && (mean(x) ?? 0) >= 8).sort((a, b) => mean(b)! - mean(a)!)[0];
  if (mp) add({ para: 1, w: 8, label: "masterpiece-dropping", text: one(r, [
    `you dropped ${nm(mp)} at ${mp.read} ${v.unit} and myanimelist rates it ${fx(mean(mp)!)}`,
    `${nm(mp)} is ${art(fx(mean(mp)!))} ${fx(mean(mp)!)} on myanimelist and you left it at ${mp.read} ${v.unit}`]) });

  const rk = D.dropped.filter(x => ok(x) && x !== mp && (M(x)?.rank ?? 1e9) <= 400).sort((a, b) => M(a)!.rank! - M(b)!.rank!)[0];
  if (rk) add({ para: 1, w: 7.5, text: `${nm(rk)} is ranked number ${M(rk)!.rank} on myanimelist and you bailed at ${rk.read}` });

  const cl = D.closeNamed[0];
  if (cl) add({ para: 1, w: 7, label: "finish-line-fearing", text: one(r, [
    `${nm(cl)} sits at ${cl.read} of ${cl.total} and you {left|abandoned} it right at the finish line`,
    `you got ${cl.read} ${v.unit} into ${nm(cl)} out of ${cl.total} and just {stopped|walked away}`]) });

  const un = D.unmarked.find(ok);
  if (un) add({ para: 1, w: 5, text: `you finished ${nm(un)} and never marked it done which is {chaos|how you live}` });

  const tr = D.done.find(x => ok(x) && (mean(x) ?? 10) <= 6.4);
  if (tr) add({ para: 1, w: 6.5, label: "low-standards", text: `you finished ${nm(tr)} which is ${art(fx(mean(tr)!))} ${fx(mean(tr)!)} on myanimelist so finishing things is not always a virtue` });

  if (D.longest && ok(D.longest)) add({ para: 1, w: 4, text: `${cut(plain(D.longest.t))} is not a title its a paragraph` });
  const sk = stuckOn(D);
  if (sk?.k?.cl) add({ para: 1, w: 4.5, text: kind === "anime" ? sk.k.cl.replace(/chapter/g, "episode") : sk.k.cl });
  const tp = D.top[0];
  if (tp && tp.read > 5) add({ para: 1, w: 4, text: `${nm(tp)} has ${tp.read} ${v.unit} logged and nothing else on this list got that energy` });

  /* ---- habits (paragraph 2) ---- */
  if (started >= 4 && D.rate < 35) add({ para: 2, w: 8, label: kind === "anime" ? "first-episode-hoarding" : "first-chapter-hoarding", text: `${D.done.length} finished out of ${started} started is a ${D.rate} percent finish rate and thats {generous|a crime}` });
  if (started >= 5 && D.rate >= 60) add({ para: 2, w: 6, good: true, text: `you finish ${D.rate} percent of what you start and i hate that i cant make fun of it` });
  if (D.planned.length >= 12) add({ para: 2, w: 7, label: "backlog-hoarding", text: `${D.planned.length} in ${v.plan} is not a plan its a {wishlist|graveyard with optimism}` });
  if (D.quick >= 3) add({ para: 2, w: 6, label: "sample-platter", text: `${D.quick} dropped by ${v.unit1} 3 so you dont ${verb} you sample` });
  if (D.dropped.length >= 3 && D.dropAvg >= 1) add({ para: 2, w: 4, text: `when you quit you quit after ${D.dropAvg} ${D.dropAvg === 1 ? v.unit1 : v.unit} on average` });
  if (D.reading.length >= 6) add({ para: 2, w: 5.5, label: "bookmark-juggling", text: `${D.reading.length} ${v.ing} at once is not multitasking its {avoidance|a cry for help}` });
  if (D.tropes[0] && D.tropes[0].n >= 2) add({ para: 2, w: 5, label: `${D.tropes[0].k.replace(/ /g, "-")}-apologist`, text: `${D.tropes[0].n} ${D.tropes[0].k} titles and you still call that a personality` });

  /* ---- what MyAnimeList adds ---- */
  const hi = D.dropped.filter(x => (mean(x) ?? 0) >= 7.8).length;
  if (hi >= 3) add({ para: 2, w: 7, label: "masterpiece-dropping", text: `${hi} of the things you dropped are rated 7.8 or higher so its not them its you` });

  const withG = D.all.filter(x => (M(x)?.genres.length ?? 0) > 0);
  if (withG.length >= 8) {
    const count = new Map<string, number>();
    for (const x of withG) for (const g of M(x)!.genres) if (!GENRE_SKIP.has(g)) count.set(g, (count.get(g) ?? 0) + 1);
    const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] / withG.length >= 0.4) add({ para: 2, w: 6.5, label: `${top[0].toLowerCase().replace(/[^a-z]+/g, "-")}-addicted`, text: `${Math.round(top[1] / withG.length * 100)} percent of your list is ${plain(top[0])} thats not taste thats a {diet|rut}` });
  }
  const pops = D.all.map(x => M(x)?.pop).filter((p): p is number => !!p);
  if (pops.length >= 8) {
    const front = Math.round(pops.filter(p => p <= 250).length / pops.length * 100);
    if (front >= 55) add({ para: 2, w: 6, label: "front-page-following", text: `${front} percent of what you ${verb} is in the top 250 most popular so your taste is whatever the front page said` });
    else if (median(pops) > 4000) add({ para: 2, w: 6, label: "obscure-for-clout", text: `your median title ranks ${median(pops)} in popularity so youre either a {hipster|lost soul} or nobody told you` });
  }
  const scored = D.all.filter(x => x.score > 0);
  if (scored.length >= 10) {
    const avg = scored.reduce((n, x) => n + x.score, 0) / scored.length, tens = scored.filter(x => x.score === 10).length;
    if (avg >= 8.4) add({ para: 2, w: 6, label: "rating-inflating", text: `your average rating is ${fx(avg)} which makes you a fan club not a critic` });
    else if (tens >= 5) add({ para: 2, w: 5.5, text: `${tens} perfect tens and the word masterpiece has left the building` });
  }
  if (D.done.length >= 5 && D.done.filter(x => x.score > 0).length / D.done.length < 0.4) add({ para: 2, w: 3, text: `you rated barely any of what you finished which is cowardice` });
  const lens = D.done.map(x => M(x)?.len ?? 0).filter(Boolean);
  if (kind === "anime" && lens.length >= 4 && Math.max(...lens) <= 13) add({ para: 2, w: 5, label: "one-cour-wonder", text: `everything you finish is ${Math.max(...lens)} ${v.unit} or less you have never survived a second season` });
  const longDrop = D.dropped.find(x => ok(x) && (M(x)?.len ?? 0) >= 100);
  if (longDrop) add({ para: 2, w: 5, text: `${nm(longDrop)} has ${M(longDrop)!.len} ${v.unit} and you gave it ${longDrop.read} thats a {commitment problem|damn trial period}` });

  const best = D.done.filter(x => ok(x) && (mean(x) ?? 0) >= 8.2).sort((a, b) => mean(b)! - mean(a)!)[0];
  if (best) add({ para: 2, w: 5, good: true, text: `to be fair finishing ${nm(best)} was a legitimately good call but one good call isnt a personality` });
  void answers;
  return out;
}

function callback({ D, answers: a, v }: RoastInput, r: Rnd): string {
  const pool: string[] = [];
  if (a.finishing === "Finishing is for quitters") pool.push("and you told me finishing is for quitters so at least youre {consistent|committed to the bit}");
  else if (a.finishing?.startsWith("I share")) pool.push("and you blamed a roommate who does not exist so the {denial|lying} is a habit too");
  else if (a.finishing) pool.push(`and you swore youre still ${v.ing} the rest with ${D.reading.length} things in progress {sure|damn sure}`);
  if (a.kmk?.kill) pool.push(`you chose to kill ${plain(a.kmk.kill)} so i trust your judgement exactly as far as i can throw it`);
  if (a.expo === "From bed") pool.push("you said you attend anime expo from bed so even your hobby is {horizontal|lazy as hell}");
  if (a.reading === "I'm fine") pool.push("and you said youre fine which is what everyone says right before the {collapse|crash out}");
  return pool.length ? one(r, pool) : "";
}

const OPENERS = [
  "i went through your whole list and {wow|damn} this is rough as hell",
  "ive seen your file and i need to {sit down|lie down} what the hell is this",
  "this list belongs to someone who {means well|tries} and still finishes fuck all",
  "okay so your list is a {mess|disaster} and honestly a bit of a shitshow"];
const OPENERS2 = ["now the habits and {brace|sit down} for this", "as for how you behave {yikes|oh no}", "and your habits are {worse|a whole other problem}", "the habits though {my god|good lord}"];
const CONNECT = ["and", "meanwhile", "also", "on top of that"];
const CLOSERS = (v: Vocab, r: Rnd) => one(r, [
  "my advice is to {finish|actually finish} one damn thing and stop acting like the backlog is a hobby",
  `go ${v.go.toLowerCase()} something to the end for once you {coward|damn coward}`,
  "close the tabs delete the pile and pick one thing like a functioning {human|damn human}",
  "until then your list is a museum of {good intentions|bad damn decisions}",
  "start with the one at the finish line and dont {stop|fuck it up} this time"]);

/** Keeps exactly two {harsh|softer} second thoughts in a paragraph; any extras become the softer word. */
function twoSwaps(p: string): string { let n = 0; return p.replace(SWAP, (m, _h, s) => (++n <= 2 ? m : s)); }

const letter = (n: number, c: [number, number, number, number]) => (n >= c[0] ? "A" : n >= c[1] ? "B" : n >= c[2] ? "C" : n >= c[3] ? "D" : "F");

function grades({ D, meta, v }: RoastInput): Grade[] {
  const started = D.total - D.planned.length;
  const gs = D.all.flatMap(x => (x.id ? meta[x.id]?.genres ?? [] : [])), distinct = new Set(gs).size;
  const topShare = (D.tropes[0]?.n ?? 0) / Math.max(1, D.total), load = D.planned.length + D.reading.length;
  return [
    { name: "Finishing", grade: letter(D.rate, [70, 50, 35, 20]), reason: `${D.done.length} of ${started} started` },
    gs.length >= 20 ? { name: "Variety", grade: letter(distinct, [14, 10, 7, 4]), reason: `${distinct} genres in total` }
      : { name: "Variety", grade: letter(1 - topShare, [.9, .8, .7, .6]), reason: (D.tropes[0]?.n ?? 0) >= 3 ? `${D.tropes[0].n} are ${D.tropes[0].k}` : "no obvious rut" },
    D.dropped.length ? { name: "Patience", grade: letter(D.dropAvg, [12, 8, 5, 3]), reason: `quits after ${D.dropAvg} ${D.dropAvg === 1 ? v.unit1 : v.unit}` } : { name: "Patience", grade: "A", reason: "rarely drops anything" },
    { name: "Restraint", grade: load <= 8 ? "A" : load <= 16 ? "B" : load <= 30 ? "C" : load <= 50 ? "D" : "F", reason: `${D.planned.length} waiting, ${D.reading.length} in progress` },
  ];
}

function picks({ D, meta, v }: RoastInput, r: Rnd): Pick[] {
  const { mean, ok } = tools(meta);
  const withMean = (m: number) => [`myanimelist says ${fx(m)} and you keep ignoring it`, `rated ${fx(m)} and collecting dust in your list`, `${fx(m)} on myanimelist and it still lost to your backlog`];
  const without = [`it has waited in ${v.plan} longer than you think`, "you added this and forgot it exists", "a promise you made to yourself"];
  const used = new Set<string>();
  return D.planned.filter(ok).sort((a, b) => (mean(b) ?? 0) - (mean(a) ?? 0)).slice(0, 3).map(x => {
    const pool = (mean(x) ? withMean(mean(x)!) : without).filter(t => !used.has(t.replace(/[\d.]+/g, "#")));
    const reason = one(r, pool.length ? pool : without);
    used.add(reason.replace(/[\d.]+/g, "#"));
    return { title: x.t, reason: reason.slice(0, 80) };
  });
}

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

export function buildRoast(inp: RoastInput): Roast {
  const r = rng(inp.seed), { v } = inp;
  const all = findings(inp, r).sort((a, b) => b.w - a.w);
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
  const cb = callback(inp, r);
  const join = (parts: [string, boolean][]) => parts.map(([t, c], i) => (i && c ? `${one(r, CONNECT)} ${t}` : t)).join("\n");
  const p1 = join([[one(r, OPENERS), false], ...f1.map((f, i): [string, boolean] => [f.text, i > 0])]);
  const p2 = join([[one(r, OPENERS2), false], ...f2.map((f, i): [string, boolean] => [f.text, i > 0]),
    ...(good ? [[good.text, false] as [string, boolean]] : []), ...(cb ? [[cb, false] as [string, boolean]] : []), [CLOSERS(v, r), false]]);
  const labels = [...new Set([...f1, ...f2].sort((a, b) => b.w - a.w).map(f => f.label).filter((l): l is string => !!l))];
  let title = `${labels.slice(0, 2).join("-") || "mildly-disappointing"} bad`;
  if (title.length > 50) title = `${labels[0] ?? "mildly-disappointing"} bad`;
  return { source: "engine", title, body: [twoSwaps(p1), twoSwaps(p2)], grades: grades(inp), picks: picks(inp, r) };
}
