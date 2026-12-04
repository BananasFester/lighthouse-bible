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
  prog: { st: {}, pl: {}, rd: {}, sto: {}, days: [] },
  journal: { items: [] },
  memory: { items: [] },
  profiles: { list: [] }
};

// ================= storage: this device + the viewer's Claude account =================
const LS = "lampbible:";
const lsGet = k => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } };
const lsDel = k => { try { localStorage.removeItem(LS + k); } catch (e) { /* storage unavailable */ } };
const lsKeys = () => { try { return Object.keys(localStorage).filter(k => k.indexOf(LS) === 0).map(k => k.slice(LS.length)); } catch (e) { return []; } };
const stable = o => JSON.stringify(o, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, x) => { a[x] = v[x]; return a; }, {}) : v);
const withDef = (k, v) => DEF[k] ? Object.assign(clone(DEF[k]), v || {}) : (v || {});

// Each person in the family has their own docs. The first person keeps the original keys (prefs, marks...),
// so nothing saved before profiles existed is lost; everyone else's keys start with "p-<id>-".
// The profile list and studies made with Claude are shared by the whole family.
const isShared = k => k === "profiles" || k.indexOf("cs-") === 0;
// Is this stored id one of the synced docs (and not a device setting such as who, ui or fam)?
const isDocId = id => isShared(id) || ownKey(id.replace(PERSONAL, ""));

// ---- family sync for the installed app ----
// Inside Claude, docs sync to the viewer's Claude account. The installed app (GitHub Pages) has no account,
// so a family can sync through its own small server instead (worker/sync.js), named by a family code that
// people type on each device. SYNC_URL is that server's address; family sync is hidden while it's empty.
const SYNC_URL = "https://lighthouse-sync.lighthouse-bible.workers.dev";
const syncURL = () => window.__LH_SYNC || SYNC_URL;
const hasClaude = () => !!(window.claude && typeof window.claude.use === "function");
const famOK = () => !!syncURL() && !hasClaude();
const famCode = () => (lsGet("fam") || {}).code || "";
const CODE_AB = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const normCode = v => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const fmtCode = c => c.replace(/(.{4})(?=.)/g, "$1-");
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(12)), n => CODE_AB[n % CODE_AB.length]).join("");
// Looks like the Claude db collection to Store (doc(id).set and delete, and onSnapshot), so the same
// syncing code serves both. It asks the server for changes every 15 seconds while the app is open.
function famCol(base, code) {
  const cache = new Map();
  let since = 0, timer = null, live = true, busy = false, ready = false;
  const fail = res => { const e = new Error("sync " + (res ? res.status : "offline")); e.code = res && res.status === 413 ? "quota_exceeded" : "unavailable"; return e; };
  const req = async (method, path, body) => {
    let res;
    try { res = await fetch(base + path, { method, headers: body ? { "X-Family": code, "Content-Type": "application/json" } : { "X-Family": code }, body, cache: "no-store" }); }
    catch (e) { throw fail(null); }
    if (!res.ok) throw fail(res);
    return res.json();
  };
  return {
    doc: id => ({
      set: async d => { await req("PUT", "/doc/" + encodeURIComponent(id), JSON.stringify(d)); cache.set(id, d); },
      delete: async () => { await req("DELETE", "/doc/" + encodeURIComponent(id)); cache.delete(id); }
    }),
    onSnapshot(next) {
      const snap = () => ({ docs: Array.from(cache, ([id, d]) => ({ id, data: () => d })), metadata: { fromCache: false } });
      const pull = async () => {
        if (!live || busy) return;
        busy = true;
        try {
          let changed = !ready, j;
          do {
            j = await req("GET", "/pull?since=" + since);
            for (const d of j.docs) {
              since = Math.max(since, d.seq);
              if (d.data == null) changed = cache.delete(d.id) || changed;
              else { cache.set(d.id, d.data); changed = true; }
            }
          } while (j.more && live);
          ready = true;
          if (changed && live) next(snap());
        } catch (e) { /* offline: the next tick tries again */ }
        busy = false;
      };
      const tick = () => {
        clearTimeout(timer);
        if (!live) return;
        pull().then(() => { if (live) { clearTimeout(timer); timer = setTimeout(tick, document.hidden ? 60000 : 15000); } });
      };
      const wake = () => { if (!document.hidden) tick(); };
      document.addEventListener("visibilitychange", wake); addEventListener("online", wake); addEventListener("focus", wake);
      tick();
      return () => { live = false; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); removeEventListener("online", wake); removeEventListener("focus", wake); };
    }
  };
}
const PERSONAL = /^p-[a-z0-9]+-/;
const Store = {
  docs: {}, ns: "", out: {}, writing: {}, timers: {}, have: new Set(), gone: new Set(), kind: "", pushAll: false,
  // ids saved here but not yet sent up, kept on the device so a reload or a closed app can't lose them
  pend: new Set(lsGet("pend") || []),
  setPend(id, on) { if (on === this.pend.has(id)) return; if (on) this.pend.add(id); else this.pend.delete(id); lsSet("pend", [...this.pend]); }, col: null, state: "local", confirmed: false,
  sid(k) { return isShared(k) ? k : this.ns + k; },
  keyOf(id) {
    if (isShared(id)) return id;
    if (this.ns) return id.indexOf(this.ns) === 0 ? id.slice(this.ns.length) : null;
    return PERSONAL.test(id) ? null : id;
  },
  load(ns) {
    this.ns = ns || ""; this.docs = {};
    for (const k in DEF) this.docs[k] = withDef(k, lsGet(this.sid(k)));
    for (const id of lsKeys()) { const k = this.keyOf(id); if (k && (k.indexOf("ans-") === 0 || k.indexOf("cs-") === 0)) this.docs[k] = lsGet(id) || {}; }
  },
  get(k) { if (!this.docs[k]) this.docs[k] = withDef(k, null); return this.docs[k]; },
  save(k) {
    const id = this.sid(k);
    lsSet(id, this.docs[k]);
    this.out[id] = this.docs[k]; this.gone.delete(id); this.setPend(id, true);
    if (this.col && this.confirmed) this.schedule(id, 700);
  },
  schedule(id, ms) { clearTimeout(this.timers[id]); this.timers[id] = setTimeout(() => this.flush(id), ms); },
  async flush(id) {
    if (!this.col || this.writing[id] || !(id in this.out)) return;
    const data = this.out[id]; delete this.out[id];
    this.writing[id] = true;
    let ok = true;
    try { await this.col.doc(id).set(clone(data)); }
    catch (e) { ok = false; this.fail(id, data, e); }
    this.writing[id] = false;
    if (ok && !(id in this.out)) this.setPend(id, false);
    if (ok && id in this.out && this.col) this.schedule(id, 400);
  },
  fail(id, data, e) {
    const code = e && e.code;
    if (!(id in this.out)) this.out[id] = data;
    if (code === "unavailable") { this.schedule(id, 1500 + Math.random() * 2500); return; }
    if (code === "quota_exceeded") { toast("Your synced storage is full. Remove some notes or highlights."); return; }
    if (code === "resource_exhausted") { this.schedule(id, 8000); return; }
    this.goLocal();
  },
  // Send up what this device has and the account doesn't: the first sync, and a person's data the first time they're chosen.
  upload() {
    for (const k in this.docs) { const id = this.sid(k); if (!this.have.has(id) && stable(this.docs[k]) !== stable(withDef(k, null))) this.out[id] = this.docs[k]; }
    for (const id in this.out) this.schedule(id, 300);
  },
  // Send up every doc on this device that the account doesn't have, everyone's: used when a family code is made.
  uploadAll() {
    for (const id of lsKeys()) { if (this.have.has(id) || !isDocId(id)) continue; const v = lsGet(id); if (v != null) this.out[id] = v; }
    for (const id in this.out) this.schedule(id, 300);
  },
  // Erase a doc on this device and in the account (used when someone is removed from the family).
  drop(id) {
    lsDel(id); delete this.out[id]; clearTimeout(this.timers[id]); this.gone.add(id); this.setPend(id, false);
    if (this.col && this.have.has(id)) { const d = this.col.doc(id); if (d && typeof d.delete === "function") Promise.resolve(d.delete()).catch(() => {}); }
  },
  goLocal() { this.col = null; this.state = "local"; if (this.unsub) { try { this.unsub(); } catch (e) {} this.unsub = null; } syncUI(); },
  async connect() {
    if (!hasClaude()) {
      if (famOK() && famCode()) { this.kind = "family"; this.attach(famCol(syncURL(), famCode())); }
      return;
    }
    this.kind = "claude";
    this.state = "connecting"; syncUI();
    let db = null, user = null, id = null;
    try { [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]); } catch (e) {}
    if (db && user) { try { id = await user.id(); } catch (e) {} }
    if (!db || !id) { this.state = "local"; syncUI(); return; }
    let col;
    try { col = db.collection("data/users/" + id); } catch (e) { this.state = "local"; syncUI(); return; }
    this.attach(col);
  },
  attach(col) {
    this.col = col; this.confirmed = false; this.have = new Set(); this.state = "connecting"; syncUI();
    // changes from an earlier visit that never went up: they win over the account's older copy
    for (const id of [...this.pend]) { if (id in this.out) continue; const v = lsGet(id); if (v != null) this.out[id] = v; else this.setPend(id, false); }
    const timer = setTimeout(() => { if (!this.confirmed) { this.state = "slow"; syncUI(); } }, 10000);
    this.unsub = this.col.onSnapshot(snap => {
      let changed = false, people = false;
      this.have = new Set(snap.docs.map(d => d.id));
      for (const d of snap.docs) {
        const id = d.id, data = d.data();
        if (!data || id in this.out || this.writing[id] || this.gone.has(id)) continue;
        const k = this.keyOf(id);
        // another person's doc: keep this device's copy current, so switching to them needs no wait
        if (k == null) { if (stable(data) !== stable(lsGet(id))) lsSet(id, data); continue; }
        const next = withDef(k, clone(data));
        if (stable(next) !== stable(this.docs[k])) { this.docs[k] = next; lsSet(id, next); if (k === "profiles") people = true; else changed = true; }
      }
      if (!snap.metadata.fromCache && !this.confirmed) {
        this.confirmed = true; clearTimeout(timer); this.state = "cloud";
        this.upload();
        if (this.pushAll) { this.pushAll = false; this.uploadAll(); }
        syncUI();
      }
      if (people) peopleChanged();
      else if (changed) remoteRefresh();
    }, () => { clearTimeout(timer); this.goLocal(); });
  }
};
function syncUI() { const el = $("#sync"); if (el) el.innerHTML = syncHTML(); }
function syncHTML() {
  const s = Store.state;
  const m = Store.kind === "family" && s !== "local" ? (s === "cloud" ? ["var(--ok)", "Family sync is on. Profiles and progress follow your family to every device with your family code."]
      : s === "connecting" ? ["var(--gilt)", "Connecting to family sync..."]
      : ["var(--warn)", "Can't reach family sync right now. Changes are saved on this device and will sync when it reconnects."])
    : s === "cloud" ? ["var(--ok)", "Synced to your Claude account. Your notes follow you to any device."]
    : s === "connecting" ? ["var(--gilt)", "Connecting to your Claude account..."]
    : s === "slow" ? ["var(--warn)", "Can't reach sync right now. Changes are saved on this device and will sync when it reconnects."]
    : ["var(--ink3)", "Saved on this device only."];
  return `<span class="dot" style="background:${m[0]}"></span><span>${m[1]}</span>`;
}

// ================= capabilities =================
const CAP = { sample: null, tts: null, downloads: null, sampleKnown: false };
function initCaps() {
  if ("speechSynthesis" in window) root.classList.add("can-listen");
  if (VOICE.size && (window.AudioContext || window.webkitAudioContext)) root.classList.add("can-hear");
  if (!hasClaude()) { Store.connect(); return; }
  window.claude.use("sample").then(s => { CAP.sample = s; CAP.sampleKnown = true; askUI(); if (curHash === "studies-new") paintCurrent(true); }).catch(() => { CAP.sampleKnown = true; });
  window.claude.use("tts").then(t => {
    if (!t) return;
    CAP.tts = t; root.classList.add("can-listen");
    try { t.onLine(({ id }) => Player.onLine(id)); t.onState(st => Player.onState(st)); } catch (e) {}
  }).catch(() => {});
  window.claude.use("downloads").then(d => { CAP.downloads = d; }).catch(() => {});
  Store.connect();
}

// Ask Claude shows when Claude is here and the person reading may use it (parents can turn it off for a child).
const canAsk = () => !!CAP.sample && askOK();
const askUI = () => root.classList.toggle("can-ask", canAsk());

// ================= people: family profiles =================
// A profile: { id, name, age, ageYr (the year the age was given), sex: "b" | "g" | "", color, ask, main }.
// The main profile is the first one made: it owns everything saved before profiles existed.
const AV = ["#e8705a", "#e5a12f", "#3fa796", "#4285c4", "#8a6fd1", "#d9628f", "#5f8f6c", "#c47a3a"];
const ME = { p: null, picking: false, chosen: false };
const people = () => Store.get("profiles").list;
const personById = id => people().find(x => x.id === id);
const nsOf = x => !x || x.main ? "" : "p-" + x.id + "-";
const ageOf = x => x && x.age != null && x.age !== "" ? +x.age + Math.max(0, new Date().getFullYear() - (x.ageYr || new Date().getFullYear())) : null;
// Kids 12 and under get the kids' home; their age shapes Ask Claude too.
const kidAge = () => { const a = ageOf(ME.p); return a != null && a <= 12 ? a : 0; };
const teenAge = () => { const a = ageOf(ME.p); return a != null && a > 12 && a < 18 ? a : 0; };
const askOK = () => !kidAge() || ME.p.ask !== false;
// How a child's stories are told: 1 Listen (still learning to read), 2 Read along, 3 Read the Bible.
// Age picks it (up to 7, 8 and 9, 10 to 12) unless a parent chose one in the child's profile (slv).
const autoLv = a => a == null ? 2 : a <= 7 ? 1 : a <= 9 ? 2 : 3;
const storyLv = (x = ME.p) => x && x.slv ? x.slv : autoLv(ageOf(x));
const LV_NAME = { 1: "Listen", 2: "Read along", 3: "Read the Bible" };
const LV_HINT = { 1: "Stories are read aloud in big, simple words, with a game for learning to read.", 2: "A short retelling to read, then the verses from the Bible, with word games.", 3: "The whole Bible passage, harder questions, and the whole verse to build." };
const firstName = x => String(x && x.name || "").trim().split(/\s+/)[0];
const avatar = (x, cls) => `<span class="av${cls ? " " + cls : ""}" style="--av:${AV[(x && x.color) || 0] || AV[0]}" aria-hidden="true">${esc((Array.from(String(x && x.name || "?").trim())[0] || "?").toUpperCase())}</span>`;
function personLine(x) {
  const a = ageOf(x);
  const m = x.main ? " · Main profile" : "";
  if (a == null) return x.main ? "Main profile" : "";
  return "Age " + a + (a <= 12 ? " · Kid · " + LV_NAME[storyLv(x)] : a < 18 ? " · Teen" : "") + m;
}
// Kids get four simple tabs; everyone else gets the full set.
let TABS0 = "";
const KID_TABS = `<a href="#home" data-tab="home"><svg class="i" aria-hidden="true"><use href="#i-map"/></svg>Path</a>
  <a href="#verses" data-tab="verses"><svg class="i" aria-hidden="true"><use href="#i-anchor"/></svg>Verses</a>
  <a href="#bible" data-tab="bible"><svg class="i" aria-hidden="true"><use href="#i-book"/></svg>Bible</a>
  <a href="#me" data-tab="me"><svg class="i" aria-hidden="true"><use href="#i-user"/></svg>Me</a>`;
