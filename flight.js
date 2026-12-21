"use strict";
const publicDesk = "https://inanhakann-cell.github.io/kripto-izleme/";
let sound = false,
  audioCtx,
  runTimer,
  stage = 0;
function beep(hz = 620) {
  if (!sound) return;
  try {
    audioCtx ??= new AudioContext();
    audioCtx.resume();
    const a = audioCtx,
      o = a.createOscillator(),
      g = a.createGain();
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.048, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.18);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + 0.2);
  } catch {
    sound = false;
  }
}
const stops = [
  [
    "Dört kol",
    "Örnek hesap · 2.500 $ × %25 = kol başına 625 $. BTC Trend spotta ayrı kalır. Aynı vadeli sembolde üç hedef +80, −30 ve +10 $ olsun.",
  ],
  [
    "Dışlama",
    "PAXG ve USTC için yeni hedef 0 $. Uygun sembolün üç katkısı devam eder.",
  ],
  [
    "%50 damper",
    "Örnek mevcut pozisyon +20 $. Net hedef +60 $. Farkın yarısı (+60 − 20) × 0,5 = +20 $ emir. Zorunlu çıkışlar bu filtreden geçmez.",
  ],
  [
    "Tek defter",
    "80 − 30 + 10 = 60 $. Motor net hedefi damperden önce hesaplar. Borsaya çıkacak tek değişim +20 $, sonuç +40 $.",
  ],
  [
    "5 $ · 1,00×",
    "20 $ ≥ 5 $ olduğundan örnek emir geçer. 4 $ yeni emir ertelenir. Tam kapanış istisnadır. Sermaye çarpanı sabit 1,00×.",
  ],
];
function launchpad() {
  return `<div class="rail">${["Yarış", "Çöküş", "Emir eleği", "Karar", "Kayma", "Coin ağı"].map((n, i) => `<button data-jump="${["race", "crash", "sieve", "pipe", "depth", "net"][i]}"><small>0${i + 1}</small> ${n}</button>`).join("")}<button id="sound" aria-pressed="${sound}">Ses ${sound ? "açık" : "kapalı"}</button></div>
<div class="pair"><div id="pipe">${card("03.00 TR · Gece kararı", `<div class="route">${stops.map(([n], i) => `<button data-step="${i}" aria-pressed="${i === stage}"><small>0${i + 1}</small>${n}</button>`).join("")}</div><div class="note" id="math">${stops[stage][1]}</div><button class="primary" id="launch">Bir gece kararını simüle et</button>`, labTag())}</div>
<div id="depth">${card("Derinlik laboratuvarı", `<label>Alış emri <b id="sizeText"></b><input id="size" type="range" min="100" max="10000" step="100" value="${qty}"></label><label>Kademe likiditesi <b id="liqText"></b><input id="liq" type="range" min="100" max="2000" step="100" value="${liq}"></label><div id="ladder"></div><div class="player"><button id="measure">Bir gün ölç</button><button id="approve">Manuel onay</button><button id="clearDepth">Sıfırla</button></div><p class="figfoot">Model · 8 bp aralıklı eşit hacimli kademeler. Her adım aynı koşullarda geçerli bir 30 günlük pencere varsayar (≥100 işlem, ≥10 gün, tek gün çıkarma kontrolü). 24 bp × 3 gün uyarı, 32 bp × 2 gün duruş. Dönüş için ≤24 bp ile 7 gölge günü ve manuel onay.</p>`, labTag())}</div></div>`;
}
function showStage(i) {
  if (!$("#math")) return;
  stage = i;
  beep(390 + i * 80);
  document
    .querySelectorAll("[data-step]")
    .forEach((b, j) => b.setAttribute("aria-pressed", i === j));
  $("#math").textContent = stops[i][1];
}
let qty = 4000,
  liq = 500;
