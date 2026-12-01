"""Convert public-domain Bible sources into per-book JSON files for the app.

Sources (all public domain):
  WEB  World English Bible (TehShrike/world-english-bible npm package; paragraph + poetry layout)
  BSB  Berean Standard Bible (scrollmapper/bible_databases CSV)
  KJV  King James Version (scrollmapper/bible_databases CSV)

Usage: python3 scripts/build_bible.py [RAW_DIR]   (RAW_DIR defaults to data_raw; see scripts/fetch_sources.sh)

Output: public/bible/<TR>/<CODE>.json  -> JSON array, one chapter record per line:
  {"c":3,"v":["verse 1", ...],"m":"1000200...","t":"superscription","h":{"9":"BET"}}
  m = one digit per verse: 0 continue paragraph, 1 new paragraph, 2 poetry line, 3 poetry line starting a stanza
Also writes data/meta.json (book codes and verse counts, inlined into the app by build.mjs)
and RAW_DIR/sup_report.txt (a review list of the Psalm superscriptions that were split out).
"""
import csv, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "data_raw")
PUB = os.path.join(ROOT, "public")
META = os.path.join(ROOT, "data", "meta.json")
REPORT = os.path.join(RAW, "sup_report.txt")

CODES = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAH HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split()
WEBF = "genesis exodus leviticus numbers deuteronomy joshua judges ruth 1samuel 2samuel 1kings 2kings 1chronicles 2chronicles ezra nehemiah esther job psalms proverbs ecclesiastes songofsolomon isaiah jeremiah lamentations ezekiel daniel hosea joel amos obadiah jonah micah nahum habakkuk zephaniah haggai zechariah malachi matthew mark luke john acts romans 1corinthians 2corinthians galatians ephesians philippians colossians 1thessalonians 2thessalonians 1timothy 2timothy titus philemon hebrews james 1peter 2peter 1john 2john 3john jude revelation".split()

def clean(s):
    s = s.replace(" ", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s

# ---------- WEB with layout ----------
web = {}      # (bi, c) -> dict(v={}, m={}, t=None, h={})
for bi, f in enumerate(WEBF):
    chunks = json.load(open(os.path.join(RAW, "web/package/json", f + ".json"), encoding="utf-8"))
    pend_par = True
    pend_stz = False
    in_poetry = False
    line_break = False
    pend_header = None
    last_key = None
    for ch in chunks:
        t = ch["type"]
        if t == "paragraph start":
            pend_par = True; in_poetry = False
        elif t == "stanza start":
            pend_stz = True; in_poetry = True
        elif t == "line break":
            line_break = True
        elif t == "break":
            pend_par = True; pend_stz = True
        elif t == "header":
            pend_header = clean(ch["value"])
        elif t in ("paragraph text", "line text"):
            c, v, val = ch["chapterNumber"], ch["verseNumber"], clean(ch["value"])
            chap = web.setdefault((bi, c), {"v": {}, "m": {}, "t": None, "h": {}})
            if pend_header:
                if CODES[bi] == "PSA" and c != 119 and v == 1 and not chap["v"]:
                    chap["t"] = re.sub(r"\s*\*.*$", "", pend_header)
                pend_header = None
            key = (c, v)
            if key != last_key and v not in chap["v"]:
                if t == "line text":
                    mode = 3 if pend_stz else 2
                else:
                    mode = 1 if pend_par else 0
                chap["v"][v] = val
                chap["m"][v] = mode
                pend_par = False; pend_stz = False; line_break = False
            else:
                sep = "\n" if (chap["m"][v] in (2, 3) and (line_break or t == "line text")) else " "
                chap["v"][v] = (chap["v"][v] + sep + val) if val else chap["v"][v]
                line_break = False
                pend_par = False; pend_stz = False
            last_key = key

# Psalm 119 acrostic headings (WEB names), placed before verses 1, 9, 17 ...
P119 = ["ALEPH","BET","GIMEL","DALED","HEY","WAW","ZAYIN","CHET","TET","YUD","KAF","LAMED","MEM","NUN","SAMEKH","AYIN","PEY","TZADI","KUF","RESH","SIN AND SHIN","TAV"]
PSA = CODES.index("PSA")
web[(PSA, 119)]["h"] = {str(1 + 8 * i): name.title().replace(" And ", " and ") for i, name in enumerate(P119)}

# ---------- CSV translations ----------
def load_csv(path):
    rows = list(csv.DictReader(open(path, encoding="utf-8")))
    books = list(dict.fromkeys(r["Book"] for r in rows))
    data = {}
    for r in rows:
        bi = books.index(r["Book"])
        data.setdefault((bi, int(r["Chapter"])), {})[int(r["Verse"])] = clean(r["Text"])
    return data

bsb = load_csv(os.path.join(RAW, "sm/formats/csv/BSB.csv"))
kjv = load_csv(os.path.join(RAW, "sm/formats/csv/KJV.csv"))

SUP_BSB = re.compile(r"^(For the choirmaster|For Jeduthun|For the Sabbath|For thanksgiving|For giving thanks|For instruction|For remembrance|A Psalm|A psalm|Psalm|A Song|A song|A love song|Of David|Of Solomon|Of Asaph|Of Moses|Of Heman|Of Ethan|Of the sons of Korah|A Maskil|A Miktam|A Shiggaion|A prayer|A Prayer|To the tune|With stringed|With flutes|According to|To be accompanied|When |After |Concerning|A Psalm of|To bring remembrance)")
SUP_KJV = re.compile(r"^(To the chief Musician|A Psalm|A Song|A song|Maschil|Michtam|Shiggaion|A Prayer|Of David|A Psalm of|Psalm|To bring to remembrance|For Solomon|A Psalm for|David’s Psalm|Upon )")
SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z“‘\"(])|(?<=[.!?][”’\"])\s+(?=[A-Z“‘\"(])")

