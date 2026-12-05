// Vercel serverless function. Holds the OpenRouter key so it never reaches the browser.
// Env vars: OPENROUTER_API_KEY (required), OPENROUTER_MODELS, ALLOWED_ORIGIN, RATE_MAX,
//           ROAST_BUDGET_MS (default 50000), ROAST_MODEL_TIMEOUT_MS (default 18000)
import { runRoast, detail } from "./_shared";
import type { Req, Res } from "./_types";

// Best-effort per-instance limiter. For a strict limit across instances use Upstash/Vercel KV.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), win = 10 * 60 * 1000, max = Number(process.env.RATE_MAX) || 8;
  const a = (hits.get(ip) || []).filter(t => now - t < win);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ code: "method" });
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && req.headers.origin && req.headers.origin !== allowed) return res.status(403).json({ code: "origin" });
  if (!process.env.OPENROUTER_API_KEY) return res.status(500).json({ code: "failed", detail: "server has no OPENROUTER_API_KEY" });

  const ip = (String(req.headers["x-forwarded-for"] || "")).split(",")[0].trim() || req.socket?.remoteAddress || "x";
  if (limited(ip)) return res.status(429).json({ code: "rate_limited" });

  const prompt = req.body && req.body.prompt;
  if (typeof prompt !== "string" || prompt.length > 12000 ||
      !prompt.includes("satirical comedy roast") || !prompt.includes("FACTS:"))
    return res.status(400).json({ code: "bad_request" });

  const out = await runRoast(prompt);
  if (out.ok) return res.status(200).json({ data: out.data });
  const status = out.code === "rate_limited" ? 429 : out.code === "timeout" ? 504 : 502;
  return res.status(status).json({ code: out.code, detail: detail(out.attempts), attempts: out.attempts });
}
