#!/usr/bin/env node
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import zlib from "node:zlib";

// Miniflare and Wrangler crash while loading on older versions, so this has to
// come before they are imported.
const [major = 0, minor = 0] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 19) || !("createZstdDecompress" in zlib)) {
  console.error(`idlebill needs Node 22.19 or newer, and this is ${process.version}. Miniflare and Wrangler, which it runs on, require it.`);
  process.exit(2);
}
const { exitCode, judge, judgePerRequest, render, worst } = await import("./report.js");
const { run } = await import("./run.js");

const HELP = `idlebill [config] [options]

Runs a Worker in workerd, sends some traffic, stops, and measures what keeps running.

  config                 wrangler.jsonc, wrangler.json or wrangler.toml (default: the one here)
  --request "M /p BODY"  request to send; repeatable; {i} becomes the round number (default "GET /")
                         "CRON <expression>" fires the scheduled handler
                         "QUEUE <name> JSON" puts a message on a queue this Worker consumes
  --count N              rounds of requests (default 5)
  --traffic FILE         JS module whose default export gets a fetch function; replaces --request
  --budget USD           fail above this idle cost per month at list price (default 5)
  --must-stop            fail if anything is still active, whatever it costs
  --max-per-million USD  also fail if a million requests, with all the work they set off,
                         would cost more than this at list price (default: not checked)
  --window TIME          idle time that must be covered, e.g. 6h or 45d; if --max-real runs out
                         first the result is INCONCLUSIVE (default: up to 45d, as far as it gets)
  --max-real TIME        real time to spend covering it (default 20s)
  --real-time            do not skip idle time
  --outbound STATUS|FILE stub for outbound calls: a status code (default 503), or a JS module
                         whose default export takes a Request and returns a Response
  --scale N              multiply the projection, e.g. by the number of objects in production
  --env NAME             wrangler environment
  --json                 print the full result as JSON

Exit code: 0 within budget, 1 over budget, 2 inconclusive or error.`;

function time(s: string): number {
  const m = /^(\d+(?:\.\d+)?)(ms|s|m|h|d)$/.exec(s);
  if (!m) throw new Error(`cannot read time "${s}"; use for example 20s, 6h or 45d`);
  return Number(m[1]) * { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2] as "s"];
}
function number(name: string, s: string): number {
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) throw new Error(`--${name} needs a number, got "${s}"`);
  return n;
}

try {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      request: { type: "string", multiple: true }, count: { type: "string", default: "5" }, traffic: { type: "string" },
      budget: { type: "string", default: "5" }, window: { type: "string" }, "max-real": { type: "string", default: "20s" },
      "real-time": { type: "boolean", default: false }, outbound: { type: "string", default: "503" }, scale: { type: "string", default: "1" },
      "max-per-million": { type: "string" }, "must-stop": { type: "boolean", default: false }, env: { type: "string" }, json: { type: "boolean", default: false }, help: { type: "boolean", short: "h", default: false },
    },
  });
  if (v.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (positionals.length > 1) throw new Error(`unexpected argument "${positionals[1]}"; requests go after --request`);
  const config = positionals[0] ?? ["wrangler.jsonc", "wrangler.json", "wrangler.toml"].find((f) => existsSync(f));
  if (!config || !existsSync(config)) throw new Error(config ? `no such file: ${config}` : "no wrangler config found here");
  const budget = number("budget", v.budget);
  const maxPerMillion = v["max-per-million"] === undefined ? undefined : number("max-per-million", v["max-per-million"]);
  // Wrangler prints notices with console.log; keep them out of the JSON.
  const print = console.log;
  if (v.json) console.log = console.error;
  const result = await run({
    config, env: v.env, requests: v.request ?? ["GET /"], count: number("count", v.count), traffic: v.traffic,
    windowMs: time(v.window ?? "45d"), windowRequired: v.window !== undefined, maxRealMs: time(v["max-real"]), warp: !v["real-time"],
    ...(/^\d+$/.test(v.outbound) ? { outboundStatus: Number(v.outbound) } : { outboundStatus: 503, outboundModule: v.outbound }), scale: number("scale", v.scale),
  });
  const idle = judge(result, budget, v["must-stop"]);
  const amplification = maxPerMillion === undefined ? undefined : judgePerRequest(result, maxPerMillion);
  const status = worst([idle.status, ...(amplification ? [amplification.status] : [])]);
  print(v.json ? JSON.stringify({ status, verdicts: { idle, perRequest: amplification }, budget, maxPerMillion, ...result }, null, 2) : render(result, budget, v["must-stop"], maxPerMillion));
  process.exitCode = exitCode[status];
} catch (e) {
  console.error(`idlebill: ${e instanceof Error ? e.message : e}`);
  process.exit(2);
}
