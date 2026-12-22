import { eventsIn, prices, type ItemId, type Trend } from "./analyze.js";
import type { Result } from "./run.js";

export type Status = "PASS" | "FAIL" | "INCONCLUSIVE";

export function judge(r: Result, budget: number, mustStop = false): { status: Status; reason: string } {
  const a = r.analysis;
  const usd = a.usdPerMonth;
  if (usd > budget && draining(r)) {
    return { status: "INCONCLUSIVE", reason: `the consumers were still working through messages that were already queued, and nothing sent new ones, so this ends by itself; it needs a longer --max-real to finish` };
  }
  // The wall-clock limit came first. What happens after it was not seen.
  const seen = r.ended === "time limit" ? `only ${duration(a.idleMs)} of the ${duration(r.windowMs)} window was watched before --max-real ran out` : "";
  if (usd > budget) {
    const reason = `projected ${money(usd)}/month while idle is over the ${money(budget)} budget`;
    return { status: "FAIL", reason: seen ? `${reason}; ${seen}` : reason };
  }
  const ok = Object.entries(r.traffic.statuses).some(([s]) => Number.parseInt(s) < 400);
  if (Object.keys(r.traffic.statuses).length > 0 && !ok) {
    return { status: "INCONCLUSIVE", reason: `every request failed (${statuses(r)}), so the Worker may not have done its real work` };
  }
  if (r.traffic.sent === 0) return { status: "INCONCLUSIVE", reason: "no traffic was sent" };
  if (r.handlers > 0 && r.neverRan.length === r.handlers) {
    return { status: "INCONCLUSIVE", reason: "the traffic never reached a Durable Object or queue consumer, which is where idle work comes from" };
  }
  if (a.trend === "stopped") return { status: "PASS", reason: "nothing is scheduled, queued or running any more" };
  if (mustStop) return { status: "FAIL", reason: `still active while idle, and --must-stop is set (${money(usd)}/month)` };
  const reason = `still active, but ${money(usd)}/month is within the ${money(budget)} budget`;
  if (!seen) return { status: "PASS", reason };
  if (r.windowRequired) return { status: "INCONCLUSIVE", reason: seen };
  return { status: "PASS", reason: `${reason}; ${seen}` };
}

/** Only deliveries left. Each message has a limited number of retries, so they run out. */
function draining(r: Result): boolean {
  const c = r.analysis.tailCounts;
  const refill = ["queue_sends", "alarms", "worker_requests", "do_ws_messages", "timer_ticks"];
  return (c.queue_deliveries ?? 0) > 0 && refill.every((k) => !c[k]) && !r.deadLetterCycle;
}

/** Separate from the idle verdict: did one request set off too much work? */
export function judgePerRequest(r: Result, maxPerMillion: number): { status: Status; reason: string } {
  const p = r.perRequest;
  if (!p) return { status: "INCONCLUSIVE", reason: "no traffic was sent" };
  const cost = `${money(p.usdPerMillion)} per million requests`;
  if (p.usdPerMillion > maxPerMillion && !p.ended) {
    return { status: "INCONCLUSIVE", reason: `${cost} is over the ${money(maxPerMillion)} limit, but the Worker never stopped, so that includes background work the requests may not have caused` };
  }
  if (p.usdPerMillion > maxPerMillion) return { status: "FAIL", reason: `${cost} is over the ${money(maxPerMillion)} limit` };
  return { status: "PASS", reason: `${cost} is within the ${money(maxPerMillion)} limit` };
}

/** FAIL if any gate failed, PASS only if all passed. */
export const worst = (all: Status[]): Status => (all.includes("FAIL") ? "FAIL" : all.includes("INCONCLUSIVE") ? "INCONCLUSIVE" : "PASS");

export const exitCode: Record<Status, number> = { PASS: 0, FAIL: 1, INCONCLUSIVE: 2 };

export function money(n: number): string {
  if (n === 0) return "$0";
  if (n < 0.01) return "under $0.01";
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function duration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 120_000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 7_200_000) return `${(ms / 60_000).toFixed(1)}min`;
  if (ms < 172_800_000) return `${(ms / 3_600_000).toFixed(1)}h`;
  return `${(ms / 86_400_000).toFixed(1)} days`;
}

const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 2 : 0 });
const statuses = (r: Result) => Object.entries(r.traffic.statuses).map(([s, n]) => `${n}x ${s}`).join(", ");
const TREND: Record<Trend, string> = {
  stopped: "stopped by itself",
  decaying: "still active, slowing down",
  steady: "still active, not slowing down",
  growing: "still active, speeding up",
};

