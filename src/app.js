// ================= utilities =================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ico = (n, cls) => `<svg class="i${cls ? " " + cls : ""}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => String(n).padStart(2, "0");
const dayKey = (d = new Date()) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const parseDay = k => { const a = String(k).split("-").map(Number); return new Date(a[0], a[1] - 1, a[2]); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w, ws) => n + " " + (n === 1 ? w : (ws || w + "s"));
const reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
const fmtDate = ts => new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric", year: new Date(ts).getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
const meter = n => `<span class="meter" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;

const TRS = {
  BSB: { name: "Berean Standard Bible", desc: "A modern, accurate and very readable translation. Released to the public domain in 2023." },
  WEB: { name: "World English Bible", desc: "A modern update of the American Standard Version that uses the name Yahweh for God's name. Public domain." },
  KJV: { name: "King James Version", desc: "The classic English Bible of 1611, in its 1769 edition. Public domain in the United States." }
};
const LEVELS = [
  { n: 1, name: "Simple", who: "New to the Bible, or reading with kids", time: "10 to 15 min", desc: "Short passages, plain questions, a prayer and a family activity in every session." },
  { n: 2, name: "Growing", who: "Ready for whole chapters", time: "About 20 min", desc: "Follow a book's flow with questions to observe, interpret and apply, plus cross-references." },
  { n: 3, name: "Deep", who: "Committed students", time: "30 to 40 min", desc: "Historical background, key Greek and Hebrew words and connections across Scripture." },
  { n: 4, name: "Scholar", who: "Teachers and serious students", time: "45 min or more", desc: "Original-language word studies, ancient context, scholarly debates and the major interpretive views, presented fairly." }
];
const LV_GUIDE = {
  1: "Write for a beginner or a family with children: plain words, short sentences, no technical terms, and one simple takeaway.",
  2: "Write for an engaged adult reader who knows the basics. Explain the flow of thought and connect it to everyday life.",
  3: "The reader wants depth: include historical and literary context and key Greek or Hebrew terms (transliterated) where they help.",
  4: "The reader is an advanced student: engage with original-language detail, ancient context, the structure of the argument and the main scholarly and theological positions, noting where interpreters differ."
};
const TOPICS = ["Jesus", "Prayer", "Faith", "Family", "Old Testament", "Gospels", "Letters", "Wisdom", "Theology", "Prophecy"];
const HL = ["", "Yellow", "Green", "Blue", "Pink", "Orange"];
const DEF = {
  prefs: { tr: "BSB", fs: 19, font: "serif", lh: 1.7, vn: true, askLv: 2, last: { b: 42, c: 1 } },
  marks: { hl: {}, bm: {} },
  notes: { n: {} },
  prog: { st: {}, pl: {}, rd: {}, days: [] },
  journal: { items: [] },
  memory: { items: [] }
};

// ================= storage: this device + the viewer's Claude account =================
const LS = "lampbible:";
const lsGet = k => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } };
const lsKeys = () => { try { return Object.keys(localStorage).filter(k => k.indexOf(LS) === 0).map(k => k.slice(LS.length)); } catch (e) { return []; } };
const stable = o => JSON.stringify(o, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, x) => { a[x] = v[x]; return a; }, {}) : v);
const withDef = (k, v) => DEF[k] ? Object.assign(clone(DEF[k]), v || {}) : (v || {});

const Store = {
  docs: {}, dirty: new Set(), writing: {}, timers: {}, col: null, state: "local", confirmed: false,
  init() {
    for (const k in DEF) this.docs[k] = withDef(k, lsGet(k));
    for (const k of lsKeys()) if (k.indexOf("ans-") === 0 || k.indexOf("cs-") === 0) this.docs[k] = lsGet(k) || {};
  },
  get(k) { if (!this.docs[k]) this.docs[k] = withDef(k, null); return this.docs[k]; },
  save(k) {
    lsSet(k, this.docs[k]);
    this.dirty.add(k);
    if (this.col && this.confirmed) this.schedule(k, 700);
  },
  schedule(k, ms) { clearTimeout(this.timers[k]); this.timers[k] = setTimeout(() => this.flush(k), ms); },
  async flush(k) {
    if (!this.col || this.writing[k] || !this.dirty.has(k)) return;
    this.dirty.delete(k);
    this.writing[k] = true;
    try { await this.col.doc(k).set(clone(this.docs[k])); }
    catch (e) { this.fail(k, e); }
    this.writing[k] = false;
    if (this.dirty.has(k) && this.col) this.schedule(k, 400);
  },
  fail(k, e) {
    const code = e && e.code;
    if (code === "unavailable") { this.dirty.add(k); this.schedule(k, 1500 + Math.random() * 2500); return; }
    if (code === "quota_exceeded") { this.dirty.add(k); toast("Your synced storage is full. Remove some notes or highlights."); return; }
    if (code === "resource_exhausted") { this.dirty.add(k); this.schedule(k, 8000); return; }
    this.goLocal();
  },
  goLocal() { this.col = null; this.state = "local"; if (this.unsub) { try { this.unsub(); } catch (e) {} this.unsub = null; } syncUI(); },
  async connect() {
    if (!window.claude || typeof window.claude.use !== "function") return;
    this.state = "connecting"; syncUI();
    let db = null, user = null, id = null;
    try { [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]); } catch (e) {}
    if (db && user) { try { id = await user.id(); } catch (e) {} }
    if (!db || !id) { this.state = "local"; syncUI(); return; }
    try { this.col = db.collection("data/users/" + id); } catch (e) { this.state = "local"; syncUI(); return; }
    const timer = setTimeout(() => { if (!this.confirmed) { this.state = "slow"; syncUI(); } }, 10000);
    this.unsub = this.col.onSnapshot(snap => {
      let changed = false;
      for (const d of snap.docs) {
        const k = d.id, data = d.data();
        if (!data || this.dirty.has(k) || this.writing[k]) continue;
        const next = withDef(k, clone(data));
        if (stable(next) !== stable(this.docs[k])) { this.docs[k] = next; lsSet(k, next); changed = true; }
      }
      if (!snap.metadata.fromCache && !this.confirmed) {
        this.confirmed = true; clearTimeout(timer); this.state = "cloud";
        const have = new Set(snap.docs.map(d => d.id));
        for (const k in this.docs) if (!have.has(k) && stable(this.docs[k]) !== stable(withDef(k, null))) this.dirty.add(k);
        for (const k of this.dirty) this.schedule(k, 300);
        syncUI();
      }
      if (changed) remoteRefresh();
    }, () => { clearTimeout(timer); this.goLocal(); });
  }
};
function syncUI() { const el = $("#sync"); if (el) el.innerHTML = syncHTML(); }
function syncHTML() {
  const s = Store.state;
  const m = s === "cloud" ? ["var(--ok)", "Synced to your Claude account. Your notes follow you to any device."]
    : s === "connecting" ? ["var(--gilt)", "Connecting to your Claude account..."]
    : s === "slow" ? ["var(--warn)", "Can't reach sync right now. Changes are saved on this device and will sync when it reconnects."]
    : ["var(--ink3)", "Saved on this device only."];
  return `<span class="dot" style="background:${m[0]}"></span><span>${m[1]}</span>`;
}

// ================= capabilities =================
const CAP = { sample: null, tts: null, downloads: null, sampleKnown: false };
function initCaps() {
  if ("speechSynthesis" in window) root.classList.add("can-listen");
  if (!window.claude || typeof window.claude.use !== "function") return;
  window.claude.use("sample").then(s => { CAP.sample = s; CAP.sampleKnown = true; root.classList.toggle("can-ask", !!s); if (curHash === "studies-new") paintCurrent(true); }).catch(() => { CAP.sampleKnown = true; });
  window.claude.use("tts").then(t => {
    if (!t) return;
    CAP.tts = t; root.classList.add("can-listen");
    try { t.onLine(({ id }) => Player.onLine(id)); t.onState(st => Player.onState(st)); } catch (e) {}
  }).catch(() => {});
  window.claude.use("downloads").then(d => { CAP.downloads = d; }).catch(() => {});
  Store.connect();
}

// ================= Bible text =================
const bookP = new Map(), bookD = new Map();
function loadBook(tr, b) {
  const key = tr + "/" + BOOKS[b][0];
  if (!bookP.has(key)) {
    const p = fetch("bible/" + key + ".json").then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(arr => { const m = {}; for (const ch of arr) m[ch.c] = ch; bookD.set(key, m); return m; });
    p.catch(() => bookP.delete(key));
    bookP.set(key, p);
  }
  return bookP.get(key);
}
const bookNow = (tr, b) => bookD.get(tr + "/" + BOOKS[b][0]);
async function segVersesOf(tr, s) {
  const book = await loadBook(tr, s.b);
  const out = [];
  for (let c = s.c1; c <= s.c2; c++) {
    const ch = book[c]; if (!ch) continue;
    const a = c === s.c1 ? s.v1 : 1, z = c === s.c2 ? s.v2 : ch.v.length;
    for (let v = a; v <= z; v++) out.push({ c, v, t: ch.v[v - 1] || "" });
  }
  return out;
}
async function refText(tr, ref) {
  const segs = parseRef(ref);
  if (!segs) return { label: ref, verses: [], text: "" };
  const verses = [];
  for (const s of segs) verses.push(...(await segVersesOf(tr, s)));
  return { label: formatRef(segs), verses, text: verses.map(x => x.t.replace(/\n/g, " ")).filter(Boolean).join(" ") };
}
function refTextNow(tr, ref) {
  const segs = parseRef(ref); if (!segs) return null;
  const verses = [];
  for (const s of segs) {
    const bk = bookNow(tr, s.b); if (!bk) return null;
    for (let c = s.c1; c <= s.c2; c++) { const ch = bk[c]; if (!ch) continue; const a = c === s.c1 ? s.v1 : 1, z = c === s.c2 ? s.v2 : ch.v.length; for (let v = a; v <= z; v++) verses.push({ c, v, t: ch.v[v - 1] || "" }); }
  }
  return { label: formatRef(segs), verses, text: verses.map(x => x.t.replace(/\n/g, " ")).filter(Boolean).join(" ") };
}
function chapterHTML(ch, b, o = {}) {
  const from = o.from || 1, to = o.to || ch.v.length, idp = o.idp || "v";
  const marks = o.plain ? null : Store.get("marks"), notes = o.plain ? null : Store.get("notes").n;
  const vn = Store.get("prefs").vn;
  let h = "", open = null;
  const close = () => { if (open) { h += "</div>"; open = null; } };
  if (ch.t && from === 1) h += `<p class="sup">${esc(ch.t)}</p>`;
  for (let v = from; v <= to; v++) {
    const text = ch.v[v - 1];
    if (text === undefined) continue;
    const mode = +ch.m[v - 1] || 0, poetry = mode >= 2, blk = poetry ? "q" : "p";
    if (ch.h && ch.h[v]) { close(); h += `<h3 class="hd">${esc(ch.h[v])}</h3>`; }
    if (open !== blk || mode === 1 || mode === 3) { close(); h += `<div class="${blk}">`; open = blk; }
    const k = b + "_" + ch.c + "_" + v;
    let cls = "v";
    if (marks && marks.hl[k]) cls += " h" + marks.hl[k];
    if (o.sel && o.sel.has(v)) cls += " sel";
    const pre = (marks && marks.bm[k] ? '<span class="bmk" title="Bookmarked"></span>' : "") + (vn ? `<sup class="vn">${v}</sup>` : "");
    const nb = notes && notes[k] ? `<button class="nm" data-act="note-open" data-k="${k}" aria-label="Open your note">${ico("note")}</button>` : "";
    let inner;
    if (!text) inner = pre + '<span class="t om">Some later manuscripts include a verse here.</span>';
    else if (poetry) { const ls = text.split("\n"); inner = ls.map((l, j) => `<span class="l">${j === 0 ? pre : ""}<span class="t">${esc(l)}</span>${j === ls.length - 1 ? nb : ""}</span>`).join(""); }
    else inner = pre + `<span class="t">${esc(text)}</span>${nb}`;
    h += `<span class="${cls}" data-v="${v}" id="${idp}${v}">${inner}</span>${poetry ? "" : " "}`;
  }
  close();
  return h;
}
async function passageHTML(tr, ref) {
  const segs = parseRef(ref);
  let h = "";
  for (const s of segs) {
    const book = await loadBook(tr, s.b);
    if (segs.length > 1) h += `<div class="seghd">${esc(formatSeg(s))}</div>`;
    for (let c = s.c1; c <= s.c2; c++) {
      const ch = book[c];
      if (s.c2 > s.c1) h += `<div class="seghd">${esc(bookName(s.b, c))} ${c}</div>`;
      h += chapterHTML(ch, s.b, { from: c === s.c1 ? s.v1 : 1, to: c === s.c2 ? s.v2 : ch.v.length, plain: true, idp: "p" + c + "-" });
    }
  }
  return h;
}
function nextChap(b, c, d) {
  c += d;
  if (c < 1) { if (b === 0) return null; b--; c = chapterCount(b); }
  else if (c > chapterCount(b)) { if (b === 65) return null; b++; c = 1; }
  return { b, c };
}
const readHash = (b, c, v) => "#read-" + BOOKS[b][0].toLowerCase() + "-" + c + (v ? "-" + v : "");
function hashForRef(ref) { const s = parseRef(ref); return s ? readHash(s[0].b, s[0].c1, s[0].v1 > 1 || s[0].v2 < verseCount(s[0].b, s[0].c1) ? s[0].v1 : 0) : "#bible"; }

// ================= activity =================
function addDay(pr) { const k = dayKey(); if (!pr.days.includes(k)) { pr.days.push(k); if (pr.days.length > 500) pr.days = pr.days.slice(-500); } }
function streak() {
  const set = new Set(Store.get("prog").days); const d = new Date();
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (set.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function planById(id) { return PLANS.find(p => p.id === id); }
const _pd = {};
const planDays = p => _pd[p.id] || (_pd[p.id] = buildPlan(p));
function dayChs(refs) {
  const out = [];
  for (const r of refs) { const m = r.match(/^(\w+) (\d+)(?:-(\d+))?$/); const b = BOOK_INDEX[m[1]]; for (let c = +m[2]; c <= +(m[3] || m[2]); c++) out.push([b, c]); }
  return out;
}
function dayLabel(refs) {
  return refs.map(r => { const m = r.match(/^(\w+) (\d+)(?:-(\d+))?$/); const b = BOOK_INDEX[m[1]]; return m[3] ? bookName(b) + " " + m[2] + "-" + m[3] : bookName(b, +m[2]) + " " + m[2]; }).join(", ");
}
const dayMins = refs => Math.max(2, Math.round(dayChs(refs).reduce((a, [b, c]) => a + verseCount(b, c), 0) / 9));
function todayIdx(st, p) { return Math.min(p.days - 1, Math.max(0, daysBetween(st.start, dayKey()))); }
function markRead(b, c) {
  const pr = Store.get("prog"); const now = Date.now();
  pr.rd[b + "_" + c] = now; addDay(pr);
  for (const id in pr.pl) {
    const st = pr.pl[id], p = planById(id); if (!p || st.fin) continue;
    const t0 = parseDay(st.start).getTime();
    planDays(p).forEach((d, i) => {
      if (st.done.includes(i)) return;
      const chs = dayChs(d);
      if (chs.some(x => x[0] === b && x[1] === c) && chs.every(x => (pr.rd[x[0] + "_" + x[1]] || 0) >= t0)) st.done.push(i);
    });
    if (st.done.length >= p.days) st.fin = dayKey();
  }
  Store.save("prog");
}

// ================= studies data =================
let STUDIES = null, studiesErr = false;
const studiesP = fetch("studies.json").then(r => { if (!r.ok) throw new Error(); return r.json(); })
  .then(a => { STUDIES = a; if (/^#(home|studies|study)/.test(location.hash) || !location.hash) paintCurrent(true); })
  .catch(() => { studiesErr = true; STUDIES = []; paintCurrent(true); });
function myStudies() {
  return Object.keys(Store.docs).filter(k => k.indexOf("cs-") === 0).map(k => Store.docs[k])
    .filter(s => s && s.id && !s.del && Array.isArray(s.sessions) && s.sessions.length).sort((a, b) => (b.created || 0) - (a.created || 0));
}
const studyById = id => (STUDIES || []).find(s => s.id === id) || myStudies().find(s => s.id === id);
const stProg = id => Store.get("prog").st[id] || { done: [] };

// ================= ui state =================
const UI = Object.assign({ lvl: 0, topic: "", sq: "", jtab: "a", hlc: 0, nq: "" }, lsGet("ui") || {});
const saveUI = debounce(() => lsSet("ui", UI), 300);
const R = { b: 42, c: 1, sel: new Set(), plan: null, ch: null };
const SR = { q: "", t: 0, n: 80 };
let MEM = null;

// ================= router =================
let curHash = "", curView = null;
const scrollMem = {};
function route() { paintCurrent(false); }
function viewFor(h) {
  let m;
  if (h === "home") return vHome();
  if (h === "bible") return vReader();
  if ((m = h.match(/^read-([0-9a-z]{3})-(\d+)(?:-(\d+))?$/)) && BOOK_INDEX[m[1].toUpperCase()] != null) return vReader(BOOK_INDEX[m[1].toUpperCase()], +m[2], m[3] ? +m[3] : 0);
  if (h === "studies") return vStudies();
  if (h === "studies-new") return vBuilder();
  if ((m = h.match(/^studies-l([1-4])$/))) { UI.lvl = +m[1]; saveUI(); return vStudies(); }
  if ((m = h.match(/^study-(.+)-s(\d+)$/))) return vSession(m[1], +m[2] - 1);
  if ((m = h.match(/^study-(.+)$/))) return vStudy(m[1]);
  if (h === "plans") return vPlans();
  if ((m = h.match(/^plan-(.+)$/))) return vPlan(m[1]);
  if (h === "me") return vMe();
  if ((m = h.match(/^me-(\w+)$/))) return vMeSub(m[1]);
  if (h === "search") return vSearch();
  return vHome();
}
function paintCurrent(keep) {
  const h = (location.hash || "#home").slice(1) || "home";
  if (!keep && curHash) scrollMem[curHash] = window.scrollY;
  const y = window.scrollY;
  if (!keep) clearSel();
  const v = viewFor(h);
  curView = v;
  $("#top").innerHTML = `<div class="topin">${v.top || ""}</div>`;
  $("#view").innerHTML = v.body || "";
  const tab = v.tab || "home";
  $$("#tabs a").forEach(a => { if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  document.body.classList.toggle("reading", !!v.reading);
  const target = keep ? y : (v.restore && scrollMem[h] != null ? scrollMem[h] : 0);
  window.scrollTo(0, target);
  if (v.mount) v.mount(keep ? y : null);
  if (!keep && h !== curHash) { const vw = $("#view"); try { vw.focus({ preventScroll: true }); } catch (e) {} }
  curHash = h;
  Player.ui();
}
let pendingRefresh = false;
function remoteRefresh() {
  const a = document.activeElement;
  if (a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && a.type !== "range"))) { pendingRefresh = true; return; }
  if (curHash.indexOf("read-") === 0 || curHash === "bible") refreshChapter(); else paintCurrent(true);
}
document.addEventListener("focusout", () => { if (pendingRefresh) { pendingRefresh = false; setTimeout(remoteRefresh, 60); } });
const go = h => { if (location.hash === h) paintCurrent(false); else location.hash = h; };
const backBtn = (to, label) => `<a class="tb" href="${to}" aria-label="${esc(label || "Back")}">${ico("left")}</a>`;

// ================= views: home =================
const STARS = (() => { let s = 7, h = ""; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 64; i++) h += `<circle cx="${(r() * 800).toFixed(1)}" cy="${(r() * 135).toFixed(1)}" r="${(0.4 + r() * 1.1).toFixed(2)}"/>`; return h; })();
const WAVE = (y, a) => `M0 ${y} ` + Array.from({ length: 10 }, (_, i) => `${i ? "S" : "C 40 " + (y - a) + " 80 " + (y + a / 1.4) + " 120"} ${i ? (160 + (i - 1) * 80 + 40) + " " + (y + (i % 2 ? -a : a / 1.4)) + " " + (160 + (i - 1) * 80 + 80) : ""} ${i ? y : y}`).join(" ");
const HERO = `<svg class="scene" viewBox="0 0 800 250" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs>
<linearGradient id="hsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky1)"/><stop offset=".6" style="stop-color:var(--sky2)"/><stop offset="1" style="stop-color:var(--sky3)"/></linearGradient>
<radialGradient id="hsun"><stop offset="0" style="stop-color:#fff6dc"/><stop offset=".3" style="stop-color:#ffdc95;stop-opacity:.85"/><stop offset="1" style="stop-color:#ffdc95;stop-opacity:0"/></radialGradient>
<radialGradient id="hglow"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.95"/><stop offset=".28" style="stop-color:var(--lamp);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></radialGradient>
<linearGradient id="hbeamL" x1="1" y1="0" x2="0" y2="0"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.8"/><stop offset=".6" style="stop-color:var(--lamp);stop-opacity:.16"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></linearGradient>
<linearGradient id="hbeamR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.7"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></linearGradient>
<linearGradient id="hrefl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.6"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></linearGradient>
<mask id="hmoon"><circle cx="600" cy="34" r="13" fill="#fff"/><circle cx="606" cy="29" r="11.5" fill="#000"/></mask></defs>
<rect width="800" height="250" fill="url(#hsky)"/>
<g class="stars">${STARS}</g>
<circle cx="600" cy="34" r="13" fill="#f7efd9" mask="url(#hmoon)" class="moon"/>
<circle cx="520" cy="160" r="90" fill="url(#hsun)" class="sun"/>
<path d="M0 161 V156 C 40 146 90 146 130 152 C 170 158 220 157 260 161 Z M420 161 V158 C 450 150 490 149 520 154 C 545 158 570 159 600 161 Z" style="fill:var(--far)"/>
<path d="M0 158 C 120 153 240 161 400 156 S 640 152 800 158 V250 H0 Z" style="fill:var(--sea-a)"/>
<g class="beam"><path d="M700 81 L-120 0 L-120 175 L700 87 Z" fill="url(#hbeamL)"/><path d="M700 81 L900 50 L900 120 L700 87 Z" fill="url(#hbeamR)"/></g>
<path d="M690 176 L710 176 L730 250 L670 250 Z" fill="url(#hrefl)" class="refl"/>
<path d="M632 250 C 640 214 652 190 670 180 C 684 172 700 170 718 172 C 744 175 764 190 800 198 V250 Z" style="fill:var(--rock2)"/>
<circle cx="700" cy="84" r="42" fill="url(#hglow)" class="lampglow"/>
<path d="M687 173 L691 96 L709 96 L713 173 Z" style="fill:var(--tower)"/>
<path d="M700 96 L709 96 L713 173 L700 173 Z" style="fill:#000;opacity:.08"/>
<path d="M689.2 130 L689.9 118 L710.1 118 L710.8 130 Z M687.9 156 L688.5 144 L711.5 144 L712.1 156 Z" style="fill:var(--band)"/>
<path d="M696.5 173 V165 a3.5 3.5 0 0 1 7 0 V173 Z" style="fill:var(--rock)"/>
<rect x="698.5" y="133" width="3" height="5" rx="1.5" style="fill:var(--rock)"/>
<rect x="692.5" y="76" width="15" height="16" rx="2" style="fill:var(--lamp)"/>
<path d="M697.5 76 V92 M702.5 76 V92" style="stroke:var(--rock);stroke-width:.8;opacity:.45"/>
<rect x="685" y="91.5" width="30" height="4.5" rx="1.8" style="fill:var(--band)"/>
<path d="M689.5 77 Q700 62 710.5 77 Z" style="fill:var(--band)"/><circle cx="700" cy="63.5" r="1.8" style="fill:var(--band)"/>
<path d="M650 250 C 662 222 680 206 704 204 C 730 202 760 214 800 222 V250 Z" style="fill:var(--rock)"/>
<g transform="translate(130 0)"><path d="M170 176 H186 L183 180 H173 Z" style="fill:var(--hull);opacity:.6"/><path d="M178 175.5 V162 L185 175 Z" style="fill:var(--sail);opacity:.55"/></g>
<g transform="translate(100 0)"><path d="M468 199 q9 -2.5 18 0" style="fill:none;stroke:var(--foam);stroke-width:1.2;stroke-linecap:round"/><path d="M474 192 H506 L500 199 H480 Z" style="fill:var(--hull)"/><path d="M490 191 V163" style="stroke:var(--hull);stroke-width:1.3"/><path d="M491.5 165 L491.5 189 L507 189 Z" style="fill:var(--sail)"/><path d="M488.5 170 L488.5 189 L477 189 Z" style="fill:var(--sail);opacity:.82"/><circle cx="478" cy="189" r="10" fill="url(#hglow)"/><circle cx="478" cy="189" r="1.8" style="fill:var(--lamp)"/></g>
<path d="${WAVE(204, 7)} V250 H0 Z" style="fill:var(--sea-b)"/>
<path d="${WAVE(204, 7)}" style="fill:none;stroke:var(--foam);stroke-width:1.3;stroke-linecap:round"/>
<path d="${WAVE(230, 8)} V250 H0 Z" style="fill:var(--sea-c)"/></svg>`;
const MARK = `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="11" r="10" fill="#ffcd57" opacity=".22"/><path d="M4 7.5 13.6 10M4 14 13.6 11.6M28 7.5 18.4 10M28 14l-9.6-2.4" stroke="#ffd36b" stroke-width="1.6" stroke-linecap="round" opacity=".9"/><path d="M12.6 28 14 13h4l1.4 15z" fill="#fdf8ee"/><path d="M13.68 16.4h4.64l.22 2.4h-5.08zM13.21 21.5h5.58l.28 3h-6.14z" fill="#d1493f"/><rect x="13.4" y="9" width="5.2" height="4" rx="1" fill="#ffd36b"/><path d="M12.8 9.2 16 5.8l3.2 3.4z" fill="#d1493f"/><path d="M9.5 28h13" stroke="#fdf8ee" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const LV_ART = {
  1: `<rect width="56" height="56" rx="16" fill="#ffe8c2"/><circle cx="40" cy="17" r="10" fill="#ffd36b" opacity=".35"/><circle cx="40" cy="17" r="6.5" fill="#ffc148"/><path d="M0 35 C 10 31 18 37 28 34 S 46 30 56 34 V56 H0Z" fill="#7cc6bf"/><path d="M4 39 q5 -2 10 0" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".7"/><path d="M0 45 C 14 40 30 49 56 42 V56 H0Z" fill="#f1cf8f"/>`,
  2: `<rect width="56" height="56" rx="16" fill="#d9f1eb"/><path d="M0 34 C 12 31 22 36 32 33 S 48 30 56 33 V56 H0Z" fill="#3aa596"/><path d="M17 32 H39 L35.5 37.5 H20.5Z" fill="#20393c"/><path d="M29 31 V14 L39 30Z" fill="#fff"/><path d="M27 30 V18 L19.5 30Z" fill="#fff" opacity=".85"/><circle cx="20" cy="31" r="3.5" fill="#ffd36b" opacity=".35"/><circle cx="20" cy="31" r="1.2" fill="#ffd36b"/><path d="M0 45 C 14 42 28 48 42 44 S 52 42 56 43" stroke="#fff" stroke-opacity=".55" fill="none" stroke-width="1.4"/>`,
  3: `<rect width="56" height="56" rx="16" fill="#cfe3f5"/><path d="M45 20 L4 8 L4 26 Z" fill="#ffd36b" opacity=".45"/><path d="M43 30 l1 -10 h3 l1 10z" fill="#fff"/><rect x="43.6" y="17" width="3.8" height="3.4" rx=".8" fill="#ffc148"/><path d="M0 30 C 8 26 16 32 26 28 S 46 24 56 29 V56 H0Z" fill="#2f6fb3"/><path d="M0 40 C 10 34 20 42 30 37 S 48 33 56 38" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M0 48 C 12 43 22 50 34 46 S 50 42 56 46" stroke="#fff" stroke-opacity=".4" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  4: `<rect width="56" height="56" rx="16" fill="#1d2152"/><g fill="#fff"><circle cx="9" cy="10" r=".9"/><circle cx="20" cy="6" r=".6"/><circle cx="30" cy="13" r=".8"/><circle cx="47" cy="8" r=".7"/><circle cx="14" cy="21" r=".6"/><circle cx="52" cy="22" r=".6"/></g><circle cx="38" cy="22" r="9" fill="#ffd36b" opacity=".18"/><circle cx="38" cy="22" r="3" fill="#ffe7a3"/><path d="M0 36 C 12 32 24 38 36 34 S 52 31 56 34 V56 H0Z" fill="#2b2f78"/><path d="M0 45 C 12 41 24 47 36 43 S 52 40 56 42" stroke="#9ea3ff" stroke-opacity=".5" stroke-width="1.3" fill="none"/>`
};
const lvArt = (n, cls) => `<svg class="lvart${cls ? " " + cls : ""}" viewBox="0 0 56 56" aria-hidden="true">${LV_ART[n]}</svg>`;
function votdRef() { const d = new Date(); const doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); return VOTD[(doy + d.getFullYear() * 7) % VOTD.length]; }
function vHome() {
  const p = Store.get("prefs"), pr = Store.get("prog");
  const hr = new Date().getHours();
  const greet = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  const dstr = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const st = streak(), vr = votdRef();
  const last = p.last || { b: 42, c: 1 };
  const lastRead = pr.rd[last.b + "_" + last.c];
  let cards = `<a class="card mini" href="${readHash(last.b, last.c)}"><span class="ic">${ico("book")}</span><span class="grow"><span class="t1">Continue reading</span><br><span class="t2">${esc(bookName(last.b, last.c))} ${last.c} · ${p.tr}${lastRead ? " · read" : ""}</span></span>${ico("right", "sm")}</a>`;
  for (const id in pr.pl) {
    const s = pr.pl[id], pl = planById(id); if (!pl || s.fin) continue;
    const i = todayIdx(s, pl), d = planDays(pl)[i], done = s.done.includes(i);
    cards += `<a class="card mini" href="#plan-${esc(id)}"><span class="ic g">${ico("calendar")}</span><span class="grow"><span class="t1">${esc(pl.title)}: Day ${i + 1}</span><br><span class="t2">${done ? "Done for today" : esc(dayLabel(d)) + " · about " + dayMins(d) + " min"}</span></span>${done ? ico("check") : ico("right", "sm")}</a>`;
  }
  let recent = null;
  for (const id in pr.st) { const s = pr.st[id], sd = studyById(id); if (sd && s.done.length < sd.sessions.length && (!recent || (s.ts || 0) > (pr.st[recent].ts || 0))) recent = id; }
  if (recent) {
    const sd = studyById(recent), s = pr.st[recent];
    const nxt = sd.sessions.findIndex((x, i) => !s.done.includes(i));
    cards += `<a class="card mini" href="#study-${esc(recent)}-s${nxt + 1}"><span class="ic">${ico("layers")}</span><span class="grow"><span class="t1">${esc(sd.title)}</span><br><span class="t2">Session ${nxt + 1} of ${sd.sessions.length}: ${esc(sd.sessions[nxt].t)}</span></span>${ico("right", "sm")}</a>`;
  }
  const days = new Set(pr.days), wk = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); wk.push({ k: dayKey(d), l: d.toLocaleDateString(undefined, { weekday: "narrow" }), t: i === 0 }); }
  const active = wk.filter(x => days.has(x.k)).length;
  const body = `
  <section class="hero" aria-label="Welcome">${HERO}
    <div class="hero-txt"><div class="d">${esc(dstr)}</div><h2>${greet}</h2><p>Come to the light.<br>You're safe here.</p><a href="#read-jhn-8-12">John 8:12</a></div>
    <svg class="hero-edge" viewBox="0 0 400 22" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14 C 50 4 110 22 190 12 S 330 2 400 12 V22 H0 Z" style="fill:var(--bg)"/></svg>
  </section>
  <section class="card votd" aria-label="Verse of the day">
    <div class="row"><span class="lbl grow">${ico("lantern", "sm")}Verse of the day</span>${st ? `<span class="streak">${ico("flame", "sm")}${st}-day streak</span>` : ""}</div>
    <blockquote id="votd-t"><span class="skel" style="display:block;width:92%;height:.9em;margin:.3em 0"></span><span class="skel" style="display:block;width:70%;height:.9em"></span></blockquote>
    <cite>${esc(formatRef(vr))} · ${p.tr}</cite>
    <div class="acts">
      <a class="btn sec" href="${hashForRef(vr)}">${ico("book", "sm")}Read chapter</a>
      <button class="btn sec" data-act="img-ref" data-ref="${vr}">${ico("image", "sm")}Make image</button>
      <button class="ibtn" data-act="copy-ref" data-ref="${vr}" aria-label="Copy verse">${ico("copy")}</button>
      <button class="ibtn" data-act="memorize" data-ref="${vr}" aria-label="Add to memory verses">${ico("anchor")}</button>
    </div>
  </section>
  <div class="h-sec">Pick up where you left off</div>
  <div class="list">${cards}</div>
  <div class="h-sec"><span>This week</span><span class="faint">${plural(active, "day")} in the Word</span></div>
  <div class="card"><div class="week">${wk.map(x => `<span><i class="${days.has(x.k) ? "on" : ""}${x.t ? " today" : ""}">${days.has(x.k) ? ico("check", "xs") : ""}</i>${esc(x.l)}</span>`).join("")}</div>
    <p class="small muted" style="margin:12px 2px 0">Read a chapter, finish a study session or complete a plan day to fill in a day.</p></div>
  <div class="h-sec"><span>From the shore to the deep</span><a href="#studies">All studies</a></div>
  <div class="levels">${LEVELS.map(l => `<a class="lvcard lv${l.n}" href="#studies-l${l.n}">${lvArt(l.n)}<span class="lvtag">${meter(l.n)}Level ${l.n}</span><b>${l.name}</b><span>${esc(l.who)}</span></a>`).join("")}</div>
  <div class="h-sec">Tools</div>
  <div class="tiles">
    <a class="tile ask-only" href="#studies-new" style="text-decoration:none;color:inherit">${ico("sparkle")}<b>Build a study</b><span>Any passage or topic</span></a>
    <a class="tile noask-only" href="#search" style="text-decoration:none;color:inherit">${ico("search")}<b>Search</b><span>Words, phrases or references</span></a>
    <a class="tile" href="#me-journal" style="text-decoration:none;color:inherit">${ico("lantern")}<b>Prayer journal</b><span>Requests and answers</span></a>
    <a class="tile" href="#me-memory" style="text-decoration:none;color:inherit">${ico("anchor")}<b>Memory verses</b><span>Hide God's word in your heart</span></a>
    <a class="tile" href="#me-notes" style="text-decoration:none;color:inherit">${ico("note")}<b>My notes</b><span>Notes, highlights and bookmarks</span></a>
  </div>`;
  return {
    tab: "home", restore: true,
    top: `<span class="brand">${MARK}Lighthouse</span><a class="tb" href="#search" aria-label="Search">${ico("search")}</a><a class="tb" href="#me-prefs" aria-label="Preferences">${ico("sliders")}</a>`,
    body,
    mount() {
      refText(p.tr, vr).then(r => { const el = $("#votd-t"); if (el) el.textContent = r.text; })
        .catch(() => { const el = $("#votd-t"); if (el) el.textContent = "Couldn't load the verse. Check your connection."; });
    }
  };
}

// ================= views: reader =================
function vReader(b, c, v) {
  const p = Store.get("prefs");
  if (b == null || isNaN(b)) { b = p.last ? p.last.b : 42; c = p.last ? p.last.c : 1; }
  c = Math.min(Math.max(1, c || 1), chapterCount(b));
  R.b = b; R.c = c; R.sel.clear(); R.ch = null;
  if (R.plan && !R.plan.chs.some(x => x[0] === b && x[1] === c)) R.plan = null;
  if (!p.last || p.last.b !== b || p.last.c !== c) { p.last = { b, c }; Store.save("prefs"); }
  let pb = "";
  if (R.plan) {
    const pl = planById(R.plan.id), i = R.plan.chs.findIndex(x => x[0] === b && x[1] === c);
    pb = `<div class="planbar">${ico("calendar", "sm")}<span class="grow">${esc(pl.title)} · Day ${R.plan.d + 1}</span><span class="small">${i + 1} of ${R.plan.chs.length}</span><a class="link small" href="#plan-${esc(pl.id)}">Plan</a></div>`;
  }
  const prev = nextChap(b, c, -1), next = nextChap(b, c, 1);
  return {
    tab: "bible", reading: true,
    top: `<button class="tb pill" data-act="pick-book" aria-label="Choose book and chapter"><span class="lbl">${esc(bookName(b, c))} ${c}</span>${ico("down", "sm")}</button>
      <button class="tb pill" data-act="pick-tr" aria-label="Choose translation">${p.tr}</button><span class="spacer"></span>
      <a class="tb" href="#search" aria-label="Search">${ico("search")}</a>
      <button class="tb listen-only" data-act="listen" aria-label="Listen to this chapter">${ico("headphones")}</button>
      <button class="tb" data-act="text-set" aria-label="Text settings">${ico("aa")}</button>`,
    body: `${pb}<article class="reader" id="reader">
      <div class="chh"><span class="num">${c}</span><span class="bk">${esc(bookName(b, c))}</span><span class="tr">${p.tr}</span></div>
      <div class="text${p.font === "sans" ? " sans" : ""}" id="chtext" style="--fs:${p.fs}px;--lh:${p.lh}"><p><span class="skel" style="display:block;height:1em;width:96%;margin:.5em 0"></span><span class="skel" style="display:block;height:1em;width:88%;margin:.5em 0"></span><span class="skel" style="display:block;height:1em;width:93%;margin:.5em 0"></span></p></div>
      <div class="chend" id="chend"></div></article>
      ${prev ? `<button class="cnav prev" data-act="chap" data-d="-1" aria-label="Previous chapter: ${esc(bookName(prev.b, prev.c))} ${prev.c}">${ico("left")}</button>` : ""}
      ${next ? `<button class="cnav next" data-act="chap" data-d="1" aria-label="Next chapter: ${esc(bookName(next.b, next.c))} ${next.c}">${ico("right")}</button>` : ""}`,
    mount(keepY) {
      loadBook(p.tr, b).then(book => {
        if (R.b !== b || R.c !== c) return;
        R.ch = book[c];
        $("#chtext").innerHTML = chapterHTML(R.ch, b, { sel: R.sel });
        renderChEnd();
        if (keepY != null) window.scrollTo(0, keepY);
        else if (v) { const el = $("#v" + v); if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("flash"); } }
        if (Player.on && Player.b === b && Player.c === c) Player.mark();
      }).catch(() => {
        const el = $("#chtext");
        if (el) el.innerHTML = `<div class="empty">${ico("info")}<p>Couldn't load ${esc(BOOKS[b][1])}. Check your connection.</p><button class="btn" data-act="retry">Try again</button></div>`;
      });
      const rd = $("#reader"); let sx = 0, sy = 0, st = 0;
      rd.addEventListener("touchstart", e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
      rd.addEventListener("touchend", e => {
        const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) > 80 && Math.abs(dy) < 50 && Date.now() - st < 700 && !R.sel.size) chapNav(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
  };
}
function refreshChapter() {
  const el = $("#chtext"); if (!el || !R.ch) return;
  el.innerHTML = chapterHTML(R.ch, R.b, { sel: R.sel });
  renderChEnd(); if (Player.on) Player.mark();
}
function renderChEnd() {
  const el = $("#chend"); if (!el) return;
  const rd = Store.get("prog").rd[R.b + "_" + R.c];
  let h = rd ? `<span class="readok">${ico("check")}Read ${esc(fmtDate(rd))}</span>` : `<button class="btn sec" data-act="mark-read">${ico("check", "sm")}Mark as read</button>`;
  if (R.plan) {
    const i = R.plan.chs.findIndex(x => x[0] === R.b && x[1] === R.c), nx = R.plan.chs[i + 1];
    h += nx ? `<button class="btn" data-act="read-next" data-b="${nx[0]}" data-c="${nx[1]}">${rd ? "" : "Done, "}${rd ? "Next: " : "next: "}${esc(bookName(nx[0], nx[1]))} ${nx[1]}${ico("right", "sm")}</button>`
      : `<button class="btn gilt" data-act="plan-finish">${ico("check", "sm")}Finish day ${R.plan.d + 1}</button>`;
  } else {
    const nx = nextChap(R.b, R.c, 1);
    if (nx) h += `<button class="btn" data-act="read-next" data-b="${nx.b}" data-c="${nx.c}">${rd ? "Next: " : "Done, next: "}${esc(bookName(nx.b, nx.c))} ${nx.c}${ico("right", "sm")}</button>`;
  }
  h += `<div class="links"><button class="link small" data-act="pick-tr">${ico("columns", "sm")}Other translations</button><a class="link small ask-only" href="#studies-new" data-act="bld-ch">${ico("sparkle", "sm")}Build a study on ${esc(bookName(R.b, R.c))} ${R.c}</a></div>`;
  el.innerHTML = h;
}
function chapNav(d) { const n = nextChap(R.b, R.c, d); if (n) location.replace(readHash(n.b, n.c)); }

