import { eventsIn, prices, type Trend } from "./analyze.js";
import type { Result } from "./run.js";

export type Status = "PASS" | "FAIL" | "INCONCLUSIVE";

export function judge(r: Result, budget: number, mustStop = false): { status: Status; reason: string } {
  const a = r.analysis;
  const usd = a.usdPerMonth;
  if (usd > budget) return { status: "FAIL", reason: `projected ${money(usd)}/month while idle is over the ${money(budget)} budget` };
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
  return { status: "PASS", reason: `still active, but ${money(usd)}/month is within the ${money(budget)} budget` };
}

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

export function render(r: Result, budget: number, mustStop = false): string {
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
  const notes = [...r.warnings, ...r.neverRan.map((h) => `${h} never ran, so nothing is known about it`)];
  if (r.outboundCalls > 0) notes.push(`${r.outboundCalls} outbound call(s) were answered by a stub, not the real service`);
  if (r.heldTimers > 0) notes.push(`an object holds ${r.heldTimers} timer(s) or socket(s). That keeps it in memory and billed, and it stops the clock from jumping, so later alarms were not reached`);
  for (const [e, n] of r.errors) notes.push(`error x${n}: ${e}`);
  if (notes.length) out.push("", ...notes.map((n) => `note: ${n}`));
  out.push("", `Prices: Cloudflare pricing pages read on ${prices.read_on}. CPU time and stored data are not included.`);
  out.push(`${j.status}: ${j.reason}`);
  return out.join("\n");
}
