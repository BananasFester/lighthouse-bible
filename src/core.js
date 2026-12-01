// Shared core: books, reference parsing and formatting, verse of the day, reading plans.
// Expects a global COUNTS (verses per chapter for each of the 66 books).
const BOOKS = [
  ["GEN","Genesis","Gen",0],["EXO","Exodus","Exod",0],["LEV","Leviticus","Lev",0],["NUM","Numbers","Num",0],["DEU","Deuteronomy","Deut",0],
  ["JOS","Joshua","Josh",1],["JDG","Judges","Judg",1],["RUT","Ruth","Ruth",1],["1SA","1 Samuel","1 Sam",1],["2SA","2 Samuel","2 Sam",1],
  ["1KI","1 Kings","1 Kgs",1],["2KI","2 Kings","2 Kgs",1],["1CH","1 Chronicles","1 Chr",1],["2CH","2 Chronicles","2 Chr",1],["EZR","Ezra","Ezra",1],
  ["NEH","Nehemiah","Neh",1],["EST","Esther","Esth",1],["JOB","Job","Job",2],["PSA","Psalms","Ps",2],["PRO","Proverbs","Prov",2],
  ["ECC","Ecclesiastes","Eccl",2],["SNG","Song of Songs","Song",2],["ISA","Isaiah","Isa",3],["JER","Jeremiah","Jer",3],["LAM","Lamentations","Lam",3],
  ["EZK","Ezekiel","Ezek",3],["DAN","Daniel","Dan",3],["HOS","Hosea","Hos",4],["JOL","Joel","Joel",4],["AMO","Amos","Amos",4],
  ["OBA","Obadiah","Obad",4],["JON","Jonah","Jonah",4],["MIC","Micah","Mic",4],["NAH","Nahum","Nah",4],["HAB","Habakkuk","Hab",4],
  ["ZEP","Zephaniah","Zeph",4],["HAG","Haggai","Hag",4],["ZEC","Zechariah","Zech",4],["MAL","Malachi","Mal",4],
  ["MAT","Matthew","Matt",5],["MRK","Mark","Mark",5],["LUK","Luke","Luke",5],["JHN","John","John",5],["ACT","Acts","Acts",6],
  ["ROM","Romans","Rom",7],["1CO","1 Corinthians","1 Cor",7],["2CO","2 Corinthians","2 Cor",7],["GAL","Galatians","Gal",7],["EPH","Ephesians","Eph",7],
  ["PHP","Philippians","Phil",7],["COL","Colossians","Col",7],["1TH","1 Thessalonians","1 Thess",7],["2TH","2 Thessalonians","2 Thess",7],
  ["1TI","1 Timothy","1 Tim",7],["2TI","2 Timothy","2 Tim",7],["TIT","Titus","Titus",7],["PHM","Philemon","Phlm",7],
  ["HEB","Hebrews","Heb",8],["JAS","James","Jas",8],["1PE","1 Peter","1 Pet",8],["2PE","2 Peter","2 Pet",8],["1JN","1 John","1 John",8],
  ["2JN","2 John","2 John",8],["3JN","3 John","3 John",8],["JUD","Jude","Jude",8],["REV","Revelation","Rev",9]
];
const GROUPS = ["Law","History","Poetry & Wisdom","Major Prophets","Minor Prophets","Gospels","Acts","Paul's Letters","General Letters","Prophecy"];
const BOOK_INDEX = {};
BOOKS.forEach((b, i) => { BOOK_INDEX[b[0]] = i; });

