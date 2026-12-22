// Runs every fixture N times and saves the raw output of each run.
// usage: node scripts/experiments.mjs [runs] [parallel]
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";

const runs = Number(process.argv[2] ?? 3);
const parallel = Number(process.argv[3] ?? 3);
const post = ["--request", 'POST /v1/memory {"id":"m{i}"}'];
const extra = { "runaway-queue": post, "amplify-queue": post };
const dir = "experiments/raw/fixtures";
mkdirSync(dir, { recursive: true });

const jobs = [];
for (const f of readdirSync("fixtures")) for (let i = 1; i <= runs; i++) jobs.push([f, i]);
const rows = [];
const one = ([f, i]) =>
  new Promise((done) => {
    const args = ["dist/cli.js", `fixtures/${f}/wrangler.jsonc`, "--max-real", "10s", "--json", ...(extra[f] ?? [])];
    const p = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => {
      writeFileSync(`${dir}/${f}.${i}.json`, out || err);
      let r;
      try { r = JSON.parse(out); } catch { rows.push({ f, i, code, error: err.trim().slice(0, 200) }); return done(); }
      const a = r.analysis, c = a.idleCounts;
      rows.push({
        f, i, exit: code, status: r.status, trend: a.trend, ended: r.ended, idleHours: +(a.idleMs / 3.6e6).toFixed(4), realSec: +(r.realMs / 1000).toFixed(1),
        alarms: c.alarms, deliveries: c.queue_deliveries, rowsRead: c.do_rows_read, rowsWritten: c.do_rows_written, usdMonth: +a.usdPerMonth.toFixed(4), usdPerMillionReq: +r.perRequest.usdPerMillion.toFixed(2),
      });
      done();
    });
  });
await Promise.all(Array.from({ length: parallel }, async () => { while (jobs.length) await one(jobs.shift()); }));
rows.sort((a, b) => a.f.localeCompare(b.f) || a.i - b.i);
const cols = ["f", "i", "exit", "status", "trend", "ended", "idleHours", "realSec", "alarms", "deliveries", "rowsRead", "rowsWritten", "usdMonth", "usdPerMillionReq"];
const table = [cols.join(" | "), cols.map(() => "---").join(" | "), ...rows.map((r) => (r.error ? `${r.f} | ${r.i} | ${r.code} | ${r.error}` : cols.map((c) => r[c]).join(" | ")))].map((l) => `| ${l} |`).join("\n");
writeFileSync("experiments/fixtures.md", table + "\n");
console.log(table);
