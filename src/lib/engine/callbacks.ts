import { KNOWN } from "../known";
import { norm, plain } from "../text";
import { cut } from "./core";
import type { Ctx } from "./ctx";

/* Callbacks: one line that throws something you said in the interview back at you. A rule returns a line or nothing;
   one line from the pool is chosen. Order matters for the original four, because they share the random stream. */

export type CallbackRule = (c: Ctx) => string | undefined;

/** Only a title on the known list may be echoed back from the client. */
const named = (t: string) => (KNOWN.has(norm(t)) ? cut(plain(t)) : undefined);

const STOPPED: Record<string, (t: string) => string> = {
  "I'm saving it": t => `and you said youre saving ${t} which is the lie your whole backlog {tells|damn tells}`,
  "I forgot": t => `and you forgot ${t} existed which is {how|exactly how} the rest of this list got here`,
  "I fear endings": t => `and you admitted you fear endings while sitting on ${t} so at least youre {honest|honest and still damn pathetic}`,
  "It feels unfinished to me": t => `and ${t} feels unfinished to you which is the one thing you said that i {agree with|damn well agree with}`,
  "Status buttons are optional": t => `and you said status buttons are optional about ${t} and this whole list {agrees|damn agrees}`,
};
const REALLY: Record<string, (t: string) => string> = {
  "Every single episode": t => `and you swore you took in every bit of ${t} so the rest of this list is {on trial|damn well on trial}`,
  "Every single chapter": t => `and you swore you took in every bit of ${t} so the rest of this list is {on trial|damn well on trial}`,
  "I mostly watched the clips": t => `and you admitted the clips carried ${t} for you which is honest and also {pathetic|damn pathetic}`,
  "I mostly watched the anime": t => `and the anime did the reading of ${t} for you which is {cheating|damn cheating}`,
  "I read the wiki summary": t => `and you took a summary of ${t} and called it experience which is {adorable|damn adorable}`,
  "I read the recaps": t => `and you took a summary of ${t} and called it experience which is {adorable|damn adorable}`,
};

export const LEGACY_CALLBACKS: CallbackRule[] = [
  ({ answers: a, D, v }) => {
    if (a.finishing === "Finishing is for quitters") return "and you told me finishing is for quitters so at least youre {consistent|committed to the bit}";
    if (a.finishing?.startsWith("I share")) return "and you blamed a roommate who does not exist so the {denial|lying} is a habit too";
    if (a.finishing) return `and you swore youre still ${v.ing} the rest with ${D.reading.length} things in progress {sure|damn sure}`;
  },
  ({ answers: a }) => (a.kmk?.kill ? `you chose to kill ${plain(a.kmk.kill)} so i trust your judgement exactly as far as i can throw it` : undefined),
  ({ answers: a }) => (a.expo === "From bed" ? "you said you attend anime expo from bed so even your hobby is {horizontal|lazy as hell}" : undefined),
  ({ answers: a }) => (a.reading === "I'm fine" ? "and you said youre fine which is what everyone says right before the {collapse|crash out}" : undefined),
];

/** The interview asked two more questions whose answers used to be thrown away. */
export const CALLBACKS: CallbackRule[] = [
  ...LEGACY_CALLBACKS,
  ({ answers: a }) => { const t = a.stopped && named(a.stopped.title); return t ? STOPPED[a.stopped!.reply]?.(t) : undefined; },
  ({ answers: a }) => { const t = a.really && named(a.really.title); return t ? REALLY[a.really!.reply]?.(t) : undefined; },
];
