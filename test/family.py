"""Family suite: profiles, the who's-reading picker, each person's own data, the kids' home
and story path, and profile sync with a mocked window.claude (db, user, sample)."""
import asyncio, json, sys
from playwright.async_api import async_playwright
from common import BASE, OUT, launch, finish

MOCK = r"""
(() => {
  const log = (window.__log = []);
  const store = (window.__db = JSON.parse(sessionStorage.getItem("__db") || "{}"));
  const keep = () => sessionStorage.setItem("__db", JSON.stringify(store));
  const listeners = [];
  const snapFor = () => ({
    docs: Object.keys(store).filter(p => p.startsWith("data/users/u1/")).map(p => ({ id: p.split("/").pop(), exists: true, data: () => JSON.parse(JSON.stringify(store[p])), metadata: {} })),
    metadata: { fromCache: false, hasPendingWrites: false }
  });
  const fire = () => { const s = snapFor(); listeners.forEach(f => f(s)); };
  window.__push = (k, data) => { store["data/users/u1/" + k] = data; keep(); fire(); };
  const db = { collection(path) { return {
    onSnapshot(next) { listeners.push(next); setTimeout(() => next(snapFor()), 200); return () => {}; },
    doc(id) { return {
      set: async d => { log.push(["set", id]); store[path + "/" + id] = d; keep(); setTimeout(fire, 20); },
      delete: async () => { log.push(["delete", id]); delete store[path + "/" + id]; keep(); setTimeout(fire, 20); } }; } }; } };
  const user = { id: async () => "u1" };
  const sample = async (input, opts) => { log.push(["sample", JSON.stringify(input)]); return { text: "God loves you.", truncated: false }; };
  const caps = { db, user, sample };
  window.claude = { use: name => new Promise(r => setTimeout(() => r(caps[name] || null), 30)) };
})();
"""

def check(cond, msg, errors):
    print(("ok   " if cond else "FAIL ") + msg)
    if not cond:
        errors.append("check failed: " + msg)

async def add_person(page, name, age, sex=None):
    await page.fill("#pf-name", name)
    await page.fill("#pf-age", str(age) if age is not None else "")
    if sex:
        await page.click(f"[data-act=pf-sex][data-v='{sex}']")
    await page.click("[data-act=pf-save]")
    await page.wait_for_timeout(400)

async def play_lesson(page, shots=None, misses=None, seen=None):
    """Play the open lesson to the end: continue through reading, try answers until one is right,
    and build the verse from the tiles in order. Returns how many steps it took."""
    misses = misses if misses is not None else [0]
    for n in range(80):
        if await page.locator(".win").count():
            return n
        if seen is not None and await page.locator(".les-k").count():
            k = (await page.text_content(".les-k")).strip()
            if not seen or seen[-1] != k:
                seen.append(k)
        if shots and n in shots:
            await page.screenshot(path=shots[n])
        if await page.locator("[data-act=les-next]").count():
            await page.click("[data-act=les-next]")
        elif await page.locator(".ob:not([disabled])").count():
            await page.locator(".ob:not([disabled])").first.click()
            await page.wait_for_timeout(150)
            if await page.locator(".fb.no").count():
                misses[0] += 1
        elif await page.locator(".wbank .wt:not([disabled])").count():
            order = await page.evaluate("[...document.querySelectorAll('.wbank .wt')].map(b => [+b.dataset.o, +b.dataset.b]).sort((a, b) => a[0] - b[0]).map(x => x[1])")
            for b in order:
                await page.click(f".wbank .wt[data-b='{b}']")
            await page.click("[data-act=les-check]")
            await page.wait_for_timeout(150)
            if await page.locator(".fb.no").count():
                misses[0] += 1
        await page.wait_for_timeout(250)
    return -1

