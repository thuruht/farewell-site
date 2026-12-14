#!/usr/bin/env python3
"""
Local dev server for Farewell / Howdy.
Serves ./public on 0.0.0.0:8080 (matching `python3 -m http.server 8080 --directory public`)
and proxies /api/rom/* from the upstream R2 bucket to avoid browser CORS blocks locally.
"""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
ROM_UPSTREAM = "https://pub-304d0da766344768a8baa89052ba773e.r2.dev/roms/"
ROM_PATH_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._/-]*\.(zip|jsdos|7z|iso)$", re.IGNORECASE)
CHUNK_SIZE = 65536


NO_CACHE_EXTS = {".html", ".js", ".css", ".json"}


class DevHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.suffix.lower() in NO_CACHE_EXTS:
            for hdr in ("If-Modified-Since", "If-None-Match"):
                if hdr in self.headers:
                    del self.headers[hdr]
        return super().send_head()

    def end_headers(self):
        parsed = urllib.parse.urlsplit(self.path)
        if not parsed.path.startswith("/api/rom") and Path(parsed.path).suffix.lower() in NO_CACHE_EXTS:
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_HEAD(self):
        if self._maybe_handle_rom(head_only=True):
            return
        super().do_HEAD()

    def do_GET(self):
        if self._maybe_handle_rom(head_only=False):
            return
        super().do_GET()

    def _maybe_handle_rom(self, head_only: bool) -> bool:
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path == "/api/rom":
            self.send_response(204)
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return True

        if not parsed.path.startswith("/api/rom/"):
            return False

        rel = urllib.parse.unquote(parsed.path[len("/api/rom/"):])
        if not ROM_PATH_RE.match(rel) or ".." in rel or rel.startswith("/"):
            self.send_error(400, "Invalid ROM path")
            return True

        headers = {"User-Agent": "farewell-dev-server/1.0"}
        if "Range" in self.headers:
            headers["Range"] = self.headers["Range"]

        req = urllib.request.Request(
            ROM_UPSTREAM + rel,
            headers=headers,
            method="HEAD" if head_only else "GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                self._relay_response(resp, head_only)
        except urllib.error.HTTPError as err:
            if err.code == 206:
                self._relay_response(err, head_only)
            else:
                self.send_error(err.code, err.reason)
        except urllib.error.URLError as err:
            self.send_error(502, f"Upstream ROM error: {err.reason}")
        return True

    def _relay_response(self, resp, head_only: bool) -> None:
        self.send_response(resp.status)
        for name in ("Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "ETag"):
            val = resp.headers.get(name)
            if val:
                self.send_header(name, val)
        self.send_header("Cache-Control", "public, max-age=86400")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        if head_only:
            return
        while True:
            chunk = resp.read(CHUNK_SIZE)
            if not chunk:
                break
            try:
                self.wfile.write(chunk)
            except BrokenPipeError:
                break


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    handler = partial(DevHandler, directory=str(PUBLIC_DIR))
    server = ThreadingHTTPServer(("0.0.0.0", port), handler)
    print(f"Serving {PUBLIC_DIR} + /api/rom proxy at http://127.0.0.1:{port}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
