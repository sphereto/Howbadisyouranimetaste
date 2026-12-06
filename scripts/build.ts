// Bundles the app and stamps the site URL into the page's meta tags.
// URL comes from SITE_URL, else Vercel's production domain, else localhost.
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

async function main() {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const site = (process.env.SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000")).replace(/\/$/, "");
  await build({ entryPoints: ["src/app.ts"], bundle: true, format: "iife", target: "es2022", minify: true, outfile: "public/assets/app.js" });
  writeFileSync("public/index.html", readFileSync("src/index.html", "utf8").replaceAll("%SITE_URL%", site));
  console.log("built for", site);
}
main();
