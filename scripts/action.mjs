// The last step of action.yml: turns the inputs into arguments, runs the CLI and
// writes the job summary. No shell sees the inputs.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const input = (name) => (process.env[`IDLEBILL_${name}`] ?? "").trim();
const args = [];
// "--name=value", so a value that starts with a dash is not read as an option.
for (const line of input("REQUESTS").split(/\r?\n/)) if (line.trim()) args.push(`--request=${line.trim()}`);
for (const name of ["budget", "window", "max-real", "max-per-million"]) {
  const value = input(name.toUpperCase().replaceAll("-", "_"));
  if (value) args.push(`--${name}=${value}`);
}
const mustStop = input("MUST_STOP") || "false";
if (mustStop === "true") args.push("--must-stop");
if (input("CONFIG")) args.push("--", input("CONFIG"));

const VERDICT = /^(PASS|FAIL|INCONCLUSIVE) \(idle\)/;
let code = 2, lines;
if (mustStop !== "true" && mustStop !== "false") {
  lines = [`idlebill: must-stop needs true or false, got "${mustStop}"`];
} else {
  const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
  const r = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
  const err = [r.stderr?.trim(), r.error && `idlebill: ${r.error.message}`].filter(Boolean).join("\n");
  lines = [...(err ? err.split("\n") : []), ...(r.stdout ?? "").trimEnd().split("\n")];
  // Without a verdict it is an error, whatever the exit code. An uncaught exception also exits 1.
  if (lines.some((l) => VERDICT.test(l)) && [0, 1].includes(r.status)) code = r.status;
}
console.log(lines.join("\n"));

const at = lines.findLastIndex((l) => VERDICT.test(l));
const short = at < 0 ? lines.slice(0, 20) : [...lines.filter((l) => /^(idlebill: |watched  |after  )/.test(l)), "", ...lines.slice(at)];
const title = at < 0 ? "ERROR" : ["PASS", "FAIL", "INCONCLUSIVE"][code];
// The fence is longer than any run of backticks in the text, so the text cannot close it.
const fence = "`".repeat(Math.max(3, ...[...short.join("\n").matchAll(/`+/g)].map((m) => m[0].length + 1)));
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### idlebill: ${title}\n\n${fence}text\n${short.join("\n")}\n${fence}\n\nThe full report is in the step log.\n`);
}
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `exit-code=${code}\n`);
process.exitCode = code;