const ALIAS = (() => {
  const m = {};
  const add = (k, i) => { k = k.toLowerCase().replace(/[\s.]/g, ""); if (k && !(k in m)) m[k] = i; };
  BOOKS.forEach((b, i) => { add(b[0], i); add(b[1], i); add(b[2], i); });
  const extra = { psalm:"PSA", pss:"PSA", ps:"PSA", jn:"JHN", jhn:"JHN", mt:"MAT", mk:"MRK", mrk:"MRK", lk:"LUK", lu:"LUK",
    songofsolomon:"SNG", sos:"SNG", canticles:"SNG", song:"SNG", qoheleth:"ECC", eccles:"ECC", revelations:"REV", apocalypse:"REV",
    phil:"PHP", php:"PHP", philem:"PHM", phm:"PHM", jas:"JAS", jm:"JAS", jud:"JUD", jude:"JUD", ezk:"EZK", ezek:"EZK", jl:"JOL",
    am:"AMO", ob:"OBA", jon:"JON", mi:"MIC", na:"NAH", hb:"HAB", zep:"ZEP", hg:"HAG", zc:"ZEC", ml:"MAL", ac:"ACT", ro:"ROM",
    ga:"GAL", ep:"EPH", co:"COL", ti:"TIT", hebr:"HEB", gn:"GEN", ge:"GEN", ex:"EXO", lv:"LEV", nm:"NUM", dt:"DEU", jos:"JOS",
    jg:"JDG", jdgs:"JDG", ru:"RUT", es:"EST", jb:"JOB", pr:"PRO", prv:"PRO", ec:"ECC", is:"ISA", jr:"JER", la:"LAM", dn:"DAN", ho:"HOS" };
  for (const k in extra) add(k, BOOK_INDEX[extra[k]]);
  for (const n of ["1","2","3"]) {
    const map = { sam:"SA", sm:"SA", samuel:"SA", kgs:"KI", ki:"KI", kings:"KI", kin:"KI", chr:"CH", ch:"CH", chron:"CH", chronicles:"CH",
      cor:"CO", co:"CO", corinthians:"CO", thess:"TH", th:"TH", thes:"TH", thessalonians:"TH", tim:"TI", ti:"TI", timothy:"TI",
      pet:"PE", pe:"PE", pt:"PE", peter:"PE", jn:"JN", jhn:"JN", john:"JN", jo:"JN" };
    for (const k in map) { const code = n + map[k]; if (code in BOOK_INDEX) add(n + k, BOOK_INDEX[code]); }
  }
  return m;
})();

function chapterCount(b) { return COUNTS[b].length; }
function verseCount(b, c) { return COUNTS[b][c - 1] || 0; }

function findBook(s) {
  let k = s.toLowerCase().trim()
    .replace(/^(iii|third)\s+/, "3").replace(/^(ii|second)\s+/, "2").replace(/^(i|first)\s+/, "1")
    .replace(/[\s.]/g, "");
  if (!k) return -1;
  if (k in ALIAS) return ALIAS[k];
  if (k.length >= 2) {
    for (let i = 0; i < BOOKS.length; i++) {
      const n = BOOKS[i][1].toLowerCase().replace(/\s/g, "");
      if (n.startsWith(k)) return i;
    }
  }
  return -1;
}

// Parse "JHN 3:16-18; ROM 8" or "1 cor 13:4-7" into segments {b,c1,v1,c2,v2}. Returns null if invalid.
function parseRef(str) {
  if (!str) return null;
  const segs = [];
  let lastBook = -1;
  for (let part of String(str).split(";")) {
    part = part.trim();
    if (!part) continue;
    const m = part.match(/^((?:[1-3]|i{1,3}|first|second|third)?\s*[a-z][a-z .]*?)\s*(\d+)(?:\s*[:.\s]\s*(\d+))?(?:\s*[-\u2013]\s*(\d+)(?:\s*[:.]\s*(\d+))?)?\s*$/i);
    let b, n1, n2, n3, n4;
    if (m) { b = findBook(m[1]); n1 = +m[2]; n2 = m[3] ? +m[3] : null; n3 = m[4] ? +m[4] : null; n4 = m[5] ? +m[5] : null; }
    else {
      const bare = part.match(/^([a-z1-3][a-z .]*)$/i);
      if (!bare) return null;
      b = findBook(bare[1]);
      if (b < 0) return null;
      segs.push({ b, c1: 1, v1: 1, c2: chapterCount(b), v2: verseCount(b, chapterCount(b)) });
      lastBook = b; continue;
    }
    if (b < 0) return null;
    lastBook = b;
    let c1, v1, c2, v2;
    const single = chapterCount(b) === 1;
    if (n2 === null && single && n3 === null) { c1 = c2 = 1; v1 = v2 = n1; }
    else if (n2 === null && single && n3 !== null) { c1 = c2 = 1; v1 = n1; v2 = n3; }
    else if (n2 === null) { c1 = n1; c2 = n3 !== null ? n3 : n1; v1 = 1; v2 = verseCount(b, c2); }
    else if (n3 === null) { c1 = c2 = n1; v1 = v2 = n2; }
    else if (n4 === null) { c1 = c2 = n1; v1 = n2; v2 = n3; }
    else { c1 = n1; v1 = n2; c2 = n3; v2 = n4; }
    if (c1 < 1 || c1 > chapterCount(b) || c2 < c1 || c2 > chapterCount(b)) return null;
    if (v1 < 1 || v1 > verseCount(b, c1) || v2 < 1 || v2 > verseCount(b, c2)) return null;
    if (c1 === c2 && v2 < v1) return null;
    segs.push({ b, c1, v1, c2, v2 });
  }
  return segs.length ? segs : null;
}

