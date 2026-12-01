"""Study builder suite: mocks Claude's sample capability, builds a study from a passage and
a topic, checks validation, saving and deleting, and the outside translation links."""
import asyncio, json, sys
from playwright.async_api import async_playwright
from common import BASE, OUT, launch, finish

MOCK = r"""
(() => {
  const log = (window.__log = []); const store = (window.__db = {}); const listeners = [];
  const snapFor = () => ({ docs: Object.keys(store).filter(p => p.startsWith("data/users/u1/")).map(p => ({ id: p.split("/").pop(), exists: true, data: () => JSON.parse(JSON.stringify(store[p])), metadata: {} })), metadata: { fromCache: false, hasPendingWrites: false } });
  const db = { collection(path) { return { path, onSnapshot(next) { listeners.push(next); setTimeout(() => next(snapFor()), 200); return () => {}; }, doc(id) { return { id, set: async d => { log.push(["set", id]); store[path + "/" + id] = d; } }; } }; } };
  const user = { id: async () => "u1" };
  window.__mode = "ok";
  const STUDY = {
    title: "Ephesians: Rich in Christ", summary: "How God's grace makes us alive and one in Christ.",
    intro: "Read slowly \u2014 Ephesians is dense. Watch for the phrase in Christ.", topics: ["Letters", "Theology", "Bogus"], minutes: 35,
    sessions: [
      { t: "Every Spiritual Blessing", ref: "EPH 1:1-14", ctx: "Paul writes from prison to believers in Ephesus.", obs: ["What blessings are listed in verses 3 to 14?", "Who acts in each verse?", "What phrase repeats?"], int: ["What does 'in Christ' mean here?", "Why praise first?", "What is the seal of the Spirit?"], app: ["Which blessing do you need to remember today?"], key: "EPH 1:3", pray: "Thank God for every blessing in Christ.", xref: ["ROM 8:29-30", "XYZ 9:9", "2CO 1:21-22"], words: [{ w: "eulogeo", o: "εὐλογέω", l: "Greek", m: "To bless or speak well of." }], bg: "Ephesus was a major city in the Roman province of Asia.", deeper: "Readers differ on how to understand election in verse 4." },
      { t: "Bad Reference Session", ref: "EPH 7:1-5", ctx: "x", obs: ["a"], int: ["b"], app: ["c"], key: "EPH 7:1", pray: "p" },
      { t: "Alive Together", ref: "Ephesians 2:1-10", ctx: "From death to life.", obs: ["What were we by nature?", "What did God do?", "What are we created for?"], int: ["How do grace and works relate?", "What does 'made alive' mean?", "Why is boasting excluded?"], app: ["Where can you do good works prepared for you?"], key: "Ephesians 2:8-9", pray: "Praise God for his grace.", words: [{ w: "charis", o: "χάρις", l: "Greek", m: "Grace, undeserved favor." }] }
    ]
  };
  const json = (input, opts) => new Promise((resolve, reject) => {
    log.push(["json", typeof input === "string" ? input.length : 0, opts && opts.modelTier, opts && opts.cache]);
    window.__lastPrompt = input;
    if (window.__mode === "badjson") { setTimeout(() => reject({ code: "invalid_json", message: "x", text: "oops" }), 300); return; }
    const full = JSON.stringify(STUDY);
    const parts = [full.slice(0, 200), full.slice(0, full.indexOf('"ref"', 300) + 10), full];
    let i = 0, stopped = false;
    if (opts && opts.signal) opts.signal.addEventListener("abort", () => { stopped = true; reject({ code: "cancelled", message: "c" }); });
    const delay = window.__mode === "slow" ? 2500 : 450;
    const tick = () => { if (stopped) return; if (i < parts.length) { opts.onText && opts.onText({ text: parts[i], delta: "" }); i++; setTimeout(tick, delay); } else resolve(JSON.parse(full)); };
    setTimeout(tick, 200);
  });
  const sample = async () => ({ text: "x", truncated: false });
  sample.json = json;
  const caps = { db, user, sample, downloads: { save: async () => ({ status: "saved" }) } };
  window.claude = { use: n => new Promise(r => setTimeout(() => r(caps[n] || null), 40)) };
})();
"""

