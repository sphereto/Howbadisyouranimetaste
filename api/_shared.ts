import type { Attempt, RoastResult } from "./_types";

// Shared by the API routes. Files starting with _ are not exposed as routes.

const FALLBACK: string[] = ["openai/gpt-oss-120b:free", "nvidia/nemotron-3-super-120b-a12b:free"];
let cache: { at: number; list: string[] | null } = { at: 0, list: null };

const PERSONA = "You are a dry, tired, very online manga and anime critic. You have read and watched everything, you are not impressed, and you write like a person typing in a group chat at 2am, not like a brand. You are funny because you notice small true specific things and say them flatly, then twist the knife.";

// Free model slugs churn, so ask OpenRouter which :free text models exist right now (cached 1h).
// Named models go first and the random `openrouter/free` router goes last, so results are predictable.
// Set OPENROUTER_MODELS to pin your own list instead.
export async function getModels(): Promise<string[]> {
  const pinned = (process.env.OPENROUTER_MODELS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (pinned.length) return pinned;
  if (cache.list && Date.now() - cache.at < 3600e3) return cache.list;

  let found: string[] = [];
  try {
    const r = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    const rank = (id: string) => /gpt-oss-120b|llama-3\.3-70b|nemotron-3-(ultra|super)|qwen3-next|gemma-4|mistral/.test(id) ? 0 : 1;
    found = (j.data || [])
      .filter((m: any) => String(m.id).endsWith(":free")
        && (m.architecture?.output_modalities || ["text"]).join() === "text"
        && (m.context_length || 0) >= 32000
        && !/(-vl|coder|embed|guard)/i.test(m.id))
      .sort((a: any, b: any) => rank(a.id) - rank(b.id) || (b.context_length || 0) - (a.context_length || 0))
      .map((m: any) => m.id).slice(0, 3);
  } catch {}
  const list = [...(found.length ? found : FALLBACK), "openrouter/free"];
  cache = { at: Date.now(), list };
  return list;
}

function parseJSON(t: string) {
  t = String(t).replace(/```(?:json)?/gi, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("no json");
  return JSON.parse(t.slice(a, b + 1));
}

const num = (v: unknown, d: number) => Number(v) || d;
export const short = (m: string) => String(m).replace(/^[^/]+\//, "").replace(/:free$/, "");

// Tries each model in turn within a total time budget (stays under the Vercel function limit).
// Returns { ok, data?, code?, attempts[], ms } and logs failures so they show up in Vercel Logs.
export async function runRoast(prompt: string): Promise<RoastResult> {
  const key = process.env.OPENROUTER_API_KEY;
  const start = Date.now();
  const budget = num(process.env.ROAST_BUDGET_MS, 50000);
  const each = num(process.env.ROAST_MODEL_TIMEOUT_MS, 18000);
  const attempts: Attempt[] = [];
  let code = "failed";

  for (const model of await getModels()) {
    const left = budget - (Date.now() - start);
    if (left < Math.min(3000, each)) break;
    const t = Date.now(), ms = () => Date.now() - t;
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.SITE_URL || "https://vercel.app",
          "X-Title": "Dropped"
        },
        body: JSON.stringify({
          model, temperature: 1, max_tokens: 1200,
          reasoning: { effort: "low" }, // models that cannot lower it ignore this
          messages: [{ role: "system", content: PERSONA }, { role: "user", content: prompt }]
        }),
        signal: AbortSignal.timeout(Math.min(each, left))
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        attempts.push({ model, status: r.status, ms: ms(), error: String(j.error?.message || "request failed").slice(0, 100) });
        code = r.status === 429 ? "rate_limited" : "failed"; continue;
      }
      const text = j.choices?.[0]?.message?.content;
      if (!text) { attempts.push({ model, status: 200, ms: ms(), error: "no text (thinking only)" }); code = "failed"; continue; }
      let data: any;
      try { data = parseJSON(text); } catch { attempts.push({ model, status: 200, ms: ms(), error: "not valid json" }); code = "invalid_json"; continue; }
      if (!Array.isArray(data.body) || !data.body.length || !data.body.every((x: unknown) => typeof x === "string")) {
        attempts.push({ model, status: 200, ms: ms(), error: "json had the wrong shape" }); code = "invalid_json"; continue;
      }
      attempts.push({ model, status: 200, ms: ms(), ok: true });
      return { ok: true, data, attempts, ms: Date.now() - start };
    } catch (e: any) {
      const slow = e?.name === "TimeoutError" || e?.name === "AbortError";
      attempts.push({ model, status: 0, ms: ms(), error: slow ? "timed out" : String(e.message || e).slice(0, 100) });
      code = slow ? "timeout" : "failed";
    }
  }
  console.error("roast failed", JSON.stringify(attempts));
  return { ok: false, code, attempts, ms: Date.now() - start };
}

export const detail = (attempts: Attempt[]) => attempts.map((a: Attempt) => `${short(a.model)} ${a.error || a.status}`).join(", ");