function applyPerson() {
  const kid = !!kidAge(), tabs = $("#tabs");
  root.classList.toggle("kid", kid);
  if (!TABS0) TABS0 = tabs.innerHTML;
  tabs.innerHTML = kid ? TABS0.slice(0, TABS0.indexOf("<a ")) + KID_TABS : TABS0;
  tabs.classList.toggle("k4", kid);
  if (!kid) L = null;
  askUI();
}
function startPeople() {
  const list = people();
  ME.p = personById(lsGet("who")) || list.find(x => x.main) || null;
  if (ME.p && !ME.p.main) { Store.load(nsOf(ME.p)); ME.p = personById(ME.p.id); }
  // after an update reload the same person carries on, without being asked again
  const upd = lsGet("upd");
  ME.chosen = !!(ME.p && upd && Date.now() - upd.ts < 120000);
  ME.picking = list.length > 1 && !ME.chosen;
  applyPerson();
}
// Switch to a person: their own notes, progress and settings load in place of the last person's.
function setPerson(id) {
  const x = personById(id); if (!x) return;
  const switching = !ME.p || ME.p.id !== x.id;
  ME.p = x; ME.picking = false; ME.chosen = true; lsSet("who", x.id);
  if (switching) {
    if ($("#layer").firstChild) closeSheet(true);
    if (Player.on) Player.stop();
    // loading re-reads the profile list, so look the person up again in the new copy
    Store.load(nsOf(x)); ME.p = personById(x.id) || x; if (Store.confirmed) Store.upload();
    MEM = null; R.plan = null; L = null;
    Object.assign(UI, { lvl: kidAge() ? 1 : 0, topic: "", sq: "", nq: "", hlc: 0, jtab: "a" }); saveUI();
  }
  applyPerson();
  // the page that was open may be someone else's, so each person starts at their own home
  go("#home");
}
// The profile list changed on another device.
function peopleChanged() {
  const list = people();
  if (ME.p && !personById(ME.p.id)) {
    const main = list.find(x => x.main) || null;
    ME.p = main; Store.load(nsOf(main)); if (Store.confirmed) Store.upload();
  } else if (ME.p) {
    ME.p = personById(ME.p.id);
    if (nsOf(ME.p) !== Store.ns) { Store.load(nsOf(ME.p)); MEM = null; R.plan = null; }
  } else ME.p = list.find(x => x.main) || null;
  if (!ME.chosen && list.length > 1) ME.picking = true;
  applyPerson();
  paintCurrent(!ME.picking);
}
function vWho() {
  const list = people(), d = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  return {
    tab: "", top: `<span class="brand">${MARK}Lighthouse</span>${ME.chosen ? `<button class="tb" data-act="who-close" aria-label="Close">${ico("x")}</button>` : ""}`,
    body: `<section class="hero" aria-label="Welcome">${HERO}
      <div class="hero-txt"><div class="d">${esc(d)}</div><h2>Who's reading today?</h2><p>There's a light on for you.</p></div>
      <svg class="hero-edge" viewBox="0 0 400 22" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14 C 50 4 110 22 190 12 S 330 2 400 12 V22 H0 Z" style="fill:var(--bg)"/></svg></section>
      <div class="who" role="group" aria-label="Choose who is reading">${list.map(x => `<button class="whob${ME.p && ME.p.id === x.id ? " cur" : ""}" data-act="who-pick" data-id="${esc(x.id)}">${avatar(x, "lg")}<b>${esc(x.name)}</b><span>${esc(ageOf(x) != null && ageOf(x) < 18 ? "Age " + ageOf(x) : " ")}</span></button>`).join("")}
        <button class="whob add" data-act="who-add"><span class="av lg">${ico("plus")}</span><b>Add someone</b><span>&nbsp;</span></button></div>
      <p style="text-align:center;margin:18px 0 0"><button class="btn ghost" data-act="who-manage">${ico("users", "sm")}Manage family</button></p>`
  };
}
const PF = { sex: "", color: 0, slv: 0 };
function sheetPerson(id, first) {
  const x = id ? personById(id) : null, a = x ? ageOf(x) : null;
  Object.assign(PF, { sex: x ? x.sex || "" : "", color: x ? x.color || 0 : people().length % AV.length, slv: x ? x.slv || 0 : 0 });
  openSheet({
    title: x ? "Edit " + x.name : first ? "Let's start with you" : "Add someone",
    body: `${first ? `<p class="small muted" style="margin:0 0 16px">Everything you've saved so far stays with you. Next you can add your family, and each person gets their own notes, highlights and progress.</p>` : ""}
      <div class="field"><label for="pf-name">Name</label><input type="text" id="pf-name" value="${esc(x ? x.name : "")}" maxlength="24" autocomplete="off" autofocus></div>
      <div class="field"><label for="pf-age">Age <span class="faint" style="font-weight:500">${first ? "Optional" : ""}</span></label><input type="text" id="pf-age" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="${a == null ? "" : a}" style="max-width:120px"><div class="tiny muted" id="pf-hint" style="margin-top:6px;min-height:18px"></div></div>
      <div class="field" id="pf-sexf"><span class="lab">Boy or girl</span><div class="seg" role="group" aria-label="Boy or girl" style="max-width:260px"><button data-act="pf-sex" data-v="b" aria-pressed="${PF.sex === "b"}">Boy</button><button data-act="pf-sex" data-v="g" aria-pressed="${PF.sex === "g"}">Girl</button></div></div>
      <div class="field" id="pf-slvf"><span class="lab">Stories</span><div class="seg" role="group" aria-label="How stories are told">${[1, 2, 3].map(v => `<button data-act="pf-slv" data-v="${v}" aria-pressed="false">${v === 3 ? "Bible" : LV_NAME[v]}</button>`).join("")}</div><div class="tiny muted" id="pf-slvh" style="margin-top:6px"></div></div>
      <div class="field"><span class="lab">Color</span><div class="swatch" role="group" aria-label="Color">${AV.map((c, i) => `<button data-act="pf-color" data-i="${i}" aria-pressed="${PF.color === i}" aria-label="Color ${i + 1}" style="background:${c}"></button>`).join("")}</div></div>
      ${x && !x.main ? `<div class="field" style="border-top:1px solid var(--line);padding-top:14px"><span class="lab">Main profile</span><p class="tiny muted" style="margin:0 0 10px">${esc(firstName(people().find(y => y.main) || {}))} is the main profile now. It can't be removed, so it's best kept for a grown-up. Everyone keeps their own notes and progress.</p><button class="btn sec" data-act="pf-main" data-id="${esc(x.id)}">${ico("home", "sm")}Make ${esc(firstName(x))} the main profile</button></div>` : ""}
      <label class="toggle ask-only" id="pf-askf"><span><b>Can use Ask Claude</b><br><span class="tiny muted">Answers are written for their age.</span></span><input type="checkbox" id="pf-ask"${x && x.ask === false ? "" : " checked"}></label>`,
    foot: `${x && !x.main ? `<button class="btn ghost" data-act="pf-del" data-id="${esc(x.id)}" style="margin-right:auto;color:#b3263a">${ico("trash", "sm")}Remove</button>` : ""}<button class="btn sec" data-act="sheet-close">Cancel</button><button class="btn" data-act="pf-save" data-id="${x ? esc(x.id) : ""}">${x ? "Save" : first ? "Continue" : "Add"}</button>`
  });
  const ai = $("#pf-age"), fit = () => {
    const v = ai.value.trim(), n = /^\d+$/.test(v) ? +v : null;
    $("#pf-sexf").hidden = n == null || n >= 18;
    $("#pf-askf").hidden = n == null || n > 12;
    $("#pf-slvf").hidden = n == null || n > 12;
    slvUI(n);
    $("#pf-hint").textContent = n == null ? (v ? "Type the age as a number." : "") : first && n < 18 ? "This first profile is for you, the grown-up. You'll add your children next." : n <= 12 ? "Gets the kids' path of Bible stories, told the way you choose below." : n < 18 ? "Gets the full app, with Ask Claude answers for a teenager." : "";
  };
  ai.addEventListener("input", fit); fit();
}
// The Stories choice shows the level the age gives until a parent picks one.
function slvUI(n) {
  const v = PF.slv || autoLv(n);
  $$("#pf-slvf [data-act=pf-slv]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.v === v)));
  const h = $("#pf-slvh"); if (h) h.textContent = LV_HINT[v] + (PF.slv ? "" : " Set by age.");
}
function savePerson(id) {
  const name = $("#pf-name").value.trim().replace(/\s+/g, " ").slice(0, 24);
  if (!name) { toast("Type a name first"); $("#pf-name").focus(); return; }
  const av = $("#pf-age").value.trim();
  if (av && !/^\d+$/.test(av)) { toast("Type the age as a number"); $("#pf-age").focus(); return; }
  const age = av ? Math.max(1, Math.min(120, +av)) : null;
  const pr = Store.get("profiles"), vals = { name, age, ageYr: new Date().getFullYear(), sex: age != null && age < 18 ? PF.sex : "", color: PF.color, ask: $("#pf-ask").checked, slv: age != null && age <= 12 && PF.slv ? PF.slv : 0 };
  let x = id ? personById(id) : null;
  const isNew = !x;
  if (x) Object.assign(x, vals);
  else {
    x = Object.assign({ id: rid(), created: Date.now() }, vals);
    if (!pr.list.length) x.main = true;
    // a new child starts with larger text and simple answers
    else if (age != null && age <= 12) lsSet(nsOf(x) + "prefs", withDef("prefs", { fs: age < 9 ? 22 : 20, askLv: 1 }));
    pr.list.push(x);
  }
  Store.save("profiles");
  closeSheet(true);
  if (x.main && (!ME.p || ME.p.id === x.id)) { ME.p = x; ME.chosen = true; lsSet("who", x.id); }
  else if (ME.p && ME.p.id === x.id) ME.p = x;
  applyPerson();
  paintCurrent(true);
  toast(isNew ? (x.main ? "Welcome, " + firstName(x) + ". Now add your family." : firstName(x) + " was added") : "Saved");
}
// Make someone else the main profile. The main profile's docs use the plain keys (prefs, marks...), so the two
// people's docs trade places: each person keeps their own notes and progress.
const ownKey = k => (k in DEF && !isShared(k)) || k.indexOf("ans-") === 0;
async function makeMain(id) {
  const x = personById(id), m = people().find(y => y.main);
  if (!x || !m || x.main) return;
  if (Store.state === "connecting" || Store.state === "slow") { toast("Wait until sync connects, then try again"); return; }
  if (!(await confirmBox("Make " + x.name + " the main profile?", "The main profile can't be removed. " + firstName(x) + " and " + firstName(m) + " each keep their own notes, highlights and progress, and " + firstName(m) + " can be removed after this.", "Make main"))) return;
  const nx = nsOf(x), nm = "p-" + m.id + "-";
  const take = ns => { const o = {}; for (const id of lsKeys()) { const k = ns ? (id.indexOf(ns) === 0 ? id.slice(ns.length) : null) : (PERSONAL.test(id) ? null : id); if (k && ownKey(k)) o[k] = lsGet(id); } return o; };
  const a = take(""), b = take(nx), next = {};
  for (const k in a) next[nm + k] = a[k];
  for (const k in b) next[k] = b[k];
  for (const id of lsKeys()) if (id.indexOf(nm) === 0 && !(id in next)) lsDel(id);
  for (const id of [...Object.keys(a), ...Object.keys(b).map(k => nx + k)]) if (!(id in next)) Store.drop(id);
  for (const id in next) { lsSet(id, next[id]); Store.out[id] = next[id]; Store.gone.delete(id); Store.setPend(id, true); if (Store.col && Store.confirmed) Store.schedule(id, 200); }
  // the profile list goes up after the docs, so other devices find them in place
  delete m.main; x.main = true; Store.save("profiles");
  if ($("#layer").firstChild) closeSheet(true);
  ME.p = personById(ME.p.id) || x;
  Store.load(nsOf(ME.p)); MEM = null; R.plan = null;
  applyPerson(); paintCurrent(true);
  toast(firstName(x) + " is the main profile now");
}
// ---- family sync: make a code, join with one, stop ----
function famCard() {
  if (!famOK()) return "";
  const code = famCode();
  if (code) return `<div class="card famsync"><div class="row">${ico("refresh")}<span class="grow"><b>Family sync is on</b><br><span class="small muted">To add a phone or tablet, open Lighthouse on it, go to Me, then Family, tap Join with a code and type:</span></span></div>
    <div class="famcode"><span>${esc(fmtCode(code))}</span><button class="ibtn" data-act="fam-copy" aria-label="Copy the family code">${ico("copy", "sm")}</button></div>
    <p class="tiny muted" style="margin:0 0 6px">Anyone with this code can see and change your family's profiles and progress, so share it only with your family.</p>
    <button class="btn ghost" data-act="fam-stop" style="padding-left:0">Stop syncing on this device</button></div>`;
  return `<div class="card famsync"><div class="row">${ico("refresh")}<span class="grow"><b>Use Lighthouse on more devices</b><br><span class="small muted">${people().length ? "Make a family code, then type it on your other phones and tablets. Everyone picks their name and keeps going where they left off." : "Already set up your family on another phone or tablet? Join with its family code."}</span></span></div>
    <div class="pacts">${people().length ? `<button class="btn" data-act="fam-create">${ico("plus", "sm")}Make a family code</button>` : ""}<button class="btn sec" data-act="fam-join">${ico("link", "sm")}Join with a code</button></div></div>`;
}
function famCreate() {
  const code = newCode();
  lsSet("fam", { code });
  Store.goLocal(); Store.pushAll = true; Store.connect();
  paintCurrent(true);
  openSheet({
    title: "Your family code",
    body: `<div class="famcode big"><span>${esc(fmtCode(code))}</span><button class="ibtn" data-act="fam-copy" aria-label="Copy the family code">${ico("copy", "sm")}</button></div>
      <p class="small muted" style="margin:0 0 8px">On each phone or tablet: open Lighthouse, go to Me, then Family, tap <b>Join with a code</b> and type this code. You'll find it here again any time.</p>
      <p class="tiny muted" style="margin:0">Keep it within your family: anyone with the code can see and change your family's profiles and progress.</p>`,
    foot: `<button class="btn" data-act="sheet-close">Done</button>`
  });
}
function sheetFamJoin() {
  openSheet({
    title: "Join your family",
    body: `<p class="small muted" style="margin:0 0 14px">Type the family code from a device that already has your family. It's under Me, then Family.</p>
      <div class="field"><label for="fam-in">Family code</label><input type="text" id="fam-in" class="famin" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="20" placeholder="ABCD-EFGH-JKMN"></div>`,
    foot: `<button class="btn sec" data-act="sheet-close">Cancel</button><button class="btn" data-act="fam-join-go">Join</button>`
  });
  setTimeout(() => { const i = $("#fam-in"); if (i) { i.focus(); i.addEventListener("keydown", e => { if (e.key === "Enter") famJoin(i.value); }); } }, 50);
}
async function famJoin(raw) {
  const code = normCode(raw);
  if (code.length !== 12) { toast("A family code has 12 letters and numbers"); return; }
  let j;
  try { const r = await fetch(syncURL() + "/pull?since=0", { headers: { "X-Family": code }, cache: "no-store" }); if (!r.ok) throw new Error(); j = await r.json(); }
  catch (e) { toast("Couldn't reach family sync. Check your connection."); return; }
  if (!j.docs.some(d => d.id === "profiles" && d.data)) { toast("No family has that code. Check it and try again."); return; }
  const local = lsKeys().filter(isDocId);
  const mine = people().length > 0 || local.some(id => { const k = isShared(id) ? id : id.replace(PERSONAL, ""); return k !== "prefs" && stable(lsGet(id)) !== stable(withDef(k, null)); });
  if (mine && !(await confirmBox("Join this family?", "The profiles, notes and progress saved on this device will be replaced by your family's.", "Join"))) return;
  Store.goLocal(); Store.kind = "";
  for (const id of local) lsDel(id);
  Store.out = {}; Store.pend = new Set(); lsDel("pend");
  lsDel("who"); lsSet("fam", { code });
  Store.load(""); Object.assign(ME, { p: null, chosen: false, picking: false }); MEM = null; R.plan = null; L = null;
  applyPerson();
  if ($("#layer").firstChild) closeSheet(true);
  go("#home");
  toast("Joining your family...");
  Store.connect();
}
async function famStop() {
  if (!(await confirmBox("Stop syncing on this device?", "Everything stays on this device, but changes here won't reach your family's other devices, and theirs won't come here.", "Stop syncing"))) return;
  lsDel("fam"); Store.goLocal(); Store.kind = "";
  paintCurrent(true);
  toast("Family sync is off on this device");
}
async function removePerson(id) {
  const x = personById(id); if (!x || x.main) return;
  if (!(await confirmBox("Remove " + x.name + "?", firstName(x) + "'s notes, highlights, progress, prayers and memory verses will be erased here and from your Claude account. Studies made with Claude stay.", "Remove", true))) return;
  const ns = nsOf(x), pr = Store.get("profiles");
  pr.list = pr.list.filter(y => y.id !== id); Store.save("profiles");
  const ids = new Set(lsKeys().filter(k => k.indexOf(ns) === 0)); for (const k of Store.have) if (k.indexOf(ns) === 0) ids.add(k);
  for (const k of ids) Store.drop(k);
  if (ME.p && ME.p.id === id) { ME.chosen = true; setPerson(pr.list.find(y => y.main).id); }
  else paintCurrent(true);
  toast(firstName(x) + " was removed");
}

