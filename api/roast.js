// Vercel serverless function. Holds the OpenRouter key so it never reaches the browser.
// Env vars: OPENROUTER_API_KEY (required), OPENROUTER_MODELS (optional, comma separated),
//           ALLOWED_ORIGIN (optional, e.g. https://your-app.vercel.app), RATE_MAX (optional, default 8 per 10 min per IP)

const MODELS = (process.env.OPENROUTER_MODELS ||
  "openrouter/free,meta-llama/llama-3.3-70b-instruct:free,google/gemma-3-27b-it:free")
  .split(",").map(s => s.trim()).filter(Boolean);

const PERSONA = "You are a dry, tired, very online manga and anime critic. You have read and watched everything, you are not impressed, and you write like a person typing in a group chat at 2am, not like a brand. You are funny because you notice small true specific things and say them flatly, then twist the knife.";

// Best-effort per-instance limiter. For a strict limit across instances use Upstash/Vercel KV.
const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000, max = +process.env.RATE_MAX || 8;
  const a = (hits.get(ip) || []).filter(t => now - t < win);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}

function parseJSON(t) {
  t = String(t).replace(/```(?:json)?/gi, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("no json");
  return JSON.parse(t.slice(a, b + 1));
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ code: "method" });
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && req.headers.origin && req.headers.origin !== allowed) return res.status(403).json({ code: "origin" });
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return res.status(500).json({ code: "failed" });

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "x";
  if (limited(ip)) return res.status(429).json({ code: "rate_limited" });

  const prompt = req.body && req.body.prompt;
  if (typeof prompt !== "string" || prompt.length > 12000 ||
      !prompt.includes("satirical comedy roast") || !prompt.includes("FACTS:"))
    return res.status(400).json({ code: "bad_request" });

  let last = "failed";
  for (const model of MODELS) {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.SITE_URL || "https://vercel.app",
          "X-Title": "The Watch Issue"
        },
        body: JSON.stringify({
          model, temperature: 1, max_tokens: 1000,
          messages: [{ role: "system", content: PERSONA }, { role: "user", content: prompt }]
        })
      });
      if (r.status === 429) { last = "rate_limited"; continue; }
      if (!r.ok) { last = "failed"; continue; }
      const j = await r.json(), text = j.choices?.[0]?.message?.content;
      if (!text) { last = "failed"; continue; }
      try { return res.status(200).json({ data: parseJSON(text) }); } catch { last = "invalid_json"; }
    } catch { last = "failed"; }
  }
  return res.status(last === "rate_limited" ? 429 : 502).json({ code: last });
};
