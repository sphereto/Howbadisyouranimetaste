// Vercel function: looks titles up on the MyAnimeList API with the server's client id.
// GET /api/mal?type=anime|manga&ids=1,2,3   (max 30 ids)
// Env: MAL_CLIENT_ID (required; free at https://myanimelist.net/apiconfig), RATE_MAX (optional), ALLOWED_ORIGIN (optional)
import { fetchMany, type MalType } from "./_mal";
import type { Req, Res } from "./_types";

// Best-effort per-instance limiter. For a strict limit across instances use Upstash/Vercel KV.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), win = 10 * 60 * 1000, max = Number(process.env.RATE_MAX) || 80;
  const a = (hits.get(ip) || []).filter(t => now - t < win);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ code: "method" });
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && req.headers.origin && req.headers.origin !== allowed) return res.status(403).json({ code: "origin" });
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) return res.status(503).json({ code: "not_configured" });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "x";
  if (limited(ip)) return res.status(429).json({ code: "rate_limited" });

  const type = first(req.query?.type), ids = first(req.query?.ids);
  if ((type !== "anime" && type !== "manga") || !/^\d{1,8}(,\d{1,8}){0,29}$/.test(ids)) return res.status(400).json({ code: "bad_request" });
  const { items, failed } = await fetchMany(type as MalType, [...new Set(ids.split(",").map(Number))], clientId);
  return res.status(200).json({ items, failed });
}