// ---- verse selection dock ----
function toggleVerse(v) {
  if (!R.ch) return;
  if (R.sel.has(v)) R.sel.delete(v); else R.sel.add(v);
  const el = $("#v" + v); if (el) el.classList.toggle("sel", R.sel.has(v));
  renderDock();
}
function clearSel() { R.sel.clear(); $$("#chtext .v.sel").forEach(e => e.classList.remove("sel")); renderDock(); }
const selArr = () => Array.from(R.sel).sort((a, b) => a - b);
function selLabel(b, c, vs) {
  const parts = []; let s = vs[0], p = vs[0];
  for (let i = 1; i <= vs.length; i++) { const v = vs[i]; if (v === p + 1) { p = v; continue; } parts.push(s === p ? "" + s : s + "-" + p); s = p = v; }
  return bookName(b, c) + " " + (chapterCount(b) === 1 ? "" : c + ":") + parts.join(", ");
}
const selRefCode = () => { const vs = selArr(); return BOOKS[R.b][0] + " " + R.c + ":" + vs[0] + (vs.length > 1 ? "-" + vs[vs.length - 1] : ""); };
const selText = () => selArr().map(v => (R.ch.v[v - 1] || "").replace(/\n/g, " ")).filter(Boolean).join(" ");
function renderDock() {
  const dock = $("#dock");
  document.body.classList.toggle("docked", R.sel.size > 0);
  if (!R.sel.size) { dock.innerHTML = ""; return; }
  const vs = selArr(), marks = Store.get("marks");
  const keys = vs.map(v => R.b + "_" + R.c + "_" + v);
  const col = keys.every(k => marks.hl[k] === marks.hl[keys[0]]) ? marks.hl[keys[0]] || 0 : -1;
  const allBm = keys.every(k => marks.bm[k]);
  dock.innerHTML = `<div class="dock" role="region" aria-label="Verse actions">
    <div class="head"><b>${esc(selLabel(R.b, R.c, vs))}</b><button class="ibtn" data-act="sel-clear" aria-label="Clear selection">${ico("x")}</button></div>
    <div class="sw" role="group" aria-label="Highlight color">${[1, 2, 3, 4, 5].map(n => `<button class="c${n}" data-act="hl" data-c="${n}" aria-pressed="${col === n}" aria-label="${HL[n]} highlight"></button>`).join("")}<button class="c0" data-act="hl" data-c="0" aria-label="Remove highlight">${ico("x", "sm")}</button></div>
    <div class="acts">
      <button class="act" data-act="sel-bm">${ico("bookmark")}${allBm ? "Unmark" : "Bookmark"}</button>
      <button class="act" data-act="sel-note">${ico("note")}Note</button>
      <button class="act" data-act="sel-copy">${ico("copy")}Copy</button>
      <button class="act" data-act="sel-cmp">${ico("columns")}Compare</button>
      <button class="act" data-act="sel-img">${ico("image")}Image</button>
      <button class="act ask-only" data-act="sel-ask">${ico("sparkle")}Ask</button>
      <button class="act" data-act="sel-mem">${ico("anchor")}Memorize</button>
    </div></div>`;
}