async def main():
    errors = []
    async with async_playwright() as p:
        br = await launch(p)
        ctx = await br.new_context(viewport={"width": 390, "height": 844})
        await ctx.add_init_script(MOCK)
        page = await ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("console", lambda m: errors.append(f"console: {m.text}") if m.type == "error" and "ERR_TUNNEL" not in m.text and "404" not in m.text else None)
        async def go(h, wait=800):
            await page.evaluate(f"location.hash = '{h}'"); await page.wait_for_timeout(wait)

        await page.goto(BASE + "#studies"); await page.wait_for_timeout(1200)
        await page.screenshot(path=f"{OUT}/b1-studies-entry.png")
        await page.click("a[href='#studies-new']"); await page.wait_for_timeout(600)
        await page.fill("#bref", "Ephesians 1-2"); await page.wait_for_timeout(200)
        print("ref feedback:", await page.inner_text("#brefok"))
        await page.click("[data-act=bld-lvl][data-n='3']"); await page.click("[data-act=bld-n][data-n='3']")
        await page.fill("#bnotes", "For a small group")
        await page.screenshot(path=f"{OUT}/b2-builder-form.png", full_page=True)
        await page.click("[data-act=bld-go]"); await page.wait_for_timeout(500)
        await page.screenshot(path=f"{OUT}/b3-builder-progress.png")
        print("status mid:", await page.inner_text("#genstat"))
        await page.wait_for_timeout(1800)
        h = await page.evaluate("location.hash")
        print("after generate hash:", h)
        await page.screenshot(path=f"{OUT}/b4-my-study.png", full_page=True)
        sid = h.replace("#study-", "")
        st = await page.evaluate(f"JSON.parse(localStorage.getItem('lampbible:cs-{sid}'))")
        print("saved sessions:", [s["ref"] for s in st["sessions"]], "| keys:", [s["key"] for s in st["sessions"]], "| xref:", st["sessions"][0].get("xref"), "| topics:", st["topics"], "| intro:", st["intro"])
        print("db has study:", await page.evaluate(f"!!window.__db['data/users/u1/cs-{sid}']"))
        log = await page.evaluate("window.__log.filter(x => x[0]==='json')")
        print("json calls:", log)
        prompt = await page.evaluate("window.__lastPrompt")
        print("prompt head:", prompt[:420].replace("\n", " | "))
        await go(f"#study-{sid}-s1", 1500)
        await page.screenshot(path=f"{OUT}/b5-my-session.png", full_page=True)
        await go("#studies", 900)
        await page.screenshot(path=f"{OUT}/b6-studies-mine.png")

        # stop mid-generation
        await go("#studies-new", 600)
        await page.click("[data-act=bld-mode][data-m='t']")
        await page.fill("#btopic", "Forgiveness")
        await page.evaluate("window.__mode = 'slow'")
        await page.click("[data-act=bld-go]"); await page.wait_for_timeout(700)
        await page.click("[data-act=gen-stop]"); await page.wait_for_timeout(500)
        print("after stop: form visible:", await page.evaluate("!!document.querySelector('#btopic')"), "| topic kept:", await page.input_value("#btopic"), "| error box:", await page.evaluate("!!document.querySelector('[role=alert]')"))

        # bad json
        await page.evaluate("window.__mode = 'badjson'")
        await page.click("[data-act=bld-go]"); await page.wait_for_timeout(900)
        print("bad json message:", await page.evaluate("(document.querySelector('[role=alert]')||{}).textContent"))
        await page.screenshot(path=f"{OUT}/b7-builder-error.png")

        # delete my study
        await go(f"#study-{sid}", 800)
        await page.click("[data-act=study-del]"); await page.wait_for_timeout(300)
        await page.click("[data-act=cf-yes]"); await page.wait_for_timeout(700)
        print("after delete hash:", await page.evaluate("location.hash"), "| my studies count:", await page.evaluate("document.querySelectorAll('.scard .tag').length"))

        # translation links + build from chapter
        await go("#read-jhn-3", 1300)
        await page.click("[data-act=pick-tr]"); await page.wait_for_timeout(400)
        await page.screenshot(path=f"{OUT}/b8-translations.png", full_page=False)
        links = await page.evaluate("[...document.querySelectorAll('.xlinks a, .sheet a.btn')].map(a => a.href)")
        print("ext links:", json.dumps(links, indent=0)[:900])
        await page.keyboard.press("Escape")
        await page.click("#v16"); await page.click("[data-act=sel-cmp]"); await page.wait_for_timeout(1500)
        print("compare link:", await page.evaluate("(document.querySelector('#cmp a')||{}).href"))
        await page.keyboard.press("Escape")
        await page.evaluate("document.querySelector('[data-act=bld-ch]').scrollIntoView()")
        await page.click("[data-act=bld-ch]"); await page.wait_for_timeout(600)
        print("prefill:", await page.input_value("#bref"), "| mode p visible:", await page.is_visible("#bref"))
        await br.close()
    return finish(errors)

sys.exit(asyncio.run(main()))