// ================= updates (installed app) =================
// The installed app can sit open in the background for days. Each time it opens or comes back to the
// screen, it asks for version.json, and when a newer version is out it reloads into it at a calm
// moment: never in the middle of a lesson, a form or a sheet, and after waiting changes have synced.
const appBuild = () => window.__LH_BUILD || BUILD;
const UPD = { want: "", last: 0, going: false };
async function checkUpdate() {
  if (!appBuild() || hasClaude() || UPD.going || Date.now() - UPD.last < 10000) return;
  UPD.last = Date.now();
  let v;
  try { const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return; v = (await r.json()).v; } catch (e) { return; }
  if (!v || v === appBuild()) return;
  // tried this version a moment ago and still got the old page: wait instead of reloading again
  const tried = lsGet("upd") || {};
  if (tried.v === v && Date.now() - tried.ts < 10 * 60000) return;
  UPD.want = v;
  updateWhenCalm();
}
const calmNow = () => !L && !$("#layer").firstChild && !Player.on && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
async function updateWhenCalm() {
  if (!UPD.want || UPD.going || !calmNow()) return;
  UPD.going = true;
  // send what's waiting first (it's also kept on the device, so nothing is lost if this runs out of time)
  for (let i = 0; i < 30 && Store.col && Store.confirmed && (Object.keys(Store.out).length || Object.values(Store.writing).some(Boolean)); i++) {
    Object.keys(Store.out).forEach(id => Store.flush(id));
    await new Promise(r => setTimeout(r, 100));
  }
  // let a new service worker take over first, so the reload gets the new page
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) { await reg.update(); if (reg.installing || reg.waiting) await new Promise(r => { navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }); setTimeout(r, 4000); }); }
  } catch (e) {}
  lsSet("upd", { v: UPD.want, ts: Date.now() });
  location.reload();
}
function startUpdates() {
  if (!appBuild() || hasClaude()) return;
  const last = lsGet("upd");
  if (last && last.v === appBuild() && Date.now() - last.ts < 120000) { lsDel("upd"); setTimeout(() => toast("Lighthouse is up to date"), 800); }
  setTimeout(checkUpdate, 1500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkUpdate(); });
  addEventListener("focus", checkUpdate);
  setInterval(() => { if (document.hidden) return; if (UPD.want) updateWhenCalm(); else if (Date.now() - UPD.last > 10 * 60000) checkUpdate(); }, 5000);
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
  if (h === "home") return kidAge() ? vKidHome() : vHome();
  if (h === "bible") return vReader();
  if ((m = h.match(/^read-([0-9a-z]{3})-(\d+)(?:-(\d+))?$/)) && BOOK_INDEX[m[1].toUpperCase()] != null) return vReader(BOOK_INDEX[m[1].toUpperCase()], +m[2], m[3] ? +m[3] : 0);
  if (h === "studies") return vStudies();
  if (h === "studies-new") return vBuilder();
  if ((m = h.match(/^studies-l([1-4])$/))) { UI.lvl = +m[1]; saveUI(); return vStudies(); }
  if ((m = h.match(/^learn-(.+)$/))) return vLesson(m[1]);
  if (h === "verses") return kidAge() ? vKidVerses() : vMeSub("memory");
  if ((m = h.match(/^study-(.+)-s(\d+)$/))) return vSession(m[1], +m[2] - 1);
  if ((m = h.match(/^study-(.+)$/))) return vStudy(m[1]);
  if (h === "plans") return vPlans();
  if ((m = h.match(/^plan-(.+)$/))) return vPlan(m[1]);
  if (h === "me") return kidAge() ? vKidMe() : vMe();
  if ((m = h.match(/^me-(\w+)$/))) return vMeSub(m[1]);
  if (h === "search") return vSearch();
  return kidAge() ? vKidHome() : vHome();
}
function paintCurrent(keep) {
  const h = (location.hash || "#home").slice(1) || "home";
  if (!keep && curHash) scrollMem[curHash] = window.scrollY;
  const y = window.scrollY;
  if (!keep) clearSel();
  const v = ME.picking ? vWho() : viewFor(h);
  curView = v;
  document.body.classList.toggle("picking", ME.picking);
  document.body.classList.toggle("lesson", !!v.lesson);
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
// The harbor scene is drawn from seeded random numbers, so it looks hand made but is the same on every visit.
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const f1 = n => n.toFixed(1);
// Smooth curve through points (Catmull-Rom as cubic Beziers).
const smooth = pts => {
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d;
};
// An uneven wave line: crests and troughs of varied width and height, plus foam on some crests.
const waveLine = (y, amp, seed, step) => {
  const r = seeded(seed), pts = [];
  for (let x = -30, up = true; x < 830; x += step * (0.65 + r() * 0.7), up = !up) pts.push([x, y + (up ? -1 : 0.75) * amp * (0.45 + r() * 0.75)]);
  pts.push([840, y]);
  let foam = "";
  pts.forEach(([x, py], i) => {
    if (py >= y || r() < 0.3) return;
    const w = 7 + r() * 10, dip = (y - py) * 0.55;
    foam += `M${f1(x - w)} ${f1(py + dip)}Q${f1(x - w * 0.2)} ${f1(py - 0.4)} ${f1(x + w * 0.9)} ${f1(py + dip * 0.8)}`;
    if (r() < 0.5) foam += `M${f1(x + w + 3)} ${f1(py + dip + 1.5)}h${f1(2 + r() * 4)}`;
  });
  return { d: smooth(pts), foam, pts };
};
const yAt = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; };
const STARS = (() => {
  const r = seeded(7); let h = "";
  for (let i = 0; i < 95; i++) {
    const x = r() * 800, y = Math.pow(r(), 1.35) * 140, big = r() > 0.93, rad = big ? 1.2 + r() * 0.5 : 0.3 + r() * 0.75, op = 0.4 + r() * 0.6;
    if (Math.hypot(x - 600, y - 34) > 26) h += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${rad.toFixed(2)}" opacity="${op.toFixed(2)}"/>`;
  }
  for (const [x, y, k] of [[470, 26, 1], [548, 98, 0.75], [770, 34, 1.1], [250, 22, 0.9], [118, 66, 0.8], [652, 128, 0.65], [372, 58, 0.7]]) {
    const a = 4.2 * k, c = 0.55 * k;
    h += `<circle cx="${x}" cy="${y}" r="${f1(6 * k)}" fill="url(#hstar)"/><path d="M${x} ${f1(y - a)}Q${f1(x + c)} ${f1(y - c)} ${f1(x + a)} ${y}Q${f1(x + c)} ${f1(y + c)} ${x} ${f1(y + a)}Q${f1(x - c)} ${f1(y + c)} ${f1(x - a)} ${y}Q${f1(x - c)} ${f1(y - c)} ${x} ${f1(y - a)}Z"/>`;
  }
  return h;
})();
const RIPPLES = (() => {
  const r = seeded(31); let h = "";
  for (let i = 0; i < 30; i++) { const x = r() * 800, y = 165 + r() * 30, l = 5 + r() * 14; h += `M${f1(x)} ${f1(y)}q${f1(l / 2)} -${(0.6 + r()).toFixed(1)} ${f1(l)} 0`; }
  return h;
})();
// broken reflections on the water under the sun and the moon
const GLINTS = cx => { const r = seeded(cx); let h = ""; for (let y = 164; y < 198; y += 2.6 + r() * 3.2) { const w = (2 + r() * 10) * (1 - (y - 164) / 60), x = cx - w / 2 + (r() - 0.5) * 26; h += `M${f1(x)} ${f1(y)}h${f1(w)}`; } return h; };
const HERO = (() => {
  const mid = waveLine(207, 5.5, 11, 52), front = waveLine(233, 6.5, 23, 64);
  const boatX = 148, boatY = Math.min(yAt(mid.pts, 472 + boatX), yAt(mid.pts, 508 + boatX)) - 196.5;
  return `<svg class="scene" viewBox="0 0 800 250" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs>
<linearGradient id="hsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky1)"/><stop offset=".6" style="stop-color:var(--sky2)"/><stop offset="1" style="stop-color:var(--sky3)"/></linearGradient>
<radialGradient id="hsun"><stop offset="0" style="stop-color:#fff6dc"/><stop offset=".3" style="stop-color:#ffdc95;stop-opacity:.85"/><stop offset="1" style="stop-color:#ffdc95;stop-opacity:0"/></radialGradient>
<radialGradient id="hglow"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.95"/><stop offset=".28" style="stop-color:var(--lamp);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></radialGradient>
<radialGradient id="hstar"><stop offset="0" style="stop-color:#fff;stop-opacity:.45"/><stop offset="1" style="stop-color:#fff;stop-opacity:0"/></radialGradient>
<radialGradient id="hmoonglow"><stop offset=".35" style="stop-color:#f7efd9;stop-opacity:.22"/><stop offset="1" style="stop-color:#f7efd9;stop-opacity:0"/></radialGradient>
<radialGradient id="hcloud"><stop offset="0" style="stop-color:#fff;stop-opacity:.8"/><stop offset=".55" style="stop-color:#fff;stop-opacity:.45"/><stop offset="1" style="stop-color:#fff;stop-opacity:0"/></radialGradient>
<radialGradient id="hbeam" fx=".99" fy=".5"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.85"/><stop offset=".25" style="stop-color:var(--lamp);stop-opacity:.34"/><stop offset=".6" style="stop-color:var(--lamp);stop-opacity:.08"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></radialGradient>
<radialGradient id="hbeamR" fx=".01" fy=".5"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.8"/><stop offset=".4" style="stop-color:var(--lamp);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></radialGradient>
<linearGradient id="htower" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:#fff;stop-opacity:.22"/><stop offset=".3" style="stop-color:#fff;stop-opacity:0"/><stop offset=".6" style="stop-color:#000;stop-opacity:0"/><stop offset="1" style="stop-color:#000;stop-opacity:.2"/></linearGradient>
<mask id="hmoon"><circle cx="600" cy="34" r="13" fill="#fff"/><circle cx="606" cy="29" r="11.5" fill="#000"/></mask></defs>
<rect width="800" height="250" fill="url(#hsky)"/>
<g class="day" fill="url(#hcloud)"><ellipse cx="520" cy="58" rx="66" ry="9"/><ellipse cx="546" cy="50" rx="30" ry="10"/><ellipse cx="502" cy="52" rx="20" ry="7"/><ellipse cx="776" cy="120" rx="48" ry="7"/><ellipse cx="792" cy="113" rx="22" ry="8"/><ellipse cx="190" cy="44" rx="72" ry="9"/><ellipse cx="216" cy="36" rx="30" ry="10"/></g>
<g class="stars">${STARS}</g>
<circle cx="600" cy="34" r="40" fill="url(#hmoonglow)" class="moon"/>
<circle cx="600" cy="34" r="13" fill="#f7efd9" mask="url(#hmoon)" class="moon"/>
<circle cx="520" cy="160" r="90" fill="url(#hsun)" class="sun"/>
<path d="M0 161 V158 C 22 153 40 148 62 149 C 84 150 96 144 116 144 C 140 145 160 151 186 155 C 210 158 236 159 268 161 Z M404 161 C 424 157 446 152 466 152.5 C 482 153 494 148 512 148.5 C 532 149 552 154 572 157 C 586 159 596 160 610 161 Z" style="fill:var(--far);opacity:.6"/>
<path d="M0 161 V157.5 C 30 151 58 148 86 151 C 108 153.5 120 150 140 151 C 168 153 200 157 232 161 Z M436 161 C 456 157 472 154 494 155 C 512 156 526 153 544 154.5 C 562 156 580 159 596 161 Z" style="fill:var(--far)"/>
<path d="M0 158 C 120 154 240 160.5 400 156.5 S 640 153 800 157.5 V250 H0 Z" style="fill:var(--sea-a)"/>
<path d="${RIPPLES}" style="fill:none;stroke:var(--foam);stroke-width:1;stroke-linecap:round;opacity:.7"/>
<path d="${GLINTS(520)}" class="sun" style="fill:none;stroke:#fff6dc;stroke-width:1.1;stroke-linecap:round"/>
<path d="${GLINTS(600)}" class="moon" style="fill:none;stroke:#f7efd9;stroke-width:1;stroke-linecap:round"/>
<g class="beam"><ellipse cx="260" cy="84" rx="440" ry="72" fill="url(#hbeam)" opacity=".6"/><ellipse cx="320" cy="84" rx="380" ry="24" fill="url(#hbeam)" opacity=".75"/><ellipse cx="850" cy="84" rx="150" ry="46" fill="url(#hbeamR)" opacity=".55"/><ellipse cx="830" cy="84" rx="130" ry="16" fill="url(#hbeamR)" opacity=".7"/></g>
<g transform="translate(130 0)"><path d="M168.5 175.6 C 173 176.6 182 176.6 187 175.2 C 186 178 184 179.8 181.4 180 H174 C 171.4 179.8 169.6 178 168.5 175.6 Z" style="fill:var(--hull);opacity:.6"/><path d="M178.6 174.8 V161.6 C 181.6 165.6 183.8 170 185 174.8 Z" style="fill:var(--sail);opacity:.55"/><path d="M177.4 164.6 C 175.6 167.8 174 171 172.6 174.8 H177.4 Z" style="fill:var(--sail);opacity:.4"/></g>
<path d="M618 250 C 624 232 634 218 646 210 C 656 203 662 193 672 188 C 680 184 684 178 692 176.4 C 700 175.4 708 175.6 716 177 C 724 178.4 728 180.2 736 180.4 C 746 180.6 754 179.8 762 182 C 774 185.4 786 190 800 192 V250 Z" style="fill:var(--rock2)"/>
<path d="M650 214 q8 4 11 12 M673 199 q-4 9 -2 19 M761 195 q-7 8 -5 17 M712 190 q5 6 4 13" style="fill:none;stroke:#000;stroke-width:1.2;stroke-linecap:round;opacity:.14"/>
<path d="M630 228 C 638 216 648 207 660 200 C 668 195 672 189 680 185" style="fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;opacity:.07"/>
<path d="M668 190.4 C 676 185 682 180 692 177.6 C 700 176.4 708 176.6 716 178 C 724 179.4 730 181.2 738 181.4 C 748 181.6 756 180.8 764 183 C 774 185.8 784 189.4 792 191 L789 193.6 C 780 192 772 189 762 187 C 752 185 744 185.6 736 185.2 C 726 184.8 720 182.6 712 181.8 C 704 181 696 181.6 690 183.6 C 682 186.2 676 190.8 670.5 194 Z" style="fill:var(--grass)"/>
<g class="refl"><path d="M671 190 C 677 185 683 180 692 177.6 C 700 176.4 708 176.6 716 178 C 724 179.4 730 181.2 738 181.4 C 748 181.6 756 180.8 764 183 C 774 185.8 784 189.4 792 191" style="fill:none;stroke:var(--lamp);stroke-width:1.1;stroke-linecap:round;opacity:.3"/></g>
<path d="M675.6 187.4 l-1.2 -3.6 M678.6 185.4 l.5 -3.9 M681.4 183.8 l1.2 -3 M723.4 181 l-.9 -3.4 M726.4 181.6 l.7 -3.6 M759.6 182.6 l-.7 -3.3 M762.6 183.2 l1 -3.4 M771 185.6 l.3 -3.1 M774 186.6 l1.2 -2.8" style="fill:none;stroke:var(--grass);stroke-width:1.1;stroke-linecap:round"/>
<path d="M747.4 164 V158.4 H750.8 V166.4 Z" style="fill:var(--band)"/>
<path d="M731 181 V168.6 H753 V181 Z" style="fill:var(--tower)"/>
<path d="M745 168.6 H753 V181 H745 Z" style="fill:#000;opacity:.08"/>
<path d="M728.4 169.8 C 733 165.8 737.6 162 742 158.6 C 746.4 162 751 165.8 755.6 169.8 Q742 171.2 728.4 169.8 Z" style="fill:var(--band)"/>
<circle cx="738" cy="174" r="8" fill="url(#hglow)" class="lampglow"/>
<rect x="735.6" y="171.8" width="4.8" height="4.6" rx=".8" style="fill:var(--lamp)"/>
<path d="M738 171.8 V176.4" style="stroke:var(--rock);stroke-width:.6;opacity:.4"/>
<path d="M745.4 181 V175 a2.1 2.1 0 0 1 4.2 0 V181 Z" style="fill:var(--rock)"/>
<circle cx="700" cy="84" r="46" fill="url(#hglow)" class="lampglow"/>
<path d="M686.4 175 C 688.2 148 689.8 122 691.6 97 H708.4 C 710.2 122 711.8 148 713.6 175 Q 700 177.6 686.4 175 Z" style="fill:var(--tower)"/>
<path d="M690 117.5 Q700 119.8 710 117.5 L710.9 130 Q700 132.4 689.1 130 Z M688.9 143.5 Q700 145.9 711.1 143.5 L712 157 Q700 159.5 688 157 Z" style="fill:var(--band)"/>
<path d="M686.4 175 C 688.2 148 689.8 122 691.6 97 H708.4 C 710.2 122 711.8 148 713.6 175 Q 700 177.6 686.4 175 Z" fill="url(#htower)"/>
<path d="M698.7 111.5 v-3.6 a1.3 1.3 0 0 1 2.6 0 v3.6 Z M698.5 139.4 v-3.6 a1.5 1.5 0 0 1 3 0 v3.6 Z" style="fill:var(--rock)"/>
<path d="M695.8 176.4 V167.6 a4.2 4.2 0 0 1 8.4 0 V176.4 Z" style="fill:var(--rock)"/>
<path d="M691.6 98.6 Q700 100.6 708.4 98.6 L708.6 101.4 Q700 103.2 691.4 101.4 Z" style="fill:#000;opacity:.12"/>
<rect x="692" y="75.5" width="16" height="18" rx="2" style="fill:var(--lamp)"/>
<circle cx="700" cy="84" r="3.8" style="fill:#fff8e1;opacity:.9"/>
<path d="M697.2 76 V93 M702.8 76 V93" style="stroke:var(--rock);stroke-width:.8;opacity:.4"/>
<path d="M683.5 97.8 Q700 100.4 716.5 97.8 L715.6 94.2 Q700 96.4 684.4 94.2 Z" style="fill:var(--band)"/>
<path d="M684.8 88.8 Q700 90.8 715.2 88.8 M686.2 89.2 V94.6 M690.6 89.8 V95.4 M695.3 90.2 V95.9 M700 90.3 V96.1 M704.7 90.2 V95.9 M709.4 89.8 V95.4 M713.8 89.2 V94.6" style="fill:none;stroke:var(--rock);stroke-width:.9;stroke-linecap:round;opacity:.75"/>
<path d="M690 76.6 Q700 78.6 710 76.6 L709.2 73.8 Q700 75.4 690.8 73.8 Z" style="fill:var(--band)"/>
<path d="M691.6 74.4 C 692 67.4 695.6 62.6 700 62.2 C 704.4 62.6 708 67.4 708.4 74.4 Q700 75.6 691.6 74.4 Z" style="fill:var(--band)"/>
<path d="M694.6 71 C 695 67.6 696.8 65.2 699 64.4" style="fill:none;stroke:#fff;stroke-width:1.1;stroke-linecap:round;opacity:.3"/>
<path d="M700 62.4 V57.8" style="stroke:var(--band);stroke-width:1.1"/><circle cx="700" cy="56.8" r="1.6" style="fill:var(--band)"/>
<path d="M644 250 C 652 236 664 226 680 220 C 692 215.6 704 214.6 716 216.4 C 732 218.8 746 222 762 222.6 C 776 223 788 224.4 800 226 V250 Z" style="fill:var(--rock)"/>
<path d="M654 238 C 660 229 670 224 680 222.4 M722 219.6 C 732 221 740 223.4 750 224" style="fill:none;stroke:#fff;stroke-width:1.6;stroke-linecap:round;opacity:.07"/>
<g transform="translate(${boatX} ${f1(boatY)})"><path d="M462 200.4 q8 -2.4 16 -.4 M454 203 q6 -1.6 11 -.2" style="fill:none;stroke:var(--foam);stroke-width:1.2;stroke-linecap:round"/><path d="M490 192 V161.4" style="stroke:var(--hull);stroke-width:1.3;stroke-linecap:round"/><path d="M490 161.4 l5.4 1.6 -5.4 1.7 Z" style="fill:var(--band)"/><path d="M491.6 164 C 497.6 172 502.6 180.6 505.6 189 H491.6 Z" style="fill:var(--sail)"/><path d="M488.4 168 C 484.4 175 480.6 182 477.4 189 H488.4 Z" style="fill:var(--sail);opacity:.82"/><path d="M472 190.6 C 480 192.4 498 192.4 508.4 189.6 C 506.6 194.4 502.6 198 497.4 198.6 H482.4 C 477.4 198 474 194.6 472 190.6 Z" style="fill:var(--hull)"/><circle cx="476" cy="188" r="10" fill="url(#hglow)"/><circle cx="476" cy="188" r="1.8" style="fill:var(--lamp)"/></g>
<path d="${mid.d} V250 H0 Z" style="fill:var(--sea-b)"/>
<path d="${mid.foam}" style="fill:none;stroke:var(--foam);stroke-width:1.4;stroke-linecap:round"/>
<path d="${front.d} V250 H0 Z" style="fill:var(--sea-c)"/>
<path d="${front.foam}" style="fill:none;stroke:var(--foam);stroke-width:1.3;stroke-linecap:round;opacity:.8"/>
<g class="day"><path d="M598 72 q3.6 -3.8 7.2 -.4 q3.6 -3.4 7.2 .4 M624 60 q2.6 -2.8 5.2 -.3 q2.6 -2.5 5.2 .3 M232 70 q3 -3.2 6 -.3 q3 -2.9 6 .3" style="fill:none;stroke:var(--hull);stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round;opacity:.5"/></g></svg>`;
})();
const MARK_ART = `<circle cx="16" cy="11" r="7.5" fill="#ffcd57" opacity=".2"/><path d="M14.4 10.2 L3.4 7.2 Q2.6 10.4 3.4 13.6 L14.4 11.8 Z M17.6 10.2 L28.6 7.2 Q29.4 10.4 28.6 13.6 L17.6 11.8 Z" fill="#ffd36b" opacity=".62"/><path d="M12.6 27.6 C 13.1 22 13.6 17.4 14.2 13.6 H17.8 C 18.4 17.4 18.9 22 19.4 27.6 Q16 28.5 12.6 27.6 Z" fill="#fdf8ee"/><path d="M13.75 16.6 Q16 17.2 18.25 16.6 L18.5 19 Q16 19.7 13.5 19 Z M13.3 21.7 Q16 22.4 18.7 21.7 L19 24.6 Q16 25.4 13 24.6 Z" fill="#d1493f"/><path d="M17 13.6 H17.8 C 18.4 17.4 18.9 22 19.4 27.6 Q18.4 27.9 17.4 28 Z" fill="#000" opacity=".1"/><rect x="13.7" y="9.4" width="4.6" height="4.2" rx="1" fill="#ffd36b"/><path d="M12.8 14 Q16 14.7 19.2 14 V13.2 Q16 13.8 12.8 13.2 Z" fill="#d1493f"/><path d="M13.4 9.7 C 13.6 7.4 14.7 6 16 5.9 C 17.3 6 18.4 7.4 18.6 9.7 Q16 10.2 13.4 9.7 Z" fill="#d1493f"/><circle cx="16" cy="5" r=".75" fill="#d1493f"/><path d="M8.6 28.6 q1.9 -1.3 3.8 -.1 q1.9 1.1 3.6 0 q1.9 -1.3 3.8 -.1 q1.9 1.1 3.6 0" fill="none" stroke="#fdf8ee" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const MARK = `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true">${MARK_ART}</svg>`;
// Level scenes, from the shore to the deep: daybreak on the beach, setting sail, open water, the night sea.
const LV_ART = {
  1: `<defs><linearGradient id="lv1s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdcae"/><stop offset=".6" stop-color="#fff0d8"/></linearGradient><radialGradient id="lv1g"><stop offset="0" stop-color="#ffd36b" stop-opacity=".6"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient></defs><rect width="56" height="56" rx="16" fill="url(#lv1s)"/><circle cx="38" cy="20" r="15" fill="url(#lv1g)"/><circle cx="38" cy="20" r="6.2" fill="#ffbd45"/><path d="M34.6 17.6 c1.4 -1.2 3.4 -1.4 4.8 -.6" stroke="#fff" stroke-opacity=".55" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M5 14.6 c2.4 -2.4 6 -2.6 8.4 -.8 c1.6 -1.4 4.2 -1.2 5.4 .8 Z" fill="#fff" opacity=".75"/><path d="M0 30.6 C 7 28.8 13 30.4 20 29.8 C 27 29.2 32 28.2 39 29.2 C 46 30.2 51 31 56 30.2 V56 H0Z" fill="#95d3ca"/><path d="M0 34.4 C 9 32.8 19 35 29 34 C 39 33 47 32.8 56 33.8 V56 H0Z" fill="#6fbfb6"/><path d="M33.4 31.2 h6.4 M35 33.4 h3.6" stroke="#fff" stroke-opacity=".75" stroke-width="1" stroke-linecap="round"/><path d="M0 42 C 6 40.2 11 41.4 17 40.6 C 24 39.6 29 38.4 36 39.2 C 44 40.1 50 41.6 56 40.8 V56 H0Z" fill="#f3d49c"/><path d="M0 42 C 6 40.2 11 41.4 17 40.6 C 24 39.6 29 38.4 36 39.2 C 44 40.1 50 41.6 56 40.8" stroke="#fff" stroke-opacity=".9" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M0 44.6 C 8 43 16 44.2 24 43.2 C 34 42 44 43.4 56 43 V45.4 C 44 45.8 30 44.8 18 46.2 C 10 47 4 46 0 46.6Z" fill="#e7c07f" opacity=".55"/><g fill="#d6a964"><ellipse cx="11" cy="51.4" rx="1.2" ry="1.9" transform="rotate(-24 11 51.4)"/><ellipse cx="16.2" cy="48.8" rx="1.1" ry="1.8" transform="rotate(-28 16.2 48.8)"/><ellipse cx="21.8" cy="50.6" rx="1.1" ry="1.8" transform="rotate(-22 21.8 50.6)"/></g><path d="M40.4 50.6 a2.8 2.8 0 0 1 5.6 0 Z" fill="#f4ad92"/><path d="M43.2 47.8 v2.8 M41.8 48.4 l.8 2.2 M44.6 48.4 l-.8 2.2" stroke="#fff" stroke-opacity=".6" stroke-width=".6"/>`,
  2: `<defs><linearGradient id="lv2s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cdeee4"/><stop offset=".6" stop-color="#eefaf6"/></linearGradient></defs><rect width="56" height="56" rx="16" fill="url(#lv2s)"/><path d="M8 11 c2.2 -2.2 5.6 -2.4 7.8 -.8 c1.5 -1.3 4 -1.1 5 .8 Z M38 15.6 c1.6 -1.6 4 -1.7 5.6 -.6 c1.1 -1 2.9 -.8 3.6 .6 Z" fill="#fff" opacity=".8"/><path d="M35.4 22.4 q1.9 -2 3.8 -.2 q1.9 -1.8 3.8 .2" stroke="#2c4a4a" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/><path d="M0 30.8 V28.6 C 4 25.8 8 25 12.4 26.2 C 16 27.2 19 28.8 23 30.8 Z" fill="#9fd2c4"/><path d="M0 30.6 C 9 29.2 18 31.2 28 30.2 C 38 29.2 46 29.6 56 30.8 V56 H0Z" fill="#48b09f"/><path d="M28.6 33.4 V12.4" stroke="#20393c" stroke-width="1.1" stroke-linecap="round"/><path d="M28.6 12.4 l4 1.2 -4 1.3 Z" fill="#e8705a"/><path d="M29.7 14.4 C 34.2 19.4 37.8 25.6 39.6 31.6 H29.7Z" fill="#fff"/><path d="M27.5 17.4 C 24.7 22 22.1 26.8 19.8 31.6 H27.5Z" fill="#fff" opacity=".86"/><path d="M15.6 32.8 C 22 34.4 33 34.4 40.6 32.2 C 39.2 36.2 36 38.6 32.2 38.8 H23.6 C 20 38.6 17.4 36.4 15.6 32.8 Z" fill="#20393c"/><circle cx="18.4" cy="32.6" r="3.6" fill="#ffd36b" opacity=".35"/><circle cx="18.4" cy="32.6" r="1.1" fill="#ffd36b"/><path d="M0 37.6 C 7 35.6 13 37.2 20 37.8 C 28 38.6 34 36.6 42 36.2 C 48 35.9 52 36.8 56 37.4 V56 H0Z" fill="#33998a"/><path d="M11 37.6 c3 -1.4 6.4 -1.4 9.4 .1 M37.4 36.6 c3 -1 6 -.9 8.6 .3 M5 45.4 c4 -1.6 8.4 -1.5 12 .2 M30 46.6 c3.6 -1.3 7.4 -1.2 10.6 .3" stroke="#fff" stroke-opacity=".6" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M0 50 C 12 47.6 22 50.6 34 49.4 C 44 48.4 50 48.8 56 49.6 V56 H0Z" fill="#2a8778" opacity=".7"/>`,
  3: `<defs><linearGradient id="lv3s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bcd6f0"/><stop offset=".55" stop-color="#e6eff9"/></linearGradient><linearGradient id="lv3b" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffd36b" stop-opacity=".7"/><stop offset=".7" stop-color="#ffd36b" stop-opacity="0"/></linearGradient><radialGradient id="lv3g"><stop offset="0" stop-color="#ffd36b" stop-opacity=".55"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient></defs><rect width="56" height="56" rx="16" fill="url(#lv3s)"/><path d="M45 18.4 L0 6 L0 30 Z" fill="url(#lv3b)" opacity=".5"/><path d="M45 18.6 L0 12.4 L0 23.4 Z" fill="url(#lv3b)" opacity=".7"/><circle cx="45" cy="18.6" r="6" fill="url(#lv3g)"/><path d="M37.6 29.4 C 40 26 43.2 25 46.2 25.4 C 49.4 25.8 51.6 27.4 53.6 29.4 Z" fill="#3c5d83"/><path d="M43.3 26 C 43.5 23.6 43.7 21.8 44 20.2 H46 C 46.3 21.8 46.5 23.6 46.7 26 Z" fill="#fff"/><path d="M43.6 22.6 Q45 22.9 46.4 22.6 L46.5 23.9 Q45 24.2 43.5 23.9 Z" fill="#d1493f"/><rect x="43.8" y="17.6" width="2.4" height="2.6" rx=".6" fill="#ffc148"/><path d="M43.5 17.9 C 43.7 16.6 44.3 16 45 16 C 45.7 16 46.3 16.6 46.5 17.9 Z" fill="#d1493f"/><path d="M0 29.4 C 10 28.4 20 29.8 30 29.2 C 40 28.6 48 29 56 29.6 V56 H0Z" fill="#4285c4"/><path d="M28 31.4 h7 M30.4 33.4 h4.4" stroke="#ffe3a0" stroke-opacity=".8" stroke-width="1" stroke-linecap="round"/><path d="M0 37.4 C 7 34 14 33.6 21 36.2 C 28 38.6 34 38.2 40 35.6 C 46 33 51 33.2 56 35.2 V56 H0Z" fill="#3373b6"/><path d="M2.4 36 C 8 33.6 13.6 33.4 18.6 35.4 M38.6 36.2 C 43.4 33.6 48.6 33 53.8 34.6" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M0 46.4 C 7 42.8 14 42.6 21 45 C 28 47.4 35 47 42 44.2 C 48 42 52 42.4 56 44 V56 H0Z" fill="#285f9e"/><path d="M15 44.4 C 19.6 43.8 23.6 45.8 28 46.4 M44.6 43 c3 -.9 6 -.8 9 .4" stroke="#fff" stroke-opacity=".45" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  4: `<defs><linearGradient id="lv4s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#131840"/><stop offset=".65" stop-color="#2a2f70"/></linearGradient><radialGradient id="lv4g"><stop offset="0" stop-color="#ffe7a3" stop-opacity=".5"/><stop offset="1" stop-color="#ffe7a3" stop-opacity="0"/></radialGradient></defs><rect width="56" height="56" rx="16" fill="url(#lv4s)"/><g fill="#fff"><circle cx="8" cy="10" r=".8" opacity=".9"/><circle cx="20" cy="6" r=".55" opacity=".7"/><circle cx="27" cy="14" r=".7" opacity=".8"/><circle cx="48" cy="7" r=".6" opacity=".8"/><circle cx="13" cy="22" r=".5" opacity=".6"/><circle cx="52" cy="21" r=".55" opacity=".7"/><circle cx="4" cy="27" r=".45" opacity=".5"/><circle cx="22" cy="26" r=".4" opacity=".5"/><circle cx="31" cy="5" r=".4" opacity=".6"/><path d="M14 9.2 Q14.4 11.2 16.4 11.6 Q14.4 12 14 14 Q13.6 12 11.6 11.6 Q13.6 11.2 14 9.2 Z" opacity=".85"/></g><circle cx="38" cy="19" r="11" fill="url(#lv4g)"/><path d="M38 12.6 Q38.7 18.3 44.4 19 Q38.7 19.7 38 25.4 Q37.3 19.7 31.6 19 Q37.3 18.3 38 12.6 Z" fill="#ffe7a3"/><circle cx="38" cy="19" r="1.4" fill="#fff"/><path d="M0 34.8 C 10 33.4 20 35.2 30 34.2 C 40 33.2 48 33.4 56 34.4 V56 H0Z" fill="#272c6c"/><path d="M35.2 37 h5.6 M36 39.6 h4 M36.8 42 h2.4" stroke="#ffe7a3" stroke-opacity=".55" stroke-width="1" stroke-linecap="round"/><path d="M0 44.4 C 8 41 16 41.2 24 43.6 C 32 46 40 45.4 48 42.6 C 51 41.6 54 41.6 56 42.2 V56 H0Z" fill="#1d2160"/><path d="M3 43.2 C 8.4 41.2 13.6 41.4 18.6 42.8 M43 43.6 c3.4 -1.2 7 -1.6 10.4 -1.2" stroke="#9ea3ff" stroke-opacity=".5" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M0 51 C 12 48.6 24 51.4 36 50.2 C 44 49.4 50 49.6 56 50.4 V56 H0Z" fill="#171a52"/>`
};
const lvArt = (n, cls) => `<svg class="lvart${cls ? " " + cls : ""}" viewBox="0 0 56 56" aria-hidden="true">${LV_ART[n]}</svg>`;
function votdRef(list) { list = list || VOTD; const d = new Date(); const doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); return list[(doy + d.getFullYear() * 7) % list.length]; }
const greeting = () => { const hr = new Date().getHours(); return hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening"; };
// The avatar in the top bar switches who is reading.
const whoBtn = () => ME.p ? `<button class="tb who-tb" data-act="who-open" aria-label="${esc(ME.p.name)} is reading. Switch person">${avatar(ME.p, "sm")}<span class="wn">${esc(firstName(ME.p))}</span>${ico("down", "sm")}</button>` : "";
function weekHTML(note) {
  const days = new Set(Store.get("prog").days), wk = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); wk.push({ k: dayKey(d), l: d.toLocaleDateString(undefined, { weekday: "narrow" }), t: i === 0 }); }
  const active = wk.filter(x => days.has(x.k)).length;
  return `<div class="h-sec"><span>This week</span><span class="faint">${plural(active, "day")} in the Word</span></div>
  <div class="card"><div class="week">${wk.map(x => `<span><i class="${days.has(x.k) ? "on" : ""}${x.t ? " today" : ""}">${days.has(x.k) ? ico("check", "xs") : ""}</i>${esc(x.l)}</span>`).join("")}</div>
    <p class="small muted" style="margin:12px 2px 0">${note}</p></div>`;
}
function vHome() {
  const p = Store.get("prefs"), pr = Store.get("prog");
  const greet = greeting();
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
  ${weekHTML("Read a chapter, finish a study session or complete a plan day to fill in a day.")}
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
    top: `<span class="brand">${MARK}Lighthouse</span><a class="tb" href="#search" aria-label="Search">${ico("search")}</a><a class="tb" href="#me-prefs" aria-label="Preferences">${ico("sliders")}</a>${whoBtn()}`,
    body,
    mount() {
      refText(p.tr, vr).then(r => { const el = $("#votd-t"); if (el) el.textContent = r.text; })
        .catch(() => { const el = $("#votd-t"); if (el) el.textContent = "Couldn't load the verse. Check your connection."; });
    }
  };
}