// ================= views: studies =================
function studyResultsHTML() {
  const pr = Store.get("prog");
  const q = UI.sq.trim().toLowerCase();
  const keep = s => (!UI.lvl || s.level === UI.lvl) && (!UI.topic || s.topics.includes(UI.topic)) &&
    (!q || (s.title + " " + s.summary + " " + s.sessions.map(x => x.t + " " + formatRef(x.ref)).join(" ")).toLowerCase().includes(q));
  const list = STUDIES.filter(keep), mine = myStudies().filter(keep);
  const card = s => {
    const d = (pr.st[s.id] || { done: [] }).done.length, n = s.sessions.length, lv = LEVELS[s.level - 1];
    return `<a class="card scard lv${s.level}" href="#study-${esc(s.id)}"><div class="srow">${lvArt(s.level)}<div class="grow"><span class="lvtag">${meter(s.level)}${lv.name}</span>
      <h3 class="h-lg">${esc(s.title)}</h3><p>${esc(s.summary)}</p>
      <div class="meta">${s.mine ? `<span class="tag">${ico("sparkle", "xs")}Made with Claude</span>` : ""}<span>${plural(n, "session")}</span><span>${s.minutes} min each</span>${s.topics.includes("Family") ? "<span>Family friendly</span>" : ""}${d ? `<span class="tag gold">${d === n ? "Completed" : d + " of " + n + " done"}</span>` : ""}</div>
      ${d && d < n ? `<div class="bar" style="margin-top:10px"><i style="width:${Math.round(d / n * 100)}%"></i></div>` : ""}</div></div></a>`;
  };
  if (!list.length && !mine.length) return `<div class="empty">${ico("search")}<p>No studies match. Try another level or topic.</p></div>`;
  let res = mine.length ? `<div class="lvhead">${ico("sparkle")}<b>My studies</b><span>Made with Claude</span></div><div class="list">${mine.map(card).join("")}</div>` : "";
  if (UI.lvl) return res + (list.length ? `${mine.length ? `<div class="lvhead lv${UI.lvl}">${meter(UI.lvl)}<b>${LEVELS[UI.lvl - 1].name}</b></div>` : ""}<div class="list">${list.map(card).join("")}</div>` : "");
  for (const l of LEVELS) {
    const g = list.filter(s => s.level === l.n); if (!g.length) continue;
    res += `<div class="lvhead lv${l.n}">${lvArt(l.n, "sm")}<b>${l.name}</b><span>${esc(l.who)}</span></div><div class="list">${g.map(card).join("")}</div>`;
  }
  return res;
}
function vStudies() {
  const top = `<h1>Guided Studies</h1><a class="tb" href="#search" aria-label="Search">${ico("search")}</a>`;
  if (!STUDIES) return { tab: "studies", top, body: `<div class="card"><span class="skel" style="display:block;width:60%"></span><br><span class="skel" style="display:block"></span></div>` };
  if (studiesErr) return { tab: "studies", top, body: `<div class="empty">${ico("info")}<p>Couldn't load the studies. Check your connection and reopen this tab.</p></div>` };
  const lvl = UI.lvl ? LEVELS[UI.lvl - 1] : null;
  const body = `<p class="muted" style="margin:2px 2px 12px">Every session walks you through a passage: read it, then observe, interpret and apply. Choose the depth that fits you or your family.</p>
    ${GEN.busy ? `<a class="card mini" href="#studies-new" style="margin-bottom:14px"><span class="ic g">${ico("sparkle")}</span><span class="grow"><span class="t1">Writing your study...</span><br><span class="t2">${esc(GEN.req.label || GEN.req.topic)} · ${LEVELS[GEN.req.lvl - 1].name}</span></span><span class="thinking"></span></a>`
      : `<a class="card mini ask-only" href="#studies-new" style="margin-bottom:14px"><span class="ic g">${ico("sparkle")}</span><span class="grow"><span class="t1">Build your own study</span><br><span class="t2">Any passage or topic, at the level you choose</span></span>${ico("right", "sm")}</a>`}
    <div class="chips wrapc" role="group" aria-label="Filter by depth">
      <button class="chip" data-act="lvl" data-n="0" aria-pressed="${!UI.lvl}">All levels</button>
      ${LEVELS.map(l => `<button class="chip lv${l.n}" data-act="lvl" data-n="${l.n}" aria-pressed="${UI.lvl === l.n}">${meter(l.n)}${l.name}</button>`).join("")}
    </div>
    ${lvl ? `<div class="lvexp lv${lvl.n}">${lvArt(lvl.n)}<div><b>Level ${lvl.n}: ${lvl.name}</b><div class="small muted">${esc(lvl.who)} · ${esc(lvl.time)} per session</div><div class="small" style="margin-top:4px">${esc(lvl.desc)}</div></div></div>` : ""}
    <div class="chips" role="group" aria-label="Filter by topic" style="margin-top:4px">
      <button class="chip" data-act="topic" data-t="" aria-pressed="${!UI.topic}">All topics</button>
      ${TOPICS.map(t => `<button class="chip" data-act="topic" data-t="${esc(t)}" aria-pressed="${UI.topic === t}">${esc(t)}</button>`).join("")}
    </div>
    <div class="search" style="margin:8px 0 4px">${ico("search")}<input type="search" id="sq" placeholder="Search studies, books or passages" value="${esc(UI.sq)}" aria-label="Search studies"></div>
    <div id="sres">${studyResultsHTML()}</div>`;
  return {
    tab: "studies", restore: true, top, body,
    mount() {
      const inp = $("#sq");
      inp.addEventListener("input", debounce(() => { UI.sq = inp.value; saveUI(); const r = $("#sres"); if (r) r.innerHTML = studyResultsHTML(); }, 200));
    }
  };
}
function vStudy(id) {
  const top = `${backBtn("#studies", "Back to studies")}<h1>Study</h1>`;
  if (!STUDIES) return { tab: "studies", top, body: `<div class="card"><span class="skel" style="display:block"></span></div>` };
  const s = studyById(id);
  if (!s) return { tab: "studies", top, body: `<div class="empty"><p>That study wasn't found.</p><a class="btn" href="#studies">All studies</a></div>` };
  const pg = stProg(id), n = s.sessions.length, lv = LEVELS[s.level - 1];
  const nxt = s.sessions.findIndex((x, i) => !pg.done.includes(i));
  const cta = nxt < 0 ? `<a class="btn sec block" href="#study-${esc(id)}-s1">${ico("refresh", "sm")}Review from the start</a>`
    : `<a class="btn block" href="#study-${esc(id)}-s${nxt + 1}">${pg.done.length ? "Continue: session " + (nxt + 1) : "Start session 1"}${ico("right", "sm")}</a>`;
  const parts = [["info", "Before you read", "Setting and background in a few sentences"], ["book", "Read", "The passage, right in the session"]];
  if (s.level >= 3) parts.push(["landmark", "Background and word studies", "Ancient context and key Greek or Hebrew words"]);
  parts.push(["eye", "Observe, interpret, apply", "Questions with space to write your answers"]);
  if (s.level >= 2) parts.push(["link", "Cross-references", "Related passages across Scripture"]);
  if (s.level >= 3) parts.push(["compass", "Going deeper", "Where Christians differ, presented fairly"]);
  parts.push(["quote", "Memory verse and prayer", "One verse to keep and a prompt to pray"]);
  if (s.level === 1) parts.push(["users", "Family time", "A short activity for kids"]);
  return {
    tab: "studies", top,
    body: `<div class="row lv${s.level}" style="gap:14px">${lvArt(s.level, "lg")}<span class="lvtag">${meter(s.level)}Level ${s.level}: ${lv.name}</span></div>
      <h2 class="h-xl">${esc(s.title)}</h2>
      <p style="font-size:17px;margin:0 0 8px">${esc(s.summary)}</p>
      <p class="muted" style="margin:0 0 12px">${esc(s.intro)}</p>
      <div class="row wrap" style="gap:8px;margin-bottom:14px"><span class="tag">${plural(n, "session")}</span><span class="tag">${s.minutes} min each</span>${s.topics.map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      ${pg.done.length ? `<div class="bar"><i style="width:${Math.round(pg.done.length / n * 100)}%"></i></div><p class="small muted" style="margin:6px 0 14px">${pg.done.length} of ${n} sessions complete</p>` : ""}
      ${cta}
      <div class="h-sec">Sessions</div>
      <div class="card" style="padding:4px 12px">${s.sessions.map((x, i) => `<a class="sess" href="#study-${esc(id)}-s${i + 1}" style="color:inherit;text-decoration:none"><span class="n${pg.done.includes(i) ? " done" : ""}">${pg.done.includes(i) ? ico("check", "sm") : i + 1}</span><span class="grow"><span class="tt">${esc(x.t)}</span><br><span class="rf">${esc(formatRef(x.ref))}</span></span>${ico("right", "sm")}</a>`).join("")}</div>
      <div class="h-sec">In each session</div>
      <div class="card">${parts.map(([ic, t, d]) => `<div class="row" style="padding:7px 0;align-items:flex-start"><span style="color:var(--gilt)">${ico(ic)}</span><span><b>${t}</b><br><span class="small muted">${d}</span></span></div>`).join("")}</div>
      ${s.mine ? `<div class="h-sec">Made with Claude</div><div class="card"><p class="small muted" style="margin:0 0 10px">Claude wrote this study on ${esc(fmtDate(s.created))}${s.req ? " from your request: " + esc(s.req.label || s.req.topic) : ""}. Test what it says against Scripture.</p>
        <div class="row wrap" style="gap:8px"><button class="btn sec ask-only" data-act="bld-again" data-id="${esc(id)}">${ico("refresh", "sm")}Make another version</button><button class="btn ghost" data-act="study-del" data-id="${esc(id)}" style="color:#b3263a">${ico("trash", "sm")}Delete study</button></div></div>` : ""}
      ${pg.done.length ? `<p style="text-align:center;margin-top:18px"><button class="btn ghost" data-act="study-reset" data-id="${esc(id)}">Restart this study</button></p>` : ""}`
  };
}
function vSession(id, i) {
  const top0 = `${backBtn("#study-" + id, "Back to study")}<h1>Session</h1>`;
  if (!STUDIES) return { tab: "studies", top: top0, body: `<div class="card"><span class="skel" style="display:block"></span></div>` };
  const s = studyById(id), x = s && s.sessions[i];
  if (!x) return { tab: "studies", top: top0, body: `<div class="empty"><p>That session wasn't found.</p><a class="btn" href="#studies">All studies</a></div>` };
  const p = Store.get("prefs"), pr = Store.get("prog");
  const sp = pr.st[id] || (pr.st[id] = { done: [] });
  if (sp.last !== i) { sp.last = i; sp.ts = Date.now(); Store.save("prog"); }
  const ans = Store.get("ans-" + id), done = sp.done.includes(i), n = s.sessions.length;
  const qs = (arr, k) => arr.map((q, j) => `<div class="qn"><div class="qq"><span class="k">${j + 1}</span><span>${esc(q)}</span></div>
      <div class="qa"><textarea rows="2" data-ans="${esc(id)}" data-k="${i}_${k}${j}" aria-label="Your answer" placeholder="Your thoughts...">${esc(ans[i + "_" + k + j] || "")}</textarea></div></div>`).join("");
  const blk = (ic, title, inner, small) => `<section class="blk"><h3>${ico(ic)}${title}${small ? ` <small>${small}</small>` : ""}</h3>${inner}</section>`;
  const words = (x.words || []).map(w => `<div class="word"><div class="orig${w.l === "Hebrew" ? " he" : ""}" lang="${w.l === "Hebrew" ? "he" : w.l === "Greek" ? "grc" : "arc"}">${esc(w.o)}</div><div><span class="tl">${esc(w.w)}</span><span class="lang">${esc(w.l)}</span></div><p>${esc(w.m)}</p></div>`).join("");
  const body = `<span class="lvtag lv${s.level}">${meter(s.level)}${esc(s.title)}</span>
    <h2 class="h-xl">${esc(x.t)}</h2>
    <div class="row wrap" style="gap:8px"><a class="tag gold" href="${hashForRef(x.ref)}">${esc(formatRef(x.ref))}</a><span class="tag">About ${s.minutes} min</span><span class="tag">Session ${i + 1} of ${n}</span></div>
    ${blk("info", "Before you read", `<p class="ctx">${esc(x.ctx)}</p>`)}
    ${blk("book", "Read", `<div class="passage clip" id="psg"><div class="text${p.font === "sans" ? " sans" : ""}" style="--fs:${Math.max(16, p.fs - 1)}px;--lh:${p.lh}"><span class="skel" style="display:block;margin:.4em 0"></span><span class="skel" style="display:block;width:80%"></span></div></div>
      <div class="row wrap" style="gap:6px;margin-top:8px"><button class="btn ghost hide" id="psg-more" data-act="psg-more">${ico("down", "sm")}Show the whole passage</button><a class="btn ghost" href="${hashForRef(x.ref)}">${ico("book", "sm")}Open in Bible</a><button class="btn ghost listen-only" data-act="say-ref" data-ref="${esc(x.ref)}">${ico("headphones", "sm")}Listen</button><a class="btn ghost" href="${bgURL(formatRef(x.ref), EXT.map(e => e.bg))}" target="_blank" rel="noopener noreferrer">${ico("columns", "sm")}Compare NASB, NIV and ESV</a></div>`, esc(formatRef(x.ref)) + " · " + p.tr)}
    ${x.bg ? blk("landmark", "Background", `<p class="note-box">${esc(x.bg)}</p>`) : ""}
    ${blk("eye", "Observe", qs(x.obs, "o"), "What does it say?")}
    ${blk("bulb", "Interpret", qs(x.int, "i"), "What does it mean?")}
    ${blk("target", "Apply", qs(x.app, "a"), "How should I respond?")}
    ${words ? blk("type", "Word study", words) : ""}
    ${x.xref && x.xref.length ? blk("link", "Cross-references", `<div class="xrefs">${x.xref.map(r => `<button class="chip" data-act="xref" data-ref="${esc(r)}">${esc(formatRef(r))}</button>`).join("")}</div>`) : ""}
    ${x.deeper ? blk("compass", "Going deeper", `<p class="note-box">${esc(x.deeper)}</p>`) : ""}
    ${blk("quote", "Memory verse", `<div class="keyv"><q id="keyv">...</q><cite>${esc(formatRef(x.key))}</cite><button class="btn" data-act="memorize" data-ref="${esc(x.key)}">${ico("anchor", "sm")}Add to memory verses</button></div>`)}
    ${blk("heart", "Pray", `<p class="note-box">${esc(x.pray)}</p>`)}
    ${x.kids ? blk("users", "Family time", `<p class="kids">${esc(x.kids)}</p>`) : ""}
    <section class="blk ask-only"><div class="card row" style="gap:14px"><span style="color:var(--gilt)">${ico("sparkle", "lg")}</span><span class="grow"><b>Stuck on a question?</b><br><span class="small muted">Ask Claude about this passage at the ${LEVELS[s.level - 1].name.toLowerCase()} level.</span></span><button class="btn sec" data-act="sess-ask" data-id="${esc(id)}" data-i="${i}">Ask</button></div></section>
    <div class="donebar">${done ? `<span class="btn sec" style="pointer-events:none;color:var(--ok)">${ico("check", "sm")}Completed</span>` : `<button class="btn gilt" data-act="sess-done" data-id="${esc(id)}" data-i="${i}">${ico("check", "sm")}Mark session complete</button>`}
      ${i + 1 < n ? `<a class="btn${done ? "" : " sec"}" href="#study-${esc(id)}-s${i + 2}">Next session${ico("right", "sm")}</a>` : `<a class="btn sec" href="#study-${esc(id)}">Back to study</a>`}</div>`;
  return {
    tab: "studies",
    top: `${backBtn("#study-" + id, "Back to study")}<h1>Session ${i + 1} of ${n}</h1><button class="tb ask-only" data-act="sess-ask" data-id="${esc(id)}" data-i="${i}" aria-label="Ask Claude">${ico("sparkle")}</button>`,
    body,
    mount() {
      passageHTML(p.tr, x.ref).then(h => {
        const el = $("#psg"); if (!el) return;
        el.firstElementChild.innerHTML = h;
        if (el.scrollHeight <= 380) el.classList.remove("clip"); else $("#psg-more").classList.remove("hide");
      }).catch(() => { const el = $("#psg"); if (el) el.innerHTML = '<p class="muted">Couldn\'t load the passage. Check your connection.</p>'; });
      refText(p.tr, x.key).then(r => { const el = $("#keyv"); if (el) el.textContent = r.text; });
    }
  };
}
const saveAns = debounce(id => Store.save("ans-" + id), 600);
document.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset && t.dataset.ans) { const id = t.dataset.ans; Store.get("ans-" + id)[t.dataset.k] = t.value; saveAns(id); }
});

