#!/usr/bin/env python3
"""Serve the locally restored game only on loopback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
root = Path(__file__).resolve().parent.parent / "game"
if not (root / "index.html").is_file():
    raise SystemExit("Restore the verified source first: python tools/restore.py <zip>")
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
with ThreadingHTTPServer(("127.0.0.1", 8766), handler) as server:
    url = "http://127.0.0.1:8766/index.html"
    print(url, flush=True)
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
