"""Smoke-test the self-hosted ZIP in Chrome using Python Playwright."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import mimetypes
from pathlib import Path
import sys
import threading
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import sync_playwright


class Site(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path.lstrip('/') or 'index.html'
        try:
            data = archive.read('Kestrel-Web/site/' + path)
        except KeyError:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', 'text/javascript' if path.endswith('.js')
                         else mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


with ZipFile(Path(sys.argv[1])) as archive, sync_playwright() as pw:
    assert archive.testzip() is None
    with ThreadingHTTPServer(('127.0.0.1', 0), Site) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-gpu'])
            page = browser.new_page(viewport={'width': 960, 'height': 540})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_selector('#go:enabled')
            page.click('#next')
            page.wait_for_selector('#go:enabled')
            assert page.locator('.track').count() == 9
            for i in range(9):
                page.locator('.track').nth(i).click()
                page.wait_for_selector('#go:enabled')
                page.click('#go')
                page.wait_for_selector('#race:visible')
                page.keyboard.down('w')
                page.wait_for_function("parseInt(document.querySelector('#speed').textContent)>2")
                page.keyboard.up('w')
                page.keyboard.press('v')
                page.keyboard.press('p')
                page.click('#resume')
                page.keyboard.press('F2')
                print('Drive and pause passed', i)
            page.reload()
            page.wait_for_selector('#go:enabled')
            assert 'Meridian' in page.inner_text('#name')
            assert 'Ember Pass' in page.inner_text('.track.selected')
            page.click('#tune')
            page.click('[data-tab=style]')
            page.click('#contrast')
            assert page.get_attribute('#contrast', 'aria-pressed') == 'true'
            page.click('[data-tab=records]')
            page.click('#watch')
            page.wait_for_selector('#garage:visible')
            page.evaluate("() => {Storage.prototype.setItem=()=>{throw Error('quota')}}")
            page.click('#quality')
            page.wait_for_selector('#unsaved:visible')
            page.reload()
            page.wait_for_selector('#go:enabled')
            assert not errors, errors
            print('Packaged WebGL, resume, replay, calibration menu and storage warning passed')
            browser.close()
        finally:
            server.shutdown()
