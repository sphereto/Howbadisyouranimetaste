import { esc } from "../lib/text";
import type { Kind, Roast, Versus, Vocab } from "../types";
import type { Stats } from "../lib/stats";
import { board, fatesList, gradesGrid, list, planList, profileWords, traitList, words } from "./views";

/* The scene registry. A scene is a visual above the bar and words below it. To add one, append an entry: the order here is the
   order the person sees them, `need` decides whether it appears for this list, and `label` is the button that leads into it. */

export interface Second { phase: "idle" | "loaded" | "error" | "done"; stats?: Stats; msg?: string; result?: Versus; kind?: Kind }
export interface SceneEnv { roast: () => Roast | null; vocab: () => Vocab; gallery: () => string; second: () => Second }
export interface Scene {
  id: string; wait?: boolean; talk?: boolean;
  /** Show the next / play again buttons under the words (the app adds them). */
  nav?: boolean;
  /** The button that leads into this scene. */
  label?: string;
  need?: (r: Roast | null) => boolean;
  v: () => string; w: () => string;
}


export function buildScenes(env: SceneEnv): Scene[] {
  const R = () => env.roast()!, V = env.vocab;
  return [
    { id: "start", wait: true, talk: true, v: () => `<div id="chat" role="group" aria-label="Chat with the importer"></div>`, w: () => "" },
    { id: "chat", wait: true, talk: true, v: () => `<div id="chat" role="group" aria-label="Chat with the judge"></div>`, w: () => env.gallery() + `<button class="link" data-act="skipchat">Skip the chat</button><p class="satire">tap the chat to hurry it up</p>` },
    { id: "judge", wait: true, talk: true, v: () => `<div class="body2" id="verdictBox"></div>`, w: () => words("Hold on", "The judge is typing.") },
    { id: "grades", wait: true, nav: true, label: "see your report card", need: r => !!r?.grades?.length,
      v: () => gradesGrid(R().grades), w: () => words(`Your <span>report card</span>`, "Four grades from the judge.") },
    { id: "profile", wait: true, nav: true, label: "see what you are", need: r => !!r?.profile,
      v: () => traitList(R().profile!), w: () => profileWords(R().profile!) },
    { id: "fates", wait: true, nav: true, label: "see your future", need: r => !!r?.fates?.length,
      v: () => fatesList(R().fates!), w: () => words(`The <span>oracle</span> has seen your plans`, `Chances you drop each one, from your own history. You usually quit around ${R().fates![0].at}.`) },
    { id: "plan", wait: true, nav: true, label: "see the rescue plan", need: r => !!r?.plan?.queue.length,
      v: () => planList(R().plan!, V()), w: () => words(`The <span>rescue plan</span>`, esc(R().plan!.line)) },
    { id: "picks", wait: true, nav: true, label: `${V().go} these next`, need: r => !!r?.picks?.length,
      v: () => list(R().picks.map((p, i) => [i + 1, p.title, p.reason, ""])), w: () => words(`${V().go} these <span>next</span>`, `Chosen from your ${V().plan} pile.`) },
    { id: "versus", wait: true, nav: true, label: "judge a second list", need: r => !!r,
      v: () => {
        const s = env.second();
        if (s.phase === "done" && s.result) { const duel = s.result.mode === "duel"; return `<div class="duelwrap">${board(s.result.board, duel ? ["you", "them"] : ["now", "before"])}<div class="body2" id="versusBox"></div></div>`; }
        return `<div class="hero">vs</div><p class="sub">${s.phase === "loaded" ? `${s.stats!.total} titles loaded` : "two lists one winner"}</p>`;
      },
      w: () => {
        const s = env.second(), pick = `<label class="btn solid" for="file2">Choose a second export</label>`;
        if (s.phase === "done" && s.result) return `<span class="vt">${esc(s.result.title)}</span><div class="row"><label class="btn" for="file2">Judge another list</label></div>`;
        if (s.phase === "loaded") return words("Whose list is <span>this</span>?", "Pick one and the judge will compare them.", `<div class="row"><button class="btn solid" data-act="duel">A friend's, fight</button><button class="btn solid" data-act="delta">Mine, from before</button><label class="btn" for="file2">Pick a different file</label></div>`);
        return words("Bring a <span>second list</span>", esc(s.phase === "error" ? s.msg ?? "could not read that file" : "A friend's export for a duel, or an older export of yours to see what changed. It stays on this device."), `<div class="row">${pick}</div>`);
      } },
  ];
}
