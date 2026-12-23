// Runs the last step of action.yml the way GitHub does: inputs in env, results in files.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

async function action(inputs) {
  const dir = mkdtempSync(path.join(tmpdir(), "idlebill-action-"));
  const files = { GITHUB_STEP_SUMMARY: path.join(dir, "summary"), GITHUB_OUTPUT: path.join(dir, "output") };
  try {
    const p = spawn(process.execPath, ["scripts/action.mjs"], { env: { ...process.env, ...inputs, ...files }, stdio: ["ignore", "pipe", "inherit"] });
    let log = "";
    p.stdout.on("data", (d) => (log += d));
    const code = await new Promise((resolve) => p.on("close", resolve));
    assert.equal(readFileSync(files.GITHUB_OUTPUT, "utf8"), `exit-code=${code}\n`);
    return { code, log, summary: readFileSync(files.GITHUB_STEP_SUMMARY, "utf8") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const fixture = (name) => ({ IDLEBILL_CONFIG: `fixtures/${name}/wrangler.jsonc`, IDLEBILL_MAX_REAL: "60s" });

describe("action", { concurrency: 3 }, () => {
  test("passes a healthy Worker, sending every line of requests", async () => {
    const r = await action({ ...fixture("ok-alarm-stops"), IDLEBILL_REQUESTS: "GET /\n\n  POST /a {\"id\":\"$(exit 9) `x` '{i}'\"}\r\n", IDLEBILL_MUST_STOP: "true" });
    assert.equal(r.code, 0, r.log);
    assert.match(r.log, /^traffic +10 sent/m); // 5 rounds of 2
    assert.match(r.summary, /^### idlebill: PASS\n[^]*^PASS \(idle\)/m);
  });
  test("fails a runaway with 1", async () => {
    const r = await action({ ...fixture("runaway-alarm-now"), IDLEBILL_WINDOW: "4s", IDLEBILL_BUDGET: "5" });
    assert.equal(r.code, 1, r.log);
    assert.match(r.summary, /^### idlebill: FAIL\n[^]*^FAIL \(idle\)/m);
  });
  test("passes must-stop and max-per-million on", async () => {
    const strict = await action({ ...fixture("runaway-onstart"), IDLEBILL_WINDOW: "1h", IDLEBILL_MUST_STOP: "true" });
    assert.equal(strict.code, 1, strict.log);
    const r = await action({ ...fixture("amplify-queue"), IDLEBILL_REQUESTS: 'POST /v1/memory {"id":"m{i}"}', IDLEBILL_MAX_PER_MILLION: "40" });
    assert.equal(r.code, 1, r.log);
    assert.match(r.summary, /^FAIL \(per request\)/m);
  });
  test("exits 2 when inconclusive or when an input is wrong", async () => {
    const r = await action(fixture("runaway-queue")); // GET without a body throws
    assert.equal(r.code, 2, r.log);
    assert.match(r.summary, /^### idlebill: INCONCLUSIVE/);
    for (const bad of [{ IDLEBILL_MUST_STOP: "yes" }, { IDLEBILL_BUDGET: "-1" }, { IDLEBILL_WINDOW: "--json" }, { IDLEBILL_CONFIG: "--help" }]) {
      const e = await action({ ...fixture("ok-alarm-stops"), ...bad });
      assert.equal(e.code, 2, e.log);
      assert.match(e.summary, /^### idlebill: ERROR/);
    }
  });
});

test("action.yml puts no expression inside a script", () => {
  const steps = readFileSync("action.yml", "utf8").split(/^ {4}- /m).slice(1);
  const scripts = steps.map((s) => /^ *run:([^]*)/m.exec(s)?.[1]).filter(Boolean);
  assert.equal(scripts.length, 3);
  for (const s of scripts) assert.doesNotMatch(s, /\$\{\{/);
});
