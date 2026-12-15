// Cloudflare (Workers Builds) only publishes the presentation in docs/,
// which is plain HTML and needs no build. Vercel builds the Plan4Me app.
import { spawnSync } from "node:child_process";

if (process.env.WORKERS_CI || process.env.CF_PAGES) {
  console.log("Cloudflare build: nothing to build, publishing docs/ as-is.");
  process.exit(0);
}
const r = spawnSync("next", ["build"], { stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