/** Breaks long lines at spaces, indented to match the line they continue. */
function wrap(line: string): string {
  const indent = /^(\w+ ?\w*\s{2,}|\s+)/.exec(line)?.[0].length ?? 2;
  const lines: string[] = [];
  while (line.length > WIDTH) {
    const at = line.lastIndexOf(" ", WIDTH);
    if (at <= indent) break;
    lines.push(line.slice(0, at));
    line = " ".repeat(indent) + line.slice(at + 1);
  }
  return [...lines, line].join("\n");
}
const WIDTH = 100;

export function render(r: Result, budget: number, mustStop = false, maxPerMillion?: number): string {
  const a = r.analysis;
  const j = judge(r, budget, mustStop);
  const out: string[] = [];
  out.push(`idlebill: ${r.worker}`, "");
  out.push(`traffic     ${r.traffic.sent} sent (${statuses(r) || "no HTTP responses"}), then none`);
  out.push(`watched     ${duration(a.idleMs)} of idle time in ${duration(r.realMs)} (${r.mode}, ${r.clockJumps} jumps), ended by: ${r.ended}`);
  const activity = a.trend === "stopped" && eventsIn(a.idleCounts) > 0 ? `, last activity ${duration(a.lastActivityMs)} after traffic` : "";
  out.push(`after       ${TREND[a.trend]}${activity}`);
  const c = a.idleCounts;
  const seen = Object.entries(c).filter(([k, n]) => n > 0 && k !== "do_active_ms").map(([k, n]) => `${k} ${num(n)}`);
  out.push(`idle total  ${seen.join(", ") || "nothing"}`);
  if (a.trend !== "stopped") {
    out.push("", `${"per idle hour".padStart(48)}${"per month".padStart(18)}${"list price".padStart(14)}`);
    for (const l of a.lines.filter((l) => l.perHour > 0)) {
      out.push(`  ${l.label.padEnd(28)}${num(l.perHour).padStart(18)}${num(l.perMonth).padStart(18)}${money(l.usd).padStart(14)}`);
    }
    out.push(`  ${"total".padEnd(28)}${"".padStart(36)}${money(a.usdPerMonth).padStart(14)}`);
    out.push(`  ${"after included allowances".padEnd(28)}${"".padStart(36)}${money(a.usdPerMonthAfterIncluded).padStart(14)}`);
    out.push("", `Rates come from the last ${duration(a.tailMs)} of the watch, ${r.objects} object(s) seen, ${r.activeObjects} with an alarm pending.`);
    if (a.tailMs > 0 && eventsIn(a.tailCounts) / (a.tailMs / 1000) > 20) {
      out.push("This loop runs as fast as the machine allows, so production speed, and cost, will differ.");
    }
    const [before, now] = a.rowsPerEvent;
    if (a.growing) out.push(`Rows read per event rose from ${num(before)} to ${num(now)}. The monthly figure for rows read assumes that growth continues.`);
  }
  if (r.perRequest) {
    const p = r.perRequest;
    const units = (Object.keys(p.units) as ItemId[]).filter((id) => p.units[id] >= 0.005).map((id) => `${prices.items[id].label} ${num(p.units[id])}`);
    const scope = p.ended ? "traffic plus everything after it, until it stopped" : `traffic plus the first ${duration(p.drainMs)} after it; background work is mixed in, as it never stopped`;
    out.push("", `per request sent (${scope})`, `  ${units.join(", ") || "nothing billable"}`);
    if ((p.counts.queue_deliveries ?? 0) > 0) out.push(`  ${num(p.counts.queue_deliveries!)} queue deliveries per request`);
    out.push(`  ${money(p.usdPerMillion)} per million requests at list price`);
  }
  const notes = [...r.warnings, ...r.neverRan.map((h) => `${h} never ran, so nothing is known about it`)];
  if (r.outboundCalls > 0) notes.push(`${r.outboundCalls} outbound call(s) were answered by a stub, not the real service`);
  if (r.heldTimers > 0) notes.push(`an object holds ${r.heldTimers} timer(s) or socket(s). That keeps it in memory and billed, and it stops the clock from jumping, so later alarms were not reached`);
  for (const [e, n] of r.errors) notes.push(`error x${n}: ${e}`);
  if (notes.length) out.push("", ...notes.map((n) => `note: ${n}`));
  out.push("", `Prices: Cloudflare pricing pages read on ${prices.read_on}. CPU time and stored data are not included.`);
  out.push(`${j.status} (idle): ${j.reason}`);
  if (maxPerMillion !== undefined) {
    const p = judgePerRequest(r, maxPerMillion);
    out.push(`${p.status} (per request): ${p.reason}`);
  }
  return out.map(wrap).join("\n");
}
