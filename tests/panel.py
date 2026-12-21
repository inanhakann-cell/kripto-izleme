"""Run python tests/panel.py with Playwright + Chromium installed. Uses the checked-out durum.json."""
import json, os, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
state=json.loads((root/"durum.json").read_text())
assert isinstance(state["gunler"],list)
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
with sync_playwright() as runner:
    browser=runner.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=browser.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("https://**/*",lambda r:r.abort())
    page.goto(url)
    page.wait_for_selector(".balance")
    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    for width in (320,390,768,1024,1440):
        page.set_viewport_size(dict(width=width,height=844))
        page.locator("#theme").click()
        for i in range(4):
            page.locator("nav button").nth(i).click()
            page.wait_for_timeout(60)
            assert page.evaluate("Array.from(document.querySelectorAll('body,article')).every(e=>e.scrollWidth<=e.clientWidth+1)"),(i,width)
            body=page.locator("body").inner_text()
            assert not any(x in body for x in ["NaN","undefined","Infinity"])
            if i==1:
                page.locator("input").fill("BTC")
                page.locator("input").fill("")
        for n,expected in enumerate(["38,60","11,48","0,82"]):
            page.locator("[data-cap]").nth(n).click()
            assert expected in page.locator("body").inner_text()
        for n in [5,19,20,35]:
            page.locator("input").fill(str(n))
            assert ("Tam çıkış" in page.locator("#scenario").inner_text())==(n>=20)
        page.locator("[data-cost]").nth(1).click()
        assert "13,26" in page.locator("body").inner_text()
    page.locator("nav button").first.click()
    for value in [None,{},{"tarih":None}]:
        page.evaluate("v=>{snapshot({...data,miks:v});render()}",value)
        assert "İlk gece kararı" in page.locator("body").inner_text()
        assert "NaN" not in page.locator("body").inner_text()
    page.evaluate("()=>reload(true)")
    page.wait_for_function("!busy")
    assert page.evaluate("data.gunler.length")==len(state["gunler"])
    page.context.set_offline(True)
    page.reload()
    page.wait_for_selector(".balance")
    assert "Güncelleme" in page.locator("#alert").inner_text()
    assert not errors,errors
    browser.close()
server.shutdown()
print("OK")
