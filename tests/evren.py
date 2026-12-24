"""python tests/evren.py — 3D coin evreni: gercek kayit, dokunma, surukleme, fiyatsiz durum."""
import json, os, threading, datetime as dt
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
d = json.loads((root / "durum.json").read_text())
bal = 1000
for g in d["gunler"]:
    bal *= 1 + g["portfoy_kz"]
net = {}
for arm in d["agirlik"].values():
    for s, w in arm.items():
        net[s] = net.get(s, 0) + w / 4
coins = [s for s in net if abs(net[s]) >= 5e-5]
d["son_tarih"] = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1)).strftime("%Y-%m-%d")
tr = lambda v: f"{v:,.2f}".replace(",", "x").replace(".", ",").replace("x", ".") + " $"

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/evren.html"
cors = {"Access-Control-Allow-Origin": "*"}
up = [True]

def binance(route):
    u = urlparse(route.request.url)
    if not up[0]:
        return route.abort()
    if "tradingDay" in u.path:
        syms = json.loads(parse_qs(u.query)["symbols"][0])
        return route.fulfill(json=[{"symbol": s, "openPrice": "100", "lastPrice": "101"} for s in syms], headers=cors)
    return route.fulfill(json=[[i, "100", "102", "99", "101", "5"] for i in range(96)], headers=cors)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = b.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("https://**/*", binance)
    page.route("**/durum.json*", lambda r: r.fulfill(json=d))
    page.goto(url)
    live = bal * (1 + sum(net[s] for s in coins) * 0.01)
    page.wait_for_function("t => document.querySelector('#bal').textContent === t", arg=tr(live), timeout=8000)
    assert page.locator("#chips button").count() == len(coins)
    # tuvaldeki gezegene dokunmak o coinin kartini acar
    s, x, y = page.evaluate("frontPlanet()")
    page.mouse.click(x, y)
    page.wait_for_selector("#card:not([hidden])", timeout=3000)
    assert page.locator("#cName").inner_text() == s
    assert tr(abs(net[s]) * bal) in page.locator("#card").inner_text()
    page.click("#close")
    assert page.locator("#card").is_hidden()
    # surukleme sahneyi dondurur, kart acmaz
    before = page.evaluate("frontPlanet()")
    page.mouse.move(100, 400); page.mouse.down(); page.mouse.move(300, 440, steps=8); page.mouse.up()
    page.wait_for_timeout(200)
    assert page.evaluate("frontPlanet()") != before and page.locator("#card").is_hidden()
    for w, h in ((320, 640), (390, 844), (1440, 800)):
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(250)
        size = page.evaluate("[document.documentElement.scrollWidth, document.documentElement.scrollHeight]")
        assert size[0] <= w and size[1] <= h, (w, h, size)
    body = page.locator("body").inner_text()
    assert not any(x in body for x in ("NaN", "undefined", "Infinity"))
    # bir coin yalniz vadelide: canli tutar yine hesaplanir
    only = sorted(net, key=lambda c: -abs(net[c]))[0]
    def futures_only(route):
        u = urlparse(route.request.url)
        if "fapi" in u.netloc:
            day = int(dt.datetime.now(dt.timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).timestamp() * 1000)
            return route.fulfill(json=[[day, "100", "103", "99", "101", "5"]], headers=cors)
        if only + "USDT" in parse_qs(u.query).get("symbols", [""])[0]:
            return route.fulfill(status=400, json={"code": -1121}, headers=cors)
        if "tradingDay" in u.path:
            syms = json.loads(parse_qs(u.query)["symbols"][0])
            return route.fulfill(json=[{"symbol": s, "openPrice": "100", "lastPrice": "101"} for s in syms], headers=cors)
        return route.abort()
    fut = b.new_page()
    fut.route("https://**/*", futures_only)
    fut.route("**/durum.json*", lambda r: r.fulfill(json=d))
    fut.goto(url)
    fut.wait_for_function("t => document.querySelector('#bal').textContent === t", arg=tr(bal * (1 + sum(v for v in net.values() if abs(v) >= 5e-5) * 0.01)), timeout=8000)
    fut.close()
    up[0] = False
    page.reload()
    page.wait_for_function("t => document.querySelector('#bal').textContent === t", arg=tr(bal), timeout=8000)
    assert "Canlı fiyat yok" in page.locator("#status").inner_text()
    assert not errors, errors
    b.close()
server.shutdown()
print("Evren OK")
