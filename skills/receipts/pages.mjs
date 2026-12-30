/** The two web pages: every receipt in a table, and one document with its pictures inside. */
import fs from "node:fs";
import path from "node:path";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const web = (u) => (/^https?:\/\//i.test(u) ? u : "");
const CSS = `:root{color-scheme:light;--ink:#1c2430;--soft:#5b6675;--line:#dfe3e8;--link:#1f5fa8}
*{box-sizing:border-box}body{margin:0;background:#fff;color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1120px;margin:0 auto;padding:40px 24px 80px}h1{font-size:30px;line-height:1.2;margin:0 0 8px}h2{font-size:22px;margin:44px 0 12px}h3{font-size:18px;margin:30px 0 8px}
a{color:var(--link)}p,li{max-width:76ch}.soft{color:var(--soft)}img{max-width:100%;height:auto;border:1px solid var(--line);border-radius:6px}
.wide{overflow-x:auto;margin:16px 0}table{border-collapse:collapse;width:100%;font-size:14.5px}th,td{text-align:left;vertical-align:top;padding:10px 12px;border-bottom:1px solid var(--line)}
th{background:#f6f7f9;position:sticky;top:0}th button{all:unset;cursor:pointer;font-weight:600}th button:focus-visible{outline:2px solid var(--link)}
.bar{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:20px 0}input,select{font:inherit;padding:8px 10px;border:1px solid #b9c1cb;border-radius:6px;background:#fff;color:inherit}input{flex:1;min-width:220px}
td img{width:150px;max-width:none;height:94px;object-fit:cover;object-position:top;display:block;margin-bottom:6px}td.d{white-space:nowrap}tr:target{background:#fff6d6}code{background:#f3f4f6;padding:1px 4px;border-radius:4px}@media print{.bar{display:none}th{position:static}}`;
const shell = (title, body, js = "") => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style><main>${body}</main>${js && `<script>${js}</script>`}</html>`;

export function buildIndex(rs, cited, project) {
  const gone = new Map(rs.filter((r) => r.replaces).map((r) => [r.replaces, r.id]));
  const rows = [...rs].sort((a, b) => a.id.slice(1) - b.id.slice(1)).map((r) => {
    const pics = r.files.filter((f) => /\.(jpe?g|png|webp|gif)$/i.test(f.name)), other = r.files.filter((f) => !pics.includes(f));
    const status = gone.has(r.id) ? `replaced by ${gone.get(r.id)}` : r.status;
    const used = [...(cited[r.id] || [])];
    return `<tr id="${r.id}" data-kind="${esc(r.kind)}" data-status="${esc(status)}"><td data-v="${r.id.slice(1)}"><strong>${r.id}</strong></td><td>${pics.map((f) => `<a href="${esc(f.name)}"><img loading="lazy" src="${esc(f.name)}" alt="${esc(r.title)}"></a>`).join("")}</td><td>${web(r.url) ? `<a href="${esc(r.url)}" rel="noreferrer">${esc(r.title || r.url)}</a>` : esc(r.title)}${other.map((f) => `<br><a href="${esc(f.name)}">${esc(f.name)}</a>${f.shape ? `<br><span class="soft">${esc(f.shape)}</span>` : ""}`).join("")}${r.how ? `<br><span class="soft">How: ${esc(r.how)}</span>` : ""}${r.why ? `<br><span class="soft">${esc(r.why)}</span>` : ""}</td><td>${esc(r.supports)}</td><td>${used.length ? used.map(esc).join("<br>") : '<span class="soft">nowhere</span>'}</td><td>${esc(r.kind)}</td><td>${esc(status)}</td><td class="d" data-v="${esc(r.date)}">${esc(r.date.slice(0, 10))}${r.by ? `<br><span class="soft">${esc(r.by)}</span>` : ""}</td></tr>`;
  });
  const pick = (id, label, vals) => `<select id="${id}" aria-label="${label}"><option value="">${label}: all</option>${[...new Set(vals)].sort().map((v) => `<option>${esc(v)}</option>`).join("")}</select>`;
  return shell(`Receipts: ${project}`, `<h1>Receipts</h1><p class="soft">${esc(project)}. Everything that was read, watched, tested or decided, and what it supports. Open any row to check it.</p>
<div class="bar"><input id="q" type="search" placeholder="Search" aria-label="Search">${pick("kind", "Kind", rs.map((r) => r.kind))}${pick("status", "Status", rs.map((r) => (gone.has(r.id) ? `replaced by ${gone.get(r.id)}` : r.status)))}<span id="n" class="soft"></span></div>
<div class="wide" style="overflow:visible"><table><thead><tr>${["Id", "Picture", "Source", "What it supports", "Cited in", "Kind", "Status", "Date"].map((h, i) => (i === 1 ? `<th>${h}</th>` : `<th><button data-c="${i}">${h}</button></th>`)).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`,
`const q=document.querySelector("#q"),k=document.querySelector("#kind"),s=document.querySelector("#status"),b=document.querySelector("tbody"),R=[...b.rows];
const show=()=>{let n=0;for(const r of R){const ok=r.textContent.toLowerCase().includes(q.value.toLowerCase())&&(!k.value||r.dataset.kind===k.value)&&(!s.value||r.dataset.status===s.value);r.hidden=!ok;n+=ok}document.querySelector("#n").textContent=n+" of "+R.length};
[q,k,s].forEach(e=>e.addEventListener("input",show));let up=1,last;document.querySelectorAll("th button").forEach(h=>h.onclick=()=>{const c=+h.dataset.c;up=last===c?-up:1;last=c;const v=r=>r.cells[c].dataset.v??r.cells[c].textContent;R.sort((x,y)=>up*v(x).localeCompare(v(y),undefined,{numeric:true}));b.append(...R)});show()`);
}

export function buildPage(md, dir, rs) {
  const ids = new Set(rs.map((r) => r.id));
  const inline = (t) => {
    const held = [], hold = (h) => `\u0000${held.push(h) - 1}\u0000`;
    t = t.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`))
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => {
        const f = path.resolve(dir, decodeURIComponent(src));
        if (web(src) || !fs.existsSync(f)) return hold(`<em>[picture missing: ${esc(alt || src)}]</em>`);
        const type = { ".png": "png", ".webp": "webp", ".gif": "gif" }[path.extname(f).toLowerCase()] || "jpeg";
        return hold(`<img src="data:image/${type};base64,${fs.readFileSync(f).toString("base64")}" alt="${esc(alt)}">`);
      })
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => hold(/^(https?:|\.{0,2}\/|#|[\w-]+[./])/i.test(u) && !/^\w+script:/i.test(u) ? `<a href="${esc(u)}">${esc(a)}</a>` : esc(a)))
      .replace(/\[(R\d+)\]/g, (_, id) => hold(ids.has(id) ? `<a href="../receipts/index.html#${id}">[${id}]</a>` : `[${id}]`))
      .replace(/https?:\/\/[^\s)<>|]+[^\s)<>|.,;:]/g, (u) => hold(`<a href="${esc(u)}">${esc(u)}</a>`));
    t = esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|\W)[*_]([^*_\s][^*_]*)[*_](?=\W|$)/g, "$1<em>$2</em>");
    while (/\u0000\d+\u0000/.test(t)) t = t.replace(/\u0000(\d+)\u0000/g, (_, n) => held[n]);
    return t;
  };
  const L = md.replace(/\r/g, "").split("\n"), h = [];
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => inline(c.trim().replaceAll("\\|", "|")));
  const item = /^(\s*)([-*]|\d+\.)\s+(.*)/;
  for (let i = 0; i < L.length; ) {
    const l = L[i];
    let m;
    if (!l.trim()) i++;
    else if ((m = /^(#{1,6})\s+(.*)/.exec(l))) h.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`), i++;
    else if (/^\s*(---+|\*\*\*+)\s*$/.test(l)) h.push("<hr>"), i++;
    else if (/^```/.test(l)) { const c = []; for (i++; i < L.length && !/^```/.test(L[i]); i++) c.push(L[i]); i++; h.push(`<pre>${esc(c.join("\n"))}</pre>`); }
    else if (/^\s*\|/.test(l) && /^\s*\|?[\s:|-]+\|?\s*$/.test(L[i + 1] || "")) {
      const head = cells(l), body = [];
      for (i += 2; i < L.length && /^\s*\|/.test(L[i]); i++) body.push(cells(L[i]));
      h.push(`<div class="wide"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if ((m = item.exec(l))) {
      const stack = [];
      for (; i < L.length && L[i].trim(); i++) {
        if ((m = item.exec(L[i]))) {
          const d = m[1].length, tag = /\d/.test(m[2]) ? "ol" : "ul";
          while (stack.length && stack.at(-1).d > d) h.push(`</li></${stack.pop().tag}>`);
          if (stack.length && stack.at(-1).d === d) h.push("</li>"); else stack.push({ d, tag }), h.push(tag === "ol" ? `<ol start="${parseInt(m[2])}">` : "<ul>");
          h.push(`<li>${inline(m[3])}`);
        } else h.push(" " + inline(L[i].trim()));
      }
      while (stack.length) h.push(`</li></${stack.pop().tag}>`);
    } else if (/^>/.test(l)) { const c = []; for (; i < L.length && /^>/.test(L[i]); i++) c.push(L[i].replace(/^>\s?/, "")); h.push(`<blockquote>${inline(c.join(" "))}</blockquote>`); }
    else { const c = []; for (; i < L.length && L[i].trim() && !/^(#{1,6}\s|```|>|\s*\|)/.test(L[i]) && !(c.length && item.test(L[i])); i++) c.push(L[i]); if (!c.length) c.push(L[i++]); h.push(`<p>${inline(c.join(" "))}</p>`); }
  }
  return shell((/^#\s+(.*)/m.exec(md) || [, "Brief"])[1], h.join("\n"));
}
