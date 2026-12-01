"""Render the home screen icons in pwa/icons/ from the hero lighthouse.

Run once after changing the art:  python scripts/make_icons.py
Needs Python Playwright (see test/requirements.txt). Set CHROME_PATH to use an installed Chrome.
"""
import asyncio
import os
from pathlib import Path

from playwright.async_api import async_playwright

OUT = Path(__file__).resolve().parent.parent / "pwa" / "icons"

# The lighthouse from HERO in src/app.js (drawn around x 700, lamp at y 84, base at y 176),
# with the theme colors filled in.
TOWER = "M686.4 175 C 688.2 148 689.8 122 691.6 97 H708.4 C 710.2 122 711.8 148 713.6 175 Q 700 177.6 686.4 175 Z"
LIGHTHOUSE = f"""
<ellipse cx="560" cy="84" rx="140" ry="30" fill="url(#beamL)" opacity=".7"/>
<ellipse cx="575" cy="84" rx="125" ry="10" fill="url(#beamL)" opacity=".8"/>
<ellipse cx="840" cy="84" rx="140" ry="30" fill="url(#beamR)" opacity=".7"/>
<ellipse cx="825" cy="84" rx="125" ry="10" fill="url(#beamR)" opacity=".8"/>
<circle cx="700" cy="84" r="40" fill="url(#glow)"/>
<path d="{TOWER}" fill="#fdf8ee"/>
<path d="M690 117.5 Q700 119.8 710 117.5 L710.9 130 Q700 132.4 689.1 130 Z M688.9 143.5 Q700 145.9 711.1 143.5 L712 157 Q700 159.5 688 157 Z" fill="#d1493f"/>
<path d="{TOWER}" fill="url(#shade)"/>
<path d="M698.7 111.5 v-3.6 a1.3 1.3 0 0 1 2.6 0 v3.6 Z M698.5 139.4 v-3.6 a1.5 1.5 0 0 1 3 0 v3.6 Z M695.8 176.4 V167.6 a4.2 4.2 0 0 1 8.4 0 V176.4 Z" fill="#0b2530"/>
<rect x="692" y="75.5" width="16" height="18" rx="2" fill="#ffd36b"/>
<circle cx="700" cy="84" r="3.8" fill="#fff8e1" opacity=".9"/>
<path d="M697.2 76 V93 M702.8 76 V93" stroke="#0b2530" stroke-width=".8" opacity=".4"/>
<path d="M683.5 97.8 Q700 100.4 716.5 97.8 L715.6 94.2 Q700 96.4 684.4 94.2 Z" fill="#d1493f"/>
<path d="M684.8 88.8 Q700 90.8 715.2 88.8 M686.2 89.2 V94.6 M690.6 89.8 V95.4 M695.3 90.2 V95.9 M700 90.3 V96.1 M704.7 90.2 V95.9 M709.4 89.8 V95.4 M713.8 89.2 V94.6" fill="none" stroke="#0b2530" stroke-width=".9" stroke-linecap="round" opacity=".75"/>
<path d="M690 76.6 Q700 78.6 710 76.6 L709.2 73.8 Q700 75.4 690.8 73.8 Z" fill="#d1493f"/>
<path d="M691.6 74.4 C 692 67.4 695.6 62.6 700 62.2 C 704.4 62.6 708 67.4 708.4 74.4 Q700 75.6 691.6 74.4 Z" fill="#d1493f"/>
<path d="M694.6 71 C 695 67.6 696.8 65.2 699 64.4" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".3"/>
<path d="M700 62.4 V57.8" stroke="#d1493f" stroke-width="1.1"/><circle cx="700" cy="56.8" r="1.6" fill="#d1493f"/>
"""

STARS = [(70, 90, 2.2), (120, 170, 1.4), (160, 60, 1.6), (410, 70, 2), (450, 150, 1.3), (380, 210, 1.2), (60, 250, 1.1), (470, 250, 1.2), (250, 40, 1.4)]
SPARKLES = [(98, 128, 9), (430, 110, 11)]


