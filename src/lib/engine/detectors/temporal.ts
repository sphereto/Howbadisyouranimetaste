import { one, units } from "../core";
import type { Ctx, Finding, Registered } from "../ctx";

/* New detectors: behavior over time, from the dates, tags, comments, rewatch counts and priorities in the export.
   They stay silent when the export has none of those. */

const say = (c: Ctx, id: string, texts: string[]) => one(c.fork(id), texts);
const f = (id: string, para: 1 | 2, w: number, text: string, label?: string): Finding => ({ id, para, w, text, label });

export const TEMPORAL_DETECTORS: Registered[] = [
  { id: "graveyard", run: c => {
    const n = c.tl.graveyard.length;
    if (n >= 3) return f("graveyard", 2, 6, `${n} things marked ${c.v.ing} were started over two years ago so nothing here is ${c.v.ing} its {decomposing|damn decomposing}`, "graveyard-keeping");
  } },
  { id: "binge", run: c => {
    const n = c.tl.fast.length;
    if (n >= 3) return f("binge", 2, 5.5, `you finished ${n} long ones in three days or less so you can commit for a weekend and then {vanish|disappear for damn years}`, "weekend-binging");
  } },
  { id: "slow-finish", run: c => {
    const s = c.tl.slowDone;
    if (s && s.days >= 365 && c.ok(s.x)) return f("slow-finish", 1, 6, say(c, "slow-finish", [
      `${c.nm(s.x)} took you ${s.days} days to finish which is not a hobby its a {lease|damn mortgage}`,
      `you needed ${s.days} days to get through ${c.nm(s.x)} and called that {dedication|damn dedication}`]), "slow-burning");
  } },
  { id: "slow-quit", run: c => {
    const s = c.tl.slowQuit;
    if (s && s.days >= 180 && c.ok(s.x)) return f("slow-quit", 1, 6, `you spent ${s.days} days on ${c.nm(s.x)} and still quit at ${units(c.v, s.x.read)} which is sunk cost with {extra steps|extra damn steps}`, "slow-quitting");
  } },
  { id: "phase", run: c => {
    const p = c.tl.phase;
    if (p) return f("phase", 2, 5, `${p.share} percent of your list was started in ${p.month} which was clearly a {phase|damn breakdown}`, "phase-driven");
  } },
  { id: "rewatch", run: c => {
    const n = c.tl.rewatched.length;
    if (n >= 2 && c.D.planned.length >= 5) return f("rewatch", 2, 5, `${n} ${c.kind === "anime" ? "rewatches" : "rereads"} logged and ${c.D.planned.length} in ${c.v.plan} so you replay the old to avoid the {new|damn new}`, "rerun-addicted");
  } },
  { id: "tag-theatre", run: c => {
    const n = c.tl.tagged.length;
    if (n >= 8 && c.started >= 5 && c.D.rate < 40) return f("tag-theatre", 2, 5, `${n} titles carry tags and you finished ${c.D.rate} percent so the organising is the {hobby|damn hobby}`, "tag-organizing");
  } },
  { id: "quit-commentary", run: c => {
    const n = c.tl.commentedDrops.length;
    if (n >= 3) return f("quit-commentary", 2, 4.5, `you wrote comments on ${n} of the things you dropped so you spend more words quitting than {${c.v.ing}|actually ${c.v.ing}}`, "quit-narrating");
  } },
  { id: "priority-lying", run: c => {
    const n = c.tl.highPri.filter(x => x.read === 0).length;
    if (n >= 3) return f("priority-lying", 2, 6, `${n} titles are marked high priority and sit at zero ${c.v.unit} so priority is just a {color|damn label}`, "priority-lying");
  } },
];
