// Build: validate study content, then write the deployable site to dist/:
//   dist/index.html   src/app.html with app.css, core.js and app.js inlined
//   dist/studies.json the guided studies from src/studies.mjs (validated, curly quotes)
//   dist/bible/...    copied from public/ (per-book Bible JSON)
// Usage: node build.mjs [--pwa] [--plans] [--refs]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const meta = JSON.parse(fs.readFileSync("data/meta.json", "utf8"));
const coreSrc = fs.readFileSync("src/core.js", "utf8");
const ctx = { COUNTS: meta.counts };
vm.createContext(ctx);
vm.runInContext(coreSrc + "\n;this.parseRef=parseRef;this.formatRef=formatRef;this.VOTD=VOTD;this.PLANS=PLANS;this.buildPlan=buildPlan;this.BOOKS=BOOKS;this.STORIES=STORIES;this.UNITS=UNITS;this.shortVerse=shortVerse;this.wordCands=wordCands;this.SAY=SAY;this.voiceKey=voiceKey;", ctx);
const { parseRef, formatRef, VOTD, STORIES, UNITS, PLANS, buildPlan, shortVerse, wordCands, SAY, voiceKey } = ctx;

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
const storyIds = new Set();
for (const s of STORIES) {
  if (storyIds.has(s.id)) errors.push("dup story " + s.id); storyIds.add(s.id);
  for (const f of ["id","t","ref","tease","q","pray"]) if (!s[f]) errors.push(`missing ${f} in story ${s.id}`);
  chk(s.ref, "story " + s.id);
  if (/[—–]/.test(s.t + s.tease + s.q + s.pray + JSON.stringify(s.quiz || []))) errors.push("dash in story " + s.id);
  // the key verse is used for the word games, so it must sit inside the story's passage
  const k = parseRef(s.key), r = parseRef(s.ref);
  if (!k) errors.push("bad key in story " + s.id);
  else if (r && !r.some(g => g.b === k[0].b && (k[0].c1 > g.c1 || (k[0].c1 === g.c1 && k[0].v1 >= g.v1)) && (k[0].c2 < g.c2 || (k[0].c2 === g.c2 && k[0].v2 <= g.v2)))) errors.push("key outside passage in story " + s.id);
  if (!Array.isArray(s.tell) || s.tell.length < 3 || s.tell.length > 6 || s.tell.some(t => typeof t !== "string" || !t || t.length > 160)) errors.push("bad tell in story " + s.id);
  else if (/[—–]/.test(s.tell.join(" "))) errors.push("dash in story " + s.id);
  // the Listen level: very short words for children learning to read
  const lt = s.lt || {};
  if (!Array.isArray(lt.tell) || lt.tell.length < 4 || lt.tell.some(t => typeof t !== "string" || !t || t.length > 60) || typeof lt.pray !== "string" || !lt.pray
    || !Array.isArray(lt.quiz) || lt.quiz.length !== 2 || lt.quiz.some(q => !Array.isArray(q) || q.length !== 4 || q[0].length > 40 || q.slice(1).some(a => typeof a !== "string" || !a || a.length > 22) || new Set(q.slice(1)).size !== 3)) errors.push("bad lt (Listen level) in story " + s.id);
  else if (/[—–]/.test(JSON.stringify(lt))) errors.push("dash in story " + s.id);
  if (!Array.isArray(s.quiz) || s.quiz.length < 2 || s.quiz.some(q => !Array.isArray(q) || q.length !== 4 || q.some(x => typeof x !== "string" || !x) || new Set(q.slice(1)).size !== 3)) errors.push("bad quiz in story " + s.id);
}
const inUnits = UNITS.flatMap(u => u.ids);
if (inUnits.length !== STORIES.length || new Set(inUnits).size !== inUnits.length || inUnits.some(id => !storyIds.has(id))) errors.push("UNITS must list every story once");
for (const u of UNITS) if (/[—–]/.test(u.t)) errors.push("dash in unit " + u.t);
for (const p of PLANS) {
  const days = buildPlan(p);
  if (days.length !== p.days) errors.push(`plan ${p.id} has ${days.length} days`);
  days.forEach((d, i) => { if (!d.length) errors.push(`plan ${p.id} empty day ${i + 1}`); d.forEach(r => chk(r, `plan ${p.id} day ${i + 1}`)); });
}
// authored strings in core (plan blurbs) must avoid dashes too
for (const p of PLANS) if (/[\u2014\u2013]/.test(p.blurb + p.title)) errors.push("dash in plan " + p.id);

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const copyDir = (from, to, skip = []) => {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (skip.includes(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
};
// the recordings go into dist bundled (see "the recorded voice" below), not one file each
copyDir("public", "dist", ["voice"]);
const out = studies.map(s => walk(s, s.id));
fs.writeFileSync("dist/studies.json", "[\n" + out.map(s => JSON.stringify(s)).join(",\n") + "\n]\n");

const tpl = fs.readFileSync("src/app.html", "utf8");
// the story pictures (src/scenes.js) go in just before the app, which draws them
const appSrc = fs.readFileSync("src/scenes.js", "utf8") + "\n" + fs.readFileSync("src/app.js", "utf8"), cssSrc = fs.readFileSync("src/app.css", "utf8");
for (const [n, s] of [["app.js", appSrc], ["app.css", cssSrc], ["app.html", tpl]]) if (/[\u2014\u2013]/.test(s)) { console.error("dash found in " + n); process.exit(1); }
// --pwa (the GitHub Pages build): add the manifest, home screen icons and offline service worker.
// The plain build leaves them out, because the Claude artifact has no use for them.
const PWA = process.argv.includes("--pwa");
const PWA_HEAD = `<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f1f5f3">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#06131a">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Lighthouse">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<script>if ("serviceWorker" in navigator && window.isSecureContext && !window.claude) addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });</script>`;
// ---- the recorded voice for the kids' lessons ----
// Every line a child hears in a story lesson, at every story level. scripts/make_voice.py records them into
// public/voice/<key>.mp3 (node build.mjs --voice-lines writes the list). Each line belongs to a bundle, the
// first one that uses it: "say" for the narrator's own lines, <story> for the Listen level's lines,
// <story>-more for the older levels' story words, and <story>-<translation> for the story's Bible passage.
// lines.lit lists the lines shown with words that light up (Listen and Read along), which keep word times.
const voiceLines = () => {
  const lines = new Map(), group = new Map(), lit = new Set();
  let g = "say", glow = true;
  const add = t => {
    if (!t) return;
    const k = voiceKey(t);
    if (!lines.has(k)) { lines.set(k, t); group.set(k, g); }
    if (glow) lit.add(k);
  };
  lines.group = group; lines.lit = lit;
  [SAY.find, SAY.pray, SAY.say, SAY.no, SAY.verse, ...SAY.ok, ...SAY.win].forEach(add);
  glow = false; add(SAY.book); ctx.BOOKS.forEach(b => add(b[1]));
  const books = new Map(), BOOK = Object.fromEntries(ctx.BOOKS.map((b, i) => [i, b[0]]));
  const versesOf = (tr, ref) => parseRef(ref).flatMap(sg => {
    const k = tr + "/" + BOOK[sg.b];
    if (!books.has(k)) books.set(k, Object.fromEntries(JSON.parse(fs.readFileSync(`public/bible/${k}.json`, "utf8")).map(ch => [ch.c, ch])));
    const bk = books.get(k), out = [];
    for (let c = sg.c1; c <= sg.c2; c++) { const ch = bk[c]; if (!ch) continue; const a = c === sg.c1 ? sg.v1 : 1, z = c === sg.c2 ? sg.v2 : ch.v.length; for (let v = a; v <= z; v++) out.push({ c, v, t: (ch.v[v - 1] || "").replace(/\n/g, " ") }); }
    return out;
  });
  const trs = fs.readdirSync("public/bible");
  for (const x of STORIES) {
    g = x.id; glow = true;
    add(x.t); x.lt.tell.forEach(add); x.lt.quiz.flat().forEach(add); add(x.lt.pray);
    for (const tr of trs) { const say = shortVerse(versesOf(tr, x.key).map(v => v.t).filter(Boolean).join(" ")); add(say); wordCands(say).forEach(add); }
    // Read along and Read the Bible: the retelling, the quiz, wonder and pray (lit up at Read along)
    g = x.id + "-more";
    add(x.tease); x.tell.forEach(add); x.quiz.flat().forEach(add); add(x.q); add(x.pray);
    // the passage a verse at a time; Read along shows the key verse with one either side (see lessonSteps)
    const kr = parseRef(x.key)[0];
    for (const tr of trs) {
      g = x.id + "-" + tr;
      const r = versesOf(tr, x.ref), at = r.findIndex(v => v.c === kr.c1 && v.v === kr.v1);
      r.forEach((v, j) => { glow = j >= at - 1 && j <= at + 1; add(v.t); });
    }
  }
  return lines;
};
if (process.argv.includes("--voice-lines")) {
  fs.mkdirSync("data_raw", { recursive: true });
  fs.writeFileSync("data_raw/voice-lines.json", JSON.stringify(Object.fromEntries(voiceLines()), null, 1));
  console.log("voice: " + voiceLines().size + " lines written to data_raw/voice-lines.json");
}
const voiceAll = voiceLines();
const voiceHave = fs.existsSync("public/voice") ? fs.readdirSync("public/voice").filter(f => f.endsWith(".mp3")).map(f => f.slice(0, -4)).sort() : [];
{
  const want = voiceAll, missing = [...want.keys()].filter(k => !voiceHave.includes(k)).length;
  if (missing) console.log(`voice: ${missing} of ${want.size} lines have no recording yet (python scripts/make_voice.py)`);
}
// The recordings are served in bundles, one per story plus one for the narrator's own lines, because the
// Claude artifact holds at most 512 files (the Bible books take about 200). A bundle is the story's mp3 files
// one after another; the page knows where each one starts and how long it is, and decodes just that part.
const voicePacks = [], voiceAt = new Map(), voiceLit = voiceAll.lit;
{
  const grp = voiceAll.group, byGroup = new Map();
  for (const k of voiceHave) { const gp = grp.get(k) || "more"; if (!byGroup.has(gp)) byGroup.set(gp, []); byGroup.get(gp).push(k); }
  fs.rmSync("dist/voice", { recursive: true, force: true });
  if (voiceHave.length) fs.mkdirSync("dist/voice");
  for (const [gp, keys] of byGroup) {
    const bufs = keys.map(k => fs.readFileSync(`public/voice/${k}.mp3`)), all = Buffer.concat(bufs);
    const name = `voice/${gp}-${crypto.createHash("sha1").update(all).digest("hex").slice(0, 8)}.mp3`;
    let at = 0;
    keys.forEach((k, i) => { voiceAt.set(k, [voicePacks.length, at, bufs[i].length]); at += bufs[i].length; });
    fs.writeFileSync("dist/" + name, all);
    voicePacks.push(name);
  }
}

const html = tpl
  .replace(/<!--@@PWA@@-->\r?\n/, () => PWA ? PWA_HEAD + "\n" : "")
  .replace("/*@@CSS@@*/", () => cssSrc)
  .replace("/*@@VOICE@@*/", () => {
    // each recording: [bundle, where it starts, its length in bytes, word times (hundredths of a second:
    // when each word starts, then when the last one ends)]
    const times = fs.existsSync("data/voice-times.json") ? JSON.parse(fs.readFileSync("data/voice-times.json", "utf8")) : {};
    return "const VPACK = " + JSON.stringify(voicePacks) + ";\nconst VOICE = new Map(Object.entries(" + JSON.stringify(Object.fromEntries(voiceHave.map(k => [k, [...voiceAt.get(k), ...(voiceLit.has(k) && times[k] && times[k].length ? [times[k]] : [])]]))) + "));";
  })
  .replace("/*@@COUNTS@@*/", () => "const COUNTS = " + JSON.stringify(meta.counts) + ";")
  .replace("/*@@CORE@@*/", () => coreSrc)
  .replace("/*@@APP@@*/", () => appSrc);
const hash = (...parts) => { const h = crypto.createHash("sha1"); for (const p of parts) h.update(p); return h.digest("hex").slice(0, 10); };
// The installed app compares BUILD with version.json to know when a newer version is out.
// The plain build (the Claude artifact) leaves BUILD empty, so it never checks.
const BUILD = PWA ? hash(html, fs.readFileSync("dist/studies.json")) : "";
const page = html.replace("/*@@BUILD@@*/", () => "const BUILD = " + JSON.stringify(BUILD) + ";");
fs.writeFileSync("dist/index.html", page);
for (const f of ["sw.js", "manifest.webmanifest", "icons", "version.json"]) fs.rmSync(path.join("dist", f), { recursive: true, force: true });
if (PWA) {
  copyDir("pwa", "dist");
  fs.writeFileSync("dist/version.json", JSON.stringify({ v: BUILD }) + "\n");
  const bibleFiles = [];
  const list = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) list(p); else bibleFiles.push(p); } };
  list("public/bible");
  bibleFiles.sort();
  const sw = fs.readFileSync("pwa/sw.js", "utf8")
    .replace("@@SHELL@@", hash(page, fs.readFileSync("dist/studies.json"), fs.readFileSync("pwa/manifest.webmanifest"), fs.readFileSync("pwa/sw.js")))
    .replace("@@BIBLE@@", hash(...bibleFiles.flatMap(p => [p, fs.readFileSync(p)])))
    .replace("@@VOICE@@", hash("voice", ...voiceHave.flatMap(k => [k, fs.readFileSync(`public/voice/${k}.mp3`)])));
  fs.writeFileSync("dist/sw.js", sw);
  console.log("pwa: manifest, icons and service worker added");
}
console.log(`ok: ${studies.length} studies, ${sessions} sessions, ${VOTD.length} votd, ${STORIES.length} stories, ${PLANS.length} plans; index.html ${(page.length / 1024).toFixed(0)} KB, studies.json ${(fs.statSync("dist/studies.json").size / 1024).toFixed(0)} KB`);
if (process.argv.includes("--plans")) for (const p of PLANS) { const d = buildPlan(p); console.log(p.id, d.length, d.slice(0, 3).map(x => x.join(", ")).join(" | "), "...", d.slice(-2).map(x => x.join(", ")).join(" | ")); }
if (process.argv.includes("--refs")) for (const s of studies) for (const x of s.sessions) console.log(s.id.padEnd(20), x.ref.padEnd(34), formatRef(x.ref));
