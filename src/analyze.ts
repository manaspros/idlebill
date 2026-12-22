import prices from "./prices.json" with { type: "json" };

export type Counts = Record<string, number>;
export type Sample = { v: number; real: number; counts: Counts };
export type Trend = "stopped" | "decaying" | "steady" | "growing";
export type ItemId = keyof typeof prices.items;
export type CostLine = { id: ItemId; label: string; perHour: number; perMonth: number; usd: number; usdAfterIncluded: number };

const HOUR = 3_600_000;
const GB_PER_OBJECT = 128 / 1000; // the pricing page's own examples use 128 MB / 1 GB = 0.128

/** Things that happened, as opposed to rows and bytes. Used to find trends. */
export const eventsIn = (c: Counts) =>
  (c.worker_requests ?? 0) + (c.do_requests ?? 0) + (c.do_ws_messages ?? 0) + (c.queue_sends ?? 0) +
  (c.queue_deliveries ?? 0) + (c.timer_ticks ?? 0);

export function diff(a: Counts, b: Counts): Counts {
  return Object.fromEntries(Object.keys(b).map((k) => [k, (b[k] ?? 0) - (a[k] ?? 0)]));
}

/** Converts raw counters to billable units. */
export function billable(c: Counts): Record<ItemId, number> {
  const out = {} as Record<ItemId, number>;
  for (const id of Object.keys(prices.items) as ItemId[]) out[id] = c[id] ?? 0;
  out.do_requests = (c.do_requests ?? 0) + (c.do_ws_messages ?? 0) / 20;
  out.do_gb_seconds = ((c.do_active_ms ?? 0) / 1000) * GB_PER_OBJECT;
  return out;
}

export function costOf(c: Counts): number {
  const b = billable(c);
  return (Object.keys(b) as ItemId[]).reduce((sum, id) => sum + (b[id] * prices.items[id].usd_per_million) / 1e6, 0);
}

export function project(c: Counts, spanMs: number, scale = 1): CostLine[] {
  const b = billable(c);
  return (Object.keys(b) as ItemId[]).map((id) => {
    const p = prices.items[id];
    const perHour = spanMs > 0 ? (b[id] / spanMs) * HOUR * scale : 0;
    const perMonth = perHour * 24 * prices.month_days;
    return {
      id, label: p.label, perHour, perMonth,
      usd: (perMonth * p.usd_per_million) / 1e6,
      usdAfterIncluded: (Math.max(0, perMonth - p.included) * p.usd_per_million) / 1e6,
    };
  });
}

export type Analysis = {
  trend: Trend;
  idleMs: number;
  idleCounts: Counts;
  tailCounts: Counts;
  tailMs: number;
  /** Tail event rate divided by the rate before the tail. */
  rateRatio: number | null;
  /** Rows read per event, before the tail and in it. */
  rowsPerEvent: [number, number];
  lastActivityMs: number;
  /** Set when each event reads more rows than the last, so a flat rate would understate the month. */
  growing: boolean;
  lines: CostLine[];
  usdPerMonth: number;
  usdPerMonthAfterIncluded: number;
};

/**
 * `samples[0]` is the moment traffic stopped. `end` is how far the clock is
 * known to be quiet: the next due event, or the end of the window.
 */
