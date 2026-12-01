"""Capability suite: mocks window.claude (db sync, user, sample for Ask Claude, tts for
read aloud, downloads for export) and checks the app uses each one correctly."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from common import BASE, OUT, launch, finish

MOCK = r"""
(() => {
  const log = (window.__log = []);
  const store = (window.__db = {});      // path -> data
  const listeners = [];
  const snapFor = () => ({
    docs: Object.keys(store).filter(p => p.startsWith("data/users/u1/")).map(p => ({ id: p.split("/").pop(), exists: true, data: () => JSON.parse(JSON.stringify(store[p])), metadata: {} })),
    metadata: { fromCache: false, hasPendingWrites: false }
  });
  // pre-existing cloud data from "another device"
  store["data/users/u1/memory"] = { items: [{ r: "PSA 46:10", ts: 1, box: 0, due: "2020-01-01" }] };
  window.__push = (k, data) => { store["data/users/u1/" + k] = data; const s = snapFor(); listeners.forEach(f => f(s)); };
  const db = {
    collection(path) {
      return {
        path,
        onSnapshot(next, err) { listeners.push(next); setTimeout(() => next(snapFor()), 300); return () => {}; },
        doc(id) { return { id, set: async d => { log.push(["set", id, JSON.stringify(d).length]); store[path + "/" + id] = d; } }; }
      };
    }
  };
  const user = { id: async () => "u1", isOwner: async () => true };
  const tts = {
    _line: null, _state: null,
    onLine(f) { this._line = f; }, onState(f) { this._state = f; },
    speak(lines) { log.push(["speak", Array.isArray(lines) ? lines.length : 1]); const ls = Array.isArray(lines) ? lines : [{ text: lines }];
      return new Promise(res => { let i = 0; const tick = () => { if (i < ls.length) { this._line && this._line({ line: i, id: ls[i].id }); i++; setTimeout(tick, 60); } else res(); }; tick(); }); },
    add(lines) { log.push(["add", lines.length]); return Promise.resolve(); },
    stop() { log.push(["stop"]); }, pause() { log.push(["pause"]); }, resume() { log.push(["resume"]); }, setRate(r) { log.push(["rate", r]); }
  };
  const sample = async (input, opts) => {
    log.push(["sample", Array.isArray(input) ? input.length : 1, JSON.stringify(input).slice(0, 4000)]);
    await new Promise(r => setTimeout(r, 200));
    opts && opts.onText && opts.onText({ text: "This passage shows **God's love**", delta: "" });
    await new Promise(r => setTimeout(r, 200));
    const text = "This passage shows **God's love** for the world (John 3:16).\n\n- It is given freely\n- It is received by faith\n\n1. First point\n2. Second point";
    opts && opts.onText && opts.onText({ text, delta: "" });
    return { text, truncated: false, modelTierApplied: "default" };
  };
  const downloads = { save: async o => { log.push(["save", o.filename, (o.data && (o.data.size || o.data.length)) || 0]); return { status: "saved" }; } };
  const caps = { db, user, tts, sample, downloads };
  window.claude = { use: name => new Promise(r => setTimeout(() => r(caps[name] || null), 50)) };
})();
"""

async def main():
    errors = []
    async with async_playwright() as p:
        br = await launch(p)
        ctx = await br.new_context(viewport={"width": 390, "height": 844})
        await ctx.add_init_script(MOCK)
        page = await ctx.new_page()
        page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error",) and "fonts" not in m.text and "favicon" not in m.text and "ERR_TUNNEL" not in m.text else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        async def go(h, wait=800):
            await page.evaluate(f"location.hash = '{h}'"); await page.wait_for_timeout(wait)

        await page.goto(BASE + "#read-jhn-3")
        await page.wait_for_timeout(1500)
        print("root classes:", await page.evaluate("document.documentElement.className"))
        print("memory pulled from cloud:", await page.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('lampbible:memory')))"))

        # highlight -> should sync to db
        await page.click("#v16"); await page.click(".sw .c3"); await page.wait_for_timeout(1300)
        print("db marks:", await page.evaluate("JSON.stringify(window.__db['data/users/u1/marks'])"))

        # remote change arrives: bookmark on v17 from another device
        await page.evaluate("window.__push('marks', { hl: { '42_3_16': 3, '42_3_18': 2 }, bm: { '42_3_17': 5 } })")
        await page.wait_for_timeout(500)
        print("v18 class after remote:", await page.get_attribute("#v18", "class"), "| v17 has bookmark:", await page.evaluate("!!document.querySelector('#v17 .bmk')"))

        # Ask from selection
        await page.click("#v16"); await page.click("[data-act=sel-ask]"); await page.wait_for_timeout(400)
        await page.screenshot(path=f"{OUT}/m1-ask-open.png")
        await page.click("[data-act=ask-sug]"); await page.wait_for_timeout(900)
        await page.screenshot(path=f"{OUT}/m2-ask-answer.png")
        await page.fill("#askq", "What does 'world' mean here?"); await page.keyboard.press("Enter"); await page.wait_for_timeout(900)
        log = await page.evaluate("window.__log.filter(x => x[0] === 'sample').map(x => [x[1], x[2].slice(0, 900)])")
        print("sample calls:", json.dumps(log, indent=1)[:2500])
        await page.keyboard.press("Escape")

        # Listen with tts
        await page.click("[data-act=listen]"); await page.wait_for_timeout(700)
        await page.screenshot(path=f"{OUT}/m3-listening.png")
        print("player present:", await page.evaluate("!!document.querySelector('#player')"), "| speaking verse:", await page.evaluate("(document.querySelector('.v.speaking')||{}).id || null"))
        await page.wait_for_timeout(2500)
        print("after finish player:", await page.evaluate("!!document.querySelector('#player')"), "| chapter marked read:", await page.evaluate("!!JSON.parse(localStorage.getItem('lampbible:prog')).rd['42_3']"))

        # image save via downloads
        await page.click("#v16"); await page.click("[data-act=sel-img]"); await page.wait_for_timeout(900)
        await page.click("[data-act=img-save]"); await page.wait_for_timeout(800)
        await page.keyboard.press("Escape")

        # Ask from a study session
        await go("#study-hebrews-better-s3", 1500)
        await page.click(".blk.ask-only [data-act=sess-ask]"); await page.wait_for_timeout(700)
        await page.click("[data-act=ask-sug]"); await page.wait_for_timeout(900)
        await page.screenshot(path=f"{OUT}/m4-ask-session.png")
        s = await page.evaluate("window.__log.filter(x => x[0] === 'sample').slice(-1)[0][2]")
        print("session ask prompt head:", s[:1200])
        await page.keyboard.press("Escape")

        # export
        await go("#me-prefs", 600)
        await page.click("[data-act=export]"); await page.wait_for_timeout(500)
        print("log tail:", await page.evaluate("JSON.stringify(window.__log.filter(x => x[0] !== 'sample').slice(-14))"))
        await page.screenshot(path=f"{OUT}/m5-prefs-sync.png")

        # memory review flow
        await go("#me-memory", 900)
        await page.click("[data-act=mem-review]"); await page.wait_for_timeout(500)
        await page.click("[data-act=mem-hint]"); await page.wait_for_timeout(700)
        await page.screenshot(path=f"{OUT}/m6-mem-hint.png")
        await page.click("[data-act=mem-show]"); await page.wait_for_timeout(700)
        await page.click("[data-act=mem-grade][data-ok='1']"); await page.wait_for_timeout(500)
        await page.screenshot(path=f"{OUT}/m7-mem-done.png")
        print("memory after grade:", await page.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('lampbible:memory')).items)"))

        # notes
        await go("#read-rom-8", 1200)
        await page.click("#v28"); await page.click("[data-act=sel-note]"); await page.wait_for_timeout(400)
        await page.fill("#notet", "God works all things for good.")
        await page.click("[data-act=note-save]"); await page.wait_for_timeout(500)
        print("note icon in verse:", await page.evaluate("!!document.querySelector('#v28 .nm')"))
        await go("#me-notes", 900)
        await page.screenshot(path=f"{OUT}/m8-notes.png")

        # search phrase and word boundary
        await go("#search", 500)
        await page.fill("#q", "one another"); await page.wait_for_timeout(3500)
        first = await page.evaluate("[...document.querySelectorAll('.res p')].slice(0,3).map(p => p.innerHTML)")
        print("search sample:", first)
        await page.fill("#q", "jn 3:16"); await page.wait_for_timeout(800)
        print("ref result:", await page.evaluate("(document.querySelector('#sres a.mini')||{}).getAttribute ? document.querySelector('#sres a.mini').getAttribute('href') : null"))
        await page.screenshot(path=f"{OUT}/m9-search-ref.png")

        await br.close()
    return finish(errors)

sys.exit(asyncio.run(main()))