// ================= study builder =================
const EXT = [
  { short: "NASB", name: "New American Standard Bible (2020)", bg: "NASB", yv: [2692, "NASB2020"], desc: "The Lockman Foundation's 2020 update, word-for-word with more current wording." },
  { short: "NASB 1995", name: "New American Standard Bible 1995", bg: "NASB1995", yv: [100, "NASB1995"], desc: "The 1995 edition, prized for word-for-word precision." },
  { short: "NIV", name: "New International Version", bg: "NIV", yv: [111, "NIV"], desc: "Biblica's widely read translation, balancing accuracy and readability." },
  { short: "ESV", name: "English Standard Version", bg: "ESV", yv: [59, "ESV"], desc: "Crossway's essentially literal translation." }
];
const bgURL = (ref, codes) => "https://www.biblegateway.com/passage/?search=" + encodeURIComponent(ref) + "&version=" + codes.join(";");
const yvURL = (e, b, c, v1, v2) => "https://www.bible.com/bible/" + e.yv[0] + "/" + BOOKS[b][0] + "." + c + (v1 ? "." + v1 + (v2 && v2 !== v1 ? "-" + v2 : "") : "") + "." + e.yv[1];
const BLD = Object.assign({ mode: "p", ref: "", topic: "", lvl: 2, n: 5, notes: "" }, lsGet("bld") || {});
const saveBld = debounce(() => lsSet("bld", BLD), 300);
const GEN = { busy: false, ctl: null, k: 0, req: null, err: "" };
const GEN_GUIDE = {
  1: "Simple level, for new believers and for families reading with children about 5 to 12 years old. Use passages of 5 to 15 verses, often stories. Each session has exactly 3 observe questions, 2 interpret questions and 1 or 2 apply questions in plain words a child could follow, a prayer prompt, and \"kids\": a short, concrete family activity. Do not include words, bg or deeper. About 10 to 15 minutes per session.",
  2: "Growing level, for engaged adults. Use passages of about 10 to 35 verses or a whole chapter. Each session has 3 observe, 2 or 3 interpret and 1 or 2 apply questions, 2 or 3 \"xref\" cross-references and an optional short \"bg\". Do not include words. About 20 minutes per session.",
  3: "Deep level, for committed students. Use passages of about 15 to 40 verses. Each session has 3 observe, 3 interpret and 1 or 2 apply questions that trace the context and flow of thought, 1 to 3 \"words\", a \"bg\" of 2 or 3 sentences, 2 to 4 \"xref\", and \"deeper\" when there is a genuine interpretive question. About 30 to 40 minutes per session.",
  4: "Scholar level, for teachers and advanced students. Use passages of about 10 to 40 verses. Each session has 3 observe, 3 interpret and 1 or 2 apply questions that engage structure, connections between texts and theology, 2 or 3 \"words\" with precise lexical detail, a \"bg\" grounded in accurate ancient context, 3 or 4 \"xref\" spanning both testaments, and \"deeper\" presenting the main scholarly and theological views fairly. About 45 minutes per session."
};
function canonRef(segs) {
  return segs.map(s => {
    const code = BOOKS[s.b][0];
    if (chapterCount(s.b) === 1) return code + " 1:" + (s.v1 === s.v2 ? s.v1 : s.v1 + "-" + s.v2);
    if (s.v1 === 1 && s.v2 === verseCount(s.b, s.c2)) return code + " " + (s.c1 === s.c2 ? s.c1 : s.c1 + "-" + s.c2);
    if (s.c1 === s.c2) return code + " " + s.c1 + ":" + (s.v1 === s.v2 ? s.v1 : s.v1 + "-" + s.v2);
    return code + " " + s.c1 + ":" + s.v1 + "-" + s.c2 + ":" + s.v2;
  }).join("; ");
}
function refSummary(s) { const segs = parseRef(s); return segs ? { label: formatRef(segs), verses: segs.reduce((a, x) => a + segVerses(x), 0), segs } : null; }
function refOkHTML(rs) {
  if (!rs) return BLD.ref.trim() ? `<span style="color:var(--warn)">Type a book or reference, like Ephesians or Mark 1-4.</span>` : "";
  return `<span style="color:var(--ok);display:inline-flex;align-items:center;gap:4px">${ico("check", "xs")}${esc(rs.label)} · ${plural(rs.verses, "verse")}</span>`;
}
const genStatusText = () => GEN.k ? "Writing session " + Math.min(GEN.k, GEN.req.n) + " of " + GEN.req.n + "..." : "Planning the sessions...";
const genPct = () => Math.round(5 + 90 * Math.min(GEN.k, GEN.req.n) / GEN.req.n);
function genStatusUI() { const s = $("#genstat"), b = $("#genbar"); if (s) s.textContent = genStatusText(); if (b) b.style.width = genPct() + "%"; }
function vBuilder() {
  const top = `${backBtn("#studies", "Back to studies")}<h1>New study</h1>`;
  if (!CAP.sample) {
    if (window.claude && !CAP.sampleKnown) return { tab: "studies", top, body: `<div class="card"><span class="skel" style="display:block;width:70%"></span><br><span class="skel" style="display:block"></span></div>` };
    return { tab: "studies", top, body: `<div class="empty">${ico("sparkle")}<p>The study builder uses Claude. Open Lighthouse inside Claude, signed in, to create studies.</p><a class="btn" href="#studies">Back to studies</a></div>` };
  }
  if (GEN.busy) {
    const r = GEN.req;
    return { tab: "studies", top, body: `<div class="card gen">
      <div class="row" style="gap:12px"><span style="color:var(--gilt)">${ico("sparkle", "lg")}</span><div class="grow"><b style="font:600 20px/1.2 var(--serif)">Writing your study</b><div class="small muted">${esc(r.label || r.topic)} · ${LEVELS[r.lvl - 1].name} · ${plural(r.n, "session")}</div></div></div>
      <p class="thinking" id="genstat" style="margin:16px 0 8px">${esc(genStatusText())}</p>
      <div class="bar"><i id="genbar" style="width:${genPct()}%"></i></div>
      <p class="small muted" style="margin:14px 0">This usually takes under two minutes. You can leave this page; the study saves itself when it's ready.</p>
      <button class="btn sec" data-act="gen-stop">${ico("stop", "sm")}Stop</button></div>` };
  }
  const rs = BLD.mode === "p" && BLD.ref.trim() ? refSummary(BLD.ref) : null;
  const body = `<p class="muted" style="margin:2px 2px 14px">Choose a passage or a topic and a level. Claude writes a guided study in the same format as the built-in ones and saves it to My studies.</p>
    ${GEN.err ? `<div class="card" style="border-color:var(--warn);margin-bottom:14px"><p style="margin:0;color:var(--warn);font-weight:600" role="alert">${esc(GEN.err)}</p></div>` : ""}
    <div class="field"><span class="lab">Study a</span><div class="seg" role="group" aria-label="Study a"><button data-act="bld-mode" data-m="p" aria-pressed="${BLD.mode === "p"}">Passage or book</button><button data-act="bld-mode" data-m="t" aria-pressed="${BLD.mode === "t"}">Topic or question</button></div></div>
    <div class="field" id="bld-p"${BLD.mode === "p" ? "" : " hidden"}><label for="bref">Passage</label><input type="text" id="bref" value="${esc(BLD.ref)}" placeholder="Ephesians, Mark 1-4 or Psalm 23" autocomplete="off"><div class="tiny" id="brefok" style="margin-top:6px;min-height:18px">${refOkHTML(rs)}</div></div>
    <div class="field" id="bld-t"${BLD.mode === "t" ? "" : " hidden"}><label for="btopic">Topic or question</label><textarea id="btopic" rows="2" placeholder="Forgiveness, courage, what the Bible says about work">${esc(BLD.topic)}</textarea></div>
    <div class="field"><span class="lab">Level</span>${LEVELS.map(l => `<button class="opt lv${l.n}" data-act="bld-lvl" data-n="${l.n}" aria-pressed="${BLD.lvl === l.n}">${lvArt(l.n, "sm")}<span><b>${l.name}</b><span class="tiny">${esc(l.who)} · ${esc(l.time)} per session</span></span></button>`).join("")}</div>
    <div class="field"><span class="lab">Number of sessions</span><div class="seg" role="group" aria-label="Number of sessions">${[3, 4, 5, 6, 8].map(n => `<button data-act="bld-n" data-n="${n}" aria-pressed="${BLD.n === n}">${n}</button>`).join("")}</div></div>
    <div class="field"><label for="bnotes">Anything Claude should know? <span class="faint" style="font-weight:500">Optional</span></label><textarea id="bnotes" rows="2" placeholder="For a family with young kids, a men's group, focus on prayer...">${esc(BLD.notes)}</textarea></div>
    <button class="btn gilt block" data-act="bld-go">${ico("sparkle", "sm")}Create study</button>
    <p class="tiny faint" style="text-align:center;margin:10px 8px 0">Usually takes 30 seconds to 2 minutes and uses your Claude usage. Review what Claude writes against Scripture.</p>`;
  return {
    tab: "studies", top, body,
    mount() {
      const r = $("#bref"), t = $("#btopic"), n = $("#bnotes");
      r.addEventListener("input", () => { BLD.ref = r.value; saveBld(); $("#brefok").innerHTML = refOkHTML(BLD.ref.trim() ? refSummary(BLD.ref) : null); });
      t.addEventListener("input", () => { BLD.topic = t.value; saveBld(); });
      n.addEventListener("input", () => { BLD.notes = n.value; saveBld(); });
    }
  };
}
function buildPrompt(req) {
  const subject = req.mode === "p"
    ? `the passage ${req.label} (${req.ref}). Cover all of it in order across the sessions, dividing it at natural breaks. If it is short, zoom in on smaller units.`
    : `this topic: "${req.topic}". Choose the clearest and most important passages for it from across Scripture, and order them so the study builds.`;
  return `You are writing an original guided Bible study for a Bible reading app. The app shows each session's passage from the Berean Standard Bible beside your questions, so do not quote Bible text; refer to verse numbers instead (a phrase of a few words is fine).

Write a study of ${subject}
Number of sessions: exactly ${req.n}.
${GEN_GUIDE[req.lvl]}
${req.notes ? "Notes from the reader: " + req.notes + "\n" : ""}
Content rules:
- Original, clear, warm writing. Never use em dashes or en dashes; use commas, colons or parentheses.
- Accuracy first: include only historical, cultural and original-language facts you are confident are correct. Leave out anything uncertain rather than guess.
- Be fair to the range of Christian traditions. Where Christians genuinely disagree, describe the main views evenhandedly instead of taking a side.
- Observe questions are answerable from the passage itself. Interpret questions ask what it means in context. Apply questions are personal and concrete.
- "ctx" is 2 or 3 sentences of setting to read before the passage.
- "key" is one memory verse (or two consecutive verses) from the session passage.
- "words": "w" is the transliteration, "o" the word in Greek or Hebrew script (Hebrew vowel points only if you are sure of them), "l" is "Greek", "Hebrew" or "Aramaic", and "m" gives its meaning and significance in 1 or 2 sentences.
- References must be real passages with standard English verse numbering, written with these book codes, like "JHN 3:16-21", "PSA 23" or "GEN 1:1-2:3". Join separate ranges in one session with "; ". Codes: ${BOOKS.map(b => b[0] + " " + b[1]).join(", ")}.

Reply with only a JSON object of this shape:
{"title": "under 60 characters", "summary": "one sentence", "intro": "2 or 3 sentences on how to approach this study", "topics": ["1 to 3 of: ${TOPICS.join(", ")}"], "minutes": 20, "sessions": [{"t": "session title", "ref": "MRK 4:35-41", "ctx": "...", "obs": ["..."], "int": ["..."], "app": ["..."], "key": "MRK 4:39", "pray": "a one-sentence prayer prompt", "kids": "...", "xref": ["PSA 107:23-30"], "words": [{"w": "...", "o": "...", "l": "Greek", "m": "..."}], "bg": "...", "deeper": "..."}]}
Leave out optional fields that this level does not use.`;
}
function normalizeStudy(raw, req) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.sessions)) throw { code: "shape" };
  const clean = (v, max) => typeof v === "string" ? v.replace(/\s*\u2014\s*/g, ", ").replace(/\u2013/g, "-").replace(/\s+/g, " ").trim().slice(0, max) : "";
  const list = (a, max, len) => Array.isArray(a) ? a.map(x => clean(x, len)).filter(Boolean).slice(0, max) : [];
  const refOf = r => { const segs = typeof r === "string" ? parseRef(r.replace(/\u2013/g, "-")) : null; return segs ? canonRef(segs) : null; };
  const sessions = [];
  for (const x of raw.sessions.slice(0, 10)) {
    if (!x || typeof x !== "object") continue;
    const ref = refOf(x.ref); if (!ref) continue;
    const f = parseRef(ref)[0];
    const s = { t: clean(x.t, 90) || formatRef(ref), ref, ctx: clean(x.ctx, 700) || "Read the passage slowly, then work through the questions below.",
      obs: list(x.obs, 5, 320), int: list(x.int, 5, 320), app: list(x.app, 4, 320),
      key: refOf(x.key) || canonRef([{ b: f.b, c1: f.c1, v1: f.v1, c2: f.c1, v2: f.v1 }]),
      pray: clean(x.pray, 320) || "Ask God to help you understand this passage and live it out." };
    if (!s.obs.length && !s.int.length && !s.app.length) continue;
    const kids = clean(x.kids, 420); if (kids) s.kids = kids;
    const xref = Array.isArray(x.xref) ? x.xref.map(refOf).filter(Boolean).slice(0, 5) : []; if (xref.length) s.xref = xref;
    if (req.lvl >= 3 && Array.isArray(x.words)) {
      const w = x.words.filter(y => y && typeof y === "object").map(y => ({ w: clean(y.w, 60), o: clean(y.o, 60), l: ["Hebrew", "Greek", "Aramaic"].includes(y.l) ? y.l : "Greek", m: clean(y.m, 420) })).filter(y => y.w && y.m).slice(0, 4);
      if (w.length) s.words = w;
    }
    const bg = clean(x.bg, 900); if (bg) s.bg = bg;
    const deeper = clean(x.deeper, 1200); if (deeper && req.lvl >= 2) s.deeper = deeper;
    sessions.push(s);
  }
  if (!sessions.length) throw { code: "shape" };
  const topics = Array.isArray(raw.topics) ? raw.topics.filter(t => TOPICS.includes(t)).slice(0, 3) : [];
  return {
    id: "my-" + rid(), level: req.lvl, mine: true, created: Date.now(), req,
    title: clean(raw.title, 70) || req.label || req.topic, summary: clean(raw.summary, 240), intro: clean(raw.intro, 600),
    topics: topics.length ? topics : ["Faith"], minutes: Math.min(90, Math.max(5, Math.round(+raw.minutes || [12, 20, 35, 45][req.lvl - 1]))), sessions
  };
}
async function askJSON(prompt, opts) {
  if (typeof CAP.sample.json === "function") return CAP.sample.json(prompt, opts);
  const r = await CAP.sample(prompt, opts);
  const t = r.text.replace(/^[\s\S]*?```(?:json)?\s*/i, m => m.includes("```") ? "" : m).replace(/```[\s\S]*$/, "");
  const a = t.indexOf("{"), z = t.lastIndexOf("}");
  try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { throw { code: "invalid_json" }; }
}
async function generateStudy() {
  if (GEN.busy || !CAP.sample) return;
  const req = { mode: BLD.mode, lvl: BLD.lvl, n: BLD.n, notes: BLD.notes.trim().slice(0, 500) };
  if (req.mode === "p") {
    const rs = refSummary(BLD.ref);
    if (!rs) { GEN.err = "Type a passage or book first, like Ephesians or Mark 1-4."; paintCurrent(true); return; }
    req.ref = canonRef(rs.segs); req.label = rs.label;
  } else {
    const t = BLD.topic.trim();
    if (t.length < 3) { GEN.err = "Type a topic or question first."; paintCurrent(true); return; }
    req.topic = t.slice(0, 200);
  }
  Object.assign(GEN, { busy: true, k: 0, req, err: "", ctl: new AbortController() });
  paintCurrent(true);
  let study = null, err = null;
  try {
    const raw = await askJSON(buildPrompt(req), { signal: GEN.ctl.signal, cache: false, modelTier: req.lvl >= 3 ? "complex" : "default",
      onText: ({ text }) => { const k = (text.match(/"ref"\s*:/g) || []).length; if (k !== GEN.k) { GEN.k = k; genStatusUI(); } } });
    study = normalizeStudy(raw, req);
  } catch (e) { err = e || {}; }
  GEN.busy = false; GEN.ctl = null;
  if (study) {
    const k = "cs-" + study.id; Store.docs[k] = study; Store.save(k);
    if (curHash === "studies-new") go("#study-" + study.id); else if (curHash === "studies") paintCurrent(true);
    toast("Saved to My studies");
    return;
  }
  const code = err.code;
  if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) { CAP.sample = null; root.classList.remove("can-ask"); }
  GEN.err = code === "cancelled" ? "" : code === "rate_limited" ? "Claude is busy right now, or you've reached a usage limit. Try again in a little while."
    : code === "invalid_json" || code === "shape" ? "Claude's reply didn't come back in a usable form. Try again."
    : code === "refused" ? "Claude couldn't write that study. Try different wording or another topic."
    : code === "session_expired" ? "Please sign in to Claude again, then try once more."
    : CAP.sample ? "Something interrupted the request. Try again." : "Claude isn't available here.";
  if (curHash === "studies-new" || curHash === "studies") paintCurrent(true);
  else if (code !== "cancelled") toast("Couldn't create the study");
}