def split_sup(text, pat):
    sents = SPLIT.split(text)
    title = []
    i = 0
    while i < len(sents) - 1 and pat.match(sents[i]) and len(sents[i]) < 260:
        title.append(sents[i]); i += 1
    rest = " ".join(sents[i:]).strip()
    for lead in ("He said:", "And he said,"):
        if title and rest.startswith(lead):
            title.append(lead); rest = rest[len(lead):].strip()
            rest = rest[:1].upper() + rest[1:]
    if not title and ": And he said, " in text and pat.match(text):
        a, b = text.split(": And he said, ", 1)
        return a + ": And he said,", b[:1].upper() + b[1:]
    if not title or not rest:
        return None, text
    return " ".join(title), rest

report = []
def build(tr):
    for bi, code in enumerate(CODES):
        recs = []
        c = 1
        while (bi, c) in bsb:
            w = web.get((bi, c), {"v": {}, "m": {}, "t": None, "h": {}})
            if tr == "WEB":
                vs = w["v"]
            else:
                vs = (bsb if tr == "BSB" else kjv)[(bi, c)]
            n = max(vs) if vs else 0
            verses = [vs.get(i, "") for i in range(1, n + 1)]
            modes = "".join(str(w["m"].get(i, 0)) for i in range(1, n + 1))
            rec = {"c": c, "v": verses, "m": modes}
            if w["t"]:
                if tr == "WEB":
                    rec["t"] = w["t"]
                else:
                    t, rest = split_sup(verses[0], SUP_BSB if tr == "BSB" else SUP_KJV)
                    if t:
                        rec["t"] = t; verses[0] = rest
                    report.append((tr, c, t, rest[:60]))
            if code == "PSA" and c == 119:
                rec["h"] = w["h"]
                if tr == "KJV":
                    rec["v"] = [re.sub(r"^[א-ת]\s+[A-Z]+\.\s*", "", x) for x in verses]
            recs.append(rec)
            c += 1
        d = os.path.join(PUB, "bible", tr)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, code + ".json"), "w", encoding="utf-8") as fh:
            fh.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in recs) + "\n]\n")

for tr in ("BSB", "WEB", "KJV"):
    build(tr)

# verse counts per chapter (BSB numbering)
counts = []
for bi in range(66):
    cc = []
    c = 1
    while (bi, c) in bsb:
        cc.append(max(bsb[(bi, c)])); c += 1
    counts.append(cc)
os.makedirs(os.path.dirname(META), exist_ok=True)
json.dump({"codes": CODES, "counts": counts}, open(META, "w"))
with open(REPORT, "w", encoding="utf-8") as fh:
    for r in report:
        fh.write(repr(r) + "\n")
print("done")
