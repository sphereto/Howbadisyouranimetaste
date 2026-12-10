import { plain } from "../../text";
import { fx, median } from "../core";
import type { Registered } from "../ctx";

/* Original detectors that need MyAnimeList's data. The genre skip list is the legacy rule; newer genre findings use the
   stricter allow list in analysis/genres.ts. */
const GENRE_SKIP = new Set(["Romance", "Ecchi", "Hentai", "Erotica", "Harem", "Reverse Harem", "Boys Love", "Girls Love"]);

export const MAL_DETECTORS: Registered[] = [
  { id: "dropped-highly-rated", run: ({ D, mean }) => {
    const hi = D.dropped.filter(x => (mean(x) ?? 0) >= 7.8).length;
    if (hi >= 3) return { id: "dropped-highly-rated", para: 2, w: 7, label: "masterpiece-dropping", text: `${hi} of the things you dropped are rated 7.8 or higher so its not them its you` };
  } },
  { id: "top-genre", run: ({ D, M }) => {
    const withG = D.all.filter(x => (M(x)?.genres.length ?? 0) > 0);
    if (withG.length < 8) return;
    const count = new Map<string, number>();
    for (const x of withG) for (const g of M(x)!.genres) if (!GENRE_SKIP.has(g)) count.set(g, (count.get(g) ?? 0) + 1);
    const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] / withG.length >= 0.4) return { id: "top-genre", para: 2, w: 6.5, label: `${top[0].toLowerCase().replace(/[^a-z]+/g, "-")}-addicted`, text: `${Math.round(top[1] / withG.length * 100)} percent of your list is ${plain(top[0])} thats not taste thats a {diet|rut}` };
  } },
  { id: "popularity", run: ({ D, M, verb }) => {
    const pops = D.all.map(x => M(x)?.pop).filter((p): p is number => !!p);
    if (pops.length < 8) return;
    const front = Math.round(pops.filter(p => p <= 250).length / pops.length * 100);
    if (front >= 55) return { id: "popularity", para: 2, w: 6, label: "front-page-following", text: `${front} percent of what you ${verb} is in the top 250 most popular so your taste is whatever the front page said` };
    if (median(pops) > 4000) return { id: "popularity", para: 2, w: 6, label: "obscure-for-clout", text: `your median title ranks ${median(pops)} in popularity so youre either a {hipster|lost soul} or nobody told you` };
  } },
  { id: "ratings", run: ({ D }) => {
    const scored = D.all.filter(x => x.score > 0);
    if (scored.length < 10) return;
    const avg = scored.reduce((n, x) => n + x.score, 0) / scored.length, tens = scored.filter(x => x.score === 10).length;
    if (avg >= 8.4) return { id: "ratings", para: 2, w: 6, label: "rating-inflating", text: `your average rating is ${fx(avg)} which makes you a fan club not a critic` };
    if (tens >= 5) return { id: "ratings", para: 2, w: 5.5, text: `${tens} perfect tens and the word masterpiece has left the building` };
  } },
  { id: "unrated-finishes", run: ({ D }) => {
    if (D.done.length >= 5 && D.done.filter(x => x.score > 0).length / D.done.length < 0.4) return { id: "unrated-finishes", para: 2, w: 3, text: `you rated barely any of what you finished which is cowardice` };
  } },
  { id: "one-cour", run: ({ D, M, v, kind }) => {
    const lens = D.done.map(x => M(x)?.len ?? 0).filter(Boolean);
    if (kind === "anime" && lens.length >= 4 && Math.max(...lens) <= 13) return { id: "one-cour", para: 2, w: 5, label: "one-cour-wonder", text: `everything you finish is ${Math.max(...lens)} ${v.unit} or less you have never survived a second season` };
  } },
  { id: "long-drop", run: ({ D, M, v, ok, nm }) => {
    const longDrop = D.dropped.find(x => ok(x) && (M(x)?.len ?? 0) >= 100);
    if (longDrop) return { id: "long-drop", para: 2, w: 5, text: `${nm(longDrop)} has ${M(longDrop)!.len} ${v.unit} and you gave it ${longDrop.read} thats a {commitment problem|damn trial period}` };
  } },
  { id: "good-call", run: ({ D, mean, ok, nm }) => {
    const best = D.done.filter(x => ok(x) && (mean(x) ?? 0) >= 8.2).sort((a, b) => mean(b)! - mean(a)!)[0];
    if (best) return { id: "good-call", para: 2, w: 5, good: true, text: `to be fair finishing ${nm(best)} was a legitimately good call but one good call isnt a personality` };
  } },
];
