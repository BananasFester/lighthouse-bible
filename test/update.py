"""Update suite: the installed app checks version.json when it opens or comes back to the screen,
and reloads into a newer version at a calm moment (never mid-lesson), without reloading in a loop."""
import asyncio, json, sys
from playwright.async_api import async_playwright
from common import BASE, OUT, launch, finish
from family import check, add_person

async def main():
    errors = []
    async with async_playwright() as p:
        br = await launch(p)

        async def device(init, newest):
            ctx = await br.new_context(viewport={"width": 390, "height": 844})
            await ctx.add_init_script(init)
            state = {"v": newest, "loads": 0}
            async def version(route, request):
                await route.fulfill(status=200, headers={"Content-Type": "application/json"}, body=json.dumps({"v": state["v"]}))
            await ctx.route("**/version.json*", version)
            page = await ctx.new_page()
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on("load", lambda: state.update(loads=state["loads"] + 1))
            return ctx, page, state

        # a newer version is out: one reload, and no loop if the page is still old afterwards
        ctx, page, st = await device("window.__LH_BUILD = 'old1';", "new1")
        await page.goto(BASE + "#bible"); await page.wait_for_timeout(5000)
        check(st["loads"] == 2, f"the app reloads once into the new version ({st['loads']} loads)", errors)
        check(await page.evaluate("location.hash") == "#bible", "and stays on the same page", errors)
        await page.evaluate("dispatchEvent(new Event('focus'))"); await page.wait_for_timeout(2500)
        check(st["loads"] == 2, "a page that is still old doesn't reload again and again", errors)
        await ctx.close()

        # after the reload it says so
        ctx, page, st = await device("window.__LH_BUILD = localStorage.getItem('lampbible:upd') ? 'new2' : 'old2';", "new2")
        await page.goto(BASE + "#home"); await page.wait_for_timeout(4500)
        check(st["loads"] == 2 and "up to date" in (await page.text_content(".toast") or ""), "after updating, it says Lighthouse is up to date", errors)
        await ctx.close()

        # up to date: nothing happens
        ctx, page, st = await device("window.__LH_BUILD = 'same';", "same")
        await page.goto(BASE + "#home"); await page.wait_for_timeout(3000)
        check(st["loads"] == 1, "no reload when already up to date", errors)

        # a new version comes out during a lesson: it waits until the lesson is over
        await page.evaluate("location.hash = '#me-family'"); await page.wait_for_timeout(500)
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(300); await add_person(page, "Dad", 36)
        await page.click("[data-act=who-add]"); await page.wait_for_timeout(300); await add_person(page, "Lily", 6, "g")
        await page.click("[data-act=who-pick] >> nth=0"); await page.wait_for_timeout(1200)
        await page.click(".node.cur"); await page.wait_for_timeout(300)
        await page.click("#layer [data-act=learn]"); await page.wait_for_timeout(1500)
        st["v"] = "newer"
        await page.wait_for_timeout(10500)
        await page.evaluate("dispatchEvent(new Event('visibilitychange'))")
        await page.wait_for_timeout(500)
        await page.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await page.wait_for_timeout(6000)
        check(st["loads"] == 1 and await page.locator(".les").count() == 1, "no reload in the middle of a lesson", errors)
        await page.click("[data-act=les-quit]"); await page.wait_for_timeout(300)
        if await page.locator("[data-act=cf-yes]").count():
            await page.click("[data-act=cf-yes]")
        await page.wait_for_timeout(7000)
        check(st["loads"] == 2, "it updates once the lesson is closed", errors)
        check(await page.evaluate("document.documentElement.classList.contains('kid')") and not await page.evaluate("document.body.classList.contains('picking')"),
              "the same child carries on after the update, without picking again", errors)
        await ctx.close()

        # the Claude artifact build has no version, so it never checks
        ctx = await br.new_context(viewport={"width": 390, "height": 844})
        hits = []
        await ctx.route("**/version.json*", lambda route, req: (hits.append(1), route.fulfill(status=404, body=""))[1])
        page = await ctx.new_page()
        await page.goto(BASE + "#home"); await page.wait_for_timeout(2500)
        check(not hits, "the plain build never asks for version.json", errors)
        await ctx.close()
        await br.close()
    return finish(errors)

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
