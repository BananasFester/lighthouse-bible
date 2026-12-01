"""Screenshots for design review: phone (light and dark), desktop and a 360px phone,
saved to test/shots/v-*.png. If Google Fonts is blocked where you run this (some
sandboxes), run test/get_fonts.sh once and the fonts are served from test/fonts/."""
import asyncio, sys, os, re
from pathlib import Path
from playwright.async_api import async_playwright
from common import BASE, OUT, HERE, launch, finish

F = HERE / "fonts"
FILES = {
    "fraunces-n.woff2": F / "fraunces-latin-full-normal.woff2",
    "fraunces-i.woff2": F / "fraunces-latin-full-italic.woff2",
    "lora-n.woff2": F / "lora-latin-wght-normal.woff2",
    "lora-i.woff2": F / "lora-latin-wght-italic.woff2",
    "nunito-n.woff2": F / "nunito-latin-wght-normal.woff2",
}
LOCAL_FONTS = all(f.exists() for f in FILES.values())
CSS = """
@font-face{font-family:'Fraunces';font-style:normal;font-weight:100 900;src:url(https://fonts.gstatic.com/local/fraunces-n.woff2) format('woff2')}
@font-face{font-family:'Fraunces';font-style:italic;font-weight:100 900;src:url(https://fonts.gstatic.com/local/fraunces-i.woff2) format('woff2')}
@font-face{font-family:'Lora';font-style:normal;font-weight:400 700;src:url(https://fonts.gstatic.com/local/lora-n.woff2) format('woff2')}
@font-face{font-family:'Lora';font-style:italic;font-weight:400 700;src:url(https://fonts.gstatic.com/local/lora-i.woff2) format('woff2')}
@font-face{font-family:'Nunito';font-style:normal;font-weight:200 1000;src:url(https://fonts.gstatic.com/local/nunito-n.woff2) format('woff2')}
"""
MOCK = r"""(() => { const sample = async () => ({ text: "ok", truncated: false }); sample.json = async () => ({}); const caps = { sample };
  window.claude = { use: n => new Promise(r => setTimeout(() => r(caps[n] || null), 30)) }; })();"""

async def setup(ctx):
    if LOCAL_FONTS:
        await ctx.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="text/css", body=CSS))
        async def font(route):
            name = route.request.url.rsplit("/", 1)[-1]
            await route.fulfill(status=200, content_type="font/woff2", path=str(FILES[name]))
        await ctx.route("https://fonts.gstatic.com/local/*", font)
    await ctx.add_init_script(MOCK)

async def main(which):
    errs = []
    async with async_playwright() as p:
        br = await launch(p)
        for theme in ("light", "dark"):
            ctx = await br.new_context(viewport={"width": 390, "height": 844}, color_scheme=theme)
            await setup(ctx)
            page = await ctx.new_page()
            page.on("pageerror", lambda e: errs.append(str(e)))
            async def go(h, wait=900):
                await page.evaluate(f"location.hash = '{h}'"); await page.wait_for_timeout(wait)
            await page.goto(BASE + "#home"); await page.wait_for_timeout(1800)
            await page.screenshot(path=f"{OUT}/v-{theme}-home.png")
            if theme == "light":
                await page.screenshot(path=f"{OUT}/v-{theme}-home-full.png", full_page=True)
            await go("#read-psa-23", 1400)
            await page.screenshot(path=f"{OUT}/v-{theme}-reader.png")
            await go("#studies", 1000)
            await page.screenshot(path=f"{OUT}/v-{theme}-studies.png")
            if theme == "light":
                await page.screenshot(path=f"{OUT}/v-{theme}-studies-full.png", full_page=True)
                await go("#study-john-i-am", 900)
                await page.screenshot(path=f"{OUT}/v-{theme}-study.png")
                await go("#plans", 900)
                await page.screenshot(path=f"{OUT}/v-{theme}-plans.png")
                await go("#me", 900)
                await page.screenshot(path=f"{OUT}/v-{theme}-me.png")
                await go("#studies-new", 900)
                await page.screenshot(path=f"{OUT}/v-{theme}-builder.png")
            await go("#study-meet-jesus-s1", 1500)
            await page.screenshot(path=f"{OUT}/v-{theme}-session.png")
            await go("#read-jhn-3", 1400)
            await page.click("[data-act=pick-tr]"); await page.wait_for_timeout(500)
            await page.screenshot(path=f"{OUT}/v-{theme}-tr.png")
            await page.keyboard.press("Escape")
            await page.click("#v16"); await page.wait_for_timeout(300)
            await page.screenshot(path=f"{OUT}/v-{theme}-dock.png")
            await page.click("[data-act=sel-img]"); await page.wait_for_timeout(1500)
            await page.screenshot(path=f"{OUT}/v-{theme}-image.png")
            await ctx.close()
        ctx = await br.new_context(viewport={"width": 1280, "height": 820}, color_scheme="light")
        await setup(ctx)
        page = await ctx.new_page()
        await page.goto(BASE + "#home"); await page.wait_for_timeout(1800)
        await page.screenshot(path=f"{OUT}/v-desk-light-home.png")
        await page.evaluate("location.hash='#studies'"); await page.wait_for_timeout(1200)
        await page.screenshot(path=f"{OUT}/v-desk-light-studies.png")
        await ctx.close()
        ctx = await br.new_context(viewport={"width": 1280, "height": 820}, color_scheme="dark")
        await setup(ctx)
        page = await ctx.new_page()
        await page.goto(BASE + "#home"); await page.wait_for_timeout(1800)
        await page.screenshot(path=f"{OUT}/v-desk-home.png")
        await page.evaluate("location.hash='#read-jhn-1'"); await page.wait_for_timeout(1400)
        await page.screenshot(path=f"{OUT}/v-desk-reader.png")
        await ctx.close()
        ctx = await br.new_context(viewport={"width": 360, "height": 740}, color_scheme="light")
        await setup(ctx)
        page = await ctx.new_page()
        await page.goto(BASE + "#home"); await page.wait_for_timeout(1500)
        await page.screenshot(path=f"{OUT}/v-narrow-home.png")
        print("narrow scrollWidth:", await page.evaluate("document.documentElement.scrollWidth"))
        await br.close()
    return finish(errs)

sys.exit(asyncio.run(main(sys.argv[1:] or None)))
