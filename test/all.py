"""Run the test suites against dist/: serves it on 127.0.0.1:8765, runs each suite and
exits non-zero if any fails. Usage: npm test (builds first), or python3 test/all.py [--visual]"""
import functools, http.server, socketserver, subprocess, sys, threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
DIST = HERE.parent / "dist"
SUITES = ["run.py", "mock.py", "builder.py", "family.py", "sync.py", "update.py"]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if not (DIST / "index.html").exists():
        print("dist/index.html not found. Run: npm run build")
        return 1
    suites = SUITES + (["visual.py"] if "--visual" in sys.argv else [])
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    try:
        httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 8765), functools.partial(QuietHandler, directory=str(DIST)))
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
    except OSError:
        print("Port 8765 is busy, so the tests will use the server already running there.")
        httpd = None
    failed = []
    for name in suites:
        print(f"\n== {name}", flush=True)
        if subprocess.run([sys.executable, str(HERE / name)], cwd=HERE).returncode:
            failed.append(name)
    if httpd:
        httpd.shutdown()
    print("\nAll suites passed." if not failed else "\nFailed: " + ", ".join(failed))
    return 1 if failed else 0


sys.exit(main())
