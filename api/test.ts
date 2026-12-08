// Hidden MyAnimeList tester. Disabled (404) unless ADMIN_TOKEN is set. Never returns the client id.
import crypto from "node:crypto";
import { cacheSize, fetchOne } from "./_mal";
import type { Req, Res } from "./_types";

const same = (a: unknown, b: unknown) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  const admin = process.env.ADMIN_TOKEN;
  if (!admin) return res.status(404).json({ code: "not_found" });
  if (req.method !== "POST" || !same(String(req.headers["x-admin-token"] || ""), admin)) return res.status(401).json({ code: "unauthorized" });

  const id = process.env.MAL_CLIENT_ID;
  const out: Record<string, unknown> = { clientIdSet: !!id, clientIdTail: id ? "..." + id.slice(-4) : null, checks: [] };
  if (!id) return res.status(200).json(out);
  // Cowboy Bebop (anime 1) and Monster (manga 1) are stable public entries.
  const checks = [];
  for (const [type, n] of [["anime", 1], ["manga", 1]] as const) {
    const r = await fetchOne(type, n, id);
    checks.push({ what: `${type} ${n}`, ok: !!r.meta, status: r.status, ms: r.ms, mean: r.meta?.mean ?? null, genres: r.meta?.genres.slice(0, 3) ?? [] });
  }
  out.checks = checks; out.cached = cacheSize();
  return res.status(200).json(out);
}
