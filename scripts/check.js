// Syntax-checks the inline script in index.html and the API route. No dependencies.
const fs = require("fs");
const { execFileSync } = require("child_process");
const path = require("path");
const root = path.join(__dirname, "..");

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (!scripts.length) { console.error("index.html: no inline script found"); process.exit(1); }
try { new Function(scripts[scripts.length - 1][1]); }
catch (e) { console.error("index.html: " + e.message); process.exit(1); }

execFileSync(process.execPath, ["--check", path.join(root, "api", "roast.js")], { stdio: "inherit" });
JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
console.log("all checks passed");
