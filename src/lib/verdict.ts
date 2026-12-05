import type { Stats } from "./stats";
import type { AiFailure, Roast } from "../types";

const WHY: Record<string, string> = {
  rate_limited: "too many roasts right now. give it a minute.",
  invalid_json: "the model rambled instead of answering.",
  failed: "the ai is down for a second.",
  timeout: "the models took too long.",
};

/** Turn an AI failure into the line shown above the fallback roast. */
export function whyFrom(e: unknown): string {
  const f = (e ?? {}) as Partial<AiFailure>;
  const why = WHY[f.code ?? ""] ?? "the ai did not answer.";
  return f.detail ? `${why} (${f.detail})` : why;
}

/** Validate the model's JSON and keep only picks that really come from the plan-to pile. */
export function normalizeRoast(r: unknown, D: Stats): Roast {
  const o = r as { title?: unknown; body?: unknown; grades?: unknown; picks?: unknown } | null;
  if (!o || !Array.isArray(o.body) || o.body.length < 2 || !Array.isArray(o.grades)) throw { code: "invalid_json" } as AiFailure;
  const picks = (Array.isArray(o.picks) ? o.picks : [] as { title?: string; reason?: unknown }[])
    .filter((p: { title?: string }) => p && D.planned.some(x => x.k && x.t === p.title))
    .slice(0, 3)
    .map((p: { title: string; reason?: unknown }) => ({ title: p.title, reason: String(p.reason || "").slice(0, 90) }));
  return { source: "ai", title: String(o.title || "The verdict").slice(0, 50), body: [String(o.body[0]), String(o.body[1])], grades: o.grades, picks };
}
