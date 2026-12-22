// Records the headline run and draws it. Everything in the picture comes from
// headline.txt, which is the program's own output.
// usage: npm run build && node demo/render.mjs [--draw-only]
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const args = ["dist/cli.js", "fixtures/runaway-checkpoint/wrangler.jsonc"];
if (!process.argv.includes("--draw-only")) {
  const r = spawnSync(process.execPath, args, { encoding: "utf8" });
  if (r.status !== 1) throw new Error(`expected exit 1, got ${r.status}\n${r.stdout}\n${r.stderr}`);
  writeFileSync("demo/headline.txt", r.stdout);
}
const output = readFileSync("demo/headline.txt", "utf8").trimEnd().split("\n");
const lines = [`$ node ${args.join(" ")}`, "", ...output];

const W = 1200, H = 675, TOP = 48, PAD = 28;
const cols = Math.max(...lines.map((l) => l.length));
const step = Math.min(23, (H - TOP - 24) / lines.length);
const size = Math.min(step / 1.2, (W - 2 * PAD) / cols / 0.6);
const char = size * 0.6;
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const color = (l) =>
  l.startsWith("$") ? "#ffffff" : l.startsWith("FAIL") ? "#ff7b72" : l.startsWith("PASS") ? "#7ee787" : /^(note|Prices|This loop|Rates)/.test(l) ? "#9aa4b2" : "#e6edf3";
const text = lines.map((l, i) => {
  const bold = /^(\$|FAIL|PASS)/.test(l) ? ' font-weight="700"' : "";
  // SVG collapses repeated spaces, so each column is placed on its own.
  // textLength keeps it aligned whichever monospace font is present.
  return [...l.matchAll(/\S+(?: \S+)*/g)].map(({ 0: part, index }) =>
    `<text x="${(PAD + index * char).toFixed(1)}" y="${(TOP + 20 + i * step).toFixed(1)}" fill="${color(l)}"${bold} textLength="${(part.length * char).toFixed(1)}" lengthAdjust="spacingAndGlyphs">${escape(part)}</text>`).join("\n");
}).filter(Boolean).join("\n");
writeFileSync("demo/headline.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Terminal output of idlebill on the runaway-checkpoint fixture">
<rect width="${W}" height="${H}" fill="#0d1117"/>
<rect width="${W}" height="32" fill="#161b22"/>
<circle cx="22" cy="16" r="6" fill="#ff5f57"/><circle cx="42" cy="16" r="6" fill="#febc2e"/><circle cx="62" cy="16" r="6" fill="#28c840"/>
<g font-family="Consolas, Menlo, 'DejaVu Sans Mono', monospace" font-size="${size.toFixed(2)}">
${text}
</g>
</svg>
`);
console.log(`${lines.length} lines, ${cols} columns, font ${size.toFixed(1)}px`);