// ================= views: plans =================
function vPlans() {
  const pr = Store.get("prog");
  const active = PLANS.filter(p => pr.pl[p.id] && !pr.pl[p.id].fin);
  const pcard = p => {
    const st = pr.pl[p.id], days = planDays(p);
    const verses = days.reduce((a, d) => a + dayChs(d).reduce((x, [b, c]) => x + verseCount(b, c), 0), 0);
    const mins = Math.max(2, Math.round(verses / p.days / 9));
    let status = "";
    if (st && !st.fin) {
      const ti = todayIdx(st, p), behind = days.slice(0, ti).filter((d, i) => !st.done.includes(i)).length;
      status = `<div class="bar" style="margin-top:12px"><i style="width:${Math.round(st.done.length / p.days * 100)}%"></i></div>
        <div class="row" style="margin-top:8px"><span class="small grow">Day ${ti + 1} of ${p.days} · ${st.done.length} done${behind ? ` · <span style="color:var(--warn)">${behind} behind</span>` : ""}</span></div>
        <div class="row" style="margin-top:10px;gap:8px"><button class="btn" data-act="plan-day" data-id="${p.id}" data-d="${ti}">${st.done.includes(ti) ? "Read ahead" : "Today: " + esc(dayLabel(days[ti]))}</button></div>`;
    }
    return `<div class="card pcard"><a href="#plan-${p.id}" style="color:inherit;text-decoration:none;display:block"><div class="row"><h3 class="h-lg grow" style="margin:0">${esc(p.title)}</h3>${ico("right", "sm")}</div>
      <p class="small muted" style="margin:6px 0 0">${esc(p.blurb)}</p>
      <div class="meta"><span class="tag gold">${esc(p.tag)}</span><span>${plural(p.days, "day")}</span><span>About ${mins} min a day</span>${st && st.fin ? '<span class="tag">Completed</span>' : ""}</div></a>${status}</div>`;
  };
  const rest = PLANS.filter(p => !active.includes(p));
  return {
    tab: "plans", restore: true, top: `<h1>Reading Plans</h1>`,
    body: `${active.length ? `<div class="h-sec" style="margin-top:4px">Your plans</div><div class="list">${active.map(pcard).join("")}</div>` : `<p class="muted" style="margin:2px 2px 12px">Plans break the Bible into daily portions and track your progress. Start with Foundations if you're new, or take on the whole Bible this year.</p>`}
      <div class="h-sec">${active.length ? "More plans" : "Choose a plan"}</div><div class="list">${rest.map(pcard).join("")}</div>`
  };
}
function vPlan(id) {
  const p = planById(id);
  if (!p) return { tab: "plans", top: `${backBtn("#plans")}<h1>Plan</h1>`, body: `<div class="empty"><p>Plan not found.</p></div>` };
  const st = Store.get("prog").pl[id], days = planDays(p);
  const ti = st ? todayIdx(st, p) : -1;
  const rows = days.map((d, i) => {
    const on = st && st.done.includes(i);
    const date = st ? new Date(parseDay(addDays(st.start, i))).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : "";
    return `<div class="day${i === ti ? " today" : ""}" id="day${i}">
      ${st ? `<button class="ck${on ? " on" : ""}" data-act="day-toggle" data-id="${id}" data-d="${i}" aria-pressed="${!!on}" aria-label="Day ${i + 1} ${on ? "complete" : "not complete"}">${ico("check", "sm")}</button>` : `<span class="ck" style="border-style:dashed;color:var(--ink3);font-size:13px;font-weight:700">${i + 1}</span>`}
      <span class="dl"><b>Day ${i + 1}${date ? ` <span class="faint small" style="font-weight:600">· ${esc(date)}</span>` : ""}</b><span>${esc(dayLabel(d))} · ${dayMins(d)} min</span></span>
      <button class="btn sec" data-act="plan-day" data-id="${id}" data-d="${i}" aria-label="Read day ${i + 1}">Read</button></div>`;
  }).join("");
  const behind = st ? days.slice(0, ti).filter((d, i) => !st.done.includes(i)).length : 0;
  return {
    tab: "plans", top: `${backBtn("#plans", "Back to plans")}<h1>${esc(p.title)}</h1>`,
    body: `<p style="font-size:17px;margin:4px 2px 12px">${esc(p.blurb)}</p>
      ${st ? `<div class="card"><div class="row"><b class="grow">${st.fin ? "Completed " + esc(fmtDate(parseDay(st.fin))) : "Day " + (ti + 1) + " of " + p.days}</b><span class="small muted">${st.done.length} of ${p.days} days</span></div>
        <div class="bar" style="margin:10px 0"><i style="width:${Math.round(st.done.length / p.days * 100)}%"></i></div>
        <div class="small muted">${behind ? `${plural(behind, "day")} to catch up. No pressure: read at your own pace.` : "You're on track."} Started ${esc(fmtDate(parseDay(st.start)))}.</div>
        <div class="row wrap" style="gap:8px;margin-top:12px"><button class="btn ghost" data-act="plan-restart" data-id="${id}">${ico("refresh", "sm")}Restart</button><button class="btn ghost" data-act="plan-stop" data-id="${id}">${ico("x", "sm")}Stop plan</button></div></div>`
      : `<button class="btn block" data-act="plan-start" data-id="${id}">${ico("calendar", "sm")}Start this plan today</button>`}
      <div class="h-sec">${plural(p.days, "day")}</div>
      <div class="card" style="padding:4px 10px">${rows}</div>`,
    mount() { if (ti > 2) { const el = $("#day" + ti); if (el) el.scrollIntoView({ block: "center" }); } }
  };
}

// ================= views: me =================
function vMe() {
  const pr = Store.get("prog"), marks = Store.get("marks"), notes = Store.get("notes").n, j = Store.get("journal"), m = Store.get("memory");
  const sess = Object.values(pr.st).reduce((a, s) => a + s.done.length, 0);
  const due = m.items.filter(x => x.due <= dayKey()).length;
  const row = (href, ic, label, ct) => `<a href="${href}">${ico(ic)}<span>${label}</span><span class="ct">${ct}${ico("right", "sm")}</span></a>`;
  return {
    tab: "me", restore: true, top: `<h1>My Bible</h1>`,
    body: `<div class="card"><div class="stats">
        <div><b>${streak()}</b><span>Day streak</span></div><div><b>${Object.keys(pr.rd).length}</b><span>Chapters read</span></div>
        <div><b>${sess}</b><span>Sessions done</span></div><div><b>${pr.days.length}</b><span>Days active</span></div></div></div>
      <div class="h-sec">Library</div>
      <nav class="menu">
        ${row("#me-highlights", "marker", "Highlights", Object.keys(marks.hl).length)}
        ${row("#me-bookmarks", "bookmark", "Bookmarks", Object.keys(marks.bm).length)}
        ${row("#me-notes", "note", "Notes", Object.keys(notes).length)}
        ${row("#me-answers", "layers", "Study answers", plural(Object.keys(Store.docs).filter(k => k.indexOf("ans-") === 0 && Object.values(Store.docs[k]).some(v => v && v.trim())).length, "study", "studies"))}
      </nav>
      <div class="h-sec">Practice</div>
      <nav class="menu">
        ${row("#me-journal", "lantern", "Prayer journal", j.items.filter(x => !x.ans).length + " active")}
        ${row("#me-memory", "anchor", "Memory verses", due ? due + " due" : m.items.length)}
      </nav>
      <div class="h-sec">App</div>
      <nav class="menu">
        ${row("#me-prefs", "sliders", "Reading preferences", Store.get("prefs").tr)}
        ${row("#me-about", "info", "About and translations", "")}
      </nav>
      <p class="sync" id="sync" style="margin:16px 4px">${syncHTML()}</p>`
  };
}
function vMeSub(kind) {
  const top = t => `${backBtn("#me", "Back")}<h1>${t}</h1>`;
  const p = Store.get("prefs");
  if (kind === "highlights" || kind === "bookmarks") {
    const marks = Store.get("marks"), isH = kind === "highlights";
    let keys = Object.keys(isH ? marks.hl : marks.bm);
    if (isH && UI.hlc) keys = keys.filter(k => marks.hl[k] === UI.hlc);
    keys.sort((a, b) => { if (!isH) return marks.bm[b] - marks.bm[a]; const x = a.split("_").map(Number), y = b.split("_").map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
    const items = keys.slice(0, 300).map(k => { const [b, c, v] = k.split("_").map(Number); return `<div class="card item"><div class="rf">${isH ? `<span class="dot c${marks.hl[k]}"></span>` : ico("bookmark", "sm")}<a class="grow" href="${readHash(b, c, v)}">${esc(bookName(b, c))} ${c}:${v}</a><button class="ibtn" data-act="${isH ? "hl-del" : "bm-del"}" data-k="${k}" aria-label="Remove">${ico("trash", "sm")}</button></div><p class="tx" data-fill="${k}"><span class="skel" style="display:block"></span></p></div>`; }).join("");
    return {
      tab: "me", top: top(isH ? "Highlights" : "Bookmarks"),
      body: `${isH ? `<div class="chips" role="group" aria-label="Filter by color"><button class="chip" data-act="hlc" data-c="0" aria-pressed="${!UI.hlc}">All colors</button>${[1, 2, 3, 4, 5].map(n => `<button class="chip" data-act="hlc" data-c="${n}" aria-pressed="${UI.hlc === n}"><span class="dot c${n}"></span>${HL[n]}</button>`).join("")}</div>` : ""}
        ${items ? `<div class="list" style="margin-top:8px">${items}</div>` : `<div class="empty">${ico(isH ? "marker" : "bookmark")}<p>${isH ? "Tap any verse while reading, then pick a color to highlight it." : "Tap a verse while reading and choose Bookmark to save your place."}</p><a class="btn" href="#bible">Open the Bible</a></div>`}`,
      mount: fillTexts
    };
  }
  if (kind === "notes") {
    return {
      tab: "me", top: top("Notes"),
      body: `<div class="search">${ico("search")}<input type="search" id="nq" placeholder="Search your notes" value="${esc(UI.nq)}" aria-label="Search notes"></div><div id="nlist">${notesListHTML()}</div>`,
      mount() { fillTexts(); const i = $("#nq"); i.addEventListener("input", debounce(() => { UI.nq = i.value; saveUI(); $("#nlist").innerHTML = notesListHTML(); fillTexts(); }, 250)); }
    };
  }
  if (kind === "answers") {
    const ids = Object.keys(Store.docs).filter(k => k.indexOf("ans-") === 0).map(k => k.slice(4)).filter(id => studyById(id) && Object.values(Store.docs["ans-" + id]).some(v => v && v.trim()));
    return {
      tab: "me", top: top("Study answers"),
      body: ids.length ? ids.map(id => { const s = studyById(id), a = Store.docs["ans-" + id]; return `<div class="card"><a href="#study-${esc(id)}" class="h-lg" style="display:block;color:inherit;text-decoration:none">${esc(s.title)}</a>${s.sessions.map((x, i) => { const qa = []; [["o", x.obs], ["i", x.int], ["a", x.app]].forEach(([k, arr]) => arr.forEach((q, j) => { const v = a[i + "_" + k + j]; if (v && v.trim()) qa.push(`<p class="small muted" style="margin:10px 0 2px">${esc(q)}</p><p style="margin:0;white-space:pre-wrap">${esc(v)}</p>`); })); return qa.length ? `<div class="divider"></div><a class="link" href="#study-${esc(id)}-s${i + 1}">Session ${i + 1}: ${esc(x.t)}</a>${qa.join("")}` : ""; }).join("")}</div>`; }).join("")
        : `<div class="empty">${ico("layers")}<p>Your written answers from guided studies will collect here.</p><a class="btn" href="#studies">Browse studies</a></div>`
    };
  }
  if (kind === "journal") {
    const j = Store.get("journal"), tab = UI.jtab;
    const items = j.items.filter(x => tab === "a" ? !x.ans : x.ans).sort((a, b) => (tab === "a" ? b.ts - a.ts : b.ans - a.ans));
    return {
      tab: "me", top: top("Prayer journal"),
      body: `<div class="card"><label class="field" style="display:block;margin:0"><span class="lab" style="display:block;font-weight:700;margin-bottom:8px">New prayer request</span><textarea id="pj" rows="2" placeholder="Who or what are you praying for?"></textarea></label><div class="row" style="margin-top:10px;justify-content:flex-end"><button class="btn" data-act="pj-add">${ico("plus", "sm")}Add</button></div></div>
        <div class="seg" style="margin:16px 0 10px" role="group" aria-label="Show"><button data-act="jtab" data-t="a" aria-pressed="${tab === "a"}">Praying (${j.items.filter(x => !x.ans).length})</button><button data-act="jtab" data-t="d" aria-pressed="${tab === "d"}">Answered (${j.items.filter(x => x.ans).length})</button></div>
        ${items.length ? `<div class="list">${items.map(x => `<div class="card pray"><div class="tx">${esc(x.t)}<div class="tiny faint" style="margin-top:6px">Added ${esc(fmtDate(x.ts))}${x.ans ? " · Answered " + esc(fmtDate(x.ans)) : ""}</div></div>
            <div class="row" style="gap:2px">${x.ans ? `<button class="ibtn" data-act="pj-undo" data-id="${x.id}" aria-label="Move back to praying">${ico("refresh", "sm")}</button>` : `<button class="ibtn" data-act="pj-ans" data-id="${x.id}" aria-label="Mark answered" title="Mark answered">${ico("check")}</button>`}<button class="ibtn" data-act="pj-del" data-id="${x.id}" aria-label="Delete">${ico("trash", "sm")}</button></div></div>`).join("")}</div>`
          : `<div class="empty">${ico("lantern")}<p>${tab === "a" ? "Write down what you're praying for. When God answers, mark it so you can remember his faithfulness." : "Answered prayers will appear here."}</p></div>`}`
    };
  }
  if (kind === "memory") {
    const m = Store.get("memory"), today = dayKey();
    if (MEM) return vReview();
    const due = m.items.filter(x => x.due <= today);
    const items = m.items.slice().sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
    return {
      tab: "me", top: top("Memory verses"),
      body: `<div class="card row" style="gap:14px"><span class="grow"><b style="font:600 20px/1.2 var(--serif)">${due.length ? plural(due.length, "verse") + " to review" : "All caught up"}</b><br><span class="small muted">Short daily reviews, spaced out as you learn each verse.</span></span>${due.length ? `<button class="btn" data-act="mem-review">Review</button>` : ""}</div>
        <div class="row" style="gap:8px;margin:14px 0"><input type="text" id="memref" placeholder="Add a verse, like Psalm 46:10" aria-label="Verse reference to memorize"><button class="btn" data-act="mem-add">${ico("plus", "sm")}Add</button></div>
        ${items.length ? `<div class="list">${items.map(x => `<div class="card item"><div class="rf"><span class="grow">${esc(formatRef(x.r))}</span><span class="tag${x.due <= today ? " gold" : ""}">${x.due <= today ? "Due" : "Next " + esc(fmtDate(parseDay(x.due)))}</span><button class="ibtn" data-act="mem-del" data-r="${esc(x.r)}" aria-label="Remove">${ico("trash", "sm")}</button></div><p class="tx" data-fillref="${esc(x.r)}"></p><div class="tiny faint">Box ${x.box + 1} of 6</div></div>`).join("")}</div>`
          : `<div class="empty">${ico("anchor")}<p>Add verses from the reader, from a study's memory verse or by typing a reference above.</p></div>`}`,
      mount: fillTexts
    };
  }
  if (kind === "prefs") {
    return {
      tab: "me", top: top("Reading preferences"),
      body: `<div class="field"><span class="lab">Translation</span>${Object.keys(TRS).map(k => `<button class="opt" data-act="set-tr" data-tr="${k}" aria-pressed="${p.tr === k}"><b style="min-width:42px">${k}</b><span><b>${TRS[k].name}</b><span class="tiny">${TRS[k].desc}</span></span></button>`).join("")}
        <p class="tiny muted" style="margin:8px 2px 0">The NASB, NIV and ESV open in YouVersion or on Bible Gateway from the translation picker in the reader.</p></div>
        ${textSetHTML(p)}
        <div class="field ask-only"><span class="lab">Default depth for Ask Claude</span><div class="seg" role="group">${LEVELS.map(l => `<button data-act="set-asklv" data-n="${l.n}" aria-pressed="${p.askLv === l.n}">${l.name}</button>`).join("")}</div></div>
        <div class="field"><span class="lab">Your data</span><p class="sync" id="sync">${syncHTML()}</p>
          <div class="row wrap" style="gap:8px"><button class="btn sec" data-act="export">${ico("download", "sm")}Export notes and journal</button><button class="btn ghost" data-act="reset-all" style="color:#b3263a">${ico("trash", "sm")}Erase everything</button></div></div>`,
      mount: bindTextSet
    };
  }
  return {
    tab: "me", top: top("About"), mount: fillTexts,
    body: `<div class="card"><div class="row" style="gap:14px;align-items:flex-start"><span class="badge-mark">${MARK}</span><div><b class="disp" style="font-size:24px;font-weight:600">Lighthouse</b><p class="small" style="margin:6px 0 4px;font-family:var(--serif)" data-fillref="JHN 8:12"></p><div class="tiny faint">John 8:12</div></div></div><p style="margin:14px 0 0">Jesus is the light in the dark. Whoever you are and whatever you've done, you can come to him and be safe. Lighthouse is a quiet place to read his word, study it at your own depth and grow, for friends and family.</p></div>
      <div class="h-sec">Translations</div><div class="card">${Object.keys(TRS).map(k => `<p style="margin:0 0 10px"><b>${k}: ${TRS[k].name}.</b> ${TRS[k].desc}</p>`).join("")}<p style="margin:0 0 10px"><b>NASB, NASB 1995, NIV and ESV</b> are copyrighted, so Lighthouse opens them in YouVersion or on Bible Gateway. Bringing them inside the app needs a license or API access from their publishers.</p><p class="small muted" style="margin:0">Text sources: the Berean Standard Bible and King James Version from the open scrollmapper Bible databases; the World English Bible from eBible.org's public-domain text.</p></div>
      <div class="h-sec">How the study levels work</div><div class="card">${LEVELS.map(l => `<p style="margin:0 0 10px" class="lv${l.n}"><span class="lvtag">${meter(l.n)}${l.name}</span><br>${esc(l.desc)} <span class="muted">${esc(l.who)}; ${esc(l.time)}.</span></p>`).join("")}</div>
      <div class="h-sec">Privacy</div><div class="card"><p style="margin:0">Your highlights, notes, journal and progress are private to you. When you're signed in to Claude they sync to your account; otherwise they stay in this browser. Ask Claude answers are generated by AI and can be wrong, so test them against Scripture and trusted teachers.</p></div>`
  };
}
function notesListHTML() {
  const notes = Store.get("notes").n, q = UI.nq.trim().toLowerCase();
  const keys = Object.keys(notes).filter(k => !q || notes[k].t.toLowerCase().includes(q) || (notes[k].r || "").toLowerCase().includes(q)).sort((a, b) => notes[b].ts - notes[a].ts);
  if (!keys.length) return `<div class="empty">${ico("note")}<p>${q ? "No notes match your search." : "Tap any verse while reading and choose Note to write your thoughts."}</p></div>`;
  return `<div class="list" style="margin-top:10px">${keys.map(k => { const [b, c, v] = k.split("_").map(Number), nt = notes[k]; return `<div class="card item"><div class="rf"><a class="grow" href="${readHash(b, c, v)}">${esc(nt.r || bookName(b, c) + " " + c + ":" + v)}</a><span class="faint tiny">${esc(fmtDate(nt.ts))}</span><button class="ibtn" data-act="note-open" data-k="${k}" aria-label="Edit note">${ico("note", "sm")}</button></div><p class="tx faint" data-fill="${k}"></p><p class="nt">${esc(nt.t)}</p></div>`; }).join("")}</div>`;
}
function vReview() {
  const it = MEM.q[MEM.i];
  if (!it) {
    const n = MEM.q.length; MEM = null;
    return { tab: "me", top: `${backBtn("#me-memory")}<h1>Review</h1>`, body: `<div class="card fcard"><span style="color:var(--gilt)">${ico("check", "lg")}</span><div class="ref">Review complete</div><p class="muted">${plural(n, "verse")} reviewed. Come back tomorrow for the next ones.</p><a class="btn" href="#me-memory">Done</a></div>` };
  }
  return {
    tab: "me", top: `<button class="tb" data-act="mem-quit" aria-label="End review">${ico("x")}</button><h1>Review ${MEM.i + 1} of ${MEM.q.length}</h1>`,
    body: `<div class="card fcard"><div class="ref">${esc(formatRef(it.r))}</div>
      ${MEM.show ? `<div class="txt" data-fillref="${esc(it.r)}"></div>` : MEM.hint ? `<div class="hint" data-hintref="${esc(it.r)}"></div>` : `<p class="muted">Say the verse from memory, then check yourself.</p>`}
      ${MEM.show ? "" : `<div class="row wrap" style="gap:8px;justify-content:center">${MEM.hint ? "" : `<button class="btn sec" data-act="mem-hint">First letters hint</button>`}<button class="btn" data-act="mem-show">Show verse</button></div>`}</div>
      ${MEM.show ? `<div class="row" style="gap:10px;margin-top:14px"><button class="btn sec grow" data-act="mem-grade" data-ok="0">Still learning</button><button class="btn gilt grow" data-act="mem-grade" data-ok="1">${ico("check", "sm")}I knew it</button></div>` : ""}`,
    mount: fillTexts
  };
}
async function fillTexts() {
  const tr = Store.get("prefs").tr;
  for (const el of $$("[data-fill]")) {
    const [b, c, v] = el.dataset.fill.split("_").map(Number);
    loadBook(tr, b).then(bk => { const t = bk[c] && bk[c].v[v - 1]; el.textContent = t ? t.replace(/\n/g, " ") : ""; }).catch(() => { el.textContent = ""; });
  }
  for (const el of $$("[data-fillref]")) refText(tr, el.dataset.fillref).then(r => { el.textContent = r.text; }).catch(() => {});
  for (const el of $$("[data-hintref]")) refText(tr, el.dataset.hintref).then(r => { el.textContent = r.text.split(/\s+/).map(w => { const m = w.match(/^([^A-Za-z0-9]*)([A-Za-z0-9])[\w’'-]*(.*)$/); return m ? m[1] + m[2] + m[3].replace(/[A-Za-z]/g, "") : w; }).join(" "); });
}

// ================= views: search =================
function vSearch() {
  return {
    tab: "bible", top: `${backBtn("#bible", "Back to Bible")}<h1>Search</h1>`,
    body: `<div class="search">${ico("search")}<input type="search" id="q" placeholder="Words, a phrase in quotes, or a reference" value="${esc(SR.q)}" autocomplete="off" enterkeyhint="search" aria-label="Search the Bible"></div>
      <div class="seg" style="margin:10px 0" role="group" aria-label="Testament"><button data-act="sr-t" data-t="0" aria-pressed="${SR.t === 0}">Whole Bible</button><button data-act="sr-t" data-t="1" aria-pressed="${SR.t === 1}">Old Testament</button><button data-act="sr-t" data-t="2" aria-pressed="${SR.t === 2}">New Testament</button></div>
      <div id="sres"></div>`,
    mount() {
      const i = $("#q");
      i.addEventListener("input", debounce(() => { SR.q = i.value; SR.n = 80; runSearch(); }, 350));
      if (!SR.q) setTimeout(() => i.focus(), 50);
      runSearch();
    }
  };
}
let searchTok = 0;
async function runSearch() {
  const out = $("#sres"); if (!out) return;
  const q = SR.q.trim(), tok = ++searchTok, tr = Store.get("prefs").tr;
  if (!q) {
    out.innerHTML = `<div class="card"><p class="muted" style="margin:0 0 8px">Try one of these:</p><div class="xrefs">${["John 3:16", "Psalm 23", "\"love one another\"", "faith hope love", "Romans 8"].map(s => `<button class="chip" data-act="sr-try" data-q="${esc(s)}">${esc(s)}</button>`).join("")}</div></div>`;
    return;
  }
  let html = "";
  const ref = /\d/.test(q) ? parseRef(q) : null;
  if (ref) { const s0 = ref[0]; html += `<a class="card mini" href="${readHash(s0.b, s0.c1, s0.v1 > 1 || s0.v2 < verseCount(s0.b, s0.c1) ? s0.v1 : 0)}" style="margin-bottom:12px"><span class="ic">${ico("book")}</span><span class="grow"><span class="t1">Go to ${esc(formatRef(ref))}</span><br><span class="t2">Open in the reader</span></span>${ico("right", "sm")}</a>`; }
  const phrase = q.match(/^"(.+)"$/);
  const words = phrase ? [phrase[1].toLowerCase()] : q.toLowerCase().split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}'’-]/gu, "")).filter(w => w.length > 1);
  if (!words.length || (ref && !phrase && /^[\d\s:.-]*$/.test(q.replace(/^[1-3]?\s*[a-z. ]+/i, "")))) { out.innerHTML = html; return; }
  const lo = SR.t === 2 ? 39 : 0, hi = SR.t === 1 ? 39 : 66;
  let loaded = 0; const need = [];
  for (let b = lo; b < hi; b++) if (!bookNow(tr, b)) need.push(b);
  if (need.length) {
    out.innerHTML = html + `<p class="muted" id="sprog">Loading Bible text: 0 of ${need.length} books</p>`;
    const queue = need.slice();
    await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) { const b = queue.shift(); try { await loadBook(tr, b); } catch (e) {} loaded++; const el = $("#sprog"); if (el && tok === searchTok) el.textContent = `Loading Bible text: ${loaded} of ${need.length} books`; } }));
    if (tok !== searchTok) return;
  }
  const reEsc = w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tests = words.map(w => new RegExp("(^|[^\\p{L}\\p{N}])" + reEsc(w), "iu"));
  const res = [];
  for (let b = lo; b < hi; b++) {
    const bk = bookNow(tr, b); if (!bk) continue;
    for (const c in bk) { const ch = bk[c]; ch.v.forEach((t, i) => { if (t && tests.every(rx => rx.test(t))) res.push([b, +c, i + 1, t]); }); }
  }
  const rx = new RegExp("(^|[^\\p{L}\\p{N}#&])((?:" + words.map(w => reEsc(esc(w))).join("|") + ")[\\p{L}\\p{N}’]*)", "giu");
  html += `<p class="small muted" style="margin:4px 2px 6px">${res.length ? plural(res.length, "verse") + " in the " + tr : "No verses found in the " + tr + "."}</p>`;
  html += `<div class="card" style="padding:2px 12px">${res.slice(0, SR.n).map(([b, c, v, t]) => `<a class="res" href="${readHash(b, c, v)}" style="color:inherit;text-decoration:none"><b>${esc(bookName(b, c))} ${c}:${v}</b><p>${esc(t.replace(/\n/g, " ")).replace(rx, "$1<mark>$2</mark>")}</p></a>`).join("")}</div>`;
  if (res.length > SR.n) html += `<p style="text-align:center"><button class="btn sec" data-act="sr-more">Show more</button></p>`;
  out.innerHTML = res.length ? html : html.replace(/<div class="card" style="padding:2px 12px"><\/div>/, "");
}

// ================= sheets =================
const Sheet = { onClose: null, resolve: null, last: null };
function openSheet({ title, body, foot, onClose, cls }) {
  if ($("#layer").firstChild) closeSheet(true);
  Sheet.last = document.activeElement; Sheet.onClose = onClose || null;
  $("#layer").innerHTML = `<div class="backdrop" data-act="sheet-bg"><div class="sheet ${cls || ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sh-h"><h2>${esc(title)}</h2><button class="ibtn" data-act="sheet-close" aria-label="Close">${ico("x")}</button></div><div class="sh-b">${body}</div>${foot ? `<div class="sh-f">${foot}</div>` : ""}</div></div>`;
  document.body.style.overflow = "hidden";
  const f = $("#layer .sh-b [autofocus]") || $("#layer .sheet button"); if (f) setTimeout(() => f.focus(), 30);
  return $("#layer .sheet");
}
function closeSheet(silent) {
  const cb = Sheet.onClose; Sheet.onClose = null;
  $("#layer").innerHTML = ""; document.body.style.overflow = "";
  if (cb && !silent) cb();
  if (Sheet.last && document.contains(Sheet.last)) try { Sheet.last.focus({ preventScroll: true }); } catch (e) {}
}
function confirmBox(title, msg, ok, danger) {
  return new Promise(res => {
    openSheet({ title, body: `<p style="margin:0">${esc(msg)}</p>`, foot: `<button class="btn sec" data-act="sheet-close">Cancel</button><button class="btn${danger ? " danger" : ""}" data-act="cf-yes">${esc(ok || "OK")}</button>`, onClose: () => res(false) });
    Sheet.resolve = res;
  });
}
let toastT;
function toast(msg) {
  let el = $(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => el.remove(), 2400);
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast("Copied"); return; } catch (e) {}
  const ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0"; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} ta.remove();
  if (ok) toast("Copied"); else openSheet({ title: "Copy", body: `<p class="small muted">Copying is blocked here. Select the text below to copy it.</p><textarea rows="6" readonly>${esc(t)}</textarea>` });
}
function sheetBooks(stage) {
  const body = stage == null ? `<div class="search">${ico("search")}<input type="search" id="bkq" placeholder="Find a book" aria-label="Find a book" autocomplete="off"></div><div id="bklist">${bookListHTML("")}</div>`
    : `<button class="btn ghost" data-act="pick-book" style="margin:-6px 0 6px -8px">${ico("left", "sm")}All books</button><div class="chgrid">${Array.from({ length: chapterCount(stage) }, (_, i) => `<button data-act="go-ch" data-b="${stage}" data-c="${i + 1}" class="${Store.get("prog").rd[stage + "_" + (i + 1)] ? "rd" : ""}" aria-current="${stage === R.b && i + 1 === R.c}">${i + 1}</button>`).join("")}</div>`;
  openSheet({ title: stage == null ? "Books" : BOOKS[stage][1], body });
  const q = $("#bkq"); if (q) q.addEventListener("input", () => { $("#bklist").innerHTML = bookListHTML(q.value); });
}
function bookListHTML(q) {
  q = q.trim().toLowerCase(); let h = "", lastG = -1, any = false;
  const pass = b => !q || b[1].toLowerCase().includes(q) || b[2].toLowerCase().replace(/\s/g, "").includes(q.replace(/\s/g, ""));
  BOOKS.forEach((b, i) => {
    if (!pass(b)) return; any = true;
    if (b[3] !== lastG) { if (lastG >= 0) h += "</div>"; h += (i === 0 || (b[3] === 5 && lastG < 5) ? `<div class="bkg" style="font-size:15px;color:var(--ink)">${b[3] >= 5 ? "New Testament" : "Old Testament"}</div>` : "") + `<div class="bkg">${GROUPS[b[3]]}</div><div class="bkgrid">`; lastG = b[3]; }
    h += `<button data-act="pick-ch" data-b="${i}" aria-current="${i === R.b}">${esc(b[1])}</button>`;
  });
  return any ? h + "</div>" : `<p class="muted">No book matches.</p>`;
}
function sheetTr() {
  const p = Store.get("prefs"), here = bookName(R.b, R.c) + " " + R.c;
  openSheet({ title: "Translation", body: `<div class="bkg">Inside Lighthouse</div>`
    + Object.keys(TRS).map(k => `<button class="opt" data-act="set-tr" data-tr="${k}" aria-pressed="${p.tr === k}"><b style="min-width:42px">${k}</b><span><b>${TRS[k].name}</b><span class="tiny">${TRS[k].desc}</span></span></button>`).join("")
    + `<div class="bkg">NASB, NIV and ESV</div><p class="tiny muted" style="margin:-2px 4px 8px">These are copyrighted, so they open ${esc(here)} in YouVersion or on Bible Gateway.</p>`
    + EXT.map(e => `<div class="opt ext"><b class="code">${e.short}</b><span class="grow"><b>${e.name}</b><span class="tiny">${e.desc}</span><span class="xlinks"><a href="${yvURL(e, R.b, R.c)}" target="_blank" rel="noopener noreferrer">YouVersion</a><a href="${bgURL(here, [e.bg])}" target="_blank" rel="noopener noreferrer">Bible Gateway</a></span></span></div>`).join("")
    + `<a class="btn sec block" href="${bgURL(here, EXT.map(e => e.bg))}" target="_blank" rel="noopener noreferrer" style="margin-top:4px">${ico("columns", "sm")}All four side by side</a>` });
}
function textSetHTML(p) {
  return `<div class="field"><label for="fs">Text size <span class="faint" id="fsv">${p.fs}px</span></label><input type="range" id="fs" min="14" max="28" step="1" value="${p.fs}"></div>
    <div class="field"><span class="lab">Typeface</span><div class="seg" role="group"><button data-act="set-font" data-f="serif" aria-pressed="${p.font !== "sans"}" style="font-family:var(--serif)">Book serif</button><button data-act="set-font" data-f="sans" aria-pressed="${p.font === "sans"}">Clean sans</button></div></div>
    <div class="field"><span class="lab">Line spacing</span><div class="seg" role="group">${[[1.5, "Compact"], [1.7, "Comfortable"], [1.95, "Airy"]].map(([v, l]) => `<button data-act="set-lh" data-v="${v}" aria-pressed="${p.lh === v}">${l}</button>`).join("")}</div></div>
    <label class="toggle"><span><b>Verse numbers</b></span><input type="checkbox" id="vn" ${p.vn ? "checked" : ""}></label>`;
}
function bindTextSet() {
  const p = Store.get("prefs");
  const fs = $("#fs"); if (fs) fs.addEventListener("input", () => { p.fs = +fs.value; $("#fsv").textContent = p.fs + "px"; $$(".text").forEach(e => e.style.setProperty("--fs", p.fs + "px")); savePrefs(); });
  const vn = $("#vn"); if (vn) vn.addEventListener("change", () => { p.vn = vn.checked; Store.save("prefs"); refreshChapter(); });
}
const savePrefs = debounce(() => Store.save("prefs"), 500);
function sheetText() {
  const p = Store.get("prefs");
  openSheet({ title: "Text settings", body: textSetHTML(p) });
  bindTextSet();
}
function sheetNote(k, label) {
  const n = Store.get("notes").n[k];
  openSheet({ title: "Note on " + label, body: `<p class="tx" data-fill="${k}" style="font:16px/1.55 var(--serif);color:var(--ink2);margin:0 0 12px"></p><textarea id="notet" rows="6" autofocus placeholder="What stands out to you? What is God saying?">${esc(n ? n.t : "")}</textarea>`,
    foot: `${n ? `<button class="btn ghost" data-act="note-del" data-k="${k}" style="margin-right:auto;color:#b3263a">${ico("trash", "sm")}Delete</button>` : ""}<button class="btn sec" data-act="sheet-close">Cancel</button><button class="btn" data-act="note-save" data-k="${k}" data-r="${esc(label)}">Save</button>` });
  fillTexts();
}
async function sheetCompare(b, c, vs) {
  const label = selLabel(b, c, vs);
  openSheet({ title: "Compare " + label, body: `<div class="cmp" id="cmp"><span class="skel" style="display:block"></span></div>` });
  const out = [];
  for (const tr of Object.keys(TRS)) {
    try { const bk = await loadBook(tr, b); out.push(`<div class="tr">${tr} · ${TRS[tr].name}</div><p>${vs.map(v => `<sup class="vn">${v}</sup>${esc((bk[c].v[v - 1] || "").replace(/\n/g, " "))}`).join(" ")}</p>`); }
    catch (e) { out.push(`<div class="tr">${tr}</div><p class="muted">Couldn't load.</p>`); }
  }
  const span = formatRef(BOOKS[b][0] + " " + c + ":" + vs[0] + (vs.length > 1 ? "-" + vs[vs.length - 1] : ""));
  out.push(`<a class="btn sec block" href="${bgURL(span, EXT.map(e => e.bg))}" target="_blank" rel="noopener noreferrer">${ico("columns", "sm")}Also compare NASB, NASB 1995, NIV and ESV</a><p class="tiny faint" style="text-align:center;margin:6px 0 0">Opens on Bible Gateway</p>`);
  const el = $("#cmp"); if (el) el.innerHTML = out.join("");
}
async function sheetXref(ref) {
  const tr = Store.get("prefs").tr;
  openSheet({ title: formatRef(ref), body: `<div class="text" id="xr" style="--fs:18px"><span class="skel" style="display:block"></span></div>`, foot: `<a class="btn" href="${hashForRef(ref)}" data-act="sheet-close-nav">${ico("book", "sm")}Open in Bible</a>` });
  try { const h = await passageHTML(tr, ref); const el = $("#xr"); if (el) el.innerHTML = h; } catch (e) { const el = $("#xr"); if (el) el.textContent = "Couldn't load this passage."; }
}

