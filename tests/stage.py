"""Local staging: emulate this project's Pages rules, not the Cloudflare edge."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from fnmatch import fnmatchcase
import os
os.chdir('dist')
class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        path = self.path.split('?')[0]
        for row in Path('_headers').read_text().splitlines():
            if row.startswith('/'):
                applies = fnmatchcase(path,row)
            elif applies and row.strip():
                key,value = row.strip().split(': ',1)
                self.send_header(key,value)
        super().end_headers()
ThreadingHTTPServer(('localhost',4186),Preview).serve_forever()