function bookName(b, c) { return b === 18 && c ? "Psalm" : BOOKS[b][1]; }
function formatSeg(s, abbr) {
  const name = abbr ? BOOKS[s.b][2] : bookName(s.b, s.c1 === s.c2 ? s.c1 : 0);
  const single = chapterCount(s.b) === 1;
  const whole1 = s.v1 === 1, wholeEnd = s.v2 === verseCount(s.b, s.c2);
  if (single) return name + " " + (s.v1 === s.v2 ? s.v1 : s.v1 + "-" + s.v2);
  if (whole1 && wholeEnd) return name + " " + (s.c1 === s.c2 ? s.c1 : s.c1 + "-" + s.c2);
  if (s.c1 === s.c2) return name + " " + s.c1 + ":" + (s.v1 === s.v2 ? s.v1 : s.v1 + "-" + s.v2);
  return name + " " + s.c1 + ":" + s.v1 + "-" + s.c2 + ":" + s.v2;
}
function formatRef(segs, abbr) {
  if (typeof segs === "string") segs = parseRef(segs);
  if (!segs) return "";
  return segs.map(s => formatSeg(s, abbr)).join("; ");
}
function segVerses(s) {
  let n = 0;
  for (let c = s.c1; c <= s.c2; c++) n += (c === s.c2 ? s.v2 : verseCount(s.b, c)) - (c === s.c1 ? s.v1 : 1) + 1;
  return n;
}

// Verse of the day: a curated list, picked by day of year.
const VOTD = ["JHN 3:16","PSA 23:1","PHP 4:13","JER 29:11","ROM 8:28","PRO 3:5-6","ISA 41:10","PHP 4:6-7","MAT 11:28","JOS 1:9",
  "ROM 12:2","2CO 5:17","GAL 2:20","EPH 2:8-9","HEB 11:1","1JN 1:9","ISA 40:31","PSA 46:1","PSA 46:10","MAT 6:33",
  "ROM 5:8","1PE 5:7","PSA 119:105","LAM 3:22-23","JHN 14:6","JHN 10:10","MAT 5:16","MIC 6:8","2TI 1:7","ROM 15:13",
  "PSA 37:4","PRO 16:3","ISA 26:3","JHN 16:33","COL 3:23","1CO 10:13","PSA 27:1","ZEP 3:17","NUM 6:24-26","PSA 139:14",
  "ROM 10:9","EPH 3:20","2CO 12:9","JAS 1:5","PSA 34:8","PSA 51:10","HEB 4:16","MAT 28:19-20","ACT 1:8","JHN 15:5",
  "GAL 5:22-23","1CO 13:4-5","ROM 6:23","PSA 103:12","ISA 43:2","DEU 31:6","PSA 91:1-2","NAH 1:7","JHN 1:14","JHN 8:12",
  "JHN 11:25","REV 21:4","1TH 5:16-18","HEB 12:1-2","PSA 16:11","PSA 121:1-2","PRO 18:10","ISA 53:5","MAT 22:37-39","EPH 4:32",
  "COL 3:12","1JN 4:19","PSA 145:18","ROM 8:38-39","2CO 4:16-18","PSA 19:14","PSA 30:5","ISA 9:6","LUK 1:37","JHN 13:34-35",
  "PHP 1:6","HEB 13:8","ECC 3:1","PSA 118:24","HAB 3:17-18","PSA 62:1-2","ISA 55:8-9","JER 33:3","ROM 12:12","GAL 6:9",
  "2TI 3:16-17","JAS 4:8","1PE 2:9","REV 3:20","PSA 73:26","PSA 90:12","PRO 4:23","MAT 5:14","LUK 6:31","JHN 14:27",
  "ROM 8:1","1CO 15:57","2CO 9:7","GAL 5:1","EPH 2:10","PHP 2:3-4","COL 3:2","1TH 5:11","TIT 3:5","HEB 10:23",
  "1JN 3:1","PSA 32:8","PSA 40:1-2","ISA 30:21","ISA 12:2","PSA 4:8","PSA 9:1","PSA 18:2","PSA 28:7","PSA 29:11",
  "PSA 31:24","PSA 55:22","PSA 63:1","PSA 84:11","PSA 86:5","PSA 100:4-5","PSA 107:1","PSA 136:1","PSA 143:8","PSA 147:3",
  "PRO 3:9-10","PRO 15:1","PRO 17:17","PRO 22:6","ISA 40:8","ISA 40:29","ISA 54:10","ISA 58:11","JER 17:7-8","JER 31:3",
  "EZK 36:26","MAT 7:7","MAT 19:26","MRK 10:45","LUK 9:23","JHN 6:35","JHN 8:32","JHN 10:27-28","ACT 4:12","ROM 1:16",
  "ROM 5:1","ROM 8:31","ROM 10:17","ROM 13:8","1CO 16:14","2CO 3:17","GAL 3:28","EPH 6:10","PHP 4:19","COL 1:17",
  "2TH 3:3","1TI 4:12","2TI 2:15","HEB 13:5","JAS 1:17","1PE 1:3","1PE 3:15","1JN 4:10","1JN 5:14","JUD 1:24-25"];

