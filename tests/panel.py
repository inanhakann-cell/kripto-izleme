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
    page.add_init_script("window.WebSocket = class {constructor(){throw Error('offline')}}")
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
                page.locator("input[type=search]").fill("BTC")
                page.locator("input[type=search]").fill("")
        for n,expected in enumerate(["38,60","11,48","2,94","0,82"]):
            page.locator("[data-cap]").nth(n).click()
            assert expected in page.locator("body").inner_text()
        page.locator("#capital").fill("2")
        assert "3,74" in page.locator("#blocks").inner_text()
        page.locator("[data-block]").first.click()
        assert "$" in page.locator("#orderInfo").inner_text()
        page.locator("#window").select_option("1")
        page.locator("#seek").fill("42")
        assert "42 / 42" in page.locator("#progress").inner_text()
        page.locator("[data-reset=race]").click()
        for n in [5,19,20,35]:
            page.locator("#shock").fill(str(n))
            page.evaluate("v=>{crash=Math.min(v,20);drawCrash()}",n)
            assert ("Kapalı" in page.locator(".trio").inner_text())==(n>=20)
            assert page.locator(".trio strong").last.inner_text()=="Açık"
        page.locator("[data-cost]").nth(1).click()
        assert "13,26" in page.locator("body").inner_text()
    page.locator("[data-speed]").last.click()
    page.locator("#racePlay").click()
    page.wait_for_function("elapsed>=1")
    page.locator("#racePlay").click()
    pos=page.evaluate("elapsed")
    page.wait_for_timeout(120)
    assert page.evaluate("elapsed")==pos
    page.locator("[data-reset=crash]").click()
    page.locator("#crashPlay").click()
    page.wait_for_function("crash>=20")
    assert page.locator(".trio strong").all_inner_texts()==["Kapalı"]*3+["Açık"]
    page.wait_for_function("crash>=34")
    assert "ay başı" in page.locator("#cold").inner_text()
    page.locator("nav button").first.click()
    # Telefonda iki bakiye de kaydirmadan gorunur
    page.set_viewport_size(dict(width=390,height=844))
    for i in range(2):
        r=page.locator(".balance").nth(i).bounding_box()
        assert r["x"]>=0 and r["x"]+r["width"]<=390 and r["y"]+r["height"]<=500,r
    # Baslik yalniz gercekten temiz kayitta "sorun yok" der
    fresh="v=>{published=Date.now();offline=false;snapshot({...data,kaydedici:{...data.kaydedici,durum:'aktif'},miks:{...data.miks,sigorta:'normal',uyari:'normal',hata_sayisi:0,ws:'iyi',...v}});render()}"
    base=page.evaluate("JSON.stringify(data)")
    page.evaluate(fresh,{})
    if not state["gunler"][-1].get("kilit",{}).get("stabil"):
        assert "sorun yok" in page.locator("h1").inner_text()
    for bad in [{"ws":"koptu"},{"hata_sayisi":2},{"hata_sayisi":None},{"sigorta":"satış"},{"uyari":"durdu"}]:
        page.evaluate(fresh,bad)
        assert "sorun yok" not in page.locator("h1").inner_text(),bad
        assert page.locator("#issues li").count()>=1
    page.evaluate(fresh,{})
    page.evaluate("()=>{published=Date.now()-27*3600000;verdict()}")
    assert "gecikti" in page.locator("#issues").inner_text()
    page.evaluate("b=>{published=null;snapshot(JSON.parse(b));render()}",base)
    page.locator("#more summary").click()
    page.locator("[data-node]").first.click()
    assert "BTC Trend" in page.locator("#detail").inner_text()
    for value in [None,{},{"tarih":None}]:
        page.evaluate("v=>{snapshot({...data,miks:v});render()}",value)
        assert len(page.locator("#countdown").inner_text())==8
        assert "NaN" not in page.locator("body").inner_text()
    page.evaluate("()=>reload(true)")
    page.wait_for_function("!busy")
    assert page.evaluate("data.gunler.length")==len(state["gunler"])
    page.context.set_offline(True)
    page.reload()
    page.wait_for_selector(".balance")
    assert "Güncelleme" in page.locator("#alert").inner_text()
    page.locator("nav button").last.click()
    page.wait_for_selector("#race")
    page.locator("#launch").click()
    page.wait_for_selector('[data-step="1"][aria-pressed=true]')
    page.locator('[data-step="4"]').click()
    assert "20 $" in page.locator("#math").inner_text()
    page.locator("#measure").click()
    page.locator("#measure").click()
    assert page.evaluate("riskLab.stop")
    page.locator("#size").fill("3000")
    for i in range(7):
        assert page.locator("#approve").is_disabled()
        page.locator("#measure").click()
    page.locator("#approve").click()
    assert page.evaluate("!riskLab.stop && riskLab.warn")
    page.locator("[data-symbol]").first.click()
    assert "%" in page.locator("#coin").inner_text()
    page.locator("[data-symbol=PAXG]").click()
    assert "Altın" in page.locator("#coin").inner_text()
    page.locator("[data-cost]").first.click()
    normal = page.evaluate("series.at(-1)")
    page.locator("[data-cost]").last.click()
    assert all(a>b for a,b in zip(normal,page.evaluate("series.at(-1)")))
    page.keyboard.press("1")
    page.locator("#more summary").click()
    page.locator("[data-log]").first.click()
    assert "pozisyon" in page.locator("#logInfo").inner_text()
    page.keyboard.press("2")
    page.locator("[data-symbol]").first.click()
    page.wait_for_function("document.querySelector('#coin').textContent.includes('alınamadı')")
    assert not errors,errors
    browser.close()
server.shutdown()
print("OK")
