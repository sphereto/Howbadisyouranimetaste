// Quick sanity checks that tsc does not cover: the inline script in key-test.html and vercel.json.
import { readFileSync } from "node:fs";
const html = readFileSync("public/key-test.html", "utf8");
const m = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop();
if (!m) throw new Error("key-test.html: no inline script");
new Function(m[1]);
JSON.parse(readFileSync("vercel.json", "utf8"));
// A stray brace in CSS silently swallows everything after it, and no other test would notice.
for (const f of ["app", "theme", "topbar"]) {
  const css = readFileSync(`public/assets/${f}.css`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|url\([^)]*\)/g, "");
  const open = (css.match(/\{/g) ?? []).length, close = (css.match(/\}/g) ?? []).length;
  if (open !== close) throw new Error(`${f}.css has ${open} "{" but ${close} "}"`);
}
console.log("all checks passed");
