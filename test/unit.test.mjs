import assert from "node:assert/strict";
import { test } from "node:test";
import { judge, judgePerRequest } from "../dist/report.js";
import { analyze, billable, costOf, perRequest, prices } from "../dist/analyze.js";

const HOUR = 3_600_000;
// Builds samples from [hours, alarms so far, rows read so far].
const series = (points) =>
  points.map(([h, n, rows = 0]) => ({ v: h * HOUR, real: 0, counts: { do_requests: n, alarms: n, do_rows_read: rows, do_rows_written: n } }));
const every = (hours, step, f) => Array.from({ length: hours / step + 1 }, (_, i) => f(i * step, i));

test("prices match the examples on Cloudflare's own pricing pages", () => {
  // Queues page, example 1: 89,000,000 billed operations cost $35.60.
  assert.equal(((89e6 * prices.items.queue_ops.usd_per_million) / 1e6).toFixed(2), "35.60");
  // Durable Objects page, example 3: 259,200,000 seconds is 33,177,600 GB-s.
  assert.equal(Math.round(billable({ do_active_ms: 259_200_000 * 1000 }).do_gb_seconds), 33_177_600);
  // Same page: 20 incoming WebSocket messages bill as one request.
  assert.equal(billable({ do_ws_messages: 100 }).do_requests, 5);
  for (const p of Object.values(prices.items)) assert.match(p.source, /^https:\/\/developers\.cloudflare\.com\//);
});

test("an alarm that re-arms costs one request and one row written", () => {
  assert.ok(Math.abs(costOf({ do_requests: 1e6, do_rows_written: 1e6 }) - 1.15) < 1e-9);
});

test("a constant rate is steady and projects to a month", () => {
  const a = analyze(series(every(48, 1, (h) => [h, h])), 48 * HOUR, false);
  assert.equal(a.trend, "steady");
  assert.equal(Math.round(a.lines.find((l) => l.id === "do_requests").perMonth), 720);
});

test("exponential backoff is decaying", () => {
  const a = analyze(series([[0, 0], [1, 1], [2, 2], [4, 3], [8, 4], [16, 5], [32, 6]]), 64 * HOUR, false);
  assert.equal(a.trend, "decaying");
});

test("a loop that starts after a long calm is growing, and is priced at its current rate", () => {
  const calm = every(552, 24, (h, i) => [h, i]);
  const loop = Array.from({ length: 100 }, (_, i) => [552 + (i + 1) / 36000, 23 + (i + 1) * 10]); // 100 per second
  const a = analyze(series([...calm, ...loop]), series([loop.at(-1)])[0].v, false);
  assert.equal(a.trend, "growing");
  const perSecond = a.lines.find((l) => l.id === "do_requests").perHour / 3600;
  assert.ok(perSecond > 95 && perSecond < 105, String(perSecond));
});

test("a burst that drains into a slow heartbeat is priced at the heartbeat", () => {
  const a = analyze(series([[0, 0], [0.001, 1000], ...every(100, 1, (h) => [h + 1, 1000 + h])]), 101 * HOUR, false);
  assert.equal(Math.round(a.lines.find((l) => l.id === "do_requests").perHour), 1);
});

test("a growing scan is extrapolated, not projected flat", () => {
  // Event n reads n rows, 60 events an hour, so a month reads about 43200^2 / 2 rows.
  const a = analyze(series(every(20, 0.5, (h) => [h, h * 60, (h * 60) ** 2 / 2])), 20 * HOUR, false);
  assert.equal(a.growing, true);
  const rows = a.lines.find((l) => l.id === "do_rows_read").perMonth;
  assert.ok(Math.abs(rows / (43200 ** 2 / 2) - 1) < 0.02, String(rows));
});

test("a stopped Worker projects to zero", () => {
  const a = analyze(series([[0, 0], [1, 5]]), 2 * HOUR, true);
  assert.equal(a.trend, "stopped");
  assert.equal(a.usdPerMonth, 0);
  assert.equal(a.lastActivityMs, HOUR);
});

test("work per request covers traffic and drain, divided by requests", () => {
  const idle = [{ v: 0, real: 0, counts: { queue_ops: 10 } }, { v: 3000, real: 0, counts: { queue_ops: 130 } }];
  const p = perRequest({ worker_requests: 5, queue_ops: 10 }, idle, 5, true);
  assert.equal(p.units.queue_ops, 26);
  assert.ok(Math.abs(p.usdPerMillion - (0.3 + 26 * 0.4)) < 1e-9);
  assert.equal(perRequest({}, idle, 0, true), null);
});

test("work per request stops counting after 10 minutes if the Worker never stops", () => {
  const hourly = series(every(5, 0.1, (h) => [h, Math.floor(h * 10)])); // one alarm every 6 minutes
  const p = perRequest({ worker_requests: 1 }, hourly, 1, false);
  assert.equal(p.ended, false);
  assert.equal(p.drainMs, 600_000);
  assert.equal(p.counts.alarms, 1);
});

test("the per-request gate does not blame requests for background work", () => {
  const verdict = (usdPerMillion, ended) => judgePerRequest({ perRequest: { usdPerMillion, ended } }, 40).status;
  assert.deepEqual([verdict(80, true), verdict(20, true)], ["FAIL", "PASS"]);
  assert.deepEqual([verdict(80, false), verdict(20, false)], ["INCONCLUSIVE", "PASS"]);
});

test("a queue that only works off its backlog is not a runaway", () => {
  const verdict = (tailCounts, deadLetterCycle = false) => judge({
    analysis: { usdPerMonth: 51, trend: "steady", tailCounts }, ended: "window", deadLetterCycle, traffic: { sent: 50, statuses: { 200: 50 } },
  }, 5).status;
  assert.equal(verdict({ queue_deliveries: 67 }), "INCONCLUSIVE");
  assert.equal(verdict({ queue_deliveries: 67 }, true), "FAIL"); // dead letters come back
  assert.equal(verdict({ queue_deliveries: 67, queue_sends: 67 }), "FAIL");
  assert.equal(verdict({ queue_deliveries: 67, worker_requests: 67 }), "FAIL"); // may enqueue through its own API
  assert.equal(verdict({ alarms: 67 }), "FAIL");
});
