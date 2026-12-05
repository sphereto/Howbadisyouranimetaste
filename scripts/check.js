// Syntax-checks inline scripts in the HTML pages and every API route. No dependencies.
const fs = require("fs");
const { execFileSync } = require("child_process");
const path = require("path");
const root = path.join(__dirname, "..");

for (const page of ["index.html", "key-test.html"]) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (!scripts.length) { console.error(page + ": no inline script found"); process.exit(1); }
  try { new Function(scripts[scripts.length - 1][1]); }
  catch (e) { console.error(page + ": " + e.message); process.exit(1); }
}
for (const f of fs.readdirSync(path.join(root, "api")).filter(f => f.endsWith(".js")))
  execFileSync(process.execPath, ["--check", path.join(root, "api", f)], { stdio: "inherit" });
JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
console.log("all checks passed");
