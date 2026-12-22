#!/usr/bin/env node
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { exitCode, judge, render } from "./report.js";
import { run } from "./run.js";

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
  --window TIME          idle time to cover, e.g. 6h or 45d (default 45d)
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
      budget: { type: "string", default: "5" }, window: { type: "string", default: "45d" }, "max-real": { type: "string", default: "20s" },
      "real-time": { type: "boolean", default: false }, outbound: { type: "string", default: "503" }, scale: { type: "string", default: "1" },
      "must-stop": { type: "boolean", default: false }, env: { type: "string" }, json: { type: "boolean", default: false }, help: { type: "boolean", short: "h", default: false },
    },
  });
  if (v.help) {
    console.log(HELP);
    process.exit(0);
  }
  const config = positionals[0] ?? ["wrangler.jsonc", "wrangler.json", "wrangler.toml"].find((f) => existsSync(f));
  if (!config || !existsSync(config)) throw new Error(config ? `no such file: ${config}` : "no wrangler config found here");
  const budget = number("budget", v.budget);
  const result = await run({
    config, env: v.env, requests: v.request ?? ["GET /"], count: number("count", v.count), traffic: v.traffic,
    windowMs: time(v.window), maxRealMs: time(v["max-real"]), warp: !v["real-time"],
    ...(/^\d+$/.test(v.outbound) ? { outboundStatus: Number(v.outbound) } : { outboundStatus: 503, outboundModule: v.outbound }), scale: number("scale", v.scale),
  });
  const verdict = judge(result, budget, v["must-stop"]);
  console.log(v.json ? JSON.stringify({ ...verdict, budget, ...result }, null, 2) : render(result, budget, v["must-stop"]));
  process.exit(exitCode[verdict.status]);
} catch (e) {
  console.error(`idlebill: ${e instanceof Error ? e.message : e}`);
  process.exit(2);
}