// ================= views: kids =================
// Kids 12 and under get a simpler app that plays like a learning game: a path of Bible stories to light up
// one by one. Each story is a short lesson (read or listen, tap the answer, fill in and build the verse, pray)
// that earns up to three stars, and reading on more days grows the streak.
const storyById = id => STORIES.find(x => x.id === id);
const stoOf = id => { const v = (Store.get("prog").sto || {})[id]; return !v ? null : typeof v === "number" ? { ts: v, s: 3 } : v; };
const storiesDone = () => STORIES.filter(x => stoOf(x.id)).length;
const nextStory = () => STORIES.find(x => !stoOf(x.id)) || null;
const kidStars = () => STORIES.reduce((a, x) => a + ((stoOf(x.id) || {}).s || 0), 0) + (+Store.get("prog").vst || 0);
const unitOf = id => UNITS.find(u => u.ids.includes(id));
const starRow = (n, cls) => `<span class="${cls || "nst"}" aria-label="${n} of 3 stars">${[1, 2, 3].map(k => ico("star", k <= n ? "on" : "")).join("")}</span>`;
const kidTop = () => `${whoBtn()}<span class="spacer"></span><span class="kstat fl" title="Day streak">${ico("flame")}<b>${streak()}</b><span class="sr"> day streak</span></span><span class="kstat st" title="Stars">${ico("star")}<b>${kidStars()}</b><span class="sr"> stars</span></span>`;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function vKidHome() {
  const nx = nextStory(), ni = nx ? STORIES.indexOf(nx) : -1;
  let i = 0, path = "";
  UNITS.forEach((u, ui) => {
    const done = u.ids.filter(id => stoOf(id)).length;
    path += `<div class="unit" style="--uc:${u.c}"><span class="grow"><span class="ut">Unit ${ui + 1}</span><b>${esc(u.t)}</b></span><span class="uct">${done === u.ids.length ? ico("check", "sm") : done + " of " + u.ids.length}</span></div><div class="path">`;
    for (const id of u.ids) {
      const x = storyById(id), st = stoOf(id), cur = nx && nx.id === id, lock = !st && !cur;
      path += `<div class="stop${cur ? " cur" : ""}" style="--x:${Math.round(Math.sin(i * 0.95) * 64)}px">${cur ? `<span class="bub">${i ? "Next" : "Start"}</span>` : ""}
        <button class="node${st ? " done" : ""}${cur ? " cur" : ""}${lock ? " lock" : ""}" style="--uc:${st ? "#f2b33d" : u.c}" data-act="node" data-id="${id}" aria-label="Story ${i + 1}: ${esc(x.t)}${st ? ", done" : lock ? ", locked" : ""}">${st ? ico("check") : lock ? ico("lock") : ico("star")}</button>
        ${st ? starRow(st.s) : cur ? `<span class="nlab">${esc(x.t)}</span>` : ""}</div>`;
      i++;
    }
    path += `</div>`;
  });
  const body = `
  <section class="hero khero" aria-label="Welcome">${HERO}
    <div class="hero-txt"><h2>Hi, ${esc(firstName(ME.p))}!</h2><p>${nx ? "Let's light up<br>the path!" : "You lit up<br>the whole path!"}</p></div>
    <svg class="hero-edge" viewBox="0 0 400 22" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14 C 50 4 110 22 190 12 S 330 2 400 12 V22 H0 Z" style="fill:var(--bg)"/></svg>
  </section>
  ${nx ? `<div class="card upnext" style="--uc:${unitOf(nx.id).c}">${sceneSVG(nx.id) ? `<div class="scn" style="--from:2%">${sceneSVG(nx.id)}</div>` : ""}<span class="ut">Story ${ni + 1} of ${STORIES.length}</span><div class="row" style="align-items:flex-start"><b class="grow">${esc(nx.t)}</b>${storyLv() === 1 ? sayB("say-story", "Hear what this story is about", ` data-id="${nx.id}"`) : ""}</div><p${storyLv() === 1 ? ` class="lt"` : ""}>${storyLv() === 1 ? sayWords(nx.lt.tell[0]) : esc(nx.tease)}</p>
    <button class="btn gilt big block" data-act="learn" data-id="${nx.id}">${ico("play", "sm")}${ni ? "Start story " + (ni + 1) : "Start your first story"}</button></div>`
    : `<div class="card upnext"><b>Every story is done!</b><p>Tap any lamp on the path to play a story again and collect all three stars.</p></div>`}
  ${path}
  <p class="pathend">${ico("lantern")}<br>The end of the path, for now.</p>`;
  return { tab: "home", restore: true, top: kidTop(), body };
}
function sheetNode(id) {
  const x = storyById(id), st = stoOf(id), nx = nextStory(), u = unitOf(id);
  if (!st && (!nx || nx.id !== id)) { toast("Finish the story before this one to unlock it"); return; }
  openSheet({
    title: "Story " + (STORIES.indexOf(x) + 1) + " of " + STORIES.length,
    body: `<div class="ncard" style="--uc:${u.c}">${sceneSVG(id) ? `<div class="scn" style="--from:2%">${sceneSVG(id)}</div>` : ""}<span class="ut">${esc(u.t)}</span><b>${esc(x.t)}</b><p>${esc(x.tease)}</p>${st ? starRow(st.s, "nst big") : ""}</div>`,
    foot: `<button class="btn gilt big block" data-act="learn" data-id="${id}">${ico("play", "sm")}${st ? "Play again" : "Start"}</button>`
  });
}

