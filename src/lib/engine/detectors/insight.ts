import { genreWords } from "../../analysis";
import { one } from "../core";
import type { Ctx, Finding, Registered } from "../ctx";

/* New detectors: cross-tabs. Each one compares how you finish across two slices of your list, so it can say things no
   single count can ("you finish short things and drop long ones"). Every one needs at least 3 resolved titles on each
   side of the comparison, so none of them fire on thin data. Each draws from its own forked random stream. */

const MIN = 3;
const say = (c: Ctx, id: string, texts: string[]) => one(c.fork(id), texts);
const f = (id: string, para: 1 | 2, w: number, text: string, label?: string, good?: boolean): Finding => ({ id, para, w, text, label, good });

export const INSIGHT_DETECTORS: Registered[] = [
  { id: "length-gap", run: c => {
    const { short, long } = c.ins.dims.length;
    if (!short || !long || short.resolved < MIN || long.resolved < MIN) return;
    if (short.rate - long.rate >= 40) return f("length-gap", 2, 6.5, say(c, "length-gap", [
      `you finish ${short.rate} percent of the short ones and ${long.rate} percent of the long ones so your commitment has a {word limit|damn page limit}`,
      `${long.rate} percent finish rate on anything long and ${short.rate} percent on anything short so you have the stamina of a {tweet|damn tweet}`]), "length-allergic");
    if (long.rate - short.rate >= 40) return f("length-gap", 2, 6, `you finish ${long.rate} percent of the long ones and ${short.rate} percent of the short ones which is backwards and somehow {odd|worse as hell}`, "backwards-committed");
  } },
  { id: "genre-gap", run: c => {
    const g = c.ins.genres.filter(b => b.resolved >= MIN);
    if (g.length < 2) return;
    const best = g.reduce((a, b) => (b.rate > a.rate ? b : a)), worst = g.reduce((a, b) => (b.rate < a.rate ? b : a));
    if (best.key !== worst.key && best.rate - worst.rate >= 40) return f("genre-gap", 2, 6, say(c, "genre-gap", [
      `you finish ${best.rate} percent of your ${genreWords(best.key)} and ${worst.rate} percent of your ${genreWords(worst.key)} so you have a type and its not {variety|taste}`,
      `${worst.rate} percent finish rate on ${genreWords(worst.key)} against ${best.rate} percent on ${genreWords(best.key)} so one of those is a {phase|damn phase}`]), `${genreWords(worst.key).replace(/ /g, "-")}-averse`);
  } },
  { id: "era", run: c => {
    const e = c.ins.era;
    if (!e) return;
    if (e.classic >= 0.6) return f("era", 2, 5.5, `${Math.round(e.classic * 100)} percent of what you ${c.verb} is from before 2010 so your taste stopped updating around {then|the damn dial up era}`, "nostalgia-trapped");
    if (e.fresh >= 0.6) return f("era", 2, 5.5, `${Math.round(e.fresh * 100)} percent of your list is from the last three years so you ${c.verb} whatever is trending and call it {taste|a personality}`, "season-chasing");
  } },
  { id: "popularity-gap", run: c => {
    const { popular, obscure } = c.ins.dims.pop;
    if (!popular || !obscure || popular.resolved < MIN || obscure.resolved < MIN) return;
    if (popular.rate - obscure.rate >= 40) return f("popularity-gap", 2, 5.5, `you finish ${popular.rate} percent of the popular stuff and ${obscure.rate} percent of the obscure stuff so the hipster act is a {costume|damn costume}`, "bandwagon-finishing");
    if (obscure.rate - popular.rate >= 40) return f("popularity-gap", 2, 5.5, `you finish ${obscure.rate} percent of the obscure stuff and ${popular.rate} percent of the popular stuff so you only commit when nobody is {looking|damn looking}`, "contrarian-finishing");
  } },
  { id: "quality-flight", run: c => {
    const { great, weak } = c.ins.dims.rating;
    if (!great || !weak || great.resolved < MIN || weak.resolved < MIN) return;
    if (weak.rate - great.rate >= 25) return f("quality-flight", 2, 7, `you finish ${weak.rate} percent of whatever is rated under 6.9 and ${great.rate} percent of whatever is rated over 7.8 so you run from quality like its {contagious|damn contagious}`, "quality-fleeing");
    if (great.rate - weak.rate >= 40) return f("quality-flight", 2, 5.5, `you finish ${great.rate} percent of the great stuff and ${weak.rate} percent of the weak stuff so your filter works and i {resent|damn well resent} that`, undefined, true);
  } },
  { id: "crowd-correlation", run: c => {
    const k = c.ins.corr;
    if (!k) return;
    const shown = `${k.r < 0 ? "minus " : ""}${Math.abs(k.r).toFixed(2)}`;
    if (k.r <= 0.1) return f("crowd-correlation", 2, 6, `your ratings correlate ${shown} with the rest of myanimelist which is {random|a damn dartboard}`, "dartboard-rating");
    if (k.r >= 0.85) return f("crowd-correlation", 2, 5.5, `your ratings match the crowd at ${shown} so you dont have opinions you have an {echo|damn echo}`, "echo-chamber");
  } },
  { id: "single-sitting", run: c => {
    const one1 = c.kind === "anime" ? "movie" : "one_shot", b = c.ins.dims.media[one1];
    if (b && b.dropped >= 3 && b.rate <= 40) return f("single-sitting", 2, 5, `you dropped ${b.dropped} ${c.kind === "anime" ? "movies" : "one shots"} and thats one sitting so you quit things that {end in an evening|end before dinner}`, "one-sitting-quitting");
  } },
];
