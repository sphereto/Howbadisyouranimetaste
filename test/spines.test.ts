import { test } from "node:test";
import assert from "node:assert/strict";
import { SPINES, spinesHTML } from "../src/lib/spines";

test("renders one list item per spine with placeholder labels", () => {
  const html = spinesHTML();
  assert.equal(html.match(/<li /g)?.length, SPINES.length);
  assert.ok(html.includes("<span>VOL. 01</span>") && !html.includes("<img"));
});
test("uses a real cover image when src is given, and escapes it", () => {
  const html = spinesHTML([{ label: "x", h: 100, w: 30, tone: "light", src: '/spines/a"b.jpg' }]);
  assert.ok(html.includes('<img src="/spines/a&quot;b.jpg"') && !html.includes("<span>"));
});
