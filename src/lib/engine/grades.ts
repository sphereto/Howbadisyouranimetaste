import type { Grade } from "../../types";
import type { Ctx } from "./ctx";

const letter = (n: number, c: [number, number, number, number]) => (n >= c[0] ? "A" : n >= c[1] ? "B" : n >= c[2] ? "C" : n >= c[3] ? "D" : "F");

/** The report card: four letter grades. */
export function grades({ D, meta, v }: Pick<Ctx, "D" | "meta" | "v">): Grade[] {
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
