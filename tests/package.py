"""Exercise the actual WebView2 content list with no Pages connection."""
from pathlib import Path
import os
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
project=root/"masaustu/KriptoIzleme.csproj"
assets={p.name:p for x in ET.parse(project).findall(".//Content")
        for rel in x.attrib["Include"].split(";") for p in [project.parent/rel]}
assert all(p.exists() for p in assets.values())
assert "durum.json" not in assets
with sync_playwright() as runner:
    browser=runner.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=browser.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("**/*",lambda r:r.abort())
    page.route("https://kokpit.invalid/*",lambda r:r.fulfill(path=assets[r.request.url.split("/")[-1]]))
    page.goto("https://kokpit.invalid/index.html")
    page.wait_for_selector("#racePlay",timeout=5000)
    assert page.evaluate("!data && lab.days.length===1065 && lab.double.length===1065")
    page.route("https://inanhakann-cell.github.io/kripto-izleme/durum.json*",lambda r:r.fulfill(path=root/"durum.json",headers={"Access-Control-Allow-Origin":"*"}))
    page.evaluate("async()=>{await reload()}")
    assert page.evaluate("!!data && !offline")
    assert not errors,errors
    browser.close()
print("Package OK")
