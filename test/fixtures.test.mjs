// Runs the built CLI on the fixtures, in real workerd.
//
// Every test ends on virtual time (--window) or because the Worker stopped, not
// on --max-real. A slow machine then takes longer but sees the same thing.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { describe, test } from "node:test";

function idlebill(fixture, ...args) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ["dist/cli.js", `fixtures/${fixture}/wrangler.jsonc`, "--json", "--max-real", "60s", ...args], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => {
      try {
        const r = JSON.parse(out);
        resolve({ code, ...r, idle: r.analysis.idleCounts, trend: r.analysis.trend });
      } catch {
        reject(new Error(`idlebill exited ${code} without a result: ${err || out}`));
      }
    });
  });
}
const post = ["--request", 'POST /v1/memory {"id":"m{i}"}'];

describe("fixtures", { concurrency: 3 }, () => {
  test("finds a loop that starts 23 days after traffic stops", async () => {
    const r = await idlebill("runaway-checkpoint", "--window", "552.002h"); // 23 days and 7 seconds
    assert.equal(r.code, 1);
    assert.equal(r.trend, "growing");
    assert.equal(r.ended, "window");
    assert.ok(r.idle.alarms > 40, `${r.idle.alarms} alarms`); // the healthy daily alarm alone makes 23
  });
  test("applies D1 migrations before traffic", async () => {
    const r = await idlebill("ok-d1-migrations", "--count", "1", "--request", 'QUEUE jobs {"id":"a;b"}');
    assert.equal(r.code, 0);
    assert.deepEqual(r.errors, []);
    assert.equal(r.traffic.counts.queue_retries ?? 0, 0);
  });
  test("fails an alarm that re-arms for now", async () => {
    const r = await idlebill("runaway-alarm-now", "--window", "4s");
    assert.equal(r.code, 1);
    assert.ok(r.idle.alarms > 20, `${r.idle.alarms} alarms`);
  });
  test("fails a consumer that re-enqueues through its own API", async () => {
    const r = await idlebill("runaway-queue", "--window", "30s", ...post);
    assert.equal(r.code, 1);
    // Billed per message: one write, one read, one delete.
    assert.ok(Math.abs(r.idle.queue_ops / r.idle.queue_deliveries - 3) < 0.2);
  });
  test("reports a constructor that re-arms, and rebuilds the object on every wake", async () => {
    const r = await idlebill("runaway-onstart", "--window", "1h");
    assert.deepEqual([r.code, r.trend, r.ended], [0, "steady", "window"]);
    assert.equal(r.idle.do_constructions, r.idle.alarms);
    assert.ok(r.idle.alarms === 59 || r.idle.alarms === 60, `${r.idle.alarms} alarms`);
    const strict = await idlebill("runaway-onstart", "--window", "1h", "--must-stop");
    assert.equal(strict.code, 1);
  });
  test("does not pass when it could not cover the window it was asked for", async () => {
    const r = await idlebill("runaway-onstart", "--window", "45d", "--max-real", "1s");
    assert.deepEqual([r.code, r.status, r.ended], [2, "INCONCLUSIVE", "time limit"]);
  });
  test("passes an alarm that stops", async () => {
    const r = await idlebill("ok-alarm-stops");
    assert.deepEqual([r.code, r.trend, r.idle.alarms], [0, "stopped", 3]);
  });
  test("passes an alarm that backs off and gives up", async () => {
    const r = await idlebill("ok-alarm-backoff");
    assert.deepEqual([r.code, r.trend, r.idle.alarms, r.outboundCalls], [0, "stopped", 8, 8]);
  });
  test("retries a throwing alarm 6 times, then drops it", async () => {
    const r = await idlebill("ok-alarm-throws");
    assert.deepEqual([r.code, r.trend, r.idle.alarms, r.idle.alarm_retries], [0, "stopped", 7, 6]);
  });
  test("passes queue retries that end in a dead letter queue", async () => {
    const r = await idlebill("ok-queue-dlq");
    assert.deepEqual([r.code, r.trend, r.idle.queue_deliveries, r.idle.queue_dead_lettered], [0, "stopped", 20, 5]);
  });
  test("keeps track of a full batch put on the queue directly", async () => {
    const r = await idlebill("ok-queue-dlq", "--count", "10", "--request", "QUEUE jobs {}");
    assert.deepEqual([r.code, r.trend, r.idle.queue_dead_lettered], [0, "stopped", 10]);
  });
  test("delivers WebSocket messages to a handler set on the instance", async () => {
    const r = await idlebill("ok-ws-instance-handler", "--traffic", "fixtures/ok-ws-instance-handler/traffic.mjs");
    assert.deepEqual([r.code, r.traffic.counts.do_ws_messages, r.idle.alarms], [0, 1, 1]);
  });
  test("passes cheap hourly work but says it is still active", async () => {
    const r = await idlebill("ok-hourly-cleanup", "--window", "2d");
    assert.deepEqual([r.code, r.trend, r.ended], [0, "steady", "window"]);
  });
  test("bills an object held in memory by a timer", async () => {
    const r = await idlebill("held-awake", "--window", "4s");
    // One object awake all month: 2,592,000 s * 0.128 GB * $12.50 per million.
    assert.ok(Math.abs(r.analysis.usdPerMonth - 4.15) < 0.15, String(r.analysis.usdPerMonth));
    assert.equal(r.heldTimers, 1);
  });
  test("gates work per request separately from the idle verdict", async () => {
    const r = await idlebill("amplify-queue", ...post, "--max-per-million", "40");
    assert.deepEqual([r.code, r.status, r.verdicts.idle.status, r.verdicts.perRequest.status], [1, "FAIL", "PASS", "FAIL"]);
    // Each request: 1 write by the client, then 8 deliveries and 7 more writes.
    assert.deepEqual([r.perRequest.counts.queue_deliveries, r.perRequest.units.queue_ops, r.perRequest.units.kv_writes], [8, 24, 14]);
    const off = await idlebill("amplify-queue", ...post);
    assert.deepEqual([off.code, off.verdicts.perRequest], [0, undefined]);
  });
  test("does not pass a Worker whose requests all failed", async () => {
    const r = await idlebill("ok-alarm-stops", "--count", "0");
    assert.equal(r.code, 2);
    const failed = await idlebill("runaway-queue"); // GET without a body throws
    assert.deepEqual([failed.code, failed.status], [2, "INCONCLUSIVE"]);
  });
});
