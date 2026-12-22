import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

export type Module = { type: "ESModule" | "CommonJS" | "Text" | "Data" | "CompiledWasm"; path: string; contents: string | Uint8Array<ArrayBuffer> };

const TYPES: Record<string, Module["type"]> = {
  ".js": "ESModule", ".mjs": "ESModule", ".cjs": "CommonJS", ".wasm": "CompiledWasm",
  ".txt": "Text", ".html": "Text", ".sql": "Text", ".md": "Text", ".bin": "Data",
};

/** Bundles with the project's own config by asking wrangler for a dry run. */
export function bundle(configPath: string, env?: string): { main: string; modules: Module[] } {
  const wrangler = path.join(path.dirname(createRequire(import.meta.url).resolve("wrangler/package.json")), "bin", "wrangler.js");
  const out = mkdtempSync(path.join(tmpdir(), "idlebill-"));
  try {
    const args = [wrangler, "deploy", "--dry-run", "--outdir", out, "-c", configPath, ...(env ? ["--env", env] : [])];
    // As npx would, so a custom build command can find the project's own tools.
    const bins: string[] = [];
    for (let d = path.dirname(configPath); ; d = path.dirname(d)) {
      bins.push(path.join(d, "node_modules", ".bin"));
      if (d === path.dirname(d)) break;
    }
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === "path") ?? "PATH";
    const r = spawnSync(process.execPath, args, {
      cwd: path.dirname(configPath),
      encoding: "utf8",
      env: { ...process.env, [pathKey]: [...bins, process.env[pathKey]].join(path.delimiter), WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true", CI: "1" },
    });
    if (r.status !== 0) throw new Error(`wrangler could not bundle this Worker:\n${r.stdout}\n${r.stderr}`);
    const files = readdirSync(out, { recursive: true, encoding: "utf8" })
      .filter((f) => statSync(path.join(out, f)).isFile())
      .map((f) => f.replaceAll("\\", "/"));
    const map = files.find((f) => !f.includes("/") && f.endsWith(".js.map"));
    const main = map?.slice(0, -4) ?? files.find((f) => !f.includes("/") && /\.m?js$/.test(f));
    if (!main) throw new Error(`wrangler produced no JavaScript entry point (files: ${files.join(", ")})`);
    const modules = files
      .filter((f) => f !== "README.md" && !f.endsWith(".map"))
      .map((f): Module => {
        const type = TYPES[path.extname(f)] ?? "Data";
        const raw = readFileSync(path.join(out, f));
        const contents = type === "Data" || type === "CompiledWasm" ? new Uint8Array(raw) : raw.toString("utf8");
        return { type, path: f, contents };
      });
    return { main, modules };
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}
