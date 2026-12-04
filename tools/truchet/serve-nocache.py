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
class Server(http.server.ThreadingHTTPServer):
    # Standard ist 5: bei vielen gleichzeitigen Tabs (Matrixläufe) wurden Skriptanfragen mit ERR_CONNECTION_RESET abgewiesen,
    # die Seite startete halb geladen (ReferenceError, "reading 'x'"). Mit grosser Warteschlange tritt das nicht auf.
    request_queue_size = 256
    daemon_threads = True
Server(('127.0.0.1', port), Handler).serve_forever()
