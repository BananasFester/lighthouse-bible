"""Family sync suite: the installed app (no window.claude) syncing a family through its own server.
A fake of worker/sync.js runs inside the test (Playwright request routing), shared by a "phone" and a
"tablet", so a family made on one device can be joined on the other and progress flows both ways."""
import asyncio, hashlib, json, sys
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
from common import BASE, OUT, launch, finish
from family import check, add_person, play_lesson

SYNC = "https://sync.test"
HOOK = f"window.__LH_SYNC = {json.dumps(SYNC)};"
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-Family"}


class FakeSync:
    """The same API as worker/sync.js, kept in memory."""
    def __init__(self):
        self.fams = {}   # fam -> {id: (seq, data)}
        self.log = []
        self.down = False

    async def handle(self, route, request):
        if request.method == "OPTIONS":
            return await route.fulfill(status=204, headers=CORS)
        if self.down:
            return await route.abort("internetdisconnected")
        u = urlparse(request.url)
        code = "".join(c for c in (request.headers.get("x-family") or "").upper() if c.isalnum())
        reply = lambda o, s=200: route.fulfill(status=s, headers={**CORS, "Content-Type": "application/json"}, body=json.dumps(o))
        if len(code) < 12:
            return await reply({"error": "family code missing"}, 401)
        fam = self.fams.setdefault(hashlib.sha256(code.encode()).hexdigest(), {})
        self.log.append((request.method, u.path))
        if u.path == "/pull":
            since = int(parse_qs(u.query).get("since", ["0"])[0])
            docs = sorted(((seq, i, d) for i, (seq, d) in fam.items() if seq > since))
            return await reply({"docs": [{"id": i, "seq": seq, "data": d} for seq, i, d in docs], "more": False})
        if u.path.startswith("/doc/"):
            i = u.path[5:]
            seq = max([s for s, _ in fam.values()] or [0]) + 1
            fam[i] = (seq, json.loads(request.post_data) if request.method == "PUT" else None)
            return await reply({"seq": seq})
        return await reply({"error": "not found"}, 404)

    def docs(self, code):
        fam = self.fams.get(hashlib.sha256(code.encode()).hexdigest(), {})
        return {i: d for i, (s, d) in fam.items() if d is not None}


async def device(br, server, errors, name):
    ctx = await br.new_context(viewport={"width": 390, "height": 844})
    await ctx.add_init_script(HOOK)
    await ctx.route(SYNC + "/**", server.handle)
    page = await ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"{name} pageerror: {e}"))
    await page.goto(BASE + "#home"); await page.wait_for_timeout(1200)
    return ctx, page


async def wake(page, ms=900):
    """Ask the device to check for changes now, as it does when the app comes back to the screen."""
    await page.evaluate("dispatchEvent(new Event('focus'))")
    await page.wait_for_timeout(ms)