// ---- lessons ----
let L = null;
// Two games from one verse: pick the missing word, then build the end of the verse from word tiles.
// n is how many words to build; four gives the missing word four choices instead of three.
function verseGames(text, ref, n, four) {
  const steps = [], words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const cands = []; for (const w of words.map(bare)) if (w.length >= 4 && !STOPW.has(w.toLowerCase()) && !cands.some(c => c.toLowerCase() === w.toLowerCase())) cands.push(w);
  if (cands.length) {
    const ans = cands.slice().sort((a, b) => b.length - a.length)[0];
    const want = four ? 3 : 2, wrong = shuffle(cands.filter(w => w !== ans)).slice(0, want);
    for (const w of ["light", "water", "heart", "bread", "mountain", "garden"]) if (wrong.length < want && w !== ans.toLowerCase() && !wrong.some(x => x.toLowerCase() === w)) wrong.push(w);
    steps.push({ k: "blank", ref, words, at: words.findIndex(w => bare(w) === ans), ans, opts: shuffle([ans, ...wrong]) });
  }
  if (words.length >= 3) {
    n = Math.min(words.length, n); const target = words.slice(-n);
    steps.push({ k: "build", ref, given: words.slice(0, words.length - n), target, bank: shuffle(target.map((w, o) => ({ w, o }))) });
  }
  return steps;
}
// For children learning to read: hear a word and tap it, then say the verse together.
function littleGames(text, ref) {
  const say = shortVerse(text), steps = [];
  const cands = wordCands(say);
  if (cands.length) {
    const ans = cands[Math.floor(Math.random() * cands.length)];
    const cap = w => /^[A-Z]/.test(ans) ? w[0].toUpperCase() + w.slice(1) : w;
    const wrong = shuffle(EASY.filter(w => w[0] !== ans[0].toLowerCase() && w !== ans.toLowerCase())).filter((w, j, a) => a.findIndex(y => y[0] === w[0]) === j).slice(0, 2).map(cap);
    steps.push({ k: "word", ans, opts: shuffle([ans, ...wrong]) });
  }
  steps.push({ k: "say", text: say, ref });
  return steps;
}
const quizSteps = x => x.quiz.map(q => ({ k: "mc", q: q[0], ans: q[1], opts: shuffle(q.slice(1)) }));
async function lessonSteps(x, lv) {
  const tr = Store.get("prefs").tr;
  if (lv === 1) {
    const k = await refText(tr, x.key);
    return [...x.lt.tell.map((t, j) => ({ k: "tell", t, j, n: x.lt.tell.length })), ...quizSteps(x.lt), ...littleGames(k.text, x.key), { k: "pray" }];
  }
  const [r, k] = await Promise.all([refText(tr, x.ref), refText(tr, x.key)]);
  const kr = parseRef(x.key)[0];
  if (lv === 2) {
    // the retelling in two cards, then the key verse with a verse either side of it from the Bible
    const half = Math.ceil(x.tell.length / 2), at = r.verses.findIndex(v => v.c === kr.c1 && v.v === kr.v1);
    const vs = r.verses.slice(Math.max(0, at - 1), at + 2).map(v => ({ c: v.c, v: v.v, t: (v.t || "").replace(/\n/g, " ") })).filter(v => v.t);
    return [{ k: "tell", t: x.tell.slice(0, half).join(" "), ts: x.tell.slice(0, half), j: 0, n: 2 }, { k: "tell", t: x.tell.slice(half).join(" "), ts: x.tell.slice(half), j: 1, n: 2 },
      { k: "read", vs, j: 1, ex: true }, ...quizSteps(x), ...verseGames(k.text, x.key, 6), { k: "pray" }];
  }
  const chunks = []; let cur = [], n = 0;
  for (const v of r.verses) {
    const t = (v.t || "").replace(/\n/g, " "); if (!t) continue;
    if (cur.length && (n + t.length > 430 || cur.length >= 4)) { chunks.push(cur); cur = []; n = 0; }
    cur.push({ c: v.c, v: v.v, t }); n += t.length;
  }
  if (cur.length) chunks.push(cur);
  const book = BOOKS[kr.b][1], others = shuffle(BOOKS.filter(b => b[1] !== book)).slice(0, 2).map(b => b[1]);
  return [...chunks.map((vs, j) => ({ k: "read", vs, j, n: chunks.length })), ...quizSteps(x),
    { k: "mc", q: SAY.book, ans: book, opts: shuffle([book, ...others]) },
    ...verseGames(k.text, x.key, 12, true), { k: "pray" }];
}
function newLesson(o) { return Object.assign({ i: 0, miss: 0, pick: [], wrong: [], state: "", steps: null, result: null, lv: storyLv() }, o); }
function startStory(id) {
  const x = storyById(id); if (!x) return;
  L = newLesson({ id, x, kind: "story" });
  lessonSteps(x, L.lv).then(st => { if (L && L.id === id) { L.steps = st; preloadSay(); paintCurrent(true); autoSay(); } })
    .catch(() => { if (L && L.id === id) { L.err = true; paintCurrent(true); } });
}
async function practiceVerse(r) {
  const tr = Store.get("prefs").tr;
  let t; try { t = await refText(tr, r); } catch (e) { toast("Couldn't load the verse. Check your connection."); return; }
  const lv = storyLv(), steps = lv === 1 ? littleGames(t.text, r) : verseGames(t.text, r, lv === 2 ? 6 : 12, lv === 3);
  if (!steps.length) return;
  L = newLesson({ id: "verse", kind: "verse", ref: r, steps, lv });
  preloadSay();
  go("#learn-verse");
  autoSay();
}
// ---- the narrator ----
// At the Listen level each step is read aloud as it appears. The lines are recorded in a calm, natural voice
// (public/voice, made by scripts/make_voice.py) and played with WebAudio; anything without a recording falls
// back to Claude's voice or the device's own. The speaker button for what's playing glows while it plays.
const lineOf = s => !s ? [] : s.k === "tell" ? [s.t] : s.k === "mc" ? [s.q] : s.k === "word" ? [SAY.find, s.ans] : s.k === "say" ? [SAY.say, s.text] : s.k === "pray" ? [SAY.pray, L.x.lt.pray] : [];
const sayAct = { tell: "les-sayt", mc: "les-sayq1", word: "les-sayword", say: "les-saysay", pray: "les-sayp" };
function autoSay() {
  if (!L || L.lv !== 1 || !L.steps || L.result) return;
  const s = L.steps[L.i]; if (!s) return;
  speak(lineOf(s), `[data-act="${sayAct[s.k]}"]`);
}
function preloadSay() {
  if (!L || !L.steps) return;
  if (L.lv === 1) {
    const lines = [SAY.find, SAY.say, SAY.pray, SAY.no, ...SAY.ok, ...SAY.win];
    for (const s of L.steps) lines.push(...lineOf(s), ...(s.k === "mc" ? s.opts : []));
    lines.forEach(t => clipOf(t));
    return;
  }
  const lines = L.x ? [L.x.q, L.x.pray] : [];
  for (const s of L.steps) lines.push(...(s.ts || []), ...(s.vs || []).map(v => v.t), ...(s.k === "mc" ? [s.q, ...s.opts] : []));
  new Set(lines.map(t => (VOICE.get(voiceKey(t)) || [])[0]).filter(i => i != null)).forEach(i => packOf(i).catch(() => {}));
}
function audioCtx() {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; }
}
// The tap that starts a lesson unlocks sound for the steps that speak by themselves.
function primeSpeech() {
  const ac = audioCtx();
  if (ac) try { const b = ac.createBuffer(1, 1, 22050), src = ac.createBufferSource(); src.buffer = b; src.connect(ac.destination); src.start(0); } catch (e) {}
  if (CAP.tts || !window.speechSynthesis) return;
  try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
}
const NAR = { seq: 0, src: null, clips: new Map(), packs: new Map() };
// The recordings come in bundles (one per story, see build.mjs): each bundle is fetched once.
function packOf(i) {
  if (!NAR.packs.has(i)) NAR.packs.set(i, fetch(VPACK[i]).then(r => { if (!r.ok) throw new Error(); return r.arrayBuffer(); })
    .catch(e => { NAR.packs.delete(i); throw e; }));
  return NAR.packs.get(i);
}
// A recording, cut from its bundle and decoded once (null if there is none or it won't load)
function clipOf(text) {
  const key = voiceKey(text), v = VOICE.get(key);
  if (!v) return Promise.resolve(null);
  if (!NAR.clips.has(key)) {
    const p = packOf(v[0])
      .then(ab => { const ac = audioCtx(); if (!ac) throw new Error(); return new Promise((res, rej) => ac.decodeAudioData(ab.slice(v[1], v[1] + v[2]), res, rej)); })
      .catch(() => { NAR.clips.delete(key); return null; });
    NAR.clips.set(key, p);
  }
  return NAR.clips.get(key);
}
// Words the narrator can light up: each word of the text in its own span, in an element named by the
// line's voiceKey, so whatever shows that line follows along as it's read.
const sayWords = text => `<span class="rd" data-say="${voiceKey(text)}">${String(text).split(/(\s+)/).map(w => /[\p{L}\p{N}]/u.test(w) ? `<span class="rw">${esc(w)}</span>` : esc(w)).join("")}</span>`;
const wordsOf = key => $$(`[data-say="${key}"]`).map(el => $$(".rw", el));
function lightWord(groups, i) {
  for (const ws of groups) ws.forEach((w, j) => w.classList.toggle("on", j === i));
}
const unlight = () => $$(".rw.on").forEach(w => w.classList.remove("on"));
function playClip(buf, seq, key) {
  return new Promise(res => {
    const ac = audioCtx(); if (!ac || seq !== NAR.seq) return res(false);
    const src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination);
    const done = ok => { if (NAR.src === src) NAR.src = null; NAR.done = null; unlight(); res(ok); };
    src.onended = () => done(true);
    NAR.src = src; NAR.done = () => done(false); src.start();
    // light up each word as it's spoken, from the word times recorded with the line (in hundredths of a second)
    const times = (VOICE.get(key) || [])[3], t0 = ac.currentTime;
    if (!times || !times.length) return;
    const step = () => {
      if (NAR.src !== src) return;
      const groups = wordsOf(key).filter(ws => ws.length === times.length - 1), at = (ac.currentTime - t0) * 100;
      let i = -1; for (let j = 0; j < times.length - 1; j++) if (at >= times[j] - 4) i = j;
      lightWord(groups, at > times[times.length - 1] + 10 ? -1 : i);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
// The device's own voice, when there's no recording: the gentlest English voice it has, a little slow.
let webVoice;
function pickVoice() {
  if (webVoice !== undefined || !window.speechSynthesis) return webVoice;
  const vs = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang)); if (!vs.length) return null;
  const score = v => (/natural|neural|enhanced|premium|siri/i.test(v.name) ? 8 : 0) + (/samantha|ava|allison|susan|serena|karen|moira|aria|jenny|google us english/i.test(v.name) ? 4 : 0) + (/en[-_]us/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0) - (/compact|novelty|whisper|zarvox|trinoids|albert|bad news|bells|boing|bubbles|cellos|jester|organ|superstar|wobble/i.test(v.name) ? 20 : 0);
  return (webVoice = vs.sort((a, b) => score(b) - score(a))[0]);
}
if (window.speechSynthesis) try { speechSynthesis.addEventListener("voiceschanged", () => { webVoice = undefined; }); } catch (e) {}
function sayWeb(text, seq) {
  return new Promise(res => {
    if (seq !== NAR.seq) return res();
    const web = () => {
      if (!window.speechSynthesis) return res();
      const u = new SpeechSynthesisUtterance(text), v = pickVoice();
      if (v) u.voice = v; u.lang = v ? v.lang : "en-US"; u.rate = 0.85; u.pitch = 1;
      const t = setTimeout(res, 4000 + text.length * 110), key = voiceKey(text);
      u.onend = u.onerror = () => { clearTimeout(t); unlight(); res(); };
      // the device's voice says where each word starts, so the words light up with it too
      u.onboundary = e => {
        if (e.name && e.name !== "word") return;
        const before = text.slice(0, e.charIndex);
        lightWord(wordsOf(key), (before.match(/\S+/g) || []).filter(w => /[\p{L}\p{N}]/u.test(w)).length - (/\S$/.test(before) ? 1 : 0));
      };
      speechSynthesis.speak(u);
    };
    if (CAP.tts) Promise.resolve(CAP.tts.speak([{ text, id: "les" }])).then(() => res(), e => { if (!e || (e.code !== "viewer_stopped" && e.code !== "cancelled")) web(); else res(); });
    else web();
  });
}
function markSay(sel) {
  $$(".speaking").forEach(b => b.classList.remove("speaking"));
  const b = typeof sel === "string" ? $(sel) : sel;
  if (b && b.classList) b.classList.add("speaking");
}
function stopSpeak() {
  NAR.seq++;
  if (NAR.src) { const d = NAR.done; try { NAR.src.onended = null; NAR.src.stop(); } catch (e) {} NAR.src = null; if (d) d(); }
  unlight();
  if (CAP.tts) { try { CAP.tts.stop(); } catch (e) {} }
  if (window.speechSynthesis) speechSynthesis.cancel();
  markSay(null);
}
// Say one line or several in a row. mark is the speaker button (or its selector) to light up meanwhile.
function speak(lines, mark) {
  if (Player.on) Player.stop();
  stopSpeak();
  const seq = ++NAR.seq; lines = [].concat(lines).filter(Boolean);
  markSay(mark);
  (async () => {
    for (let i = 0; i < lines.length && seq === NAR.seq; i++) {
      const buf = await clipOf(lines[i]);
      if (seq !== NAR.seq) return;
      if (lines[i + 1]) clipOf(lines[i + 1]);
      if (!(buf && await playClip(buf, seq, voiceKey(lines[i])))) await sayWeb(lines[i], seq);
      if (!L || L.lv !== 1) NAR.clips.delete(voiceKey(lines[i]));
      if (i < lines.length - 1) await new Promise(r => setTimeout(r, 220));
    }
    if (seq === NAR.seq) markSay(null);
  })();
}
// Short, soft sounds for right answers, misses and a finished lesson (kids can turn them off under Me).
let AC = null;
function sound(kind) {
  if (Store.get("prefs").snd === false || !audioCtx()) return;
  const notes = kind === "ok" ? [660, 880] : kind === "win" ? [523, 659, 784, 1047] : [247, 208];
  notes.forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * 0.11;
    o.type = kind === "no" ? "triangle" : "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === "no" ? 0.07 : 0.11, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.26);
  });
}
// a round speaker button; at the Listen level it is filled in so it reads as "tap to hear"
const sayB = (act, label, extra) => `<button class="say listen-any" data-act="${act}"${extra || ""} aria-label="${esc(label)}">${ico("volume")}</button>`;
// The story's picture over its story cards; it pans a little from one card to the next.
function storyArt(s) {
  if (!L || L.kind !== "story") return "";
  const cards = L.steps.filter(t => t.k === "tell" || t.k === "read"), at = cards.indexOf(s), span = 5;
  const pos = k => cards.length > 1 ? (k / (cards.length - 1) - 0.5) * -span : 0;
  const art = sceneSVG(L.id); if (!art) return "";
  return `<div class="scn" style="--from:${f1(pos(Math.max(0, at - 1)) + (at ? 0 : 1.5))}%;--to:${f1(pos(at))}%">${art}</div>`;
}
const lesHome = () => L && L.kind === "verse" ? "#verses" : "#home";
function vLesson(id) {
  if (!L || L.id !== id) {
    if (id !== "verse" && storyById(id)) startStory(id);
    else { setTimeout(() => location.replace("#home"), 0); return { tab: "home", lesson: true, body: "" }; }
  }
  const s = L.steps && L.steps[L.i], n = L.steps ? L.steps.length : 1, pct = L.result ? 100 : Math.round(L.i / n * 100);
  const head = `<div class="les-top"><button class="ibtn" data-act="les-quit" aria-label="Leave">${ico("x")}</button><div class="lbar" role="progressbar" aria-label="Lesson progress" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div>`;
  let inner = "", foot = "";
  const next = (label, cls) => `<button class="btn big block ${cls || "gilt"}" data-act="les-next">${label}</button>`;
  const sayBtn = (act, label) => sayB(act, label || "Listen");
  // the Listen level's big "hear it" button: a sound you can see, glowing while it plays
  // Listen and Read along show the words they read as words that light up (sayWords)
  const lit = L.lv <= 2, sw = t => lit ? sayWords(t) : esc(t);
  const hearBtn = act => L.lv === 1 ? `<button class="hear listen-any" data-act="${act}" aria-label="Hear it again">${ico("volume")}<span>Listen</span></button>` : "";
  if (L.err) { inner = `<div class="empty">${ico("info")}<p>Couldn't load the story. Check your connection and try again.</p></div>`; foot = `<button class="btn big block sec" data-act="les-quit">Back</button>`; }
  else if (!L.steps) inner = `<div class="les-load"><span class="thinking">Getting the story ready...</span></div>`;
  else if (L.result) {
    const r = L.result, cf = ["#ffcd57", "#e8705a", "#3fa796", "#4285c4", "#d9628f", "#8a6fd1"];
    inner = `<div class="confetti" aria-hidden="true">${Array.from({ length: 30 }, (_, j) => `<i style="left:${(j * 37) % 100}%;background:${cf[j % cf.length]};animation-delay:${((j * 7) % 10) / 10}s;animation-duration:${2.2 + (j % 5) * 0.35}s"></i>`).join("")}</div>
      <div class="win"><div class="winstars">${[1, 2, 3].map(k => `<span class="${k <= r.s ? "on" : ""}" style="animation-delay:${k * 0.18}s">${ico("star")}</span>`).join("")}</div>
      <h2>${esc(SAY.win[r.s - 1])}</h2>
      <p>${L.kind === "verse" ? "You practiced " + esc(formatRef(L.ref)) + "." : "You finished " + esc(L.x.t) + "."}</p>
      <div class="winrow">${r.gain ? `<div class="wbox st">${ico("star")}<b>+${r.gain}</b><span>${r.gain === 1 ? "star" : "stars"}</span></div>` : ""}<div class="wbox fl">${ico("flame")}<b>${r.streak}</b><span>day streak</span></div></div>
      ${r.added ? `<p class="small muted">${esc(formatRef(r.added))} is in your verses now. Practice it under Verses.</p>` : ""}</div>`;
    foot = `<button class="btn big block gilt" data-act="les-done">Continue</button>`;
  } else if (s.k === "tell") {
    inner = `${storyArt(s)}${s.j === 0 ? `<p class="les-k">${esc(unitOf(L.id).t)}</p><h2 class="les-h">${esc(L.x.t)}</h2>` : ""}
      <div class="tellc">${(s.ts || [s.t]).map(sw).join(" ")}</div>
      ${L.lv === 1 ? hearBtn("les-sayt") : `<button class="btn sec lsn listen-any" data-act="les-sayt">${ico("volume", "sm")}Listen</button>`}`;
    foot = next("Continue");
  } else if (s.k === "word") {
    inner = `<p class="les-k">Tap the word you hear</p>
      <button class="say big listen-any" data-act="les-sayword" aria-label="Hear the word">${ico("volume")}</button>
      <div class="opts words">${s.opts.map((o, j) => { const no = L.wrong.includes(j), ok = L.state === "ok" && o === s.ans; return `<button class="ob wd${no ? " no" : ""}${ok ? " ok" : ""}${no && L.flash === j ? " shake" : ""}" data-act="les-pick" data-j="${j}"${no || L.state === "ok" ? " disabled" : ""}>${esc(o)}</button>`; }).join("")}</div>`;
  } else if (s.k === "say") {
    inner = `<p class="les-k">Say it with me</p>
      <div class="tellc say-v">${sayWords(s.text)}</div><cite class="les-c">${esc(formatRef(s.ref))}</cite>
      ${hearBtn("les-saysay")}`;
    foot = next("I said it!");
  } else if (s.k === "read") {
    inner = `${storyArt(s)}${s.ex ? `<p class="les-k">From the Bible</p>` : s.j === 0 ? `<p class="les-k">${esc(unitOf(L.id).t)}</p><h2 class="les-h">${esc(L.x.t)}</h2>` : `<p class="les-k">Keep reading</p>`}
      <div class="les-read text" style="--fs:${Math.max(20, Store.get("prefs").fs)}px">${s.vs.map(v => `<sup class="vn">${v.v}</sup>${sw(v.t)}`).join(" ")}</div>
      <button class="btn sec lsn listen-any" data-act="les-say">${ico("volume", "sm")}Listen</button>
      <p class="tiny faint" style="margin-top:12px">${esc(formatRef(BOOKS[parseRef(L.x.ref)[0].b][0] + " " + s.vs[0].c + ":" + s.vs[0].v + (s.vs.length > 1 ? "-" + s.vs[s.vs.length - 1].v : "")))} · ${Store.get("prefs").tr}</p>`;
    foot = next("Continue");
  } else if (s.k === "mc" || s.k === "blank") {
    inner = s.k === "mc" ? `<p class="les-k">Tap the answer</p><h2 class="les-q">${sw(s.q)}${sayBtn(L.lv === 1 ? "les-sayq1" : "les-sayq", "Read the question aloud")}</h2>`
      : `<p class="les-k">Pick the missing word</p><blockquote class="les-v">${s.words.map((w, j) => j === s.at ? esc(w).replace(s.ans, `<span class="gap">${L.state === "ok" ? esc(s.ans) : "&nbsp;"}</span>`) : esc(w)).join(" ")}</blockquote><cite class="les-c">${esc(formatRef(s.ref))}</cite>`;
    // at the Listen level each answer has its own speaker, so a child who can't read it yet can hear it
    const hear = L.lv === 1 && s.k === "mc";
    inner += `<div class="opts${s.k === "blank" ? " three" : ""}">${s.opts.map((o, j) => { const no = L.wrong.includes(j), ok = L.state === "ok" && o === s.ans; const b = `<button class="ob${no ? " no" : ""}${ok ? " ok" : ""}${no && L.flash === j ? " shake" : ""}" data-act="les-pick" data-j="${j}"${no || L.state === "ok" ? " disabled" : ""}>${s.k === "mc" ? sw(o) : esc(o)}</button>`; return hear ? `<div class="obrow">${sayB("les-sayo", "Hear this answer", ` data-j="${j}"`)}${b}</div>` : b; }).join("")}</div>`;
  } else if (s.k === "build") {
    inner = `<p class="les-k">Build the verse</p><cite class="les-c">${esc(formatRef(s.ref))}</cite>
      <p class="les-given">${esc(s.given.join(" "))}${s.given.length ? " ..." : ""}</p>
      <div class="wans${L.flash === "b" ? " shake" : ""}${L.state === "ok" ? " ok" : ""}">${L.pick.map((b, p) => `<button class="wt" data-act="les-unpick" data-p="${p}"${L.state === "ok" ? " disabled" : ""}>${esc(s.bank[b].w)}</button>`).join("") || `<span class="wph">Tap the words in order</span>`}</div>
      <div class="wbank">${s.bank.map((t, b) => `<button class="wt${L.pick.includes(b) ? " used" : ""}" data-act="les-tile" data-b="${b}" data-o="${t.o}"${L.pick.includes(b) || L.state === "ok" ? " disabled" : ""}>${esc(t.w)}</button>`).join("")}</div>`;
    if (L.state !== "ok") foot = `<button class="btn big block gilt" data-act="les-check"${L.pick.length === s.bank.length ? "" : " disabled"}>Check</button>`;
  } else if (s.k === "pray" && L.lv === 1) {
    inner = `<p class="les-k">Let's pray</p>
      <div class="card wonder pray1">${ico("heart")}<p>${sayWords(L.x.lt.pray)}</p></div>
      ${hearBtn("les-sayp")}`;
    foot = next("Amen!");
  } else if (s.k === "pray") {
    inner = `<p class="les-k">Wonder and pray</p>
      <div class="card wonder">${ico("bulb")}<div><b>Wonder</b><p>${sw(L.x.q)}</p><span class="small muted">Talk about it with your family.</span></div>${sayBtn("les-sayw")}</div>
      <div class="card wonder">${ico("heart")}<div><b>Pray</b><p>${sw(L.x.pray)}</p></div>${sayBtn("les-sayp")}</div>`;
    foot = next("Amen!");
  }
  if (s && (s.k === "mc" || s.k === "blank" || s.k === "build" || s.k === "word") && !L.result) {
    if (L.state === "ok") foot = `<div class="fb ok" role="status">${ico("check")}<b>${esc(SAY.ok[L.i % 4])}</b></div>${next("Continue", "okb")}`;
    else if (L.flash != null) foot = `<div class="fb no" role="status"><b>${esc(SAY.no)}</b></div>` + foot;
  }
  return { tab: "home", lesson: true, body: `${head}<div class="les lv${L.lv}">${inner}</div>${foot ? `<div class="les-foot"><div>${foot}</div></div>` : ""}` };
}
function lessonNext() {
  stopSpeak();
  L.i++; Object.assign(L, { pick: [], wrong: [], state: "", flash: null });
  if (L.i >= L.steps.length) finishLesson(); else { paintCurrent(true); autoSay(); }
  window.scrollTo(0, 0);
}
function finishLesson() {
  const pr = Store.get("prog"), s = L.miss === 0 ? 3 : L.miss <= 2 ? 2 : 1;
  let gain = 1, added = null;
  if (L.kind === "verse") {
    pr.vst = (+pr.vst || 0) + 1;
    const m = Store.get("memory"), it = m.items.find(x => x.r === L.ref), gaps = [0, 1, 3, 7, 14, 30];
    if (it) { if (!L.miss) it.box = Math.min(5, it.box + 1); it.due = addDays(dayKey(), L.miss ? 1 : gaps[it.box]); Store.save("memory"); }
  } else {
    pr.sto = pr.sto || {};
    const prev = stoOf(L.id);
    gain = Math.max(0, s - (prev ? prev.s : 0));
    pr.sto[L.id] = { ts: Date.now(), s: Math.max(s, prev ? prev.s : 0) };
    const m = Store.get("memory");
    if (!m.items.some(x => x.r === L.x.key)) { m.items.push({ r: L.x.key, ts: Date.now(), box: 0, due: addDays(dayKey(), 1) }); Store.save("memory"); added = L.x.key; }
  }
  addDay(pr); Store.save("prog");
  L.result = { s, gain, added, streak: streak() };
  sound("win");
  if (L.lv === 1) setTimeout(() => { if (L && L.result) speak(SAY.win[s - 1]); }, 700);
  paintCurrent(true);
}

