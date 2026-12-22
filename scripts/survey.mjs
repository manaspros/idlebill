// Runs idlebill on the projects in experiments/survey.json with 1 and with 50
// rounds of traffic, one at a time. Projects are clones in ../runaway-ext/pool.
// usage: node scripts/survey.mjs [name-filter]   (no match: only rebuild the table)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const list = JSON.parse(readFileSync("experiments/survey.json", "utf8"));
const dir = "experiments/raw/survey";
mkdirSync(dir, { recursive: true });
for (const p of list) {
  if (p.skipped || !p.name.includes(process.argv[2] ?? "")) continue;
  for (const rounds of [1, 50]) {
    const args = ["dist/cli.js", `../runaway-ext/pool/${p.config}`, "--json", "--max-real", "10s", "--count", String(rounds), ...(p.args ?? [])];
    const r = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 200_000, maxBuffer: 1 << 26, env: { ...process.env, IDLEBILL_ROUNDS: String(rounds), ...p.env } });
    writeFileSync(`${dir}/${p.name}.${rounds}.json`, r.stdout || `exit ${r.status}\n${r.stderr.slice(-1500)}`.replace(/\x1b\[[0-9;]*m/g, "").replace(/[A-Za-z]:[\\/][^\s'":]*[\\/]/g, ""));
  }
}
const rows = [["project", "rounds", "status", "responses", "after traffic", "watched", "alarms", "deliveries", "usd/month idle", "usd/million requests", "main error"]];
const time = (ms) => (ms < 6e4 ? `${(ms / 1e3).toFixed(1)}s` : ms < 1728e5 ? `${(ms / 36e5).toFixed(2)}h` : `${(ms / 864e5).toFixed(1)}d`);
for (const p of list) {
  if (p.skipped) continue;
  for (const rounds of [1, 50]) {
    const file = `${dir}/${p.name}.${rounds}.json`;
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    try {
      const r = JSON.parse(text), a = r.analysis, c = a.idleCounts, t = r.traffic;
      const all = (k) => (t.counts[k] ?? 0) + (c[k] ?? 0);
      rows.push([p.name, rounds, r.status, Object.entries(t.statuses).map(([s, n]) => `${n}x${s}`).join(" "), a.trend, time(a.idleMs), all("alarms"), all("queue_deliveries"),
        a.usdPerMonth.toFixed(4), (r.perRequest?.usdPerMillion ?? 0).toFixed(2) + (r.perRequest?.ended ? "" : " (mixed)"), (r.errors[0]?.[0] ?? "").replaceAll("|", "/").replace(/\s+/g, " ").slice(0, 70)]);
    } catch { rows.push([p.name, rounds, "ERROR", "", "", "", "", "", "", "", text.replace(/\s+/g, " ").replaceAll("|", "/").slice(-300)]); }
  }
}
rows.splice(1, 0, rows[0].map(() => "---"));
const table = rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
writeFileSync("experiments/survey.md", table + "\n");
console.log(process.argv[2] ? rows.filter((r) => String(r[0]).includes(process.argv[2])).map((r) => r.join(" | ")).join("\n") : table);