async def main():
    errors, server = [], FakeSync()
    async with async_playwright() as p:
        br = await launch(p)
        L = lambda page, k: page.evaluate(f"JSON.parse(localStorage.getItem('lampbible:{k}'))")

        # ---- the phone: Dad and Sam, then a family code ----
        ctx1, phone = await device(br, server, errors, "phone")
        await phone.evaluate("location.hash = '#me-family'"); await phone.wait_for_timeout(600)
        check(await phone.locator("[data-act=fam-join]").count() == 1 and await phone.locator("[data-act=fam-create]").count() == 0,
              "with no profiles yet, only Join shows", errors)
        await phone.click("[data-act=who-add]"); await phone.wait_for_timeout(300)
        await add_person(phone, "Dad", 36)
        await phone.click("[data-act=who-add]"); await phone.wait_for_timeout(300)
        await add_person(phone, "Sam", 7, "b")
        prof = (await L(phone, "profiles"))["list"]
        sam = [x for x in prof if x["name"] == "Sam"][0]["id"]
        await phone.evaluate("location.hash = '#read-jhn-1'"); await phone.wait_for_timeout(1300)
        await phone.click("#v5"); await phone.click(".sw .c2"); await phone.wait_for_timeout(400)
        await phone.evaluate("location.hash = '#me-family'"); await phone.wait_for_timeout(600)
        await phone.screenshot(path=f"{OUT}/s1-family-sync-off.png", full_page=True)
        await phone.click("[data-act=fam-create]"); await phone.wait_for_timeout(1500)
        code = "".join(c for c in await phone.text_content(".sheet .famcode span") if c.isalnum())
        check(len(code) == 12, f"a 12 character family code ({code})", errors)
        await phone.screenshot(path=f"{OUT}/s2-family-code.png")
        await phone.click("[data-act=sheet-close]"); await phone.wait_for_timeout(300)
        docs = server.docs(code)
        check(len(docs.get("profiles", {}).get("list", [])) == 2, "the family's profiles went up", errors)
        check("42_1_5" in docs.get("marks", {}).get("hl", {}), "Dad's highlight went up", errors)
        check(f"p-{sam}-prefs" in docs, "Sam's starting settings went up too, though he isn't reading", errors)
        check("who" not in docs and "ui" not in docs and "fam" not in docs, "device settings stay on the device", errors)
        await phone.evaluate("location.hash = '#me'"); await phone.wait_for_timeout(500)
        check("Family sync is on" in await phone.text_content("#sync"), "Me says family sync is on", errors)

        # ---- the tablet joins ----
        ctx2, tablet = await device(br, server, errors, "tablet")
        await tablet.evaluate("location.hash = '#me-family'"); await tablet.wait_for_timeout(600)
        await tablet.click("[data-act=fam-join]"); await tablet.wait_for_timeout(300)
        await tablet.fill("#fam-in", "ABCD-EFGH-JKMN"); await tablet.click("[data-act=fam-join-go]"); await tablet.wait_for_timeout(600)
        check("No family has that code" in (await tablet.text_content(".toast") or ""), "a wrong code says so", errors)
        await tablet.fill("#fam-in", code.lower()[:4] + " " + code.lower()[4:]); await tablet.wait_for_timeout(100)
        await tablet.screenshot(path=f"{OUT}/s3-join.png")
        await tablet.click("[data-act=fam-join-go]"); await tablet.wait_for_timeout(1800)
        check(await tablet.evaluate("document.body.classList.contains('picking')"), "the tablet asks who's reading", errors)
        check(await tablet.locator(".whob:not(.add)").count() == 2, "with the family's two people", errors)
        await tablet.screenshot(path=f"{OUT}/s4-tablet-picker.png")
        await tablet.click(f"[data-act=who-pick][data-id='{sam}']"); await tablet.wait_for_timeout(1300)
        check(await tablet.evaluate("document.documentElement.classList.contains('kid')"), "Sam gets the kids' path on the tablet", errors)
        check((await L(tablet, f"p-{sam}-prefs") or {}).get("fs") == 22, "Sam's settings came from the family", errors)
        await tablet.click(".node.cur"); await tablet.wait_for_timeout(400)
        await tablet.click("#layer [data-act=learn]"); await tablet.wait_for_timeout(1500)
        check(await play_lesson(tablet) > 0, "Sam plays a story on the tablet", errors)
        await tablet.click("[data-act=les-done]"); await tablet.wait_for_timeout(1500)
        check("creation" in server.docs(code).get(f"p-{sam}-prog", {}).get("sto", {}), "Sam's stars went up from the tablet", errors)

        # ---- back on the phone, Sam carries on ----
        await wake(phone)
        check("creation" in ((await L(phone, f"p-{sam}-prog")) or {}).get("sto", {}), "the phone got Sam's progress", errors)
        await phone.evaluate("location.hash = '#me-family'"); await phone.wait_for_timeout(500)
        await phone.click(f"[data-act=who-pick][data-id='{sam}']"); await phone.wait_for_timeout(1300)
        check(await phone.locator(".node.done").count() == 1, "Sam's path on the phone shows the story done", errors)
        # and a change on the phone reaches the tablet while it's open
        await phone.evaluate("location.hash = '#read-jhn-3'"); await phone.wait_for_timeout(1300)
        await phone.click("#v16"); await phone.click(".sw .c3"); await phone.wait_for_timeout(1500)
        await wake(tablet, 1200)
        check("42_3_16" in (await L(tablet, f"p-{sam}-marks") or {"hl": {}})["hl"],
              "a highlight made on the phone shows up on the tablet", errors)

        # ---- offline: changes wait, then go up ----
        server.down = True
        await tablet.evaluate("location.hash = '#read-jhn-1'"); await tablet.wait_for_timeout(1300)
        await tablet.click("#v9"); await tablet.click(".sw .c1"); await tablet.wait_for_timeout(1500)
        check("42_1_9" not in server.docs(code).get(f"p-{sam}-marks", {}).get("hl", {}), "nothing reaches the server while offline", errors)
        server.down = False
        await tablet.wait_for_timeout(4500)
        check("42_1_9" in server.docs(code).get(f"p-{sam}-marks", {}).get("hl", {}), "the change goes up once back online", errors)

        # ---- offline, then the app is closed: the change still goes up next time ----
        server.down = True
        await tablet.evaluate("location.hash = '#read-jhn-1'"); await tablet.wait_for_timeout(1300)
        await tablet.click("#v12"); await tablet.click(".sw .c1"); await tablet.wait_for_timeout(1200)
        check(any(i.endswith("marks") for i in (await L(tablet, "pend") or [])), "an unsent change is remembered on the device", errors)
        await tablet.reload(); await tablet.wait_for_timeout(1500)
        server.down = False
        await tablet.reload(); await tablet.wait_for_timeout(2500)
        await tablet.click(f"[data-act=who-pick][data-id='{sam}']"); await tablet.wait_for_timeout(800)
        check("42_1_12" in server.docs(code).get(f"p-{sam}-marks", {}).get("hl", {}), "it goes up after the app is reopened", errors)
        check("42_1_12" in ((await L(tablet, f"p-{sam}-marks")) or {"hl": {}})["hl"], "and the account's older copy didn't replace it", errors)
        check(not (await L(tablet, "pend") or []), "nothing left waiting", errors)

        # ---- the code is on the family page; stop syncing ----
        await tablet.evaluate("location.hash = '#me-family'"); await tablet.wait_for_timeout(700)
        shown = "".join(c for c in await tablet.text_content(".famsync .famcode span") if c.isalnum())
        check(shown == code, "the family page shows the code", errors)
        await tablet.screenshot(path=f"{OUT}/s5-family-sync-on.png", full_page=True)
        await tablet.click("[data-act=fam-stop]"); await tablet.wait_for_timeout(300)
        await tablet.click("[data-act=cf-yes]"); await tablet.wait_for_timeout(500)
        check(await L(tablet, "fam") is None and await tablet.locator("[data-act=fam-join]").count() == 1, "sync stops on this device", errors)
        check(len((await L(tablet, "profiles"))["list"]) == 2, "and the family stays on it", errors)

        # inside Claude the family code is not offered: the Claude account syncs instead
        ctx3 = await br.new_context(viewport={"width": 390, "height": 844})
        await ctx3.add_init_script(HOOK + "window.claude = { use: () => Promise.resolve(null) };")
        p3 = await ctx3.new_page()
        await p3.goto(BASE + "#me-family"); await p3.wait_for_timeout(1000)
        check(await p3.locator(".famsync").count() == 0, "no family code inside Claude", errors)
        await ctx3.close()
        await ctx1.close(); await ctx2.close()
        await br.close()
    return finish(errors)

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
