// Runs the built CLI on the fixtures, in real workerd.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { describe, test } from "node:test";

function idlebill(fixture, ...args) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ["dist/cli.js", `fixtures/${fixture}/wrangler.jsonc`, "--json", "--max-real", "4s", ...args], { stdio: ["ignore", "pipe", "pipe"] });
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
    const r = await idlebill("runaway-checkpoint");
    assert.equal(r.code, 1);
    assert.equal(r.trend, "growing");
    assert.ok(r.analysis.idleMs >= 23 * 86_400_000 - 5000);
    assert.ok(r.idle.alarms > 100);
  });
  test("fails an alarm that re-arms for now", async () => {
    const r = await idlebill("runaway-alarm-now");
    assert.equal(r.code, 1);
    assert.equal(r.trend, "steady");
  });
  test("fails a consumer that re-enqueues through its own API", async () => {
    const r = await idlebill("runaway-queue", ...post);
    assert.equal(r.code, 1);
    // Billed per message: one write, one read, one delete.
    assert.ok(Math.abs(r.idle.queue_ops / r.idle.queue_deliveries - 3) < 0.2);
  });
  test("reports a constructor that re-arms, and rebuilds the object on every wake", async () => {
    const r = await idlebill("runaway-onstart", "--window", "1h");
    assert.equal(r.trend, "steady");
    assert.equal(r.idle.do_constructions, r.idle.alarms);
    assert.ok(r.idle.alarms === 59 || r.idle.alarms === 60, String(r.idle.alarms));
    const strict = await idlebill("runaway-onstart", "--window", "1h", "--must-stop");
    assert.equal(strict.code, 1);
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
  test("passes cheap hourly work but says it is still active", async () => {
    const r = await idlebill("ok-hourly-cleanup", "--window", "2d");
    assert.deepEqual([r.code, r.trend, r.ended], [0, "steady", "window"]);
  });
  test("bills an object held in memory by a timer", async () => {
    const r = await idlebill("held-awake");
    // One object awake all month: 2,592,000 s * 0.128 GB * $12.50 per million.
    assert.ok(Math.abs(r.analysis.usdPerMonth - 4.15) < 0.15, String(r.analysis.usdPerMonth));
    assert.equal(r.heldTimers, 1);
  });
  test("does not pass a Worker whose requests all failed", async () => {
    const r = await idlebill("ok-alarm-stops", "--request", "GET /", "--count", "0");
    assert.equal(r.code, 2);
    const failed = await idlebill("runaway-queue"); // GET without a body throws
    assert.deepEqual([failed.code, failed.status], [2, "INCONCLUSIVE"]);
  });
});
