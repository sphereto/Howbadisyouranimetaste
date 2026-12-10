import type { Pick as PickT } from "../../types";
import { fx, one } from "./core";
import type { Ctx } from "./ctx";

/** Three things from the plan pile, by how highly myanimelist rates them. */
export function picks({ D, v, r, mean, ok }: Pick2): PickT[] {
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
type Pick2 = Pick<Ctx, "D" | "v" | "r" | "mean" | "ok">;
