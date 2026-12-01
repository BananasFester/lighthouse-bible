"""Main suite: reader, search, highlights, notes, studies, plans and layout, with no
Claude capabilities present (the page as it runs outside Claude)."""
import asyncio, sys, os, json
from playwright.async_api import async_playwright
from common import BASE, OUT, launch, finish

async def main():
    errors = []
    async with async_playwright() as p:
        br = await launch(p)
        ctx = await br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
        page = await ctx.new_page()
        page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        async def shot(name, full=False):
            await page.wait_for_timeout(500)
            await page.screenshot(path=f"{OUT}/{name}.png", full_page=full)
        async def go(h, wait=700):
            await page.evaluate(f"location.hash = '{h}'")
            await page.wait_for_timeout(wait)

        await page.goto(BASE + "#home")
        await page.wait_for_timeout(1500)
        await shot("01-home")
        await shot("01b-home-full", True)

        await go("#bible", 1200)
        await shot("02-reader-john1")
        await page.click("#v3")
        await page.wait_for_timeout(300)
        await shot("03-dock")
        await page.click(".sw .c1")
        await page.wait_for_timeout(400)
        cls = await page.get_attribute("#v3", "class")
        print("v3 class after highlight:", cls)

        await go("#read-psa-23", 1200)
        await shot("04-psalm23")
        await go("#read-psa-119", 1200)
        await shot("04b-psalm119")

        await go("#studies", 1000)
        await shot("05-studies")
        await page.click("[data-act=lvl][data-n='3']")
        await page.wait_for_timeout(400)
        await shot("06-studies-deep")
        await go("#study-romans-gospel", 800)
        await shot("07-study-detail", True)
        await go("#study-romans-gospel-s3", 1500)
        await shot("08-session", True)
        await page.fill("textarea[data-k='2_o0']", "Righteousness from God apart from the law.")
        await page.wait_for_timeout(900)
        await go("#study-meet-jesus-s2", 1500)
        await shot("09-session-simple", True)
        await page.click("[data-act=sess-done]")
        await page.wait_for_timeout(500)

        await go("#plans", 800)
        await shot("10-plans")
        await go("#plan-john21", 600)
        await page.click("[data-act=plan-start]")
        await page.wait_for_timeout(600)
        await shot("11-plan-detail")
        await page.click(".day.today [data-act=plan-day]")
        await page.wait_for_timeout(1200)
        await shot("12-plan-reading")

        await go("#me", 600)
        await shot("13-me")
        await go("#me-journal", 600)
        await page.fill("#pj", "For our family's week")
        await page.click("[data-act=pj-add]")
        await page.wait_for_timeout(400)
        await shot("14-journal")
        await go("#me-memory", 900)
        await shot("15-memory")
        await go("#me-prefs", 600)
        await shot("16-prefs", True)

        await go("#search", 600)
        await page.fill("#q", "love one another")
        await page.wait_for_timeout(4500)
        await shot("17-search")
        n = await page.evaluate("document.querySelectorAll('.res').length")
        print("search results shown:", n)

        await go("#home", 1000)
        await shot("18-home-after")

        # sheets
        await go("#read-jhn-3", 1200)
        await page.click("[data-act=pick-book]")
        await page.wait_for_timeout(400)
        await shot("19-books")
        await page.click("[data-act=pick-ch][data-b='44']")
        await page.wait_for_timeout(300)
        await shot("20-chapters")
        await page.click("[data-act=go-ch][data-c='8']")
        await page.wait_for_timeout(1200)
        await page.click("#v28")
        await page.click("[data-act=sel-cmp]")
        await page.wait_for_timeout(1500)
        await shot("21-compare")
        await page.keyboard.press("Escape")
        await page.click("#v28")
        await page.click("[data-act=sel-img]")
        await page.wait_for_timeout(1200)
        await shot("22-image")
        await page.keyboard.press("Escape")
        await page.click("[data-act=text-set]")
        await page.wait_for_timeout(300)
        await shot("23-textset")
        await page.keyboard.press("Escape")

        # dark mode
        await page.evaluate("document.documentElement.setAttribute('data-theme','dark')")
        await go("#home", 1000)
        await shot("24-home-dark")
        await go("#read-jhn-3", 1200)
        await shot("25-reader-dark")
        await go("#study-servant-songs-s4", 1500)
        await shot("26-session-dark", True)
        await page.evaluate("document.documentElement.removeAttribute('data-theme')")

        # desktop
        await page.set_viewport_size({"width": 1280, "height": 820})
        await go("#home", 1000)
        await shot("27-desktop-home")
        await go("#read-rom-8", 1200)
        await shot("28-desktop-reader")

        # narrow
        await page.set_viewport_size({"width": 360, "height": 740})
        await go("#home", 1000)
        await shot("29-narrow-home")
        sw = await page.evaluate("document.documentElement.scrollWidth")
        print("narrow scrollWidth:", sw)
        await go("#studies", 800)
        sw = await page.evaluate("document.documentElement.scrollWidth")
        print("narrow studies scrollWidth:", sw)

        ls = await page.evaluate("Object.keys(localStorage)")
        print("localStorage keys:", ls)
        await br.close()
    return finish(errors)

sys.exit(asyncio.run(main()))