function vKidVerses() {
  const m = Store.get("memory"), today = dayKey();
  const items = m.items.slice().sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
  return {
    tab: "verses", restore: true, top: kidTop(), mount: fillTexts,
    body: `<h2 class="kh">My verses</h2><p class="muted" style="margin:0 2px 14px">Hide God's words in your heart. Each story adds its verse here. Build it word by word to practice.</p>
      ${items.length ? `<div class="list">${items.map(x => { const due = x.due <= today; return `<div class="card kverse${due ? " due" : ""}"><div class="row"><b class="grow">${esc(formatRef(x.r))}</b>${due ? `<span class="tag gold">Ready!</span>` : starRow(Math.min(3, Math.ceil(x.box / 2)), "nst")}</div>
          <p class="tx" data-fillref="${esc(x.r)}"></p><button class="btn${due ? " gilt" : " sec"}" data-act="kv-practice" data-r="${esc(x.r)}">${ico("play", "sm")}Practice</button></div>`; }).join("")}</div>`
        : `<div class="empty">${ico("anchor")}<p>Finish a story on your path and its verse will show up here.</p><a class="btn" href="#home">Go to my path</a></div>`}`
  };
}
function vKidMe() {
  const p = Store.get("prefs"), a = ageOf(ME.p);
  return {
    tab: "me", restore: true, top: kidTop(),
    body: `<div class="kprof">${avatar(ME.p, "lg")}<h2>${esc(ME.p.name)}</h2>${a != null ? `<span class="muted">Age ${a}</span>` : ""}</div>
      <div class="kstats"><div class="fl">${ico("flame")}<b>${streak()}</b><span>Day streak</span></div><div class="st">${ico("star")}<b>${kidStars()}</b><span>Stars</span></div><div>${ico("check")}<b>${storiesDone()}</b><span>Stories</span></div></div>
      <div class="h-sec">Badges</div>
      <div class="badges">${UNITS.map((u, ui) => { const on = u.ids.every(id => stoOf(id)); return `<div class="badge${on ? " on" : ""}" style="--uc:${u.c}"><span>${on ? ico("star") : ico("lock", "sm")}</span><b>${esc(u.t)}</b><small>Unit ${ui + 1}</small></div>`; }).join("")}</div>
      <div class="h-sec">More</div>
      <nav class="menu">
        <a href="#me-journal">${ico("lantern")}<span>My prayers</span><span class="ct">${ico("right", "sm")}</span></a>
        <a href="#bible">${ico("book")}<span>Read the Bible</span><span class="ct">${ico("right", "sm")}</span></a>
        <a href="#me-prefs">${ico("aa")}<span>Text size</span><span class="ct">${p.fs}px${ico("right", "sm")}</span></a>
        <label class="toggle" style="padding:6px 16px;border-top:1px solid var(--line)"><span style="display:flex;align-items:center;gap:14px;font-weight:700">${ico("volume")}Sounds</span><input type="checkbox" id="snd"${p.snd === false ? "" : " checked"}></label>
      </nav>
      <button class="btn sec big block" data-act="who-open" style="margin-top:18px">${ico("users", "sm")}Switch person</button>
      <p style="text-align:center;margin:10px 0 0"><a class="link small" href="#me-family">Family settings for grown-ups</a></p>`,
    mount() { const c = $("#snd"); if (c) c.addEventListener("change", () => { p.snd = c.checked; Store.save("prefs"); if (c.checked) sound("ok"); }); }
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
  if (!canAsk()) {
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
${req.notes ? "Notes from the reader: " + req.notes + "\n" : ""}${req.kid ? "This study is for a child about " + req.kid + " years old. Keep every part simple, warm and suitable for that age.\n" : ""}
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
  if (kidAge()) req.kid = kidAge();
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
  if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) { CAP.sample = null; askUI(); }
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
    tab: "me", restore: true, top: `<h1>${ME.p ? esc(firstName(ME.p)) + "'s Bible" : "My Bible"}</h1>${whoBtn()}`,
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
        ${row("#me-family", "users", "Family", people().length ? plural(people().length, "person", "people") : "Set up")}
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
  if (kind === "family") {
    const list = people();
    return {
      tab: "me", top: top("Family"),
      body: list.length ? `<p class="muted" style="margin:2px 2px 14px">Each person has their own notes, highlights, progress, prayers and memory verses. Lighthouse asks who's reading each time it opens. Kids 12 and under get their own path of Bible stories to play, with read aloud, stars and simple word games.</p>
        <div class="list">${list.map(x => { const now = ME.p && ME.p.id === x.id; return `<div class="card person"><div class="row">${avatar(x)}<span class="grow"><b>${esc(x.name)}</b>${now ? ` <span class="tag gold">Reading now</span>` : ""}<br><span class="small muted">${esc(personLine(x))}</span></span></div>
          <div class="pacts">${now ? "" : `<button class="btn" data-act="who-pick" data-id="${esc(x.id)}" aria-label="Switch to ${esc(x.name)}">${ico("users", "sm")}Switch</button>`}<button class="btn sec" data-act="pf-edit" data-id="${esc(x.id)}" aria-label="Edit ${esc(x.name)}">${ico("note", "sm")}Edit</button>${x.main ? "" : `<button class="btn ghost" data-act="pf-del" data-id="${esc(x.id)}" aria-label="Remove ${esc(x.name)}" style="color:#b3263a">${ico("trash", "sm")}Remove</button>`}</div></div>`; }).join("")}</div>
        <button class="btn block" data-act="who-add" style="margin-top:14px">${ico("plus", "sm")}Add someone</button>
        ${famCard()}
        <p class="small muted" style="margin:16px 4px 0">${esc(firstName(list.find(x => x.main) || list[0]))} is the main profile, so it can't be removed. To change that, tap Edit on someone else. Studies made with Claude are shared by everyone. Profiles keep each person's things tidy, but they aren't locked: anyone using this device can open any profile.</p>`
        : `<div class="empty">${ico("users")}<p>Reading with your family? Give each person their own place in Lighthouse: their own notes, highlights and progress. Kids get a home made just for them, with Bible stories they can read or listen to.</p><button class="btn" data-act="who-add">${ico("plus", "sm")}Set up family profiles</button></div>${famCard()}`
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
      <div class="h-sec">Privacy</div><div class="card"><p style="margin:0">Your highlights, notes, journal and progress are private to you. When you're signed in to Claude they sync to your account; otherwise they stay in this browser. Family profiles share that account or browser, so anyone using it can open any profile. Ask Claude answers are generated by AI and can be wrong, so test them against Scripture and trusted teachers.</p></div>`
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
  if (!canAsk()) return;
  Object.assign(Ask, { turns: [], label: o.label, passage: o.passage, study: o.study || null, lv: o.lv || Store.get("prefs").askLv || (kidAge() ? 1 : 2), busy: false });
  const sugg = kidAge() ? ["What does this mean?", "Tell me more about this", "What does this teach me about God?", "How can I live this out today?"]
    : ["Explain this passage", "What was happening when this was written?", "What do the key words mean in the original language?", "How does this connect to the rest of the Bible?", "How can I apply this today?", "Explain it so kids can understand"];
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
  const lv = LEVELS[Ask.lv - 1], tr = Store.get("prefs").tr, ka = kidAge(), ta = teenAge();
  const who = ME.p ? (ME.p.sex === "b" ? " boy" : ME.p.sex === "g" ? " girl" : "") : "";
  let s = `You are a warm, careful Bible study helper inside a Bible reading app. Answer the reader's questions about the passage below.
Guidelines:
- Ground your answer in the passage and its context, and cite chapter and verse for specific claims (for example "John 3:17").
- Where Christians hold different views (for example on baptism, the end times, predestination, spiritual gifts or the days of creation), describe the main views briefly and fairly instead of taking a side.
- Be clear and concise: usually 120 to 250 words, in short paragraphs or a short bulleted list. Use only simple Markdown (bold and lists).
- Never use em dashes.
- If a question is not about the Bible or faith, answer briefly and gently return to the passage.
- Reader depth: ${lv.name}. ${LV_GUIDE[Ask.lv]}
${ka ? `- The reader is a child, a ${ka}-year-old${who} named ${firstName(ME.p)}. Write for that age: short sentences, everyday words and examples from a child's life, warm and encouraging, usually 50 to 120 words. Keep everything suitable for a child. If a question touches something frightening or grown-up, answer gently and simply, and suggest talking it over with a parent.
` : ta ? `- The reader is a teenager, ${ta} years old. Be direct and respectful, and take their questions seriously.
` : ""}`;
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
    if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) { CAP.sample = null; askUI(); }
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
  "who-pick": el => setPerson(el.dataset.id),
  "who-open": () => { ME.picking = true; paintCurrent(false); },
  "who-close": () => { ME.picking = false; paintCurrent(false); },
  "who-manage": () => { ME.picking = false; ME.chosen = true; go("#me-family"); },
  "who-add": () => sheetPerson(null, !people().length),
  "pf-edit": el => sheetPerson(el.dataset.id),
  "pf-main": el => makeMain(el.dataset.id),
  "pf-slv": el => { PF.slv = +el.dataset.v; const v = $("#pf-age").value.trim(); slvUI(/^\d+$/.test(v) ? +v : null); },
  "fam-create": () => famCreate(),
  "fam-join": () => sheetFamJoin(),
  "fam-join-go": () => famJoin($("#fam-in").value),
  "fam-copy": () => copyText(fmtCode(famCode())),
  "fam-stop": () => famStop(),
  "pf-sex": el => { PF.sex = PF.sex === el.dataset.v ? "" : el.dataset.v; $$("[data-act=pf-sex]").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === PF.sex)); },
  "pf-color": el => { PF.color = +el.dataset.i; $$("[data-act=pf-color]").forEach(b => b.setAttribute("aria-pressed", b === el)); },
  "pf-save": el => savePerson(el.dataset.id),
  "pf-del": el => removePerson(el.dataset.id),
  node: el => sheetNode(el.dataset.id),
  learn: el => { if (storyLv() === 1) primeSpeech(); if ($("#layer").firstChild) closeSheet(true); const t = $(".toast"); if (t) t.remove(); L = null; go("#learn-" + el.dataset.id); },
  "les-quit": async () => {
    if (L && !L.result && L.steps && L.i > 0 && !(await confirmBox("Leave this lesson?", "You can start it again any time.", "Leave"))) return;
    const to = lesHome(); stopSpeak(); L = null; go(to);
  },
  "les-next": () => { if (L && L.steps) lessonNext(); },
  "les-done": () => { const to = lesHome(); L = null; go(to); },
  "les-pick": el => {
    const s = L.steps[L.i], j = +el.dataset.j;
    if (s.opts[j] === s.ans) { L.state = "ok"; L.flash = null; sound("ok"); }
    else { if (!L.wrong.includes(j)) { L.wrong.push(j); L.miss++; } L.flash = j; sound("no"); }
    paintCurrent(true);
    if (L.lv === 1) { stopSpeak(); const i = L.i; setTimeout(() => { if (L && L.i === i && !L.result) speak(L.state === "ok" ? SAY.ok[i % 4] : SAY.no); }, 320); }
  },
  "les-tile": el => { const b = +el.dataset.b; if (!L.pick.includes(b)) L.pick.push(b); L.flash = null; paintCurrent(true); },
  "les-unpick": el => { L.pick.splice(+el.dataset.p, 1); L.flash = null; paintCurrent(true); },
  "les-check": () => {
    const s = L.steps[L.i], got = L.pick.map(b => s.bank[b].w);
    if (got.join(" ") === s.target.join(" ")) { L.state = "ok"; L.flash = null; sound("ok"); }
    else {
      // keep the words that are already right and send the rest back
      let k = 0; while (k < got.length && got[k] === s.target[k]) k++;
      L.pick = L.pick.slice(0, k); L.miss++; L.flash = "b"; sound("no");
    }
    paintCurrent(true);
  },
  "les-say": el => speak(L.steps[L.i].vs.map(v => v.t), el),
  "les-sayq": el => { const s = L.steps[L.i]; speak([s.q, ...s.opts], el); },
  "les-sayw": el => speak(L.x.q, el),
  "les-sayt": el => { const s = L.steps[L.i]; speak(s.ts || s.t, el); },
  "les-sayword": el => speak(L.steps[L.i].ans, el),
  "les-saysay": el => speak(L.steps[L.i].text, el),
  "les-sayq1": el => speak(L.steps[L.i].q, el),
  "les-sayo": el => speak(L.steps[L.i].opts[+el.dataset.j], el),
  "say-story": el => { const x = storyById(el.dataset.id); if (x) { primeSpeech(); speak(storyLv() === 1 ? [x.t, x.lt.tell[0]] : [x.t, x.tease], el); } },
  "les-sayp": el => speak(L.lv === 1 ? L.x.lt.pray : L.x.pray, el),
  "kv-practice": el => practiceVerse(el.dataset.r),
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
    if (CAP.downloads) CAP.downloads.save({ filename: "lighthouse-notes" + (ME.p ? "-" + firstName(ME.p).toLowerCase().replace(/[^a-z0-9]+/g, "") : "") + ".md", data: md2 }).then(() => toast("Exported")).catch(e => { if (!e || e.code !== "declined") copyText(md2); });
    else copyText(md2);
  },
  "reset-all": async () => {
    if (!(await confirmBox("Erase everything?", "This removes " + (ME.p && people().length > 1 ? firstName(ME.p) + "'s" : "all") + " highlights, bookmarks, notes, study answers, plan progress, prayers and memory verses. It can't be undone.", "Erase everything", true))) return;
    for (const k of Object.keys(Store.docs)) { if (isShared(k)) continue; Store.docs[k] = withDef(k, k === "prefs" ? { tr: Store.get("prefs").tr, fs: Store.get("prefs").fs } : null); Store.save(k); }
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
  let s = `# Lighthouse: ${ME.p ? firstName(ME.p) + "'s" : "my"} notes\n\nExported ${new Date().toLocaleDateString()}\n\n## Notes\n\n`;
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

Store.load("");
startPeople();
route();
initCaps();
startUpdates();
