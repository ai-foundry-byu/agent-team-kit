#!/usr/bin/env node
/**
 * Links between kit files break when only some of them are copied into a
 * project. Point each one at the copy when there is one, or at GitHub.
 *
 *   node student-build/relink.mjs <project>     fix the docs and skills there
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const KIT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = "https://github.com/ai-foundry-byu/builder-consultant-harness/blob/main/";
const P = path.posix;

/** text of `from` (its path in the kit) as it should read at `to` (its path in the project). */
export function relink(text, from, to, exists) {
  return text.replace(/\]\((\.{1,2}\/[^)#\s]+)(#[^)\s]*)?\)/g, (all, link, hash = "") => {
    const inKit = P.normalize(P.join(P.dirname(from), link));
    if (inKit.startsWith("..") || !fs.existsSync(path.join(KIT, inKit))) return all;
    const home = to.startsWith(".agents/") ? ".agents/skills/" : ".claude/skills/";
    const there = inKit.replace(/^(student-build\/)?skills\//, home);
    if (!exists(there)) return `](${WEB}${inKit}${hash})`;
    const rel = P.relative(P.dirname(to), there);
    return `](${rel.startsWith(".") ? rel : "./" + rel}${hash})`;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const T = path.resolve(process.argv[2] || ".");
  const list = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
  const exists = (r) => fs.existsSync(path.join(T, r));
  for (const [dir, home] of [["docs", "docs"], ["skills", ".claude/skills"]])
    for (const f of list(path.join(KIT, dir)).filter((f) => f.endsWith(".md"))) {
      const from = path.relative(KIT, f).split(path.sep).join("/");
      const to = home + from.slice(dir.length);
      const at = path.join(T, to);
      const src = fs.readFileSync(f, "utf8");
      if (fs.existsSync(at) && fs.readFileSync(at, "utf8") === src) fs.writeFileSync(at, relink(src, from, to, exists));
    }
}