// ================= verse image =================
const IMG = { text: "", ref: "", bg: 0, font: "serif" };
function cvStars(x, W, H, n, seed) { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { x.fillStyle = `rgba(255,255,255,${.25 + r() * .7})`; x.beginPath(); x.arc(r() * W, r() * H, r() * 2.2 + .4, 0, 7); x.fill(); } }
function cvWaves(x, W, y0, color, n) { x.strokeStyle = color; x.lineWidth = 3; x.lineCap = "round"; for (let k = 0; k < n; k++) { const y = y0 + 24 + k * 34; x.beginPath(); for (let px = 0; px <= W; px += 16) { const py = y + Math.sin(px / 70 + k * 1.7) * 7; px ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); } }
function cvLighthouse(x, cx, by, s) {
  const h = 150 * s, wb = 46 * s, wt = 30 * s, ty = by - h, ly = ty - 18 * s;
  const g = x.createRadialGradient(cx, ly, 2, cx, ly, 100 * s); g.addColorStop(0, "rgba(255,214,110,.95)"); g.addColorStop(.25, "rgba(255,214,110,.35)"); g.addColorStop(1, "rgba(255,214,110,0)"); x.fillStyle = g; x.beginPath(); x.arc(cx, ly, 100 * s, 0, 7); x.fill();
  x.fillStyle = "#ece6da"; x.beginPath(); x.moveTo(cx - wb / 2, by); x.lineTo(cx - wt / 2, ty); x.lineTo(cx + wt / 2, ty); x.lineTo(cx + wb / 2, by); x.closePath(); x.fill();
  x.fillStyle = "#b8473a";
  for (const [a, b] of [[.32, .44], [.62, .74]]) { const y1 = ty + h * a, y2 = ty + h * b, w1 = wt + (wb - wt) * a, w2 = wt + (wb - wt) * b; x.beginPath(); x.moveTo(cx - w1 / 2, y1); x.lineTo(cx + w1 / 2, y1); x.lineTo(cx + w2 / 2, y2); x.lineTo(cx - w2 / 2, y2); x.closePath(); x.fill(); }
  x.fillRect(cx - wt / 2 - 6 * s, ty - 6 * s, wt + 12 * s, 7 * s);
  x.fillStyle = "#ffd36b"; x.fillRect(cx - 11 * s, ty - 30 * s, 22 * s, 24 * s);
  x.fillStyle = "#b8473a"; x.beginPath(); x.moveTo(cx - 15 * s, ty - 29 * s); x.quadraticCurveTo(cx, ty - 56 * s, cx + 15 * s, ty - 29 * s); x.closePath(); x.fill();
}
const BGS = [
  { name: "Lighthouse", area: [60, 760], ink: "#f7f1e6", sub: "#ffd36b", sw: "linear-gradient(#050f18,#1d4560)", draw(x, W, H) {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#040d15"); g.addColorStop(.72, "#123248"); g.addColorStop(1, "#1d4560"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      cvStars(x, W, H * .72, 150, 3);
      const s = 1.3, cx = 905, by = 940, lx = cx, ly = by - 150 * s - 18 * s, b = x.createLinearGradient(lx, ly, 0, ly - 200); b.addColorStop(0, "rgba(255,211,107,.5)"); b.addColorStop(1, "rgba(255,211,107,0)");
      x.fillStyle = b; x.beginPath(); x.moveTo(lx, ly - 6); x.lineTo(-40, ly - 470); x.lineTo(-40, ly - 160); x.lineTo(lx, ly + 6); x.closePath(); x.fill();
      x.fillStyle = "#0b2a36"; x.fillRect(0, 944, W, H - 944); cvWaves(x, W, 944, "rgba(190,230,240,.16)", 4);
      x.fillStyle = "#03090c"; x.beginPath(); x.moveTo(740, H); x.bezierCurveTo(780, 972, 830, 940, 905, 937); x.bezierCurveTo(975, 934, 1030, 950, W, 958); x.lineTo(W, H); x.closePath(); x.fill();
      cvLighthouse(x, cx, by, s);
  } },
  { name: "Dawn", area: [90, 900], light: true, ink: "#10262e", sub: "#9a5a06", sw: "linear-gradient(#9fc3d3,#f7d6b0)", draw(x, W, H) {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#9fc3d3"); g.addColorStop(.62, "#f3e3cb"); g.addColorStop(1, "#f7cf9f"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const s = x.createRadialGradient(W * .5, 950, 10, W * .5, 950, 400); s.addColorStop(0, "rgba(255,244,214,1)"); s.addColorStop(.3, "rgba(255,220,150,.7)"); s.addColorStop(1, "rgba(255,220,150,0)"); x.fillStyle = s; x.fillRect(0, 0, W, H);
      x.fillStyle = "#5a96a0"; x.fillRect(0, 960, W, H - 960); cvWaves(x, W, 960, "rgba(255,255,255,.4)", 3);
  } },
  { name: "Sea glass", ink: "#ffffff", sub: "#ffe3a3", sw: "linear-gradient(135deg,#2a9d8f,#174f63)", draw(x, W, H) {
      const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#2a9d8f"); g.addColorStop(1, "#174f63"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(${200 + r() * 55 | 0},255,${225 + r() * 30 | 0},${.05 + r() * .09})`; x.beginPath(); x.ellipse(r() * W, r() * H, 50 + r() * 130, 34 + r() * 90, r() * 3, 0, 7); x.fill(); }
  } },
  { name: "Starry", ink: "#f4f1ff", sub: "#ffd88a", sw: "radial-gradient(#2a2f6e,#0a0c26)", draw(x, W, H) {
      const g = x.createRadialGradient(W * .5, H * .35, 40, W * .5, H * .5, W * .8); g.addColorStop(0, "#2a2f6e"); g.addColorStop(1, "#0a0c26"); x.fillStyle = g; x.fillRect(0, 0, W, H); cvStars(x, W, H, 280, 9);
  } },
  { name: "Lantern", ink: "#fff4dc", sub: "#ffcf73", sw: "radial-gradient(#9a6420,#1c1208)", draw(x, W, H) {
      x.fillStyle = "#1c1208"; x.fillRect(0, 0, W, H);
      const g = x.createRadialGradient(W * .5, H * .45, 30, W * .5, H * .5, W * .72); g.addColorStop(0, "rgba(255,190,90,.55)"); g.addColorStop(.5, "rgba(170,100,30,.22)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  } },
  { name: "Foam", area: [90, 880], light: true, ink: "#10252d", sub: "#0f6b78", sw: "#fbfaf6", draw(x, W, H) { x.fillStyle = "#fbfaf6"; x.fillRect(0, 0, W, H); cvWaves(x, W, 900, "rgba(15,107,120,.22)", 5); } }
];
async function drawImg() {
  const cv = $("#vimg"); if (!cv) return;
  const x = cv.getContext("2d"), W = 1080, H = 1080, bg = BGS[IMG.bg];
  const fam = IMG.font === "serif" ? "Lora, Georgia, serif" : "Nunito, system-ui, sans-serif";
  try { await Promise.all([document.fonts.load(`500 60px ${IMG.font === "serif" ? "Lora" : "Nunito"}`), document.fonts.load("italic 600 42px Fraunces")]); } catch (e) {}
  x.clearRect(0, 0, W, H); bg.draw(x, W, H);
  const [top, bot] = bg.area || [100, 980], maxW = 820, maxH = bot - top - 110; let size = 66, lines = [];
  const wrap = sz => { x.font = `500 ${sz}px ${fam}`; const out = []; let line = ""; for (const w of IMG.text.split(/\s+/)) { const t = line ? line + " " + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };
  while (size > 26) { lines = wrap(size); if (lines.length * size * 1.4 <= maxH) break; size -= 2; }
  const lh = size * 1.4, total = lines.length * lh, y0 = top + (bot - top - total - 86) / 2;
  x.fillStyle = bg.ink; x.textAlign = "center"; x.textBaseline = "top";
  if (!bg.light) { x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 14; }
  lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh));
  x.shadowBlur = 0; x.fillStyle = bg.sub; x.font = `italic 600 42px Fraunces, Georgia, serif`;
  x.fillText(IMG.ref, W / 2, y0 + total + 36);
}
function sheetImage(text, ref) {
  IMG.text = text; IMG.ref = ref;
  openSheet({ title: "Verse image", body: `<div class="imgwrap" id="imgwrap"><canvas id="vimg" width="1080" height="1080" role="img" aria-label="Image of ${esc(ref)}"></canvas></div>
    <div class="bgpick" role="group" aria-label="Background">${BGS.map((b, i) => `<button data-act="img-bg" data-i="${i}" aria-pressed="${IMG.bg === i}" aria-label="${b.name}" title="${b.name}" style="background:${b.sw}"></button>`).join("")}</div>
    <div class="seg" style="margin-top:12px" role="group" aria-label="Typeface"><button data-act="img-font" data-f="serif" aria-pressed="${IMG.font === "serif"}">Serif</button><button data-act="img-font" data-f="sans" aria-pressed="${IMG.font === "sans"}">Sans</button></div>
    <p class="small muted" id="imgnote" style="margin:12px 0 0"></p>`,
    foot: `<button class="btn sec" data-act="img-copy">${ico("copy", "sm")}Copy text</button><button class="btn" data-act="img-save">${ico("download", "sm")}Save image</button>` });
  drawImg();
}

// ================= ask Claude =================
const Ask = { turns: [], ctl: null, label: "", passage: "", study: null, lv: 2, busy: false };
function openAsk(o) {
  Object.assign(Ask, { turns: [], label: o.label, passage: o.passage, study: o.study || null, lv: o.lv || Store.get("prefs").askLv || 2, busy: false });
  const sugg = ["Explain this passage", "What was happening when this was written?", "What do the key words mean in the original language?", "How does this connect to the rest of the Bible?", "How can I apply this today?", "Explain it so kids can understand"];
  if (Ask.study) sugg.unshift("Help me think through this session's questions");
  openSheet({
    title: "Ask about " + o.label, cls: "ask",
    body: `<div class="seg" role="group" aria-label="Depth of answer" style="margin-bottom:12px">${LEVELS.map(l => `<button data-act="ask-lv" data-n="${l.n}" aria-pressed="${Ask.lv === l.n}">${l.name}</button>`).join("")}</div>
      <div class="xrefs" id="asksug">${sugg.map(s => `<button class="chip" data-act="ask-sug" data-q="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      <div id="thread" aria-live="polite"></div>
      <p class="tiny faint" style="margin:14px 0 0">Answers come from Claude and can be wrong. Test them against Scripture.</p>`,
    foot: `<textarea id="askq" rows="1" placeholder="Ask your own question" aria-label="Your question" style="min-height:46px;flex:1"></textarea><button class="btn" id="asksend" data-act="ask-send" aria-label="Send">${ico("arrow", "sm")}</button>`,
    onClose: () => { if (Ask.ctl) Ask.ctl.abort(); }
  });
  $("#askq").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ACTS["ask-send"](); } });
}
function askRules() {
  const lv = LEVELS[Ask.lv - 1], tr = Store.get("prefs").tr;
  let s = `You are a warm, careful Bible study helper inside a Bible reading app. Answer the reader's questions about the passage below.
Guidelines:
- Ground your answer in the passage and its context, and cite chapter and verse for specific claims (for example "John 3:17").
- Where Christians hold different views (for example on baptism, the end times, predestination, spiritual gifts or the days of creation), describe the main views briefly and fairly instead of taking a side.
- Be clear and concise: usually 120 to 250 words, in short paragraphs or a short bulleted list. Use only simple Markdown (bold and lists).
- Never use em dashes.
- If a question is not about the Bible or faith, answer briefly and gently return to the passage.
- Reader depth: ${lv.name}. ${LV_GUIDE[Ask.lv]}
`;
  if (Ask.study) s += `\nThe reader is working through the guided study "${Ask.study.title}", session "${Ask.study.t}". The session's questions are:\n${Ask.study.qs.map(q => "- " + q).join("\n")}\nIf they ask for help with these questions, guide them with hints and observations from the text rather than simply giving answers.\n`;
  return s + `\nPassage (${TRS[tr].name}): ${Ask.label}\n${Ask.passage}`;
}
function md(s) {
  const inline = t => t.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
  let h = "", list = null;
  for (const raw of esc(s).split("\n")) {
    const l = raw.trim(), m = l.match(/^(?:[-*•]|(\d+)[.)])\s+(.*)$/);
    if (m) { const t = m[1] ? "ol" : "ul"; if (list !== t) { if (list) h += `</${list}>`; h += `<${t}>`; list = t; } h += `<li>${inline(m[2])}</li>`; continue; }
    if (list) { h += `</${list}>`; list = null; }
    if (!l) continue;
    const hd = l.match(/^#{1,4}\s+(.*)$/);
    h += hd ? `<h4>${inline(hd[1])}</h4>` : `<p>${inline(l)}</p>`;
  }
  return h + (list ? `</${list}>` : "");
}
async function askSend(q) {
  if (!CAP.sample || Ask.busy || !q.trim()) return;
  Ask.busy = true; Ask.turns.push({ role: "user", content: q.trim() });
  const th = $("#thread"); if (!th) return;
  const sug = $("#asksug"); if (sug) sug.classList.add("hide");
  const qd = document.createElement("div"); qd.className = "bubble-q"; qd.textContent = q.trim(); th.appendChild(qd);
  const ad = document.createElement("div"); ad.className = "ans"; ad.innerHTML = '<span class="thinking">Thinking...</span>'; th.appendChild(ad);
  qd.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" });
  const btn = $("#asksend"); if (btn) { btn.dataset.act = "ask-stop"; btn.innerHTML = ico("stop", "sm"); btn.setAttribute("aria-label", "Stop"); }
  Ask.ctl = new AbortController();
  try {
    const opts = { signal: Ask.ctl.signal, onText: ({ text }) => { ad.innerHTML = md(text); } };
    if (Ask.turns.length > 1) opts.cache = false;
    const r = await CAP.sample([{ role: "user", content: askRules() }, ...Ask.turns], opts);
    ad.innerHTML = md(r.text) + (r.truncated ? '<p class="tiny faint">(Answer was cut short. Ask for less at a time.)</p>' : "");
    Ask.turns.push({ role: "assistant", content: r.text });
  } catch (e) {
    const code = e && e.code;
    const keep = e && e.text ? md(e.text) : "";
    const msg = code === "cancelled" ? "Stopped." : code === "rate_limited" ? "Claude is busy right now, or you've reached a usage limit. Try again in a little while."
      : code === "session_expired" ? "Please sign in to Claude again, then try once more." : code === "refused" ? "Claude couldn't answer that. Try asking it another way."
      : ["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code) ? "Ask Claude isn't available here." : "The connection was interrupted. Try again.";
    ad.innerHTML = (code === "refused" ? "" : keep) + `<p class="tiny" style="color:var(--warn)">${esc(msg)}</p>`;
    if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) { CAP.sample = null; root.classList.remove("can-ask"); }
    Ask.turns.pop();
  }
  Ask.busy = false; Ask.ctl = null;
  const b2 = $("#asksend"); if (b2) { b2.dataset.act = "ask-send"; b2.innerHTML = ico("arrow", "sm"); b2.setAttribute("aria-label", "Send"); }
}

// ================= audio =================
const Player = {
  on: false, paused: false, b: 0, c: 0, tr: "", lines: [], idx: 0, rate: 1, eng: null,
  start(b, c) {
    const tr = Store.get("prefs").tr, bk = bookNow(tr, b);
    if (!bk) { loadBook(tr, b).then(() => toast("Ready. Tap listen again.")); return; }
    const ch = bk[c];
    this.stop(true); this.kind = "chapter";
    this.lines = [{ id: "h", text: (b === 18 ? "Psalm " + c : BOOKS[b][1] + ", chapter " + c) + "." + (ch.t ? " " + ch.t : "") }].concat(ch.v.map((t, i) => ({ id: "v" + (i + 1), text: t.replace(/\n/g, " ") })).filter(l => l.text));
    Object.assign(this, { on: true, paused: false, b, c, tr, idx: 0 });
    this.eng = CAP.tts ? "tts" : "web";
    this.ui();
    if (this.eng === "tts") this.ttsPlay(0); else this.webPlay(0);
  },
  ttsPlay(from) {
    const t = CAP.tts, ls = this.lines.slice(from).map(l => ({ text: l.text, id: l.id, rate: this.rate }));
    const batches = []; let cur = [], n = 0;
    for (const l of ls) { if (n + l.text.length > 1800 && cur.length) { batches.push(cur); cur = []; n = 0; } cur.push(l); n += l.text.length; }
    if (cur.length) batches.push(cur);
    try { t.setRate(this.rate); } catch (e) {}
    batches.forEach((bt, i) => {
      const p = i === 0 ? t.speak(bt) : t.add(bt);
      Promise.resolve(p).then(() => { if (i === batches.length - 1 && this.on) this.done(); }).catch(e => {
        if (i !== 0 || !this.on) return;
        const code = e && e.code;
        if (code === "not_granted") { CAP.tts = null; if (!("speechSynthesis" in window)) root.classList.remove("can-listen"); }
        this.on = false; this.unmark(); this.ui();
        if (code !== "viewer_stopped" && code !== "cancelled") toast(code === "busy" ? "Audio is busy. Try again in a moment." : code === "rate_limited" ? "Too many audio requests. Wait a moment." : "Couldn't start audio here.");
      });
    });
  },
  webPlay(from) {
    const ss = window.speechSynthesis; ss.cancel();
    this.lines.slice(from).forEach((l, j) => {
      const u = new SpeechSynthesisUtterance(l.text); u.rate = this.rate; u.lang = "en-US";
      u.onstart = () => this.onLine(l.id);
      if (from + j === this.lines.length - 1) u.onend = () => { if (this.on) this.done(); };
      ss.speak(u);
    });
  },
  onLine(id) { const i = this.lines.findIndex(l => l.id === id); if (i >= 0) this.idx = i; this.mark(true); this.ui(); },
  onState(st) { if (this.eng !== "tts" || !this.on) return; if (st.state === "idle" && st.reason && st.reason !== "completed") { this.on = false; this.unmark(); this.ui(); } },
  mark(scroll) {
    this.unmark();
    const l = this.lines[this.idx]; if (!l || l.id === "h" || R.b !== this.b || R.c !== this.c) return;
    const el = $("#" + l.id); if (!el || !$("#chtext")) return;
    el.classList.add("speaking");
    if (scroll) { const r = el.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 160) el.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" }); }
  },
  unmark() { $$(".v.speaking").forEach(e => e.classList.remove("speaking")); },
  toggle() {
    if (!this.on) return;
    if (this.eng === "tts") { try { this.paused ? CAP.tts.resume() : CAP.tts.pause(); } catch (e) {} }
    else this.paused ? speechSynthesis.resume() : speechSynthesis.pause();
    this.paused = !this.paused; this.ui();
  },
  cycleRate() {
    const rs = [1, 1.2, 1.4, 0.8]; this.rate = rs[(rs.indexOf(this.rate) + 1) % rs.length];
    if (this.eng === "tts") { try { CAP.tts.setRate(this.rate); } catch (e) {} } else if (this.on && !this.paused) this.webPlay(this.idx);
    this.ui();
  },
  stop(silent) {
    if (this.eng === "tts") { try { CAP.tts.stop(); } catch (e) {} } else if (window.speechSynthesis) speechSynthesis.cancel();
    this.on = false; this.paused = false; this.unmark(); if (!silent) this.ui();
  },
  done() { this.on = false; this.unmark(); this.ui(); if (this.kind === "chapter" && !Store.get("prog").rd[this.b + "_" + this.c]) { markRead(this.b, this.c); if (R.b === this.b && R.c === this.c) renderChEnd(); } },
  ui() {
    let el = $("#player");
    document.body.classList.toggle("playing", this.on);
    if (!this.on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "player"; el.className = "player"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Audio player"); document.body.appendChild(el); }
    const l = this.lines[this.idx];
    el.innerHTML = `<button class="tb" data-act="pl-toggle" aria-label="${this.paused ? "Play" : "Pause"}">${ico(this.paused ? "play" : "pause")}</button>
      <a class="info" href="${readHash(this.b, this.c)}" style="color:inherit;text-decoration:none"><b>${esc(bookName(this.b, this.c))} ${this.c}</b>${l && l.id !== "h" ? "Verse " + l.id.slice(1) : "Starting"} · ${this.tr}</a>
      <button class="tb pill" data-act="pl-rate" aria-label="Playback speed">${this.rate}x</button>
      <button class="tb" data-act="pl-stop" aria-label="Stop">${ico("x")}</button>`;
  }
};
function sayRef(ref) {
  const tr = Store.get("prefs").tr;
  const play = r => {
    Player.stop(true); Player.kind = "ref";
    Player.lines = [{ id: "h", text: r.label + "." }].concat(r.verses.filter(v => v.t).map(v => ({ id: "x" + v.v, text: v.t.replace(/\n/g, " ") })));
    const s = parseRef(ref)[0];
    Object.assign(Player, { on: true, paused: false, b: s.b, c: s.c1, tr, idx: 0, eng: CAP.tts ? "tts" : "web" });
    Player.ui(); Player.eng === "tts" ? Player.ttsPlay(0) : Player.webPlay(0);
  };
  const now = refTextNow(tr, ref);
  if (now) play(now); else refText(tr, ref).then(play);
}

// ================= actions =================
const ACTS = {
  "sheet-bg": (el, e) => { if (e.target === el) closeSheet(); },
  "sheet-close": () => closeSheet(),
  "sheet-close-nav": () => closeSheet(true),
  "cf-yes": () => { const r = Sheet.resolve; Sheet.resolve = null; Sheet.onClose = null; closeSheet(true); if (r) r(true); },
  retry: () => paintCurrent(true),
  "pick-book": () => sheetBooks(null),
  "pick-ch": el => sheetBooks(+el.dataset.b),
  "go-ch": el => { closeSheet(true); R.plan = null; go(readHash(+el.dataset.b, +el.dataset.c)); },
  "pick-tr": () => sheetTr(),
  "set-tr": el => { const p = Store.get("prefs"); p.tr = el.dataset.tr; Store.save("prefs"); if ($("#layer").firstChild) closeSheet(true); paintCurrent(true); toast(TRS[p.tr].name); },
  "text-set": () => sheetText(),
  "set-font": el => { const p = Store.get("prefs"); p.font = el.dataset.f; Store.save("prefs"); $$(".text").forEach(e => e.classList.toggle("sans", p.font === "sans")); $$("[data-act=set-font]").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === p.font)); },
  "set-lh": el => { const p = Store.get("prefs"); p.lh = +el.dataset.v; Store.save("prefs"); $$(".text").forEach(e => e.style.setProperty("--lh", p.lh)); $$("[data-act=set-lh]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === p.lh)); },
  "set-asklv": el => { const p = Store.get("prefs"); p.askLv = +el.dataset.n; Store.save("prefs"); $$("[data-act=set-asklv]").forEach(b => b.setAttribute("aria-pressed", b === el)); },
  chap: el => chapNav(+el.dataset.d),
  "mark-read": () => { markRead(R.b, R.c); renderChEnd(); toast("Chapter marked as read"); },
  "read-next": el => { if (!Store.get("prog").rd[R.b + "_" + R.c]) markRead(R.b, R.c); location.replace(readHash(+el.dataset.b, +el.dataset.c)); },
  "plan-finish": () => { if (!Store.get("prog").rd[R.b + "_" + R.c]) markRead(R.b, R.c); const pr = Store.get("prog"), st = pr.pl[R.plan.id]; if (st && !st.done.includes(R.plan.d)) { st.done.push(R.plan.d); addDay(pr); Store.save("prog"); } const id = R.plan.id; R.plan = null; toast("Day complete. Well done!"); go("#plan-" + id); },
  listen: () => { if (Player.on && Player.b === R.b && Player.c === R.c) Player.toggle(); else Player.start(R.b, R.c); },
  "say-ref": el => sayRef(el.dataset.ref),
  "pl-toggle": () => Player.toggle(), "pl-rate": () => Player.cycleRate(), "pl-stop": () => Player.stop(),
  "sel-clear": () => clearSel(),
  hl: el => {
    const n = +el.dataset.c, m = Store.get("marks");
    for (const v of R.sel) { const k = R.b + "_" + R.c + "_" + v; if (n) m.hl[k] = n; else delete m.hl[k]; }
    Store.save("marks"); const n0 = R.sel.size; clearSel(); refreshChapter(); toast(n ? (n0 > 1 ? "Verses highlighted" : "Verse highlighted") : "Highlight removed");
  },
  "sel-bm": () => {
    const m = Store.get("marks"), keys = selArr().map(v => R.b + "_" + R.c + "_" + v), all = keys.every(k => m.bm[k]);
    keys.forEach(k => { if (all) delete m.bm[k]; else m.bm[k] = Date.now(); });
    Store.save("marks"); clearSel(); refreshChapter(); toast(all ? "Bookmark removed" : "Bookmarked");
  },
  "sel-note": () => { const vs = selArr(); const k = R.b + "_" + R.c + "_" + vs[0], label = selLabel(R.b, R.c, vs); clearSel(); sheetNote(k, label); },
  "note-open": el => { const k = el.dataset.k, n = Store.get("notes").n[k], [b, c, v] = k.split("_").map(Number); sheetNote(k, (n && n.r) || bookName(b, c) + " " + c + ":" + v); },
  "note-save": el => { const t = $("#notet").value.trim(), notes = Store.get("notes").n; if (t) notes[el.dataset.k] = { t, ts: Date.now(), r: el.dataset.r }; else delete notes[el.dataset.k]; Store.save("notes"); closeSheet(true); remoteRefresh(); toast(t ? "Note saved" : "Note removed"); },
  "note-del": async el => { const k = el.dataset.k; if (await confirmBox("Delete note?", "This note will be removed.", "Delete", true)) { delete Store.get("notes").n[k]; Store.save("notes"); remoteRefresh(); toast("Note deleted"); } },
  "sel-copy": () => { const p = Store.get("prefs"); copyText(selText() + " " + selLabel(R.b, R.c, selArr()) + " (" + p.tr + ")"); clearSel(); },
  "sel-cmp": () => { const vs = selArr(); clearSel(); sheetCompare(R.b, R.c, vs); },
  "sel-img": () => { const t = selText(), l = selLabel(R.b, R.c, selArr()) + " " + Store.get("prefs").tr; clearSel(); sheetImage(t, l); },
  "sel-ask": () => { const vs = selArr(); const passage = vs.map(v => v + " " + (R.ch.v[v - 1] || "").replace(/\n/g, " ")).join("\n"); const label = selLabel(R.b, R.c, vs); clearSel(); openAsk({ label, passage }); },
  "sel-mem": () => { const r = selRefCode(); clearSel(); addMemory(r); },
  memorize: el => addMemory(el.dataset.ref),
  "copy-ref": el => { const tr = Store.get("prefs").tr, now = refTextNow(tr, el.dataset.ref); if (now) copyText(now.text + " " + now.label + " (" + tr + ")"); else refText(tr, el.dataset.ref).then(r => copyText(r.text + " " + r.label + " (" + tr + ")")); },
  "img-ref": el => { const tr = Store.get("prefs").tr; refText(tr, el.dataset.ref).then(r => sheetImage(r.text, r.label + " " + tr)); },
  "img-bg": el => { IMG.bg = +el.dataset.i; $$("[data-act=img-bg]").forEach(b => b.setAttribute("aria-pressed", b === el)); drawImg(); },
  "img-font": el => { IMG.font = el.dataset.f; $$("[data-act=img-font]").forEach(b => b.setAttribute("aria-pressed", b === el)); drawImg(); },
  "img-copy": () => copyText(IMG.text + " " + IMG.ref),
  "img-save": () => {
    const cv = $("#vimg"); if (!cv) return;
    const name = IMG.ref.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".png";
    cv.toBlob(blob => {
      const showImg = msg => { const w = $("#imgwrap"); if (w && blob) { const u = URL.createObjectURL(blob); w.innerHTML = `<img src="${u}" alt="${esc(IMG.ref)}">`; } const n = $("#imgnote"); if (n) n.textContent = msg; };
      if (!blob) return;
      if (!CAP.downloads) { showImg("Press and hold the image to save or share it."); return; }
      CAP.downloads.save({ filename: name, data: blob }).then(r => { if (r && r.status === "saved") toast("Image saved"); })
        .catch(e => { if (e && e.code === "declined") return; showImg(e && e.code === "host_unavailable" ? "Saving isn't supported in this app. Press and hold the image to save it, or open this page in a browser." : "Press and hold the image to save or share it."); });
    }, "image/png");
  },
  xref: el => sheetXref(el.dataset.ref),
  "psg-more": el => { $("#psg").classList.remove("clip"); el.classList.add("hide"); },
  lvl: el => { UI.lvl = +el.dataset.n; saveUI(); paintCurrent(true); },
  topic: el => { UI.topic = el.dataset.t; saveUI(); paintCurrent(true); },
  "bld-mode": el => { BLD.mode = el.dataset.m; saveBld(); $$("[data-act=bld-mode]").forEach(b => b.setAttribute("aria-pressed", b === el)); $("#bld-p").hidden = BLD.mode !== "p"; $("#bld-t").hidden = BLD.mode !== "t"; },
  "bld-lvl": el => { BLD.lvl = +el.dataset.n; saveBld(); $$("[data-act=bld-lvl]").forEach(b => b.setAttribute("aria-pressed", b === el)); },
  "bld-n": el => { BLD.n = +el.dataset.n; saveBld(); $$("[data-act=bld-n]").forEach(b => b.setAttribute("aria-pressed", b === el)); },
  "bld-go": () => generateStudy(),
  "gen-stop": () => { if (GEN.ctl) GEN.ctl.abort(); },
  "bld-ch": () => { Object.assign(BLD, { mode: "p", ref: bookName(R.b, R.c) + " " + R.c }); saveBld(); go("#studies-new"); },
  "bld-again": el => { const s = studyById(el.dataset.id); if (s && s.req) { Object.assign(BLD, { mode: s.req.mode, ref: s.req.label || "", topic: s.req.topic || "", lvl: s.req.lvl, n: s.req.n, notes: s.req.notes || "" }); saveBld(); } go("#studies-new"); },
  "study-del": async el => {
    const id = el.dataset.id;
    if (!(await confirmBox("Delete this study?", "It will be removed from My studies on all your devices.", "Delete", true))) return;
    const k = "cs-" + id; Store.docs[k] = { id, del: true }; Store.save(k);
    const pr = Store.get("prog"); if (pr.st[id]) { delete pr.st[id]; Store.save("prog"); }
    go("#studies"); toast("Study deleted");
  },
  "study-reset": async el => { const id = el.dataset.id; if (await confirmBox("Restart study?", "Your completed sessions will be cleared. Your written answers stay.", "Restart", true)) { delete Store.get("prog").st[id]; Store.save("prog"); paintCurrent(true); } },
  "sess-done": el => { const id = el.dataset.id, i = +el.dataset.i, pr = Store.get("prog"), s = pr.st[id] || (pr.st[id] = { done: [] }); if (!s.done.includes(i)) s.done.push(i); s.ts = Date.now(); addDay(pr); Store.save("prog"); const sd = studyById(id); toast(s.done.length === sd.sessions.length ? "Study complete! Well done." : "Session complete"); paintCurrent(true); },
  "sess-ask": async el => {
    const s = studyById(el.dataset.id), x = s.sessions[+el.dataset.i], tr = Store.get("prefs").tr;
    const r = await refText(tr, x.ref);
    const passage = r.verses.map(v => v.c + ":" + v.v + " " + v.t.replace(/\n/g, " ")).join("\n").slice(0, 24000);
    openAsk({ label: formatRef(x.ref), passage, lv: s.level, study: { title: s.title, t: x.t, qs: x.obs.concat(x.int, x.app) } });
  },
  "ask-lv": el => { Ask.lv = +el.dataset.n; $$("[data-act=ask-lv]").forEach(b => b.setAttribute("aria-pressed", b === el)); },
  "ask-sug": el => askSend(el.dataset.q),
  "ask-send": () => { const t = $("#askq"); if (t && t.value.trim()) { const q = t.value; t.value = ""; askSend(q); } },
  "ask-stop": () => { if (Ask.ctl) Ask.ctl.abort(); },
  "plan-start": el => { const pr = Store.get("prog"); pr.pl[el.dataset.id] = { start: dayKey(), done: [] }; Store.save("prog"); toast("Plan started"); paintCurrent(true); },
  "plan-restart": async el => { if (await confirmBox("Restart plan?", "Your progress will reset and day 1 starts today.", "Restart", true)) { Store.get("prog").pl[el.dataset.id] = { start: dayKey(), done: [] }; Store.save("prog"); paintCurrent(true); } },
  "plan-stop": async el => { if (await confirmBox("Stop this plan?", "Your progress in this plan will be removed.", "Stop plan", true)) { delete Store.get("prog").pl[el.dataset.id]; Store.save("prog"); go("#plans"); } },
  "plan-day": el => {
    const p = planById(el.dataset.id), d = +el.dataset.d, chs = dayChs(planDays(p)[d]), pr = Store.get("prog"), st = pr.pl[p.id];
    const t0 = st ? parseDay(st.start).getTime() : Infinity;
    const first = chs.find(x => (pr.rd[x[0] + "_" + x[1]] || 0) < t0) || chs[0];
    R.plan = st ? { id: p.id, d, chs } : null;
    go(readHash(first[0], first[1]));
  },
  "day-toggle": el => { const pr = Store.get("prog"), st = pr.pl[el.dataset.id], d = +el.dataset.d; const i = st.done.indexOf(d); if (i >= 0) st.done.splice(i, 1); else { st.done.push(d); addDay(pr); } const p = planById(el.dataset.id); st.fin = st.done.length >= p.days ? dayKey() : undefined; Store.save("prog"); paintCurrent(true); },
  "hl-del": el => { delete Store.get("marks").hl[el.dataset.k]; Store.save("marks"); paintCurrent(true); },
  "bm-del": el => { delete Store.get("marks").bm[el.dataset.k]; Store.save("marks"); paintCurrent(true); },
  hlc: el => { UI.hlc = +el.dataset.c; saveUI(); paintCurrent(true); },
  jtab: el => { UI.jtab = el.dataset.t; saveUI(); paintCurrent(true); },
  "pj-add": () => { const t = $("#pj").value.trim(); if (!t) { $("#pj").focus(); return; } const j = Store.get("journal"); j.items.push({ id: rid(), t, ts: Date.now(), ans: null }); Store.save("journal"); UI.jtab = "a"; paintCurrent(true); toast("Prayer added"); },
  "pj-ans": el => { const it = Store.get("journal").items.find(x => x.id === el.dataset.id); if (it) { it.ans = Date.now(); Store.save("journal"); paintCurrent(true); toast("Praise God! Marked answered."); } },
  "pj-undo": el => { const it = Store.get("journal").items.find(x => x.id === el.dataset.id); if (it) { it.ans = null; Store.save("journal"); paintCurrent(true); } },
  "pj-del": async el => { if (await confirmBox("Delete prayer?", "This prayer will be removed from your journal.", "Delete", true)) { const j = Store.get("journal"); j.items = j.items.filter(x => x.id !== el.dataset.id); Store.save("journal"); paintCurrent(true); } },
  "mem-add": () => { const i = $("#memref"), segs = parseRef(i.value); if (!segs) { toast("Type a reference like John 3:16"); i.focus(); return; } const s = segs[0]; addMemory(BOOKS[s.b][0] + " " + s.c1 + ":" + s.v1 + (s.c2 !== s.c1 ? "-" + s.c2 + ":" + s.v2 : s.v2 !== s.v1 ? "-" + s.v2 : "")); paintCurrent(true); },
  "mem-del": el => { const m = Store.get("memory"); m.items = m.items.filter(x => x.r !== el.dataset.r); Store.save("memory"); paintCurrent(true); },
  "mem-review": () => { const t = dayKey(); MEM = { q: Store.get("memory").items.filter(x => x.due <= t), i: 0, show: false, hint: false }; paintCurrent(false); },
  "mem-show": () => { MEM.show = true; paintCurrent(true); },
  "mem-hint": () => { MEM.hint = true; paintCurrent(true); },
  "mem-quit": () => { MEM = null; paintCurrent(false); },
  "mem-grade": el => {
    const it = MEM.q[MEM.i], ok = el.dataset.ok === "1", gaps = [0, 1, 3, 7, 14, 30];
    it.box = ok ? Math.min(5, it.box + 1) : 0; it.due = addDays(dayKey(), ok ? gaps[it.box] : 1);
    const pr = Store.get("prog"); addDay(pr); Store.save("prog"); Store.save("memory");
    MEM.i++; MEM.show = false; MEM.hint = false; paintCurrent(false);
  },
  "sr-t": el => { SR.t = +el.dataset.t; $$("[data-act=sr-t]").forEach(b => b.setAttribute("aria-pressed", b === el)); runSearch(); },
  "sr-try": el => { SR.q = el.dataset.q; $("#q").value = SR.q; runSearch(); },
  "sr-more": () => { SR.n += 100; runSearch(); },
  export: () => {
    const md2 = exportMD();
    if (CAP.downloads) CAP.downloads.save({ filename: "lighthouse-notes.md", data: md2 }).then(() => toast("Exported")).catch(e => { if (!e || e.code !== "declined") copyText(md2); });
    else copyText(md2);
  },
  "reset-all": async () => {
    if (!(await confirmBox("Erase everything?", "This removes all highlights, bookmarks, notes, study answers, plan progress, prayers and memory verses. It can't be undone.", "Erase everything", true))) return;
    for (const k of Object.keys(Store.docs)) { Store.docs[k] = withDef(k, k === "prefs" ? { tr: Store.get("prefs").tr } : null); Store.save(k); }
    toast("All data erased"); go("#home");
  }
};
function addMemory(r) {
  const m = Store.get("memory");
  if (m.items.some(x => x.r === r)) { toast("Already in your memory verses"); return; }
  m.items.push({ r, ts: Date.now(), box: 0, due: dayKey() }); Store.save("memory"); toast("Added to memory verses");
}
function exportMD() {
  const marks = Store.get("marks"), notes = Store.get("notes").n, j = Store.get("journal"), m = Store.get("memory");
  const ref = k => { const [b, c, v] = k.split("_").map(Number); return bookName(b, c) + " " + c + ":" + v; };
  let s = `# Lighthouse: my notes\n\nExported ${new Date().toLocaleDateString()}\n\n## Notes\n\n`;
  s += Object.keys(notes).map(k => `- **${notes[k].r || ref(k)}**: ${notes[k].t.replace(/\n/g, " ")}`).join("\n") || "None yet.";
  s += `\n\n## Highlights\n\n` + (Object.keys(marks.hl).map(k => `- ${ref(k)} (${HL[marks.hl[k]].toLowerCase()})`).join("\n") || "None yet.");
  s += `\n\n## Bookmarks\n\n` + (Object.keys(marks.bm).map(k => `- ${ref(k)}`).join("\n") || "None yet.");
  s += `\n\n## Prayer journal\n\n` + (j.items.map(x => `- ${x.t.replace(/\n/g, " ")} (added ${fmtDate(x.ts)}${x.ans ? ", answered " + fmtDate(x.ans) : ""})`).join("\n") || "None yet.");
  s += `\n\n## Memory verses\n\n` + (m.items.map(x => `- ${formatRef(x.r)}`).join("\n") || "None yet.");
  for (const k of Object.keys(Store.docs).filter(k => k.indexOf("ans-") === 0)) {
    const sd = studyById(k.slice(4)), a = Store.docs[k]; if (!sd) continue;
    const rows = [];
    sd.sessions.forEach((x, i) => [["o", x.obs], ["i", x.int], ["a", x.app]].forEach(([q, arr]) => arr.forEach((qq, jj) => { const v = a[i + "_" + q + jj]; if (v && v.trim()) rows.push(`- *Session ${i + 1}: ${qq}*\n  ${v.replace(/\n/g, " ")}`); })));
    if (rows.length) s += `\n\n## Study: ${sd.title}\n\n` + rows.join("\n");
  }
  return s + "\n";
}

// ================= events =================
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (el) { const fn = ACTS[el.dataset.act]; if (fn) { if (el.tagName === "A" && el.dataset.act !== "sheet-close-nav") e.preventDefault(); fn(el, e); } return; }
  const v = e.target.closest("#chtext .v");
  if (v) { if (window.getSelection && String(window.getSelection()).length > 2) return; toggleVerse(+v.dataset.v); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { if ($("#layer").firstChild) closeSheet(); else if (R.sel.size) clearSel(); return; }
  const tag = (document.activeElement || {}).tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || $("#layer").firstChild) return;
  if ($("#chtext") && (e.key === "ArrowRight" || e.key === "ArrowLeft") && !e.metaKey && !e.altKey && !e.ctrlKey) chapNav(e.key === "ArrowRight" ? 1 : -1);
});
window.addEventListener("hashchange", route);

Store.init();
route();
initCaps();
