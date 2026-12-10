import type { Registered } from "../ctx";

/* Original detectors, paragraph 2: how the list behaves. Export-only, so they work with no MyAnimeList data. */

export const HABIT_DETECTORS: Registered[] = [
  { id: "low-finish-rate", run: ({ D, kind, started }) => {
    if (started >= 4 && D.rate < 35) return { id: "low-finish-rate", para: 2, w: 8, label: kind === "anime" ? "first-episode-hoarding" : "first-chapter-hoarding", text: `${D.done.length} finished out of ${started} started is a ${D.rate} percent finish rate and thats {generous|a crime}` };
  } },
  { id: "high-finish-rate", run: ({ D, started }) => {
    if (started >= 5 && D.rate >= 60) return { id: "high-finish-rate", para: 2, w: 6, good: true, text: `you finish ${D.rate} percent of what you start and i hate that i cant make fun of it` };
  } },
  { id: "backlog", run: ({ D, v }) => {
    if (D.planned.length >= 12) return { id: "backlog", para: 2, w: 7, label: "backlog-hoarding", text: `${D.planned.length} in ${v.plan} is not a plan its a {wishlist|graveyard with optimism}` };
  } },
  { id: "sampler", run: ({ D, v, verb }) => {
    if (D.quick >= 3) return { id: "sampler", para: 2, w: 6, label: "sample-platter", text: `${D.quick} dropped by ${v.unit1} 3 so you dont ${verb} you sample` };
  } },
  { id: "drop-average", run: ({ D, v }) => {
    if (D.dropped.length >= 3 && D.dropAvg >= 1) return { id: "drop-average", para: 2, w: 4, text: `when you quit you quit after ${D.dropAvg} ${D.dropAvg === 1 ? v.unit1 : v.unit} on average` };
  } },
  { id: "juggling", run: ({ D, v }) => {
    if (D.reading.length >= 6) return { id: "juggling", para: 2, w: 5.5, label: "bookmark-juggling", text: `${D.reading.length} ${v.ing} at once is not multitasking its {avoidance|a cry for help}` };
  } },
  { id: "tropes", run: ({ D }) => {
    if (D.tropes[0] && D.tropes[0].n >= 2) return { id: "tropes", para: 2, w: 5, label: `${D.tropes[0].k.replace(/ /g, "-")}-apologist`, text: `${D.tropes[0].n} ${D.tropes[0].k} titles and you still call that a personality` };
  } },
];
