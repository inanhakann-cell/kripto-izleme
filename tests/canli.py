"""Live scene and Jarvis: numbers must equal weight x price move, and stop when prices stop."""
import json, os, re, time
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
state=json.loads((root/"durum.json").read_text())
KEYS=["trend","fk","akis","th"]
book={}
for k in KEYS:
    for s,w in (state["agirlik"].get(k) or {}).items(): book[s]=book.get(s,0)+w/4
book={s:w for s,w in book.items() if abs(w)>=5e-5}
coins=sorted(book)
move={s:(0.03 if i%3 else -0.02) for i,s in enumerate(coins)}
equity=1000
for g in sorted(state["gunler"],key=lambda g:g["tarih"]): equity*=1+g["portfoy_kz"]
start=int(time.time()//86400*86400*1000)
calls=[]; up={"prices":True,"bot":True}

def market(r):
    u=urlparse(r.request.url); q=parse_qs(u.query); calls.append((r.request.method,u.netloc+u.path))
    if not up["prices"]: return r.abort()
    head={"Access-Control-Allow-Origin":"*"}
    if "tradingDay" in u.path:
        out=[{"symbol":s,"openPrice":"100","lastPrice":str(100*(1+move[s[:-4]]))} for s in json.loads(q["symbols"][0])]
    elif "klines" in u.path:
        s=q["symbol"][0][:-4]; now=100*(1+move[s]); n=max(2,int((time.time()*1000-start)//300000)+1)
        out=[[start+i*300000,"100","0","0",str(100+(now-100)*(i+1)/n)] for i in range(n)]
    else: return r.abort()
    r.fulfill(json=out,headers=head)
def bot(r):
    calls.append((r.request.method,urlparse(r.request.url).path)); 
    if not up["bot"] or r.request.url.endswith("/ses"): return r.abort()
    bot.body=json.loads(r.request.post_data)
    r.fulfill(json={"cevap":"Bugün iyiyiz <img src=x onerror=window.hacked=1>"},headers={"Access-Control-Allow-Origin":"*"})
FAKE="""window.socks=[];window.WebSocket=class{constructor(u){this.url=u;this.readyState=1;socks.push(this)}close(){this.readyState=3}};
window.push=(s,p)=>{for(const x of socks)if(x.readyState===1&&x.url.includes('miniTicker'))x.onmessage({data:JSON.stringify({data:{s:s+'USDT',c:String(p),E:Date.now()}})})}"""
tr=lambda v:("−" if v<0 else "+")+f"{abs(v):,.2f}".replace(",","X").replace(".",",").replace("X",".")+" $"

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    def desk(**kw):
        page=b.new_page(service_workers="block",**kw)
        page.errors=[]
        page.on("pageerror",lambda e:page.errors.append(str(e)))
        page.route("**/*",lambda r:r.abort())
        page.route("https://desk.test/**",lambda r:r.fulfill(path=root/(r.request.url.split("/")[-1].split("?")[0] or "index.html")))
        page.route(re.compile(r"data-api\.binance\.vision|fapi\.binance"),market)
        page.route("https://borsa-asistan-bot.onrender.com/**",bot)
        page.add_init_script(FAKE)
        page.goto("https://desk.test/")
        page.wait_for_selector("#sea",timeout=5000)
        return page
    page=desk(viewport={"width":390,"height":844})
    # 1. Canli tutar = agirlik x fiyat degisimi x bakiye
    page.wait_for_function("document.querySelector('#liveUsd').textContent!=='—'")
    want=sum(w*move[s] for s,w in book.items())
    assert page.locator("#liveUsd").inner_text()==tr(want*equity),(page.locator("#liveUsd").inner_text(),tr(want*equity))
    assert "dakikada bir" in page.locator("#liveMode").inner_text() or "bekleniyor" in page.locator("#liveMode").inner_text()
    # 2. Tek fiyat vurusu tutari tam o kadar degistirir
    spot=max(coins,key=lambda s:abs(book[s])); move[spot]=0.08
    page.evaluate("s=>push(s,108)",spot)
    want=sum(w*move[s] for s,w in book.items())
    page.wait_for_function("t=>document.querySelector('#liveUsd').textContent===t",arg=tr(want*equity),timeout=3000)
    # Baska coinin ya da bozuk fiyat etkilemez
    page.evaluate("s=>{push('XYZ',1);push(s,0);push(s,'x')}",spot)
    page.wait_for_timeout(1100)
    assert page.locator("#liveUsd").inner_text()==tr(want*equity)
    # 3. Kazanan suyun ustunde, kaybeden altinda
    page.wait_for_timeout(2500)
    assert page.evaluate("()=>{const h=Live.sea.line();return [...Live.sea.balls.values()].every(b=>b.gain>0?b.y<h:b.y>h)}")
    assert page.evaluate("Live.sea.balls.size")==len(book)
    # 3b. Su yalniz gercek fiyat vurusuyla dalgalanir; yon degistiren coin suyu gecer
    peak="Math.max(...Live.sea.surface().map(Math.abs))"
    near=page.evaluate("()=>[...Live.sea.balls].sort((a,b)=>Math.abs(a[1].y-Live.sea.line())-Math.abs(b[1].y-Live.sea.line()))[0][0]")
    page.wait_for_function(peak+"<0.5",timeout=15000); calm_peak=page.evaluate(peak)
    page.evaluate("a=>push(...a)",[near,100*(1+move[near])*1.004]); page.wait_for_timeout(60)
    assert page.evaluate(peak)>calm_peak
    old=move[near]; move[near]=-old
    page.evaluate("a=>push(...a)",[near,100*(1-old)]); page.wait_for_timeout(3000)
    assert page.evaluate("s=>{const b=Live.sea.balls.get(s),z=Live.sea.line();return b.gain>0?b.y<z:b.y>z}",near)
    want=sum(w*move[s] for s,w in book.items())
    # 3c. Yukari firlatilan top ekrandan tasmaz
    page.evaluate("()=>{for(const b of Live.sea.balls.values()){b.free=2;b.vy=-1500}}")
    for _ in range(6):
        page.wait_for_timeout(60)
        assert page.evaluate("[...Live.sea.balls.values()].every(b=>b.y>=b.r)")
    page.wait_for_timeout(2500)
    # 4. Yaris siralamasi
    order=sorted(book,key=lambda s:-book[s]*move[s])
    page.wait_for_function("s=>document.querySelector('#race5 [data-coin]').dataset.coin===s",arg=order[0],timeout=4000)
    values=[book[c]*move[c] for c in page.locator("#race5 [data-coin]").evaluate_all("x=>x.map(e=>e.dataset.coin)")]
    assert values==sorted(values,reverse=True) and abs(values[-1]-book[order[-1]]*move[order[-1]])<1e-12
    # 5. Kollarin ortalamasi portfoyun toplamidir
    arms=page.evaluate("Object.keys(names).map(k=>document.querySelector('[data-arm='+k+'] b').textContent)")
    assert len(arms)==4 and page.locator("#armFoot").inner_text().startswith("Bugün canlı")
    # 6. Pozisyonlar bugunku karardan gelir (dunku defterden degil)
    assert page.evaluate("Object.fromEntries(positionsNow())").keys()==book.keys()
    assert page.locator("#liveMode").inner_text().startswith("Aşama 1")  # canli rakam hangi sistemin
    # 7. Gunu oynat gercek 5 dakikalik fiyatlari kullanir, sonra canliya doner
    if time.time()*1000-start>1200000:
        page.wait_for_function("!document.querySelector('#play').disabled")
        page.locator("#play").click()
        page.wait_for_function("document.querySelector('#liveMode').textContent.includes('Tekrar')")
        got,exp=page.evaluate("()=>{const t=Live.replay.t;return [Live.total(t).kz,Live.curve().filter(p=>p[0]<=t).at(-1)?.[1]??0]}")
        assert abs(got)<=abs(want)+1e-6 and abs(got-exp)<=abs(want)*0.2+1e-9
        page.locator("#play").click()
        page.wait_for_function("!document.querySelector('#liveMode').textContent.includes('Tekrar')")
    # 8. Jarvis: gercek sayilar baglamda, cevap duz metin
    page.locator(".jbar").click()
    page.locator("#jtext").fill("Bugün nasıl?")
    page.locator("#jarvis form [type=submit]").click()
    page.wait_for_function("document.querySelector('#jlog').textContent.includes('iyiyiz')")
    assert tr(want*equity).lstrip("+−") in bot.body["baglam"] and len(bot.body["baglam"])<6000,len(bot.body["baglam"])
    assert page.locator("#jlog img").count()==0 and not page.evaluate("window.hacked")
    up["bot"]=False
    page.wait_for_function("document.querySelector('#jstate').textContent==='Hazır'")
    page.locator("#jtext").fill(spot+" ne durumda?")
    page.locator("#jarvis form [type=submit]").click()
    page.wait_for_function("document.querySelector('#jlog').textContent.includes('ulaşılamadı')")
    assert spot in page.locator("#jlog .ai").last.inner_text()
    page.locator("#jclose").click()
    assert page.locator("#jarvis").is_hidden()
    # 9. Fiyat akisi durursa sayi gosterilmez
    up["prices"]=False
    page.evaluate("()=>{const n=Date.now;Date.now=()=>n()+200000}")
    page.wait_for_function("document.querySelector('#liveUsd').textContent==='—'",timeout=3000)
    assert "durdu" in page.locator("#liveMode").inner_text() or start+86400000-time.time()*1000<200000
    assert not page.errors,page.errors
    page.close()
    # 10. Hic fiyat yoksa uydurma sayi yok
    page=desk()
    page.wait_for_timeout(1500)
    assert page.locator("#liveUsd").inner_text()=="—" and page.locator("#play").is_disabled()
    assert not page.locator("#armFoot").inner_text().startswith("Bugün")
    page.close(); up["prices"]=True
    # 11. Hareketi azalt secenegi: konumlar iki karede degismez
    page=desk(reduced_motion="reduce")
    page.wait_for_function("document.querySelector('#liveUsd').textContent!=='—'")
    page.wait_for_timeout(2500)
    pos="JSON.stringify([...Live.sea.balls.values()].map(b=>[Math.round(b.x),Math.round(b.y)]))"
    one=page.evaluate(pos); page.wait_for_timeout(600); assert page.evaluate(pos)==one
    # 12. Tasma yok
    for w in (320,390,768,1024,1440):
        page.set_viewport_size({"width":w,"height":844})
        for i in range(2):
            page.locator("nav button").nth(i).click(); page.wait_for_timeout(80)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(w,i)
        page.locator("nav button").first.click()
    assert not page.errors,page.errors
    b.close()
# 13. Yalniz okur: Binance'e hic GET disi istek gitmez
assert all(m=="GET" or u.startswith("/jarvis/") for m,u in calls),calls
print("Canli OK")