async def main():
    errors = []
    async with async_playwright() as p:
        br = await launch(p)

        # ---- without Claude: an existing reader sets up the family ----
        ctx = await br.new_context(viewport={"width": 390, "height": 844})
        page = await ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        async def go(h, wait=800):
            await page.evaluate(f"location.hash = '{h}'"); await page.wait_for_timeout(wait)
        L = lambda k: page.evaluate(f"JSON.parse(localStorage.getItem('lampbible:{k}'))")

        await page.goto(BASE + "#home")
        await page.evaluate("""localStorage.setItem('lampbible:notes', JSON.stringify({ n: { '42_3_16': { t: 'Old note', ts: 1, r: 'John 3:16' } } }));
          localStorage.setItem('lampbible:prog', JSON.stringify({ st: {}, pl: {}, rd: { '42_1': 5 }, days: [] }));""")
        await page.reload(); await page.wait_for_timeout(1200)
        check(not await page.evaluate("document.body.classList.contains('picking')"), "no picker before profiles exist", errors)

        await go("#me-family")
        await page.screenshot(path=f"{OUT}/f1-family-empty.png")
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(400)
        title = await page.text_content(".sheet .sh-h h2")
        check("start with you" in title.lower(), f"first profile sheet is for you ({title})", errors)
        await add_person(page, "Steve", 44)
        profs = await L("profiles")
        check(len(profs["list"]) == 1 and profs["list"][0].get("main"), "first person is the main profile", errors)
        check((await L("notes"))["n"].get("42_3_16", {}).get("t") == "Old note", "existing notes stay with the main profile", errors)

        await page.click("[data-act=who-add]"); await page.wait_for_timeout(400)
        await page.fill("#pf-age", "7"); await page.wait_for_timeout(100)
        sex_shown = await page.is_visible("#pf-sexf")
        check(sex_shown, "boy or girl shows for a child", errors)
        await page.screenshot(path=f"{OUT}/f2-add-kid.png")
        await add_person(page, "Sam", 7, "b")
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(400)
        await add_person(page, "Ella", 15, "g")
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(400)
        await add_person(page, "Ruthie", 4, "g")
        await page.screenshot(path=f"{OUT}/f3-family.png", full_page=True)
        profs = await L("profiles")
        ids = {x["name"]: x["id"] for x in profs["list"]}
        check(len(ids) == 4, "four people saved", errors)
        sam = ids["Sam"]
        check((await L(f"p-{sam}-prefs") or {}).get("fs") == 22, "a young child starts with larger text", errors)

        # ---- reload: the picker asks who's reading ----
        await page.reload(); await page.wait_for_timeout(1500)
        check(await page.evaluate("document.body.classList.contains('picking')"), "picker shows on load with 2+ people", errors)
        check(not await page.is_visible("#tabs"), "tab bar hidden on the picker", errors)
        check(await page.locator(".whob").count() == 5, "a tile for each person plus Add someone", errors)
        await page.screenshot(path=f"{OUT}/f4-picker.png")
        await page.click(f"[data-act=who-pick][data-id='{sam}']"); await page.wait_for_timeout(1300)
        check(await page.evaluate("document.documentElement.classList.contains('kid')"), "kid mode on for Sam", errors)
        h2 = await page.text_content(".hero-txt h2")
        check("Sam" in h2, f"kids' home greets by name ({h2})", errors)
        check(await page.locator(".node.cur").count() == 1 and await page.locator(".node.lock").count() == 37, "path: first story open, the rest locked", errors)
        check(await page.locator("#tabs a").count() == 4, "kids get four tabs", errors)
        check("Sam" in await page.text_content(".who-tb"), "switch pill shows the name", errors)
        await page.screenshot(path=f"{OUT}/f5-kid-home.png")
        await page.screenshot(path=f"{OUT}/f5b-kid-home-full.png", full_page=True)
        await page.click(".node.lock >> nth=0"); await page.wait_for_timeout(300)
        check(not await page.locator("#layer .sheet").count(), "a locked story doesn't open", errors)

        await page.click(".node.cur"); await page.wait_for_timeout(400)
        await page.screenshot(path=f"{OUT}/f6-node-sheet.png")
        await page.click("#layer [data-act=learn]"); await page.wait_for_timeout(1500)
        check(await page.evaluate("location.hash") == "#learn-creation", "the first lesson opens", errors)
        check(not await page.is_visible("#tabs"), "lessons are full screen", errors)
        await page.screenshot(path=f"{OUT}/f7-lesson-read.png")
        # a wrong answer first, to check the feedback
        while await page.locator("[data-act=les-next]").count() and not await page.locator(".ob").count():
            await page.click("[data-act=les-next]"); await page.wait_for_timeout(200)
        await page.screenshot(path=f"{OUT}/f8-lesson-question.png")
        await page.evaluate("[...document.querySelectorAll('.ob')].find(b => !['Light'].includes(b.textContent)).click()")
        await page.wait_for_timeout(300)
        check(await page.locator(".fb.no").count() == 1, "a wrong answer says try again", errors)
        await page.screenshot(path=f"{OUT}/f9-lesson-wrong.png")
        misses = [1]
        steps = await play_lesson(page, {3: f"{OUT}/f10-lesson-blank.png", 5: f"{OUT}/f11-lesson-build.png"}, misses)
        check(steps > 0, f"the lesson plays through to the end ({steps} steps)", errors)
        await page.wait_for_timeout(1400)
        await page.screenshot(path=f"{OUT}/f12-lesson-win.png")
        sto = ((await L(f"p-{sam}-prog")) or {}).get("sto", {})
        want = 3 if misses[0] == 0 else 2 if misses[0] <= 2 else 1
        check(sto.get("creation", {}).get("s") == want, f"{misses[0]} misses give {want} stars ({sto.get('creation')})", errors)
        check("creation" not in ((await L("prog")) or {}).get("sto", {}), "Steve's progress untouched", errors)
        check(any(x["r"] == "GEN 1:1" for x in (await L(f"p-{sam}-memory"))["items"]), "the story's verse goes to Sam's verses", errors)
        await page.click("[data-act=les-done]"); await page.wait_for_timeout(900)
        check(await page.locator(".node.done").count() == 1 and await page.locator(".node.cur").count() == 1, "the next story unlocks", errors)
        await page.screenshot(path=f"{OUT}/f13-kid-path-after.png")
        await go("#verses", 900)
        await page.screenshot(path=f"{OUT}/f14-kid-verses.png")
        await page.click("[data-act=kv-practice]"); await page.wait_for_timeout(900)
        check(await play_lesson(page) > 0, "verse practice plays through", errors)
        await page.click("[data-act=les-done]"); await page.wait_for_timeout(700)
        check(await page.evaluate("location.hash") == "#verses", "verse practice returns to verses", errors)
        await go("#me", 800)
        await page.screenshot(path=f"{OUT}/f15-kid-me.png", full_page=True)

        # Sam's highlight stays Sam's
        await go("#read-jhn-1", 1300)
        await page.click("#v5"); await page.click(".sw .c2"); await page.wait_for_timeout(400)
        check("42_1_5" in (await L(f"p-{sam}-marks"))["hl"], "Sam's highlight saved to Sam", errors)
        check("42_1_5" not in ((await L("marks")) or {"hl": {}})["hl"], "Steve doesn't get Sam's highlight", errors)
        await go("#studies", 900)
        check(await page.evaluate("document.querySelector('[data-act=lvl][data-n=\"1\"]').getAttribute('aria-pressed')") == "true", "studies start at Simple for a kid", errors)

        # switch back to Steve from the avatar
        await go("#home", 900)
        await page.click("[data-act=who-open]"); await page.wait_for_timeout(500)
        check(await page.is_visible("[data-act=who-close]"), "picker opened by hand can be closed", errors)
        await page.click(f"[data-act=who-pick][data-id='{ids['Steve']}']"); await page.wait_for_timeout(1200)
        check(not await page.evaluate("document.documentElement.classList.contains('kid')"), "kid mode off for Steve", errors)
        h2 = await page.text_content(".hero-txt h2")
        check(await page.locator(".levels").count() == 1, "Steve gets the grown-up home", errors)
        await go("#me-notes", 900)
        check("Old note" in await page.text_content("#nlist"), "Steve still sees his old note", errors)

        # teen gets the regular home
        await go("#me", 600)
        await page.click("[data-act=who-open]"); await page.wait_for_timeout(400)
        await page.click(f"[data-act=who-pick][data-id='{ids['Ella']}']"); await page.wait_for_timeout(1000)
        check(await page.locator(".levels").count() == 1 and await page.locator(".node").count() == 0, "a teen gets the regular home", errors)
        await page.screenshot(path=f"{OUT}/f8-teen-home.png")

        # remove Ella while she's reading
        await go("#me-family", 700)
        await page.screenshot(path=f"{OUT}/f16-family.png", full_page=True)
        await page.click(f"[data-act=pf-del][data-id='{ids['Ella']}']"); await page.wait_for_timeout(300)
        await page.click("[data-act=cf-yes]"); await page.wait_for_timeout(900)
        keys = await page.evaluate("Object.keys(localStorage)")
        check(not any(k.startswith(f"lampbible:p-{ids['Ella']}-") for k in keys), "Ella's data removed", errors)
        check(len((await L("profiles"))["list"]) == 3, "three people left", errors)
        check(await page.evaluate("JSON.parse(localStorage.getItem('lampbible:who'))") == ids["Steve"], "back to the main profile after removing the reader", errors)

        # dark, desktop and narrow pickers
        await page.evaluate("document.documentElement.setAttribute('data-theme','dark')")
        await page.click("[data-act=who-open]"); await page.wait_for_timeout(600)
        await page.screenshot(path=f"{OUT}/f17-picker-dark.png")
        await page.click(f"[data-act=who-pick][data-id='{sam}']"); await page.wait_for_timeout(1200)
        await page.screenshot(path=f"{OUT}/f18-kid-home-dark.png")
        await page.evaluate("document.documentElement.removeAttribute('data-theme')")
        await page.set_viewport_size({"width": 1280, "height": 820})
        await page.click("[data-act=who-open]"); await page.wait_for_timeout(600)
        await page.screenshot(path=f"{OUT}/f19-picker-desktop.png")
        await page.click("[data-act=who-close]"); await page.wait_for_timeout(800)
        await page.screenshot(path=f"{OUT}/f20-kid-desktop.png")
        await page.set_viewport_size({"width": 360, "height": 740})
        await page.click("[data-act=who-open]"); await page.wait_for_timeout(600)
        await page.screenshot(path=f"{OUT}/f21-picker-360.png")
        check(await page.evaluate("document.documentElement.scrollWidth") <= 360, "picker fits 360px", errors)
        await page.click("[data-act=who-close]"); await page.wait_for_timeout(800)
        check(await page.evaluate("document.documentElement.scrollWidth") <= 360, "kids' home fits 360px", errors)
        await ctx.close()

        # ---- inside Claude: profiles and each person's docs sync ----
        ctx = await br.new_context(viewport={"width": 390, "height": 844})
        await ctx.add_init_script(MOCK)
        page = await ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        L = lambda k: page.evaluate(f"JSON.parse(localStorage.getItem('lampbible:{k}'))")
        await page.goto(BASE + "#home"); await page.wait_for_timeout(1200)
        await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(600)
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(300)
        await add_person(page, "Mom", 40)
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(300)
        await page.fill("#pf-age", "9"); await page.wait_for_timeout(100)
        check(await page.is_visible("#pf-askf"), "Ask Claude switch shows for a child", errors)
        await add_person(page, "Ben", 9, "b")
        await page.wait_for_timeout(1200)
        db = await page.evaluate("window.__db")
        check(len(db.get("data/users/u1/profiles", {}).get("list", [])) == 2, "profiles synced to the account", errors)
        ben = [x for x in db["data/users/u1/profiles"]["list"] if x["name"] == "Ben"][0]["id"]

        await page.click(f"[data-act=who-pick][data-id='{ben}']"); await page.wait_for_timeout(1500)
        check(f"data/users/u1/p-{ben}-prefs" in await page.evaluate("Object.keys(window.__db)"), "Ben's starting prefs uploaded when chosen", errors)
        await page.evaluate("location.hash = '#read-jhn-3'"); await page.wait_for_timeout(1300)
        await page.click("#v16"); await page.click("[data-act=sel-ask]"); await page.wait_for_timeout(600)
        await page.click("[data-act=ask-sug]"); await page.wait_for_timeout(600)
        prompt = await page.evaluate("window.__log.filter(x => x[0] === 'sample').slice(-1)[0][1]")
        check("9-year-old boy named Ben" in prompt, "Ask Claude writes for Ben's age", errors)
        await page.screenshot(path=f"{OUT}/f22-kid-ask.png")
        await page.keyboard.press("Escape")

        # turn Ask off for Ben
        await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(600)
        await page.click(f"[data-act=pf-edit][data-id='{ben}']"); await page.wait_for_timeout(300)
        await page.uncheck("#pf-ask"); await page.click("[data-act=pf-save]"); await page.wait_for_timeout(500)
        check(not await page.evaluate("document.documentElement.classList.contains('can-ask')"), "Ask Claude hidden when turned off for Ben", errors)

        # another device: the profile list arrives from the account and the picker shows
        ctx2 = await br.new_context(viewport={"width": 390, "height": 844})
        db_now = await page.evaluate("JSON.stringify(window.__db)")
        await ctx2.add_init_script("sessionStorage.setItem('__db', " + json.dumps(db_now) + ");" + MOCK)
        p2 = await ctx2.new_page()
        p2.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        await p2.goto(BASE + "#home"); await p2.wait_for_timeout(1800)
        check(await p2.evaluate("document.body.classList.contains('picking')"), "new device asks who's reading once profiles sync", errors)
        await p2.click(f"[data-act=who-pick][data-id='{ben}']"); await p2.wait_for_timeout(1200)
        check(await p2.evaluate("JSON.parse(localStorage.getItem('lampbible:p-" + ben + "-prefs')).fs") == 20, "Ben's settings came from the account", errors)
        await ctx2.close()
        await ctx.close()

        # ---- a child was added first, so she became the main profile; Dad takes it over ----
        ctx = await br.new_context(viewport={"width": 390, "height": 844})
        await ctx.add_init_script(MOCK)
        page = await ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        L = lambda k: page.evaluate(f"JSON.parse(localStorage.getItem('lampbible:{k}'))")
        async def hl(v):
            await page.evaluate("location.hash = '#read-jhn-1'"); await page.wait_for_timeout(1300)
            await page.click(f"#v{v}"); await page.click(".sw .c2"); await page.wait_for_timeout(400)
        await page.goto(BASE + "#home"); await page.wait_for_timeout(1200)
        await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(600)
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(300)
        await page.fill("#pf-age", "10"); await page.wait_for_timeout(100)
        check("grown-up" in await page.text_content("#pf-hint"), "the first profile asks for the grown-up", errors)
        await add_person(page, "Charlotte", 10, "g")
        await hl(5)
        await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(600)
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(300)
        await add_person(page, "Dad", 36)
        prof = (await L("profiles"))["list"]
        cid = [x for x in prof if x["name"] == "Charlotte"][0]["id"]; did = [x for x in prof if x["name"] == "Dad"][0]["id"]
        await page.click(f"[data-act=who-pick][data-id='{did}']"); await page.wait_for_timeout(1300)
        await hl(9)
        check("42_1_9" in (await L(f"p-{did}-marks"))["hl"] and "42_1_5" in (await L("marks"))["hl"], "before: Charlotte has the plain keys", errors)
        await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(600)
        check(await page.locator(f"[data-act=pf-del][data-id='{cid}']").count() == 0, "the main profile has no Remove", errors)
        await page.click(f"[data-act=pf-edit][data-id='{did}']"); await page.wait_for_timeout(400)
        await page.screenshot(path=f"{OUT}/f23-make-main.png")
        await page.click(f"[data-act=pf-main][data-id='{did}']"); await page.wait_for_timeout(300)
        await page.click("[data-act=cf-yes]"); await page.wait_for_timeout(1500)
        prof = {x["name"]: x for x in (await L("profiles"))["list"]}
        check(prof["Dad"].get("main") and not prof["Charlotte"].get("main"), "Dad is the main profile", errors)
        check(set((await L("marks"))["hl"]) == {"42_1_9"}, "Dad's highlight moved to the plain keys", errors)
        check(set((await L(f"p-{cid}-marks"))["hl"]) == {"42_1_5"}, "Charlotte keeps her highlight", errors)
        check(await L(f"p-{did}-marks") is None, "Dad's old keys are gone", errors)
        db = await page.evaluate("window.__db")
        check(set(db["data/users/u1/marks"]["hl"]) == {"42_1_9"} and set(db[f"data/users/u1/p-{cid}-marks"]["hl"]) == {"42_1_5"} and f"data/users/u1/p-{did}-marks" not in db, "the account matches", errors)
        await page.evaluate("location.hash = '#read-jhn-1'"); await page.wait_for_timeout(1300)
        check(await page.locator("#v9[class*=' h']").count() > 0, "Dad still sees his highlight", errors)
        await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(600)
        await page.screenshot(path=f"{OUT}/f24-family-after.png", full_page=True)
        check(await page.locator(f"[data-act=pf-del][data-id='{cid}']").count() == 1 and await page.locator(f"[data-act=pf-del][data-id='{did}']").count() == 0, "now Charlotte can be removed and Dad can't", errors)
        await page.click(f"[data-act=who-pick][data-id='{cid}']"); await page.wait_for_timeout(1300)
        check("42_1_5" in (await page.evaluate("JSON.stringify(Object.keys(JSON.parse(localStorage.getItem('lampbible:p-" + cid + "-marks')).hl))")), "Charlotte reads her own data", errors)
        check(await page.evaluate("document.documentElement.classList.contains('kid')"), "Charlotte still gets the kids' path", errors)
        # a fresh device gets the new layout from the account
        db_now = await page.evaluate("JSON.stringify(window.__db)")
        ctx2 = await br.new_context(viewport={"width": 390, "height": 844})
        await ctx2.add_init_script("sessionStorage.setItem('__db', " + json.dumps(db_now) + ");" + MOCK)
        p2 = await ctx2.new_page()
        p2.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        await p2.goto(BASE + "#home"); await p2.wait_for_timeout(1800)
        await p2.click(f"[data-act=who-pick][data-id='{did}']"); await p2.wait_for_timeout(1200)
        check(set(await p2.evaluate("Object.keys(JSON.parse(localStorage.getItem('lampbible:marks')).hl)")) == {"42_1_9"}, "another device: Dad's highlight under the plain keys", errors)
        await ctx2.close()
        await ctx.close()

        # ---- story levels: by age, or picked by a parent ----
        ctx = await br.new_context(viewport={"width": 390, "height": 844})
        page = await ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        await page.goto(BASE + "#me-family"); await page.wait_for_timeout(1200)
        for nm, ag, sx in [("Dad", 36, None), ("Lily", 6, "g"), ("Ruth", 12, "g")]:
            await page.click("[data-act=who-add]"); await page.wait_for_timeout(300)
            if nm == "Lily":
                await page.fill("#pf-age", "6"); await page.wait_for_timeout(100)
                check("read aloud" in await page.text_content("#pf-slvh"), "a 6 year old's stories default to Listen", errors)
            await add_person(page, nm, ag, sx)
        prof = {x["name"]: x["id"] for x in json.loads(await page.evaluate("localStorage.getItem('lampbible:profiles')"))["list"]}
        lines = await page.eval_on_selector_all(".person .muted", "els => els.map(e => e.textContent)")
        check(any("Listen" in t for t in lines) and any("Read the Bible" in t for t in lines), f"the family page shows each child's level ({lines})", errors)
        clips = []
        page.on("request", lambda r: clips.append(r.url) if "/voice/" in r.url else None)
        async def lesson_for(name, shot=None, first=None):
            await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(500)
            await page.click(f"[data-act=who-pick][data-id='{prof[name]}']"); await page.wait_for_timeout(1200)
            if first: await first("home")
            await page.click(".node.cur"); await page.wait_for_timeout(400)
            await page.click("#layer [data-act=learn]"); await page.wait_for_timeout(1500)
            if shot: await page.screenshot(path=f"{OUT}/{shot}")
            if first: await first("lesson")
            seen = []
            cls = await page.get_attribute(".les", "class")
            await play_lesson(page, None, None, seen)
            await page.click("[data-act=les-done]"); await page.wait_for_timeout(600)
            return cls, seen
        async def listen_checks(at):
            if at == "home":
                check((await page.text_content(".upnext p.lt") or "").strip() == "God made everything.", "Lily's next story card shows its first short line", errors)
                check(await page.locator(".upnext .scn svg").count() == 1, "and the story's picture", errors)
                await page.screenshot(path=f"{OUT}/f24-listen-home.png")
                return
            check((await page.text_content(".tellc")).strip() == "God made everything.", "Lily's story is told in very short sentences", errors)
            check(await page.locator(".scn svg.scene-art").count() == 1, "the story card has the story's picture", errors)
            check(await page.locator(".hear[data-act=les-sayt]").is_visible(), "a big Listen button under the story card", errors)
            check(any("/voice/" in u and u.endswith(".mp3") for u in clips), "the story is read in the recorded voice", errors)
            check(await page.locator(".speaking").count() == 1, "and its button glows while it plays", errors)
            await page.wait_for_timeout(3500)
            check(await page.locator(".speaking").count() == 0, "the glow stops when the line is done", errors)
            await page.click("[data-act=les-sayt]"); await page.wait_for_timeout(300)
            check(await page.locator(".hear.speaking").count() == 1, "tapping Listen plays it again", errors)
            lit = []
            for _ in range(30):
                w = await page.evaluate("[...document.querySelectorAll('.tellc .rw.on')].map(e => e.textContent)")
                if w and (not lit or lit[-1] != w[0]): lit.append(w[0])
                await page.wait_for_timeout(60)
            check(lit[:3] == ["God", "made", "everything."], f"each word lights up as it is read ({lit})", errors)
            await page.screenshot(path=f"{OUT}/f25b-listen-words.png")
        cls, seen = await lesson_for("Lily", "f25-listen-tell.png", listen_checks)
        check("lv1" in cls and "Tap the word you hear" in seen and "Say it with me" in seen and "Let's pray" in seen.__str__().replace("’", "'") and "Keep reading" not in seen, f"Lily (6) gets Listen: retelling, hear the word, say the verse, pray ({seen})", errors)
        cls, seen = await lesson_for("Ruth", "f26-bible-read.png")
        check("lv3" in cls and "Keep reading" in seen and "Build the verse" in seen and "Say it with me" not in seen, f"Ruth (12) reads the Bible passage and builds the verse ({seen})", errors)
        # a parent moves Lily up to Read along
        await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(500)
        await page.click(f"[data-act=pf-edit][data-id='{prof['Lily']}']"); await page.wait_for_timeout(300)
        await page.click("[data-act=pf-slv][data-v='2']"); await page.click("[data-act=pf-save]"); await page.wait_for_timeout(500)
        async def along_checks(at):
            if at == "home": clips.clear(); return
            # the lesson fetches its story's recordings when it opens, so look at everything it asked for
            check(any("-more-" in u for u in clips), f"Read along's story is read in the recorded voice too ({[u.rsplit('/', 1)[-1] for u in clips]})", errors)
            await page.click("[data-act=les-sayt]"); await page.wait_for_timeout(300)
            words = await page.eval_on_selector_all(".tellc .rw", "els => els.map(e => e.textContent)")
            lit = []
            for _ in range(40):
                w = await page.evaluate("[...document.querySelectorAll('.tellc .rw.on')].map(e => e.textContent)")
                if w and (not lit or lit[-1] != w[0]): lit.append(w[0])
                await page.wait_for_timeout(60)
            check(len(lit) >= 3 and lit[:3] == words[:3], f"and its words light up as they are read ({lit[:4]})", errors)
            await page.screenshot(path=f"{OUT}/f27-along-words.png")
        cls, seen = await lesson_for("Lily", None, along_checks)
        check("lv2" in cls and "From the Bible" in seen and "Pick the missing word" in seen, f"Lily on Read along gets the verses and word games ({seen})", errors)
        await ctx.close()
        await br.close()
    return finish(errors)

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
