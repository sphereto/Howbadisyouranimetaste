import { test } from "node:test";
import assert from "node:assert/strict";
import { esc, norm, plain, settle } from "../src/lib/text";

test("esc escapes html", () => assert.equal(esc(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;"));
test("norm keeps lowercase letters and digits only", () => assert.equal(norm("Tokyo Ghoul:re!"), "tokyoghoulre"));
test("plain lowercases and strips punctuation but keeps decimals", () => {
  assert.equal(plain("Oh, Wow! It's 3.5 stars (maybe)."), "oh wow its 3.5 stars maybe");
  assert.equal(plain("a — b"), "a b");
});
test("settle takes the softer second thought", () => assert.equal(settle("this is {awful|fine}."), "this is fine"));