const clearRisk = () => ({
  bad: 0,
  halt: 0,
  good: 0,
  stop: false,
  warn: false,
});
let riskLab = clearRisk();
function depthDraw(action) {
  if (!$("#ladder")) return;
  let total = 0;
  const steps = Math.ceil(qty / liq);
  for (let i = 0; i < steps; i++)
    total += Math.min(liq, qty - i * liq) * (4 + 8 * i);
  const bp = total / qty,
    r = riskLab;
  if (action === "measure") {
    r.bad = bp >= 24 ? r.bad + 1 : 0;
    r.halt = bp >= 32 ? r.halt + 1 : 0;
    r.good = bp <= (r.stop ? 24 : 18) ? r.good + 1 : 0;
    if (!r.stop && r.halt >= 2) {
      r.stop = true;
      r.good = 0;
      beep(180);
    } else if (r.bad >= 3) r.warn = true;
    else if (r.good >= 7) r.warn = false;
  }
  if (action === "approve" && r.stop && r.good >= 7) {
    Object.assign(r, clearRisk(), { warn: true });
    beep();
  }
  $("#approve").disabled = !r.stop || r.good < 7;
  $("#measure").textContent = r.stop ? "Gölge günü ölç" : "Bir gün ölç";
  $("#liqText").textContent = usd(liq);
  $("#sizeText").textContent = usd(qty);
  $("#ladder").innerHTML =
    `<div class="levels">${seq(10, (i) => `<span>${4 + i * 8} bp</span><i style="--used:${100 * Math.min(1, Math.max(0, qty / liq - i))}%"></i>`)}</div>` +
    row(
      "VWAP kayması · " + steps + " kademe",
      num(bp) + " bp",
      bp >= 32 ? "down" : bp >= 24 ? "warn" : "up",
    ) +
    row(
      r.stop ? "Duruş · gölge" : r.warn ? "Uyarı" : "Ölçüm",
      r.stop
        ? Math.min(7, r.good) + " / 7"
        : `24 bp · ${r.bad}/3   32 bp · ${r.halt}/2`,
      r.stop ? "down" : r.warn ? "warn" : "",
    );
}
function universe() {
  const items = Object.entries((tab === 3 ? lab.map : days.at(-1))?.poz || {})
    .filter(([k, v]) => ok(v) && v && /^[A-Z0-9]{1,24}$/.test(k))
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const max = Math.abs(items[0]?.[1] || 1);
  items.push(["PAXG", null], ["USTC", null]);
  const cols = 5,
    rows = Math.ceil(items.length / cols);
  const point = (i) => [
    40 + (i % cols) * 80 + (Math.floor(i / 5) % 2 ? 12 : 0),
    40 + Math.floor(i / cols) * 74,
  ];
  return `<div id="net">${card("Coin ağı", `<p class="figfoot">Aşama 1 · ${esc(tab === 3 ? lab.map.tarih : days.at(-1)?.tarih)} · net ağırlık &nbsp; <span class="up">Uzun</span> / <span class="down">Kısa</span> · Gri düğümler Miks dışlama kuralıdır.</p><svg class="cloud" viewBox="0 0 412 ${rows * 74 + 8}">${items.map(([k, v], i) => `<path d="M${point(i)} L${point(i % cols ? i - 1 : i)} M${point(i)} L${point(Math.max(0, i - cols))}" stroke="var(--edge)"/>`).join("")}${items.map(([k, v], i) => `<g data-symbol="${k}" data-disabled="${v === null}" role="button" tabindex="0" aria-label="${k}" transform="translate(${point(i)})" class="${tone(v)}"><circle r="${v === null ? 23 : 16 + 19 * Math.sqrt(Math.abs(v) / max)}" style="animation-delay:-${i * 0.33}s"/><text text-anchor="middle" y="4" font-size="${Math.min(11, 57 / k.length)}">${k}</text></g>`).join("")}</svg><div id="coin" class="note" aria-live="polite">${tab === 3 ? "Arşivdeki kol katkılarını görmek için bir düğüm seçin. Güncel piyasa için Pozisyonlar sekmesine geçin." : "Bir düğüm seçin · Fonlama ve ilk 20 satış kademesi seçim anında Binance USDⓈ-M üzerinden okunur."}</div>`, tab === 3 ? labTag() : tag(offline ? "SON KAYIT" : "CANLI"))}</div>`;
}
async function coinInfo(el) {
  const s = el.dataset.symbol,
    box = $("#coin");
  if (el.dataset.disabled === "true") {
    box.textContent =
      s +
      " · Miks kapsamı dışında · " +
      (s === "PAXG" ? "Altın" : "Stabil token sınıfı");
    return;
  }
  if (tab === 3) {
    box.innerHTML =
      "<strong>" +
      s +
      " · " +
      pct(lab.map.poz[s], true) +
      "</strong>" +
      Object.keys(names)
        .filter((k) => ok(lab.map.agirlik[k]?.[s]))
        .map((k) =>
          row(names[k] + " · kol içi", pct(lab.map.agirlik[k][s], true)),
        )
        .join("");
    return;
  }
  const arms = Object.keys(names)
    .filter((k) => data.agirlik?.[k]?.[s])
    .map((k) => names[k])
    .join(" · ");
  box.innerHTML = `<strong>${s} · ${pct(days.at(-1).poz[s], true)}</strong> ${arms}<div>Binance sorgulanıyor…</div>`;
  const slot = box.lastElementChild;
  const api = "https://fapi.binance.com/fapi/v1/";
  const [f, d] = await Promise.all([
    json(api + "premiumIndex?symbol=" + s + "USDT").catch(() => null),
    json(api + "depth?limit=20&symbol=" + s + "USDT").catch(() => null),
  ]);
  const fund = f?.lastFundingRate ? Number(f.lastFundingRate) : null;
  const depth =
    Array.isArray(d?.asks) && d.asks.length
      ? d.asks.reduce((sum, [p, q]) => sum + p * q, 0)
      : null;
  slot.innerHTML =
    row("Son fonlama", ok(fund) ? "%" + num(100 * fund, 4) : "—") +
    row("Satış · 20 kademe", usd(depth)) +
    (!ok(fund) || !ok(depth)
      ? "Eksik piyasa verisi alınamadı."
      : "Binance · " + clocks(Date.now()));
}
function blackBox() {
  return card(
    "Kara kutu",
    `<div class="rail">${days
      .slice()
      .reverse()
      .map(
        (g) =>
          `<button data-log="${esc(g.tarih)}">${esc(g.tarih)}<br><b class="${tone(g.portfoy_kz)}">${pct(g.portfoy_kz, true)}</b></button>`,
      )
      .join(
        "",
      )}</div><div id="logInfo" class="figfoot">Aşama 1 · Günlük karar ayrıntıları için bir tarih seçin.</div>`,
    '<button id="copyDesk">Özeti kopyala</button>',
  );
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("button,[data-symbol]");
  if (!el) return;
  const d = el.dataset,
    id = el.id;
  if ("tab" in d || "step" in d || id === "launch" || "cost" in d)
    clearInterval(runTimer);
  if (d.jump) {
    $("#" + d.jump)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  if (id === "sound") {
    sound = !sound;
    el.textContent = sound ? "Ses açık" : "Ses kapalı";
    el.setAttribute("aria-pressed", sound);
    beep();
  }
  if (id === "launch") {
    showStage(0);
    runTimer = setInterval(() => {
      showStage(stage + 1);
      if (stage >= 4 || !$("#math")) clearInterval(runTimer);
    }, 1050);
  }
  if (d.step) showStage(+d.step);
  if (d.symbol) coinInfo(el);
  if (id === "clearDepth") riskLab = clearRisk();
  if (["measure", "approve", "clearDepth"].includes(id)) depthDraw(id);
  if (d.log) {
    const g = days.find((g) => g.tarih === d.log);
    $("#logInfo").innerHTML =
      esc(g.tarih) +
      " · " +
      Object.keys(g.poz || {}).length +
      " pozisyon" +
      Object.entries(names)
        .map(([k, n]) => row(n, pct(g.kol_kz?.[k], true)))
        .join("");
  }
  if (id === "copyDesk") {
    const summary =
      (offline ? "Son kayıt" : "Sanal defter") +
      " · " +
      days.at(-1)?.tarih +
      "\n" +
      Array.from(document.querySelectorAll(".balance"))
        .map((x) => x.closest("article").innerText)
        .join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      el.textContent = "Kopyalandı";
    } catch {
      $("#logInfo").textContent = summary;
    }
  }
});
document.addEventListener("input", (e) => {
  if (["size", "liq"].includes(e.target.id)) {
    qty = +$("#size").value;
    liq = +$("#liq").value;
    depthDraw();
  }
});
document.addEventListener("keydown", (e) => {
  if (
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    e.repeat ||
    e.target.matches("input,select,textarea")
  )
    return;
  if (e.target.closest("[data-symbol]") && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    e.target
      .closest("[data-symbol]")
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    return;
  }
  if (/^[1-4]$/.test(e.key))
    document.querySelectorAll("nav button")[+e.key - 1].click();
  if (tab === 3 && e.key === " " && !e.target.closest("button")) {
    e.preventDefault();
    $(mode === "crash" ? "#crashPlay" : "#racePlay")?.click();
  }
});
document.addEventListener("DOMContentLoaded", () => {
  if (location.hostname === "kokpit.invalid") {
    document
      .querySelectorAll("footer a,header a[href='klasik.html']")
      .forEach((a) => (a.href = publicDesk + a.getAttribute("href")));
    $('nav [data-tab="3"]').click();
  }
});
