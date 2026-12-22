// Runs idlebill on public Workers projects cloned into ../runaway-ext.
// usage: node scripts/public.mjs [name-filter] [runs]
// COUNT=50 sends that many rounds and writes to experiments/raw/public-50 instead.
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const X = "../runaway-ext/";
const P = "experiments/public/";
const cases = {
  "docs-alarms-api": ["docs-examples/alarms-api/wrangler.jsonc", "--request", "POST / item{i}", "--outbound", "200"],
  "docs-alarms-api-upstream-down": ["docs-examples/alarms-api/wrangler.jsonc", "--request", "POST / item{i}"],
  "docs-ttl": ["docs-examples/ttl/wrangler.jsonc"],
  "docs-scheduler": ["docs-examples/scheduler/wrangler.jsonc"],
  "queues-web-crawler": ["queues-web-crawler/consumer/idlebill.toml", "--request", "POST / https://example.com/{i}"],
  "actors-durable-objects": ["actors/examples/durable-objects/wrangler.jsonc"],
  "cap-worker": ["cap-worker/wrangler.jsonc", "--request", "POST /api/challenge {}"],
  // cap-worker with one constant changed: CLEANUP_INTERVAL_MS = 0
  "mutated-cap-worker": ["cap-worker/mutated/wrangler.jsonc", "--request", "POST /api/challenge {}"],
  "soroban-rpc-stubbed": ["soroban-events-queue/wrangler.toml", "--request", "CRON * * * * *", "--outbound", P + "soroban-rpc.mjs"],
  "soroban-rpc-down": ["soroban-events-queue/wrangler.toml", "--request", "CRON * * * * *"],
  "pagedb-hn-tail": ["pagedb/wrangler.jsonc", "--request", "CRON * * * * *", "--count", "1"],
  "chat-state-example": ["chat-state-cloudflare-do/example/wrangler.jsonc", "--request", "POST /lock/t{i}?ttl=5000", "--request", 'POST /cache/k{i}?ttl=60000 {"a":1}'],
  "do-taskmanager": ["do-taskmanager/worker/wrangler.toml", "--request", "GET /schedule", "--count", "1"],
  "durable-chat-template": ["templates/durable-chat-template/wrangler.json", "--traffic", P + "ws.mjs"],
  "builds-notifications-template": ["templates/workers-builds-notifications-template/wrangler.jsonc"],
  "builds-notifications-queued": ["templates/workers-builds-notifications-template/wrangler.jsonc", "--request", 'QUEUE builds-event-subscriptions {"type":"cf.workersBuilds.worker.build.failed","source":{"type":"workersBuilds.worker","workerName":"w"},"payload":{"buildUuid":"b{i}","status":"stopped","buildOutcome":"fail"},"metadata":{"accountId":"a"}}'],
  "agents-starter": ["agents-starter/wrangler.jsonc", "--traffic", P + "ws.mjs"],
};
const env = { "durable-chat-template": { IDLEBILL_WS: "/parties/chat/room1", IDLEBILL_MSG: '{"type":"add","id":"1","content":"hi","user":"a","role":"user"}' }, "agents-starter": { IDLEBILL_WS: "/agents/chat-agent/room1", IDLEBILL_MSG: '{"type":"cf_agent_chat_get_messages"}' } };
const count = process.env.COUNT;
const dir = `experiments/raw/public${count ? `-${count}` : ""}`;
mkdirSync(dir, { recursive: true });
const runs = Number(process.argv[3] ?? 1);
const jobs = Object.keys(cases).filter((n) => n.includes(process.argv[2] ?? "")).flatMap((n) => Array.from({ length: runs }, (_, i) => [n, i + 1]));
await Promise.all([0, 1, 2].map(async () => {
  for (let j; (j = jobs.shift()); ) {
    const [n, i] = j, [config, ...rest] = cases[n];
    await new Promise((done) => {
      const p = spawn(process.execPath, ["dist/cli.js", X + config, "--max-real", "10s", "--json", ...rest, ...(count ? ["--count", count] : [])], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env[n] } });
      let out = "", err = "";
      p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
      const t = setTimeout(() => p.kill(), 70000);
      p.on("close", (code) => { clearTimeout(t); writeFileSync(`${dir}/${n}.${i}.json`, out || `exit ${code}\n${err}`); done(); });
    });
  }
}));
const rows = [["project", "run", "status", "traffic", "trend", "ended", "idle days", "alarms", "deliveries", "rows read", "rows written", "usd/month", "stubbed calls", "deliveries/request", "usd/million requests"]];
for (const f of readdirSync(dir)) {
  const [, n, i] = /^(.*)\.(\d+)\.json$/.exec(f), text = readFileSync(`${dir}/${f}`, "utf8");
  try {
    const r = JSON.parse(text), a = r.analysis, c = a.idleCounts;
    rows.push([n, i, r.status, `${r.traffic.sent} (${Object.entries(r.traffic.statuses).map(([s, k]) => `${k}x${s}`).join(" ")})`, a.trend, r.ended, (a.idleMs / 864e5).toFixed(3), c.alarms, c.queue_deliveries, c.do_rows_read, c.do_rows_written, a.usdPerMonth.toFixed(4), r.outboundCalls, r.perRequest.counts.queue_deliveries, r.perRequest.usdPerMillion.toFixed(2) + (r.perRequest.ended ? "" : " (mixed)")]);
  } catch { rows.push([n, i, "ERROR", text.replace(/\s+/g, " ").slice(0, 160).replaceAll("|", "/"), "", "", "", "", "", "", "", "", "", "", ""]); }
}
rows.splice(1, 0, rows[0].map(() => "---"));
const t = rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
writeFileSync(`experiments/public${count ? `-${count}` : ""}.md`, t + "\n"); console.log(t);
