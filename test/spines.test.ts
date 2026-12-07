import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { SPINES, spinesHTML } from "../src/lib/spines";

test("renders one list item per spine and marks the leaning one", () => {
  const html = spinesHTML();
  assert.equal(html.match(/<li /g)?.length, SPINES.length);
  assert.equal(html.match(/ lean"/g)?.length, SPINES.filter(s => s.lean).length);
});
test("every spine image exists in public/spines", () => {
  for (const s of SPINES) assert.ok(existsSync("public" + s.src), `${s.src} is missing`);
});
test("reserves width from the aspect ratio and escapes the path", () => {
  const html = spinesHTML([{ src: '/spines/a"b.jpg', ar: 0.1, hr: 1 }]);
  assert.ok(html.includes('src="/spines/a&quot;b.jpg"') && html.includes("--ar:0.1") && html.includes('width="72"'));
});
