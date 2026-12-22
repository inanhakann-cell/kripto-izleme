"""Check the actual daily export and both SVG views, with market data unavailable."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=b.new_page(service_workers="block")
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("**/*",lambda r:r.abort())
    page.route("https://desk.test/**",lambda r:r.fulfill(path=root/(r.request.url.split("/")[-1].split("?")[0] or "index.html")))
    page.add_init_script("window.WebSocket = class {constructor(){throw Error('offline')}}")
    page.set_default_timeout(2500)
    page.goto("https://desk.test/")
    page.wait_for_selector(".balance",timeout=4000)
    page.locator("#more summary").click()
    page.wait_for_selector(".orb",timeout=4000)
    if os.environ.get("SHOTS"):page.screenshot(path="/tmp/start.png")
    for width in [390,320,768,1440]:
        page.set_viewport_size({"width":width,"height":900})
        for view in [0,1]:
            page.locator("[data-view]").nth(view).click()
            if os.environ.get('SHOTS'):
                page.screenshot(path=f"/tmp/v{width}-{view}.png")
            assert page.evaluate("document.body.scrollWidth<=innerWidth")
            if view:
                assert page.locator(".orb [data-orbit]").count()==page.evaluate("positionsNow().length")
                page.locator(".orb [data-orbit]").first.click()
                assert "Net" in page.locator("#readout").inner_text()
            else:
                page.locator("[data-sensor]").first.click()
                assert "BTC Trend" in page.locator("#readout").inner_text()
        page.locator("#brief").click()
        assert "1/4" in page.locator("#readout").inner_text()
        page.locator("#brief").click()
        page.locator("#notes").click()
        assert "NaN" not in page.locator("body").inner_text()
        page.locator("#notes").click()
    assert not errors,errors
    b.close()
print("Orbital OK")
