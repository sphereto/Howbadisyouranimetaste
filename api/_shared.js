// Shared by the API routes. Files starting with _ are not exposed as routes.
exports.MODELS = (process.env.OPENROUTER_MODELS ||
  "openrouter/free,meta-llama/llama-3.3-70b-instruct:free,google/gemma-3-27b-it:free")
  .split(",").map(s => s.trim()).filter(Boolean);
