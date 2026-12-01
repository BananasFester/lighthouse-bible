"""Shared settings for the Playwright test scripts in this folder.

The tests drive the built site (dist/) in Chromium. test/all.py starts a local server
on port 8765 and runs every suite; each script can also run alone while a server is up.

Environment variables:
  LIGHTHOUSE_URL  page to test (default http://127.0.0.1:8765/index.html)
  CHROME_PATH     use an installed Chrome or Chromium instead of Playwright's own browser
"""
import os
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = os.environ.get("LIGHTHOUSE_URL", "http://127.0.0.1:8765/index.html")
OUT = str(HERE / "shots")
os.makedirs(OUT, exist_ok=True)


async def launch(p):
    """Start Chromium: CHROME_PATH if set, otherwise Playwright's bundled browser
    (install it once with: python -m playwright install chromium)."""
    exe = os.environ.get("CHROME_PATH") or None
    return await p.chromium.launch(executable_path=exe, args=["--no-sandbox"])


def finish(errors):
    """Print the errors the page raised and return an exit code for sys.exit.
    Network failures to outside hosts (net::ERR_...) are ignored: the only outside
    requests the app makes are Google Fonts, which some sandboxes block."""
    real = [e for e in errors if "net::ERR_" not in e]
    print("ERRORS:", real or "none")
    return 1 if real else 0
