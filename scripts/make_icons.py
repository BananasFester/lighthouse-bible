"""Render the home screen icons in pwa/icons/ from the lighthouse mark.

Run once after changing the art:  python scripts/make_icons.py
Needs Python Playwright (see test/requirements.txt). Set CHROME_PATH to use an installed Chrome.
"""
import asyncio
import os
from pathlib import Path

from playwright.async_api import async_playwright

OUT = Path(__file__).resolve().parent.parent / "pwa" / "icons"

# The lighthouse from MARK in src/app.js, on a 32 unit grid.
LIGHTHOUSE = """
<circle cx="16" cy="11" r="10" fill="#ffcd57" opacity=".22"/>
<circle cx="16" cy="11" r="5.5" fill="#ffd36b" opacity=".18"/>
<path d="M2 7 13.6 10M2 14.6 13.6 11.6M30 7 18.4 10M30 14.6l-11.6-3" stroke="#ffd36b" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>
<path d="M12.6 28 14 13h4l1.4 15z" fill="#fdf8ee"/>
<path d="M13.68 16.4h4.64l.22 2.4h-5.08zM13.21 21.5h5.58l.28 3h-6.14z" fill="#d1493f"/>
<rect x="13.4" y="9" width="5.2" height="4" rx="1" fill="#ffd36b"/>
<path d="M12.8 9.2 16 5.8l3.2 3.4z" fill="#d1493f"/>
"""


def svg(size, scale):
    """Night sky, the lighthouse centered at `scale` px per unit, and the sea below it."""
    oy = 256 - 16.5 * scale  # vertical center of the art is about y 16.5
    ox = 256 - 16 * scale
    sea = 256 + 11.6 * scale  # just above the lighthouse base (y 28)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 512 512">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1f2e"/><stop offset="1" stop-color="#183b51"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e717f"/><stop offset="1" stop-color="#0d3b49"/></linearGradient>
</defs>
<rect width="512" height="512" fill="url(#sky)"/>
<path d="M0 {sea:.1f} q64 -14 128 0 t128 0 t128 0 t128 0 V512 H0z" fill="url(#sea)"/>
<g transform="translate({ox:.1f} {oy:.1f}) scale({scale})">{LIGHTHOUSE}</g>
<path d="M{256 - 4.2 * scale:.1f} {sea + 2:.1f} h{8.4 * scale:.1f}" stroke="#fdf8ee" stroke-width="{1.4 * scale:.1f}" stroke-linecap="round" opacity=".55"/>
</svg>"""


# name, pixel size, art scale (maskable keeps the art inside the central safe circle)
ICONS = [
    ("icon-192.png", 192, 13),
    ("icon-512.png", 512, 13),
    ("maskable-512.png", 512, 10),
    ("apple-touch-icon.png", 180, 12),
]


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None)
        for name, size, scale in ICONS:
            page = await browser.new_page(viewport={"width": size, "height": size})
            await page.set_content(f"<html><body style='margin:0'>{svg(size, scale)}</body></html>")
            await page.screenshot(path=str(OUT / name), clip={"x": 0, "y": 0, "width": size, "height": size})
            await page.close()
            print("wrote", OUT / name)
        await browser.close()


asyncio.run(main())
