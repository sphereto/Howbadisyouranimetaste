import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import malRoute from "../api/mal";
import testRoute from "../api/test";
import { fetchMany, fetchOne, toMeta } from "../api/_mal";
import type { Req, Res } from "../api/_types";

const realFetch = globalThis.fetch, env = { ...process.env };
const bebop = { id: 1, mean: 8.75, rank: 46, popularity: 43, num_list_users: 1000, nsfw: "white", media_type: "tv", num_episodes: 26, start_season: { year: 1998 }, genres: [{ name: "Action" }, { name: "Sci-Fi" }] };
const res = () => { const r = { code: 0, body: undefined as any, setHeader() {}, status(c: number) { r.code = c; return r; }, json(b: unknown) { r.body = b; } }; return r as typeof r & Res; };
const get = (query: Req["query"], headers: Req["headers"] = {}, method = "GET"): Req => ({ method, headers, query });
let nextId = 90000; // each test uses fresh ids so the warm-instance cache never hides a request

beforeEach(() => { Object.assign(process.env, { MAL_CLIENT_ID: "client-1234", ADMIN_TOKEN: "abc", RATE_MAX: "1000" }); });
afterEach(() => { globalThis.fetch = realFetch; process.env = { ...env }; });

test("toMeta maps the MAL fields we use", () => {
  assert.deepEqual(toMeta("anime", bebop), { mean: 8.75, rank: 46, pop: 43, users: 1000, genres: ["Action", "Sci-Fi"], nsfw: "white", type: "tv", len: 26, year: 1998 });
  assert.equal(toMeta("manga", { num_chapters: 0, start_date: "2004-12-01", genres: [] }).year, 2004);
});

test("fetchOne sends the client id header and caches the result", async () => {
  let calls = 0, header = "";
  globalThis.fetch = (async (_u: string, i: RequestInit) => { calls++; header = (i.headers as Record<string, string>)["X-MAL-CLIENT-ID"]; return { ok: true, status: 200, json: async () => bebop }; }) as unknown as typeof fetch;
  const id = nextId++;
  const a = await fetchOne("anime", id, "client-1234"), b = await fetchOne("anime", id, "client-1234");
  assert.equal(header, "client-1234"); assert.equal(calls, 1); assert.equal(a.meta?.mean, 8.75); assert.equal(b.status, 200);
});

test("fetchOne retries once on 429 and reports failures without throwing", async () => {
  let n = 0;
  globalThis.fetch = (async () => (++n === 1 ? { ok: false, status: 429 } : { ok: true, status: 200, json: async () => bebop })) as unknown as typeof fetch;
  assert.equal((await fetchOne("anime", nextId++, "c")).status, 200); assert.equal(n, 2);
  globalThis.fetch = (async () => ({ ok: false, status: 404 })) as unknown as typeof fetch;
  assert.equal((await fetchOne("anime", nextId++, "c")).meta, undefined);
  globalThis.fetch = (async () => { throw new Error("down"); }) as unknown as typeof fetch;
  assert.equal((await fetchOne("anime", nextId++, "c")).status, 0);
});

test("fetchMany respects concurrency and its time budget", async () => {
  let live = 0, peak = 0;
  globalThis.fetch = (async () => { live++; peak = Math.max(peak, live); await new Promise(r => setTimeout(r, 15)); live--; return { ok: true, status: 200, json: async () => bebop }; }) as unknown as typeof fetch;
  const ids = Array.from({ length: 12 }, () => nextId++);
  const r = await fetchMany("anime", ids, "c", { concurrency: 3 });
  assert.equal(Object.keys(r.items).length, 12); assert.ok(peak <= 3);
  const late = await fetchMany("anime", [nextId++, nextId++], "c", { budgetMs: -1 });
  assert.equal(late.failed.length, 2);
});

test("route validates input and needs a client id", async () => {
  let h = res(); await malRoute(get({ type: "anime", ids: "1,2" }, {}, "POST"), h); assert.equal(h.code, 405);
  h = res(); await malRoute(get({ type: "game", ids: "1" }), h); assert.equal(h.code, 400);
  h = res(); await malRoute(get({ type: "anime", ids: "1,abc" }), h); assert.equal(h.code, 400);
  h = res(); await malRoute(get({ type: "anime", ids: Array.from({ length: 31 }, (_, i) => i + 1).join(",") }), h); assert.equal(h.code, 400);
  delete process.env.MAL_CLIENT_ID; h = res(); await malRoute(get({ type: "anime", ids: "1" }), h); assert.equal(h.code, 503);
});

test("route returns items for valid ids", async () => {
  globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => bebop })) as unknown as typeof fetch;
  const a = nextId++, b = nextId++, h = res();
  await malRoute(get({ type: "anime", ids: `${a},${b}` }), h);
  assert.equal(h.code, 200); assert.equal(h.body.items[a].mean, 8.75); assert.deepEqual(h.body.failed, []);
});

test("test route is locked behind ADMIN_TOKEN and never leaks the client id", async () => {
  globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => bebop })) as unknown as typeof fetch;
  let h = res(); await testRoute({ method: "POST", headers: { "x-admin-token": "wrong" } }, h); assert.equal(h.code, 401);
  h = res(); await testRoute({ method: "POST", headers: { "x-admin-token": "abc" } }, h);
  assert.equal(h.code, 200); assert.equal(h.body.clientIdTail, "...1234"); assert.ok(!JSON.stringify(h.body).includes("client-1234"));
  delete process.env.ADMIN_TOKEN; h = res(); await testRoute({ method: "POST", headers: { "x-admin-token": "abc" } }, h); assert.equal(h.code, 404);
});
