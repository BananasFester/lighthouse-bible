// Build: validate study content, then write the deployable site to dist/:
//   dist/index.html   src/app.html with app.css, core.js and app.js inlined
//   dist/studies.json the guided studies from src/studies.mjs (validated, curly quotes)
//   dist/bible/...    copied from public/ (per-book Bible JSON)
// Usage: node build.mjs [--plans] [--refs]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const meta = JSON.parse(fs.readFileSync("data/meta.json", "utf8"));
const coreSrc = fs.readFileSync("src/core.js", "utf8");
const ctx = { COUNTS: meta.counts };
vm.createContext(ctx);
vm.runInContext(coreSrc + "\n;this.parseRef=parseRef;this.formatRef=formatRef;this.VOTD=VOTD;this.PLANS=PLANS;this.buildPlan=buildPlan;this.BOOKS=BOOKS;", ctx);
const { parseRef, formatRef, VOTD, PLANS, buildPlan } = ctx;

const { studies } = await import("./src/studies.mjs?" + Date.now());
const errors = [];
const TOPICS = ["Jesus","Prayer","Faith","Old Testament","Gospels","Letters","Theology","Prophecy","Family","Wisdom"];
const chk = (r, where) => { if (!parseRef(r)) errors.push(`bad ref "${r}" in ${where}`); };

// typographic quotes, and reject em/en dashes in authored text
const curl = s => s.replace(/(\w)'(\w)/g, "$1’$2").replace(/(^|[\s(\[])'/g, "$1‘").replace(/'/g, "’");
const walk = (v, where) => {
  if (typeof v === "string") { if (/[\u2014\u2013]/.test(v)) errors.push(`dash in ${where}: ${v.slice(0, 60)}`); return curl(v); }
  if (Array.isArray(v)) return v.map((x, i) => walk(x, where + "[" + i + "]"));
  if (v && typeof v === "object") { const o = {}; for (const k in v) o[k] = (k === "ref" || k === "key" || k === "xref" || k === "id" || k === "topics" || k === "o") ? v[k] : walk(v[k], where + "." + k); return o; }
  return v;
};

const ids = new Set();
let sessions = 0;
for (const s of studies) {
  if (ids.has(s.id)) errors.push("dup id " + s.id); ids.add(s.id);
  if (![1,2,3,4].includes(s.level)) errors.push("level " + s.id);
  for (const t of s.topics) if (!TOPICS.includes(t)) errors.push(`topic ${t} in ${s.id}`);
  s.sessions.forEach((x, i) => {
    sessions++;
    const w = `${s.id}#${i + 1}`;
    for (const f of ["t","ref","ctx","obs","int","app","key","pray"]) if (!x[f] || (Array.isArray(x[f]) && !x[f].length)) errors.push(`missing ${f} in ${w}`);
    chk(x.ref, w); chk(x.key, w + " key");
    (x.xref || []).forEach(r => chk(r, w + " xref"));
    if (s.level === 1 && !x.kids) errors.push("missing kids " + w);
    if (s.level >= 3 && !(x.words && x.words.length)) errors.push("missing words " + w);
  });
}
VOTD.forEach(r => chk(r, "VOTD"));
if (new Set(VOTD).size !== VOTD.length) errors.push("dup VOTD");
for (const p of PLANS) {
  const days = buildPlan(p);
  if (days.length !== p.days) errors.push(`plan ${p.id} has ${days.length} days`);
  days.forEach((d, i) => { if (!d.length) errors.push(`plan ${p.id} empty day ${i + 1}`); d.forEach(r => chk(r, `plan ${p.id} day ${i + 1}`)); });
}
// authored strings in core (plan blurbs) must avoid dashes too
for (const p of PLANS) if (/[\u2014\u2013]/.test(p.blurb + p.title)) errors.push("dash in plan " + p.id);

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
};
copyDir("public", "dist");
const out = studies.map(s => walk(s, s.id));
fs.writeFileSync("dist/studies.json", "[\n" + out.map(s => JSON.stringify(s)).join(",\n") + "\n]\n");

const tpl = fs.readFileSync("src/app.html", "utf8");
const appSrc = fs.readFileSync("src/app.js", "utf8"), cssSrc = fs.readFileSync("src/app.css", "utf8");
for (const [n, s] of [["app.js", appSrc], ["app.css", cssSrc], ["app.html", tpl]]) if (/[\u2014\u2013]/.test(s)) { console.error("dash found in " + n); process.exit(1); }
const html = tpl
  .replace("/*@@CSS@@*/", () => cssSrc)
  .replace("/*@@COUNTS@@*/", () => "const COUNTS = " + JSON.stringify(meta.counts) + ";")
  .replace("/*@@CORE@@*/", () => coreSrc)
  .replace("/*@@APP@@*/", () => appSrc);
fs.writeFileSync("dist/index.html", html);
console.log(`ok: ${studies.length} studies, ${sessions} sessions, ${VOTD.length} votd, ${PLANS.length} plans; index.html ${(html.length / 1024).toFixed(0)} KB, studies.json ${(fs.statSync("dist/studies.json").size / 1024).toFixed(0)} KB`);
if (process.argv.includes("--plans")) for (const p of PLANS) { const d = buildPlan(p); console.log(p.id, d.length, d.slice(0, 3).map(x => x.join(", ")).join(" | "), "...", d.slice(-2).map(x => x.join(", ")).join(" | ")); }
if (process.argv.includes("--refs")) for (const s of studies) for (const x of s.sessions) console.log(s.id.padEnd(20), x.ref.padEnd(34), formatRef(x.ref));
