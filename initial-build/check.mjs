#!/usr/bin/env node
/**
 * Read a project's FOUNDATION.md.
 *   node initial-build/check.mjs <project>            what is due next
 *   node initial-build/check.mjs <project> --handoff  exit 1 if anything is unanswered
 */
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
const args = process.argv.slice(2);
const f = join(resolve(args.find((a) => !a.startsWith("--")) || "."), "FOUNDATION.md");
if (!existsSync(f)) { console.error(`${f} is missing. Copy it from the harness's initial-build/.`); process.exit(1); }
const text = readFileSync(f, "utf8");
let stage = "";
const rows = [], bad = [];
if (/\*\*Kind of project:\*\* *(<|$)/m.test(text)) bad.push("Say what kind of project this is");
if (/\*\*The hard part:\*\* *(<|$)/m.test(text)) bad.push("Name the hard part");
for (const line of text.split(/\r?\n/)) {
  if (!line.startsWith("|") || /^\|[\s|:-]+\|?$/.test(line)) continue;
  const [name, status, why] = line.split(/(?<!\\)\|/).slice(1).map((c) => c.trim());
  if (name === "Feature") continue;
  if (/^\*\*\d/.test(name)) { stage = name.replaceAll("*", ""); continue; }
  const s = (status || "").toLowerCase().replaceAll("*", "");
  rows.push({ stage, name, s, why });
  if (!s) bad.push(`${name}: no status`);
  else if (!["done", "not yet", "not needed"].includes(s)) bad.push(`${name}: "${status}" is not done, not yet, or not needed`);
  else if (!why) bad.push(`${name}: ${s}, but no ${{ done: "proof", "not yet": "task", "not needed": "reason" }[s]}`);
}
if (!rows.length) bad.push("There are no features in the table");
const n = (s) => rows.filter((r) => r.s === s).length;
console.log(`${n("done")} done, ${n("not yet")} not yet, ${n("not needed")} not needed, ${rows.filter((r) => !r.s).length} unanswered`);
if (args.includes("--handoff")) {
  bad.forEach((b) => console.log("TODO  " + b));
  console.log(bad.length ? "" : "ok    every feature has an answer");
  process.exit(bad.length ? 1 : 0);
}
const open = rows.filter((r) => !r.s || r.s === "not yet");
if (open.length) {
  console.log(`\nNext, in "${open[0].stage}":`);
  open.filter((r) => r.stage === open[0].stage).forEach((r) => console.log(`  ${r.name}${r.why ? ` (${r.why})` : ""}`));
}
