// Quick sanity checks that tsc does not cover: the inline script in key-test.html and vercel.json.
import { readFileSync } from "node:fs";
const html = readFileSync("public/key-test.html", "utf8");
const m = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop();
if (!m) throw new Error("key-test.html: no inline script");
new Function(m[1]);
JSON.parse(readFileSync("vercel.json", "utf8"));
console.log("all checks passed");
