import { readFileSync, writeFileSync } from "node:fs";
const d = "experiments/raw/calibration";
const rows = [["fixture", "clock", "idle s covered", "took s", "ended", "alarms", "retries", "deliveries", "constructions", "rows read", "rows written", "queue ops", "last activity s"]];
for (const f of ["runaway-onstart", "ok-alarm-backoff", "ok-alarm-throws", "ok-queue-dlq", "runaway-queue"]) for (const m of ["real", "virtual"]) {
  const r = JSON.parse(readFileSync(`${d}/${f}.${m}.json`, "utf8")), a = r.analysis, c = a.idleCounts;
  rows.push([f, m, (a.idleMs / 1000).toFixed(1), (r.realMs / 1000).toFixed(1), r.ended, c.alarms, c.alarm_retries, c.queue_deliveries, c.do_constructions, c.do_rows_read, c.do_rows_written, c.queue_ops, (a.lastActivityMs / 1000).toFixed(1)]);
}
rows.splice(1, 0, rows[0].map(() => "---"));
const t = rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
writeFileSync("experiments/calibration.md", t + "\n"); console.log(t);
