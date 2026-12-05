// Shared by the API routes. Files starting with _ are not exposed as routes.
// Free model slugs churn constantly, so by default we ask OpenRouter which :free text models exist
// right now (cached for an hour). Set OPENROUTER_MODELS to pin your own list instead.
const FALLBACK = ["openai/gpt-oss-120b:free", "nvidia/nemotron-3-super-120b-a12b:free"];
let cache = { at: 0, list: null };

exports.getModels = async () => {
  const pinned = (process.env.OPENROUTER_MODELS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (pinned.length) return pinned;
  if (cache.list && Date.now() - cache.at < 3600e3) return cache.list;

  let found = [];
  try {
    const r = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    const rank = id => /gpt-oss-120b|llama-3\.3-70b|nemotron-3-(ultra|super)|qwen3-next|gemma-4|mistral/.test(id) ? 0 : 1;
    found = (j.data || [])
      .filter(m => String(m.id).endsWith(":free")
        && (m.architecture?.output_modalities || ["text"]).join() === "text"
        && (m.context_length || 0) >= 32000
        && !/(-vl|coder|embed|guard)/i.test(m.id))
      .sort((a, b) => rank(a.id) - rank(b.id) || (b.context_length || 0) - (a.context_length || 0))
      .map(m => m.id).slice(0, 4);
  } catch {}
  const list = ["openrouter/free", ...(found.length ? found : FALLBACK)];
  cache = { at: Date.now(), list };
  return list;
};