def sparkle(x, y, a):
    c = a * 0.14
    return (f'<path d="M{x} {y - a}Q{x + c} {y - c} {x + a} {y}Q{x + c} {y + c} {x} {y + a}'
            f'Q{x - c} {y + c} {x - a} {y}Q{x - c} {y - c} {x} {y - a}Z" fill="#fff" opacity=".9"/>')


def svg(size, scale):
    """Night sky, the lighthouse on its rock at `scale` px per unit, and the sea in front."""
    k = scale / 2.5
    base = 256 + 100 * k  # the rock top sits below center
    tx, ty = 256 - 700 * scale, base - 176 * scale
    stars = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" opacity=".8"/>' for x, y, r in STARS)
    stars += "".join(sparkle(x, y, a) for x, y, a in SPARKLES)
    rock = base + 4
    mound = (f"M{256 - 130 * k:.1f} {rock + 40 * k:.1f} C {256 - 100 * k:.1f} {rock + 8 * k:.1f} {256 - 60 * k:.1f} {rock - 2:.1f} 256 {rock - 2:.1f} "
             f"C {256 + 60 * k:.1f} {rock - 2:.1f} {256 + 105 * k:.1f} {rock + 8 * k:.1f} {256 + 140 * k:.1f} {rock + 40 * k:.1f}")
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 512 512">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#081a27"/><stop offset="1" stop-color="#1b4259"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e717f"/><stop offset="1" stop-color="#0d3b49"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".9"/><stop offset=".3" stop-color="#ffd36b" stop-opacity=".35"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="beamL" fx=".99" fy=".5"><stop offset="0" stop-color="#ffd36b" stop-opacity=".9"/><stop offset=".3" stop-color="#ffd36b" stop-opacity=".35"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<radialGradient id="beamR" fx=".01" fy=".5"><stop offset="0" stop-color="#ffd36b" stop-opacity=".9"/><stop offset=".3" stop-color="#ffd36b" stop-opacity=".35"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
<linearGradient id="shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values=".33 .33 .33 0 0 .33 .33 .33 0 0 .33 .33 .33 0 0 0 0 0 0 1"/></filter>
</defs>
<rect width="512" height="512" fill="url(#sky)"/>
{stars}
<path d="{mound} V512 H{256 - 130 * k:.1f} Z" fill="#0f2d36"/>
<path d="{mound}" fill="none" stroke="#3a7a5e" stroke-width="{4 * k:.1f}" stroke-linecap="round"/>
<g transform="translate({tx:.1f} {ty:.1f}) scale({scale})">{LIGHTHOUSE}</g>
<path d="M0 {rock + 34:.1f} C 50 {rock + 18:.1f} 90 {rock + 22:.1f} 140 {rock + 32:.1f} C 190 {rock + 42:.1f} 230 {rock + 30:.1f} 280 {rock + 26:.1f} C 340 {rock + 21:.1f} 380 {rock + 38:.1f} 430 {rock + 34:.1f} C 470 {rock + 31:.1f} 495 {rock + 24:.1f} 512 {rock + 26:.1f} V512 H0 Z" fill="url(#sea)"/>
<path d="M30 {rock + 28:.1f} q30 -10 62 -2 M300 {rock + 24:.1f} q34 -8 66 2 M120 {rock + 60:.1f} q26 -8 52 0 M380 {rock + 66:.1f} q30 -8 58 2" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>
<rect width="512" height="512" filter="url(#grain)" opacity=".1" style="mix-blend-mode:overlay"/>
</svg>"""


# name, pixel size, art scale (maskable keeps the art inside the central safe circle)
ICONS = [
    ("icon-192.png", 192, 2.1),
    ("icon-512.png", 512, 2.1),
    ("maskable-512.png", 512, 1.75),
    ("apple-touch-icon.png", 180, 2.1),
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
