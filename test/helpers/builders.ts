import { crunch } from "../../src/lib/stats";
import { VOCAB } from "../../src/lib/vocab";
import { makeCtx, type Ctx } from "../../src/lib/engine/ctx";
import type { Meta, MetaMap } from "../../src/lib/meta";
import type { Extra, Kind, Row, Status } from "../../src/types";

/** Compact test list builder: ids come from position, so meta can be attached by index. */
export const mkRow = (i: number, st: Status, read: number, total: number, x?: Extra, score = 0, title = `Test Title ${i}`, ty: "a" | "m" = "a"): Row =>
  x ? [title, st, read, total, 0, ty, 9000 + i, score, x] : [title, st, read, total, 0, ty, 9000 + i, score];
export const safe = (over: Partial<Meta> = {}): Meta => ({ genres: [], nsfw: "white", ...over });
export const ctxOf = (rows: Row[], meta: MetaMap = {}, kind: Kind = "anime", seed = 1, now?: number): Ctx =>
  makeCtx({ D: crunch(rows), meta, answers: {}, v: VOCAB[kind], kind, seed, now });

export const lcg = (seed: number) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
export const soft = (s: string) => s.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, "$2");
export const iso = (day: number) => new Date(Date.UTC(2021, 0, 1) + day * 864e5).toISOString().slice(0, 10);
