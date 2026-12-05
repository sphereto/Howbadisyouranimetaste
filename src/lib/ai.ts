import type { AiFailure } from "../types";

export const AI_CONFIG = { endpoint: "/api/roast", timeoutMs: 58000 };

/** Ask the server (which holds the OpenRouter key) for a roast. Throws an AiFailure with a readable detail. */
export async function askModel(prompt: string): Promise<unknown> {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), AI_CONFIG.timeoutMs);
  let res: Response;
  try {
    res = await fetch(AI_CONFIG.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt }), signal: ctl.signal });
  } catch (e) {
    throw (e as Error)?.name === "AbortError"
      ? { code: "timeout", detail: `no answer after ${AI_CONFIG.timeoutMs / 1000} seconds` } as AiFailure
      : { code: "failed", detail: "could not reach the server" } as AiFailure;
  } finally { clearTimeout(timer); }
  const j = await res.json().catch(() => null) as { data?: unknown; code?: string; detail?: string; attempts?: unknown } | null;
  if (!res.ok || !j?.data) {
    if (j?.attempts) console.warn("roast attempts", j.attempts);
    throw { code: j?.code || (res.status === 504 ? "timeout" : res.status === 429 ? "rate_limited" : "failed"), detail: j?.detail || `server answered ${res.status}` } as AiFailure;
  }
  return j.data;
}
