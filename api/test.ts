// Hidden key tester. Disabled (404) unless ADMIN_TOKEN is set. Never returns the key.
import crypto from "node:crypto";
import { getModels, runRoast } from "./_shared";
import SAMPLE_PROMPT from "./_sample-prompt";
import type { Req, Res } from "./_types";

const same = (a: unknown, b: unknown) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  const admin = process.env.ADMIN_TOKEN;
  if (!admin) return res.status(404).json({ code: "not_found" });
  if (req.method !== "POST" || !same(String(req.headers["x-admin-token"] || ""), admin))
    return res.status(401).json({ code: "unauthorized" });

  const key = process.env.OPENROUTER_API_KEY;
  if (req.body && req.body.dryRun) {
    // Runs the real roast code path (timeouts, fallbacks, JSON checks) on a snapshot prompt.
    if (!key) return res.status(200).json({ keySet: false });
    const r = await runRoast(SAMPLE_PROMPT);
    return res.status(200).json({ dryRun: true, ok: r.ok, code: r.code || null, ms: r.ms, attempts: r.attempts,
      title: r.data ? String(r.data.title || "").slice(0, 80) : null,
      body: r.data ? r.data.body.map(x => String(x).slice(0, 400)) : null });
  }
  const out: Record<string, any> = { keySet: !!key, keyTail: key ? "..." + key.slice(-4) : null, account: null, models: [] };
  if (!key) return res.status(200).json(out);

  try {
    const r = await fetch("https://openrouter.ai/api/v1/auth/key", { headers: { Authorization: `Bearer ${key}` } });
    const j = await r.json().catch(() => ({}));
    const d = j.data || {};
    out.account = { status: r.status, ok: r.ok, label: d.label ?? null, usage: d.usage ?? null, limit: d.limit ?? null, freeTier: d.is_free_tier ?? null };
  } catch (e: any) { out.account = { ok: false, error: String(e.message || e).slice(0, 120) }; }

  out.tried = await getModels();
  for (const model of out.tried) {
    const t0 = Date.now();
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "The Watch Issue (test)" },
        body: JSON.stringify({ model, max_tokens: 300, messages: [{ role: "user", content: "reply with the single word ok" }] }),
        signal: AbortSignal.timeout(20000)
      });
      const j = await r.json().catch(() => ({}));
      out.models.push({
        model, status: r.status, ok: r.ok && !!j.choices?.[0], ms: Date.now() - t0,
        reply: String(j.choices?.[0]?.message?.content || "(thinking only, no text yet)").slice(0, 40),
        error: r.ok ? null : String(j.error?.message || "request failed").slice(0, 120)
      });
    } catch (e: any) {
      out.models.push({ model, status: 0, ok: false, ms: Date.now() - t0, reply: "", error: String(e.message || e).slice(0, 120) });
    }
  }
  return res.status(200).json(out);
}
