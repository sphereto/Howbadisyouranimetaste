import { plain } from "../../text";
import { art, cut, fx, one } from "../core";
import { stuckOn, type Registered } from "../ctx";

/* Original detectors, paragraph 1: findings about specific titles. Order matters, because they share one random stream. */

export const TITLE_DETECTORS: Registered[] = [
  { id: "over-rated", run: ({ D, r, mean, ok, nm }) => {
    const over = D.all.filter(x => x.score > 0 && mean(x) && ok(x)).map(x => ({ x, gap: x.score - mean(x)! })).sort((a, b) => b.gap - a.gap)[0];
    if (over && over.gap >= 2) return { id: "over-rated", para: 1, w: 7 + Math.min(3, over.gap), label: "rating-inflating", text: one(r, [
      `you gave ${nm(over.x)} ${art(over.x.score)} ${over.x.score} and the rest of myanimelist gave it ${art(fx(mean(over.x)!))} ${fx(mean(over.x)!)}`,
      `${nm(over.x)} got ${art(over.x.score)} ${over.x.score} from you and ${art(fx(mean(over.x)!))} ${fx(mean(over.x)!)} from everyone else {with eyes|with taste}`]) };
  } },
  { id: "dropped-masterpiece", run: ({ D, r, v, mean, ok, nm }) => {
    const mp = D.dropped.filter(x => ok(x) && (mean(x) ?? 0) >= 8).sort((a, b) => mean(b)! - mean(a)!)[0];
    if (mp) return { id: "dropped-masterpiece", para: 1, w: 8, label: "masterpiece-dropping", text: one(r, [
      `you dropped ${nm(mp)} at ${mp.read} ${v.unit} and myanimelist rates it ${fx(mean(mp)!)}`,
      `${nm(mp)} is ${art(fx(mean(mp)!))} ${fx(mean(mp)!)} on myanimelist and you left it at ${mp.read} ${v.unit}`]) };
  } },
  { id: "dropped-top-ranked", run: ({ D, M, mean, ok, nm }) => {
    const mp = D.dropped.filter(x => ok(x) && (mean(x) ?? 0) >= 8).sort((a, b) => mean(b)! - mean(a)!)[0];
    const rk = D.dropped.filter(x => ok(x) && x !== mp && (M(x)?.rank ?? 1e9) <= 400).sort((a, b) => M(a)!.rank! - M(b)!.rank!)[0];
    if (rk) return { id: "dropped-top-ranked", para: 1, w: 7.5, text: `${nm(rk)} is ranked number ${M(rk)!.rank} on myanimelist and you bailed at ${rk.read}` };
  } },
  { id: "finish-line", run: ({ D, r, v, nm }) => {
    const cl = D.closeNamed[0];
    if (cl) return { id: "finish-line", para: 1, w: 7, label: "finish-line-fearing", text: one(r, [
      `${nm(cl)} sits at ${cl.read} of ${cl.total} and you {left|abandoned} it right at the finish line`,
      `you got ${cl.read} ${v.unit} into ${nm(cl)} out of ${cl.total} and just {stopped|walked away}`]) };
  } },
  { id: "unmarked", run: ({ D, ok, nm }) => {
    const un = D.unmarked.find(ok);
    if (un) return { id: "unmarked", para: 1, w: 5, text: `you finished ${nm(un)} and never marked it done which is {chaos|how you live}` };
  } },
  { id: "low-standards", run: ({ D, mean, ok, nm }) => {
    const tr = D.done.find(x => ok(x) && (mean(x) ?? 10) <= 6.4);
    if (tr) return { id: "low-standards", para: 1, w: 6.5, label: "low-standards", text: `you finished ${nm(tr)} which is ${art(fx(mean(tr)!))} ${fx(mean(tr)!)} on myanimelist so finishing things is not always a virtue` };
  } },
  { id: "long-title", run: ({ D, ok }) => {
    if (D.longest && ok(D.longest)) return { id: "long-title", para: 1, w: 4, text: `${cut(plain(D.longest.t))} is not a title its a paragraph` };
  } },
  { id: "known-line", run: ({ D, kind }) => {
    const sk = stuckOn(D);
    if (sk?.k?.cl) return { id: "known-line", para: 1, w: 4.5, text: kind === "anime" ? sk.k.cl.replace(/chapter/g, "episode") : sk.k.cl };
  } },
  { id: "most-logged", run: ({ D, v, nm }) => {
    const tp = D.top[0];
    if (tp && tp.read > 5) return { id: "most-logged", para: 1, w: 4, text: `${nm(tp)} has ${tp.read} ${v.unit} logged and nothing else on this list got that energy` };
  } },
];