export function analyze(samples: Sample[], end: number, stopped: boolean, scale = 1): Analysis {
  const first = samples[0];
  const last = samples.at(-1);
  if (!first || !last) throw new Error("no samples");
  end = Math.max(end, last.v);
  const idleCounts = diff(first.counts, last.counts);
  const total = eventsIn(idleCounts);
  const at = (s: Sample) => eventsIn(s.counts) - eventsIn(first.counts);

  let lastActivity = first.v;
  for (let i = 1; i < samples.length; i++) {
    if (at(samples[i]!) > at(samples[i - 1]!)) lastActivity = samples[i]!.v;
  }

  // The tail is what the Worker is doing now: the later of the half-way point
  // in time and the half-way point in events. The first ignores an early burst
  // that drains; the second ignores a long calm before a loop starts.
  const midTime = first.v + (end - first.v) / 2;
  let byTime = samples.findIndex((s) => s.v >= midTime);
  let byEvents = samples.findIndex((s) => at(s) >= total / 2);
  if (byTime < 0) byTime = samples.length - 1;
  let mid = Math.max(byTime, byEvents, 0);
  if (total - at(samples[mid]!) < 2) mid = Math.max(0, Math.min(byTime, byEvents));
  const m = samples[mid]!;

  const headCounts = diff(first.counts, m.counts);
  const tailCounts = diff(m.counts, last.counts);
  const headMs = m.v - first.v;
  const tailMs = end - m.v;
  const rate = (c: Counts, ms: number) => (ms > 0 ? eventsIn(c) / ms : 0);
  const headRate = rate(headCounts, headMs);
  const rateRatio = headRate > 0 ? rate(tailCounts, tailMs) / headRate : null;
  const headCost = headMs > 0 ? costOf(headCounts) / headMs : 0;
  const costRatio = headCost > 0 ? costOf(tailCounts) / tailMs / headCost : null;

  let trend: Trend = "steady";
  if (stopped) trend = "stopped";
  else if ((rateRatio ?? 1) > 2 || (costRatio ?? 1) > 3) trend = "growing";
  else if ((rateRatio ?? 1) < 0.5) trend = "decaying";

  const per = (c: Counts) => (eventsIn(c) > 0 ? (c.do_rows_read ?? 0) / eventsIn(c) : 0);
  const lines = project(stopped ? {} : tailCounts, tailMs, scale);

  // A table that is scanned and appended to on every event costs more each
  // time. Fit rows = k * t^p over the watch and read off the first month.
  const rowsPerEvent: [number, number] = [per(headCounts), per(tailCounts)];
  const idleMs = end - first.v;
  const half = samples[Math.max(byTime, 0)]!;
  const rowsAll = idleCounts.do_rows_read ?? 0;
  const rowsHalf = (half.counts.do_rows_read ?? 0) - (first.counts.do_rows_read ?? 0);
  const monthMs = prices.month_days * 24 * HOUR;
  const power = rowsHalf > 0 && half.v > first.v ? Math.log(rowsAll / rowsHalf) / Math.log(idleMs / (half.v - first.v)) : 1;
  const growing = !stopped && trend === "steady" && idleMs < monthMs && rowsPerEvent[1] > 1.5 * rowsPerEvent[0] && rowsPerEvent[1] > 10 && power > 1.2;
  if (growing) {
    const line = lines.find((l) => l.id === "do_rows_read")!;
    line.perMonth = rowsAll * (monthMs / idleMs) ** Math.min(power, 2) * scale;
    line.usd = (line.perMonth * prices.items.do_rows_read.usd_per_million) / 1e6;
    line.usdAfterIncluded = (Math.max(0, line.perMonth - prices.items.do_rows_read.included) * prices.items.do_rows_read.usd_per_million) / 1e6;
  }
  return {
    trend, idleMs, growing, idleCounts, tailCounts, tailMs, rateRatio,
    rowsPerEvent,
    lastActivityMs: lastActivity - first.v,
    lines,
    usdPerMonth: lines.reduce((s, l) => s + l.usd, 0),
    usdPerMonthAfterIncluded: lines.reduce((s, l) => s + l.usdAfterIncluded, 0),
  };
}

export type PerRequest = {
  /** True when everything stopped, so the figures are complete. */
  ended: boolean;
  /** Idle time included after the last request. */
  drainMs: number;
  /** Raw counters for the traffic and the drain, divided by requests sent. */
  counts: Counts;
  /** Billable units per request. */
  units: Record<ItemId, number>;
  usdPerMillion: number;
};

/** How much idle time belongs to the requests when the Worker never stops. */
export const DRAIN_MS = 10 * 60_000;

/**
 * What one request set off: the traffic itself plus the work that followed.
 * If activity never ends there is no telling which of it a request caused, so
 * only the first DRAIN_MS count and the rest is left to the idle verdict.
 */
export function perRequest(traffic: Counts, samples: Sample[], sent: number, ended: boolean): PerRequest | null {
  const first = samples[0];
  if (!first || sent <= 0) return null;
  const last = ended ? samples.at(-1)! : samples.findLast((s) => s.v <= first.v + DRAIN_MS)!;
  const drain = diff(first.counts, last.counts);
  const counts: Counts = {};
  for (const k of new Set([...Object.keys(traffic), ...Object.keys(drain)])) counts[k] = ((traffic[k] ?? 0) + (drain[k] ?? 0)) / sent;
  const drainMs = ended ? last.v - first.v : Math.min(DRAIN_MS, samples.at(-1)!.v - first.v);
  return { ended, drainMs, counts, units: billable(counts), usdPerMillion: costOf(counts) * 1e6 };
}

export { prices };
