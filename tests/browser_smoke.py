"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import os
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.locator('#vehicles article').first.wait_for()
                assert page.locator('#year option').count() > 1
                page.set_viewport_size({"width": 320, "height": 750})
                first = page.locator('#vehicles article').first
                direct = first.locator('.record-actions a').get_attribute('href')
                price = first.locator('.energy-cost').inner_text()
                assert price.startswith('$')
                assert first.locator('.energy-cost').bounding_box()['y'] < 700
                first.locator('.record-actions a').click()
                page.locator('#record-note a').wait_for()
                assert page.locator('#vehicles article').count() == 1
                assert page.url.endswith(direct[1:])
                page.reload()
                page.locator('#record-note a').wait_for()
                assert first.locator('.energy-cost').inner_text() == price
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.locator('#record-note a').click()
                page.locator('#record-note').wait_for(state='hidden')
                page.set_viewport_size({"width": 1280, "height": 1000})
                page.locator('#query').fill('Toyota')
                estimate = first.locator('.energy-cost').inner_text()
                assert estimate.startswith('$')
                assert page.locator('#selected section').count() == 0
                page.get_by_role('button',name='Compare',exact=True).first.click()
                assert 'Energy per year' in page.locator('#selected').inner_text()
                assert estimate == page.locator('#choices b').inner_text()
                assert '1 of 3' in page.locator('#slot-count').inner_text()
                assert page.locator('#choices b').inner_text() == page.locator('#result-0 strong').first.inner_text()
                page.locator('#km').fill('0')
                assert page.locator('#choices b').inner_text() == '$0'
                assert first.locator('.energy-cost').inner_text() == '$0'
                assert '$0' in page.locator('#result-0').inner_text()
                page.locator('#save').click()
                page.reload()
                page.locator('#load').click()
                assert page.locator('#km').input_value()=='0'
                assert page.locator('#selected section').count()==1
                page.locator('#km').fill('-1')
                assert page.locator('#error').is_visible()
                assert page.locator('#choices b').inner_text() == '—'
                assert first.locator('.energy-cost').inner_text() == '—'
                page.locator('#km').fill('20000')
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                assert not errors, errors
                page.locator('#choices button').first.click()
                assert page.locator('#selected section').count()==0
                assert '0 of 3' in page.locator('#slot-count').inner_text()
                page.locator('#year').select_option('2025')
                page.locator('#query').fill('Corolla Cross')
                page.locator('#vehicles article').filter(has_text='2025 Toyota Corolla Cross Hybrid').first.wait_for()
                page.locator('#vehicles article').first.locator('button').click()
                page.locator('#vehicles article').filter(has_text='Hybrid').first.locator('button').click()
                assert '#cars=2025.' in page.locator('#trip-links a').get_attribute('href')
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.locator('nav.tabs a[href="./us/"]').click()
                page.locator('#winner').wait_for()
                assert page.locator('#winner').bounding_box()['y'] < 480
                assert 'CAD/year' in page.inner_text('#preview')
                pair_link = page.locator('#pairlink').get_attribute('href')
                expected_winner = page.inner_text('#winner')
                page.goto(page.url + pair_link)
                page.reload()
                page.locator('#winner').wait_for()
                assert page.inner_text('#winner') == expected_winner
                assert 'L/100 km' in page.locator('#pair').inner_text()
                page.locator('#examples button').nth(1).click()
                assert 'kWh/100 km' in page.locator('#pair').inner_text()
                page.locator('#query').fill('Honda')
                page.locator('#year').select_option('1984')
                page.locator('#set-a').click()
                assert '1984 Honda' in page.locator('#pair').inner_text()
                page.locator('#km').fill('0')
                assert 'Equal' in page.locator('#winner').inner_text()
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.screenshot(path=str(screenshots / 'us-mobile.png'), full_page=True)
                page.route('https://api.nhtsa.gov/**',lambda r:r.fulfill(json={'Count':0,'results':[]},headers={'Access-Control-Allow-Origin':'*'}))
                page.locator('#lookup').click()
                page.wait_for_function("() => document.getElementById('feedback').textContent.includes('No matches')")
                assert not errors, errors
                # Exercise the direct search landing page in a fresh browser context.
                case_page = browser.new_page(viewport={'width': 390, 'height': 844})
                case_page.route('https://**/*', lambda route: route.abort())
                case_page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/electric-car-ratings.html')
                case_page.wait_for_function("() => {const q=s=>document.querySelector(s);return q('#kind').value==='electric' && q('#result-0')?.textContent.includes('Energy per year');}")
                assert case_page.locator('link[rel="canonical"]').get_attribute('href') == 'https://coolcode.ca/carbench/electric-car-ratings.html'
                assert case_page.locator('h1').inner_text() in case_page.title()
                assert case_page.locator('#choices b').bounding_box()['y'] < 710
                assert case_page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                browser.close()
            print("Browser checks passed: project subpath, catalogue search, costs, saved comparison and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
