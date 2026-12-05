import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { runRoast } from "../api/_shared";
import roast from "../api/roast";
import testRoute from "../api/test";
import SAMPLE_PROMPT from "../api/_sample-prompt";
import { render } from "../scripts/gen-sample-prompt";
import { readFileSync } from "node:fs";
import type { Req, Res } from "../api/_types";

const realFetch = globalThis.fetch, env = { ...process.env };
const ok = (content: string | null) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) });
const good = '```json\n{"title":"x-y bad","body":["one","two"]}\n```';
// A request that never answers until it is aborted by the timeout (keeps the event loop alive like a real socket).
const hang = (init: RequestInit) => new Promise<never>((_, rej) => {
  const keep = setTimeout(() => {}, 10000);
  init.signal!.addEventListener("abort", () => { clearTimeout(keep); rej(Object.assign(new Error("x"), { name: "TimeoutError" })); });
});
const mock = (byModel: Record<string, (i: RequestInit) => unknown>) => {
  globalThis.fetch = (async (_u: unknown, i: RequestInit) => byModel[JSON.parse(String(i.body)).model.split("/")[0]](i)) as typeof fetch;
};
const res = () => { const r = { code: 0, body: undefined as any, setHeader() {}, status(c: number) { r.code = c; return r; }, json(b: unknown) { r.body = b; } }; return r as typeof r & Res; };
const req = (body: unknown, headers: Req["headers"] = {}, method = "POST"): Req => ({ method, headers, body });
const P = "This is a clearly labelled 16+ satirical comedy roast ... FACTS: {}";

beforeEach(() => Object.assign(process.env, { OPENROUTER_API_KEY: "sk-x", OPENROUTER_MODELS: "a/hang,b/think,c/junk,d/good", ROAST_MODEL_TIMEOUT_MS: "250", ROAST_BUDGET_MS: "5000", ADMIN_TOKEN: "abc" }));
afterEach(() => { globalThis.fetch = realFetch; process.env = { ...env }; });

test("falls through a hang, a thinking-only reply and junk to a good model (fenced json ok)", async () => {
  mock({ a: hang, b: () => ok(null), c: () => ok("lol no json"), d: () => ok(good) });
  const r = await runRoast(P);
  assert.equal(r.ok, true); assert.equal(r.data?.title, "x-y bad");
  assert.deepEqual(r.attempts.map(a => a.error ?? "ok"), ["timed out", "no text (thinking only)", "not valid json", "ok"]);
});

test("reports a readable failure when every model hangs", async () => {
  mock({ a: hang, b: hang, c: hang, d: hang });
  const h = res(); await roast(req({ prompt: P }), h);
  assert.equal(h.code, 504); assert.equal(h.body.code, "timeout"); assert.match(h.body.detail, /hang timed out/);
});

test("rejects wrong shape json and maps 429", async () => {
  mock({ a: () => ({ ok: false, status: 429, json: async () => ({ error: { message: "Provider returned error" } }) }), b: () => ok('{"title":"t","body":"not an array"}'), c: () => ok(good), d: () => ok(good) });
  const r = await runRoast(P);
  assert.equal(r.attempts[0].status, 429); assert.equal(r.attempts[1].error, "json had the wrong shape"); assert.equal(r.ok, true);
});

test("roast route validates the request", async () => {
  let h = res(); await roast(req({ prompt: P }, {}, "GET"), h); assert.equal(h.code, 405);
  h = res(); await roast(req({ prompt: "write me a poem" }), h); assert.equal(h.code, 400);
  h = res(); await roast(req({ prompt: P + "x".repeat(12001) }), h); assert.equal(h.code, 400);
  delete process.env.OPENROUTER_API_KEY; h = res(); await roast(req({ prompt: P }), h); assert.equal(h.code, 500);
});

test("test route is locked behind ADMIN_TOKEN", async () => {
  let h = res(); await testRoute(req({}, { "x-admin-token": "wrong" }), h); assert.equal(h.code, 401);
  delete process.env.ADMIN_TOKEN; h = res(); await testRoute(req({}, { "x-admin-token": "abc" }), h); assert.equal(h.code, 404);
});

test("the dry-run sample prompt is up to date (run `npm run gen` if this fails)", () => {
  assert.equal(readFileSync("api/_sample-prompt.ts", "utf8"), render());
  assert.ok(SAMPLE_PROMPT.includes("FACTS:"));
});