// Reading plans. kind "chapters": a list of chapter refs split into days by verse count. kind "days": explicit days.
const PLANS = [
  { id: "foundations", title: "Foundations", days: 7, kind: "days", tag: "Start here",
    blurb: "Seven chapters that trace the Bible's big story: creation, covenant, the shepherd, the suffering servant, new birth, life in the Spirit and the new creation.",
    list: ["GEN 1","EXO 20","PSA 23","ISA 53","JHN 3","ROM 8","REV 21"] },
  { id: "john21", title: "The Gospel of John", days: 21, kind: "chapters", tag: "3 weeks",
    blurb: "One chapter a day through the Gospel written ‘so that you may believe that Jesus is the Christ’ (John 20:31).", range: "JHN 1-21" },
  { id: "proverbs31", title: "Proverbs in a Month", days: 31, kind: "chapters", tag: "1 month",
    blurb: "A chapter of practical wisdom for each day of the month. A favorite with families.", range: "PRO 1-31" },
  { id: "psalms50", title: "Psalms in 50 Days", days: 50, kind: "chapters", tag: "7 weeks",
    blurb: "Pray through all 150 psalms: praise, lament, trust and thanks. About three psalms a day.", range: "PSA 1-150" },
  { id: "gospels30", title: "The Four Gospels", days: 30, kind: "chapters", tag: "1 month",
    blurb: "Matthew, Mark, Luke and John in thirty days: the life, death and resurrection of Jesus four times over.", range: "MAT 1-28; MRK 1-16; LUK 1-24; JHN 1-21" },
  { id: "acts28", title: "Acts: The Church Begins", days: 28, kind: "chapters", tag: "4 weeks",
    blurb: "From Jerusalem to Rome: the Spirit poured out, the church scattered and the gospel spreading to the nations.", range: "ACT 1-28" },
  { id: "nt90", title: "New Testament in 90 Days", days: 90, kind: "chapters", tag: "3 months",
    blurb: "All 260 chapters of the New Testament, about three a day.", range: "MAT 1-28; MRK 1-16; LUK 1-24; JHN 1-21; ACT 1-28; ROM 1-16; 1CO 1-16; 2CO 1-13; GAL 1-6; EPH 1-6; PHP 1-4; COL 1-4; 1TH 1-5; 2TH 1-3; 1TI 1-6; 2TI 1-4; TIT 1-3; PHM 1-1; HEB 1-13; JAS 1-5; 1PE 1-5; 2PE 1-3; 1JN 1-5; 2JN 1-1; 3JN 1-1; JUD 1-1; REV 1-22" },
  { id: "bible365", title: "Bible in a Year", days: 365, kind: "chapters", tag: "1 year",
    blurb: "Cover to cover, Genesis to Revelation, in balanced daily portions of about 85 verses.", range: "ALL" }
];

function planChapters(p) {
  const out = [];
  if (p.range === "ALL") { for (let b = 0; b < 66; b++) for (let c = 1; c <= chapterCount(b); c++) out.push([b, c]); return out; }
  for (const part of p.range.split(";")) {
    const m = part.trim().match(/^(\w+) (\d+)-(\d+)$/);
    const b = BOOK_INDEX[m[1]];
    for (let c = +m[2]; c <= +m[3]; c++) out.push([b, c]);
  }
  return out;
}
// Returns an array of days; each day is an array of segment strings like "GEN 1" (whole chapters).
function buildPlan(p) {
  if (p.kind === "days") return p.list.map(r => [r]);
  const chs = planChapters(p);
  const w = chs.map(([b, c]) => verseCount(b, c));
  const total = w.reduce((a, x) => a + x, 0);
  const days = [];
  let i = 0, acc = 0;
  for (let d = 0; d < p.days; d++) {
    const left = p.days - d;
    const target = total * (d + 1) / p.days;
    const day = [];
    while (i < chs.length && (day.length === 0 || (acc + w[i] / 2 <= target && chs.length - i > left - 1))) {
      day.push(chs[i]); acc += w[i]; i++;
      if (chs.length - i < left) break;
    }
    days.push(day);
  }
  while (i < chs.length) { days[days.length - 1].push(chs[i]); i++; }
  return days.map(day => {
    const segs = [];
    for (const [b, c] of day) {
      const last = segs[segs.length - 1];
      if (last && last.b === b && last.c2 === c - 1) last.c2 = c; else segs.push({ b, c1: c, c2: c });
    }
    return segs.map(s => BOOKS[s.b][0] + " " + (s.c1 === s.c2 ? s.c1 : s.c1 + "-" + s.c2));
  });
}
