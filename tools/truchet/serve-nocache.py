#!/usr/bin/env python3
"""Testserver ohne Cache für den Sichttest. Nur 127.0.0.1, Port 18775 (oder 1. Argument), Wurzel = Arbeitsbaum.
Start:  python3 tools/truchet/serve-nocache.py            (aus dem Arbeitsbaum)
Nur Testwerkzeug, kein Produktivcode."""
import http.server, os, sys
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        self.send_header('Pragma', 'no-cache')
        super().end_headers()
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(root)
port = int(sys.argv[1]) if len(sys.argv) > 1 else 18775
http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
