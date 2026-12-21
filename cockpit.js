"use strict";
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const labTag = () => tag("SİMÜLASYON", "warn");
function radar() {
  return `<div class="radar"><svg viewBox="0 0 100 100" aria-hidden="true">
<g fill="none" stroke="currentColor" opacity=".42"><circle cx="50" cy="50" r="34"/><circle cx="50" cy="50" r="19"/><path d="M50 10V90M10 50H90"/></g>
${seq(60, (i) => `<path d="M50 3v${i % 5 ? 3 : 7}" transform="rotate(${i * 6} 50 50)" stroke="currentColor" opacity="${i % 5 ? 0.4 : 1}"/>`)}
<circle id="arc" cx="50" cy="50" r="39" pathLength="100" transform="rotate(-90 50 50)" stroke="currentColor" fill="none" stroke-width="2"/>
<g class="sweep"><path d="M50 50L50 12A38 38 0 0 0 17 31Z" fill="currentColor" opacity=".14"/><path d="M50 50V12" stroke="currentColor" stroke-width="2"/></g>
<circle cx="50" cy="50" r="3" fill="currentColor"/></svg><div><small>Sonraki karar · 00:00 UTC</small><b id="countdown" role="timer"></b><small>03:00 TR · UTC takvimi</small></div></div>`;
}
function tickClock() {
  if (!$("#countdown")) return;
  const left = day - (Date.now() % day);
  $("#countdown").textContent = new Date(left).toISOString().slice(11, 19);
  $("#arc").setAttribute("stroke-dasharray", (100 * left) / day + " 100");
}
setInterval(tickClock, 1000);
function pool() {
  const peak = m?.havuz_zirvesi ?? m?.havuz?.peak,
    now = m?.havuz_endeksi ?? m?.havuz?.index;
  const flat = m?.soguma_baslangici ?? m?.havuz?.flat;
  return {
    peak,
    loss:
      ok(peak) && peak > 0 && ok(now)
        ? Math.max(0, 100 * (1 - now / peak))
        : null,
    flat: ok(flat) ? flat : typeof flat === "string" ? Date.parse(flat) : null,
  };
}
function dial(kind) {
  const risk = kind === "pool",
    limit = risk ? 20 : 32,
    max = risk ? 25 : 40,
    value = risk ? pool().loss : m?.kayma_bp;
  const angle = (v) => -90 + 180 * Math.min(1, Math.max(0, v / max));
  const color = (v) => (v >= limit ? "down" : !risk && v >= 24 ? "warn" : "up");
  return `<svg class="dial" role="img" aria-label="${risk ? "Havuz düşüşü" : "Kayma"} · ${ok(value) ? num(value) : "Ölçüm bekleniyor"}" viewBox="0 0 200 133">
 ${seq(41, (i) => `<path transform="rotate(${angle((i * max) / 40)} 100 100)" d="M100 12v${i % 8 === 0 ? 15 : 9}" class="${color((i * max) / 40)}" stroke="currentColor" opacity="${(ok(value) && value >= (i * max) / 40) || i >= 32 || (!risk && i === 24) ? 1 : 0.36}" stroke-width="3.5"/>`)}
 ${ok(value) ? `<g class="pointer" style="transform:rotate(${angle(value)}deg)"><path d="M98 63L100 29L102 63Z" fill="var(--ink)"/></g>` : ""}
 <text x="100" y="98" text-anchor="middle" font-size="19" fill="currentColor" class="${ok(value) ? color(value) : ""}">${ok(value) ? (risk ? "%" + num(value) : num(value)) : "—"}</text>
 <text x="100" y="119" text-anchor="middle" fill="currentColor">${risk ? "Eşik −%20" : "24 / 32 bp"}</text></svg>`;
}
function instruments() {
  return card(
    "Koruma göstergeleri",
    `<div class="gauges"><div><h3>Havuz kaybı</h3>${dial("pool")}<p>${esc(m?.sigorta ?? "Zirve bekleniyor")}</p></div><div><h3>Kayma · 30 gün</h3>${dial("cost")}<p>${esc(m?.uyari ?? "Ölçüm bekleniyor")}</p></div></div>`,
    '<button data-tab="2">Ayrıntı</button>',
  );
}
let node = 4;
function flow() {
  const list = [
    ...Object.values(names),
    "%50 filtre",
    "Spot BTC",
    "Net vadeli",
  ];
  const w = m?.kol_agirliklari ?? m?.kol_butceleri;
  function weight(i) {
    const x = w?.[Object.keys(names)[i]];
    return ok(x) ? pct(x) : "—";
  }
  const items = [
    [1, 1],
    [1, 2],
    [1, 3],
    [1, 4],
    [3, 3],
    [5, 1],
    [5, 3],
  ];
  const link = (col, d) =>
    `<svg style="grid-column:${col}" viewBox="0 0 100 224" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/><path d="${d}" class="moving"/></svg>`;
  return card(
    "Miks · Strateji akışı",
    `<div class="flow">${items.map(([col, r], i) => `<button data-node="${i}" style="grid-column:${col};grid-row:${r}" aria-pressed="${node === i}" class="${node === i ? "active" : ""}">${list[i]}${i < 4 ? "<b>" + weight(i) + "</b>" : ""}</button>`).join("")}
 ${link(2, "M0 25H100 M0 83C50 83 50 141 100 141 M0 141H100 M0 199C50 199 50 141 100 141")}
 ${link(3, "M0 25H100") + link(4, "M0 25H100 M0 141H100")}</div><div class="note" id="detail"></div><p class="figfoot">${m?.kol_agirliklari ? "Yayımlanan kol ağırlıkları" : m?.kol_butceleri ? "Sermaye bütçesi · gerçekleşen pozisyonlar yayımlanmıyor" : "Akış, işlem kurallarını gösterir."} Çizgi kalınlığı pozisyon büyüklüğü değildir. — işaretli ağırlıklar yayımlanmadı.</p>`,
    tag("1×"),
  );
}
function detail() {
  if (!$("#detail")) return;
  const content = [
    "BTC Trend · Spot hedefi tam dengelenir. Vadeli filtreden geçmez.",
    "Fonlama Karşıtı · Fonlama sinyalini net vadeli hedefe ekler.",
    "Emir Akışı · Haftalık akış hedefi vadeli defterde netleşir.",
    "Ters Hafıza · Farklı geçmiş pencerelerinden gelen hedefler birleştirilir.",
    "Kısmi dengeleme · Üç vadeli kolun net hedefi ile mevcut değer arasındaki farkın yarısı uygulanır. Koruma çıkışları önceliklidir.",
    "Spot BTC · Havuz sigortası spotu kapatmaz. Genel maliyet duruşu spotu da kapatır.",
    "Net vadeli defter · Her sözleşme için tek net pozisyon taşınır. Havuz kaybı %20 olduğunda tam kapanış denenir.",
  ];
  $("#detail").textContent = content[node];
  document.querySelectorAll("[data-node]").forEach((b) => {
    const on = +b.dataset.node === node;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on);
  });
}
function poolText() {
  const { peak, loss, flat } = pool();
  return (
    dial("pool") +
    row("Havuz zirvesi", num(peak, 4)) +
    row(
      "Eşiğe mesafe",
      ok(loss) ? num(Math.max(0, 20 - loss)) + " puan" : "—",
    ) +
    row("Soğuma başlangıcı", ok(flat) ? clocks(flat) : "—") +
    '<p class="note">Yayımlanmayan ölçümler boş kalır. Portföy düşüşü havuz kaybından farklıdır. Tam çıkıştan 14 gün sonra ilk uygun UTC ay başında dönüş mümkündür.</p>'
  );
}
let lab,
  win = 0,
  speed = 1,
  elapsed = 0,
  crash = 0,
  mode = "",
  raf,
  prev,
  series = [],
  extent;
const caps = [1000, 2500, 5000, 10000];
const iso = (t) => new Date(t).toISOString().slice(0, 10);
function timeline() {
  const ix = lab.days.length - 42 * (win + 1);
  series = [[0, 0]];
  for (const r of (cost ? lab.double : lab.days).slice(ix, ix + 42))
    series.push(r.map((v, i) => (1 + series.at(-1)[i]) * (1 + v) - 1));
  const vals = series.flat();
  extent = [Math.min(...vals), Math.max(...vals)];
}
function playControls(id, title) {
  return `<div class="player"><button class="primary" id="${id}Play" data-play="${id}">${title}</button><button data-reset="${id}">Sıfırla</button>${id === "race" ? seg("speed", ["1×", "5×", "10×"], [1, 5, 10].indexOf(speed)) : ""}</div>`;
}
function replay() {
  timeline();
  const options = seq(Math.floor(lab.days.length / 42), (i) => {
    const t = stamp(lab.end) - 42 * i * day;
    return `<option value="${i}" ${win === i ? "selected" : ""}>${iso(t - 41 * day)} → ${iso(t)}</option>`;
  });
  return (
    '<div id="race">' +
    card(
      "42 günlük yarış",
      `<div class="switcher">${seg("cost", ["Normal masraf", "2× borsa masrafı"], cost)}</div>
 <p class="figfoot">2024–26 denetimi · yıllık net &nbsp; Aşama 1 <b>%${num(sim.sistem[0][cost * 3][1])}</b> &nbsp; Miks <b>%${num(sim.sistem[1][cost * 3][1])}</b></p>
 <div class="score"><span class="up">Aşama 1<b id="aScore"></b></span><span class="second">Miks 1×<b id="mScore"></b></span><span><small>Gün</small><b id="progress"></b></span></div>
 <svg class="plot" id="racePlot" role="img" aria-label="Bileşik getiri yarışı"></svg>
 <input aria-label="Yarış günü" type="range" min="0" max="42" step="1" id="seek">
 ${playControls("race", "Oynat")}
 <p class="figfoot">Kesikli önizleme · Gerçek günlük kapanışlar · ${cost ? 24 : 12} bp tek yön maliyet · 42 gün başında getiriler sıfırlanır. Vadeli fiyat yerine spot kapanış vekili kullanılır. 15 dk bekçi ve emir alt sınırı bu tekrara dahil değildir.</p>`,
      '<select id="window" aria-label="42 günlük pencere">' +
        options +
        "</select>",
    ) +
    "</div>"
  );
}
function drawRace() {
  const svg = $("#racePlot");
  if (!svg) return;
  const n = Math.min(42, Math.floor(elapsed)),
    w = svg.clientWidth,
    h = svg.clientHeight;
  const [lo, hi] = extent,
    X = (i) => 6 + (i * (w - 72)) / 42,
    Y = (v) => 14 + ((hi - v) / (hi - lo || 1)) * (h - 44);
  const lines = seq(5, (i) => {
    const v = lo + ((hi - lo) * i) / 4;
    return `<path d="M6 ${Y(v)}H${w - 66}" stroke="var(--edge)" stroke-dasharray="3 5"/><text x="${w - 1}" y="${Y(v) + 4}" text-anchor="end">${pct(v)}</text>`;
  });
  svg.innerHTML =
    `<g font-size="11" fill="var(--mut)">${lines}<text x="6" y="${h - 4}">Başlangıç</text><text x="${w - 66}" y="${h - 4}" text-anchor="end">42. gün</text></g><path d="M6 ${Y(0)}H${w - 66}" stroke="var(--line)"/>` +
    seq(2, (i) => {
      const preview = series.map((v, j) => X(j) + " " + Y(v[i])).join("L");
      const values = series.slice(0, n + 1).map((v, j) => X(j) + " " + Y(v[i]));
      const col = i ? "var(--second)" : "var(--up)";
      return `<path d="M${preview}" fill="none" stroke="${col}" stroke-width="1.6" opacity="${n === 0 ? 0.52 : 0}" stroke-dasharray="2 4"/><path d="M${values.join("L")}" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" fill="none" stroke-dasharray="${i ? "6 4" : "none"}"/><circle cx="${X(n)}" cy="${Y(series[n][i])}" r="4" fill="${col}"/>`;
    });
  $("#aScore").textContent = pct(series[n][0], true);
  $("#mScore").textContent = pct(series[n][1], true);
  $("#progress").textContent = n === 0 ? "Önizleme" : n + " / 42";
  $("#seek").value = n;
}
function crashCard() {
  return (
    '<div id="crash">' +
    card(
      "Ani havuz düşüşü",
      `<div class="between"><h3>Havuz kaybı</h3><b id="drop" class="large"></b></div>
 <svg class="shock" viewBox="0 0 330 120" preserveAspectRatio="none" role="img" aria-label="Sentetik şok ve sigorta eşiği">
 <path d="M1 8H329M1 110H329" stroke="var(--edge)"/><path d="M1 66H329" stroke="var(--down)" stroke-dasharray="4 4"/><text x="326" y="60" fill="var(--down)" text-anchor="end" font-size="11">−%20</text><path id="fall" fill="none" stroke="var(--down)" stroke-width="2.5"/><circle id="hit" r="4" fill="var(--down)"/></svg>
 <div class="between"><small>Şok büyüklüğü</small><b id="goal">−%${shock}</b></div><input id="shock" aria-label="Havuz düşüşü" type="range" min="5" max="35" value="${shock}">
 <div class="trio">${["Fonlama", "Emir akışı", "Hafıza", "Spot BTC"].map((s) => "<span>" + s + "<strong>—</strong></span>").join("")}</div>
 <div id="cold"></div>${playControls("crash", "Ani düşüşü oynat")}
 <p class="figfoot">Kural gösterimi · Eşikte anında tam çıkış varsayılır. Gerçekte kontrol 15 dakikada bir yapılır. Kayıp %20’yi aşabilir. Spot açık kalır ve fiyat riski taşır.</p>`,
      labTag(),
    ) +
    "</div>"
  );
}
function drawCrash() {
  if (!$("#crash")) return;
  const loss = Math.min(crash, shock, 20),
    hit = loss >= 20,
    remaining = Math.max(0, 14 - Math.floor(crash - loss));
  const x = 4 + loss * 9,
    y = 8 + loss * 2.9;
  $("#drop").textContent = "−%" + num(loss, 1);
  $("#fall").setAttribute(
    "d",
    "M4 8L" + x + " " + y + (hit ? "H" + (x + (14 - remaining) * 10) : ""),
  );
  $("#hit").setAttribute("cx", x);
  $("#hit").setAttribute("cy", y);
  if (hit && !$("#crash").classList.contains("tripped")) beep(185);
  $("#crash").classList.toggle("tripped", hit);
  document
    .querySelectorAll(".trio strong")
    .forEach((el, i) => (el.textContent = hit && i < 3 ? "Kapalı" : "Açık"));
  const msg = hit
    ? remaining
      ? "Soğuma · " + remaining + " gün kaldı"
      : "İlk uygun ay başı beklenir"
    : "Eşiğe " + num(20 - loss, 1) + " puan";
  if ($("#cold").dataset.msg !== msg) {
    $("#cold").dataset.msg = msg;
    $("#cold").innerHTML =
      '<b class="' +
      (hit ? "down" : "") +
      '">' +
      msg +
      "</b>" +
      bar(hit ? 14 - remaining : loss, hit ? 14 : 20, hit ? "second" : "down");
  }
}
function pauseLab() {
  cancelAnimationFrame(raf);
  mode = "";
  labels();
}
function labels() {
  if (!$("#racePlay")) return;
  $("#racePlay").textContent =
    mode === "race"
      ? "Duraklat"
      : elapsed > 0 && elapsed < 42
        ? "Devam et"
        : "Oynat";
  $("#crashPlay").textContent =
    mode === "crash"
      ? "Duraklat"
      : crash > 0 && crash < maxCrash()
        ? "Devam et"
        : "Ani düşüşü oynat";
}
function maxCrash() {
  return shock >= 20 ? 34 : shock;
}
function animate(time) {
  const dt = Math.min(0.1, (time - prev) / 1000);
  prev = time;
  if (tab !== 3 || document.hidden) return pauseLab();
  if (mode === "race") {
    const n = Math.floor(elapsed);
    elapsed = Math.min(42, elapsed + dt * speed);
    if (Math.floor(elapsed) !== n) drawRace();
    if (elapsed >= 42) return pauseLab();
  } else if (mode === "crash") {
    crash = Math.min(maxCrash(), crash + dt * (crash < 20 ? 5 : 2));
    drawCrash();
    if (crash >= maxCrash()) return pauseLab();
  } else return;
  raf = requestAnimationFrame(animate);
}
function sieve() {
  const orders = lab.orders[capital],
    pass = orders.filter((r) => r[2]).length;
  const v = sim.sermaye[capital];
  return `<div class="between"><small>30 Kas 2026 · Vadeli emirler</small><b>${num(capital, 0)} $</b></div>
 <div class="blocks">${orders.map(([s, val, yes], i) => `<button data-block="${i}" class="${yes ? "up" : "warn"}" style="animation-delay:${i * 13}ms" aria-label="${esc(s)} · ${usd(val)} · ${yes ? "Geçti" : "Ertelendi"}"></button>`).join("")}</div><small id="orderInfo">Bir bloğa dokunarak sembolü ve emir tutarını inceleyin.</small>
 <div class="between"><span class="up">${pass} geçti</span><span class="warn">${orders.length - pass} ertelendi</span></div>
 ${sim.donem.map((t, i) => `<div class="arm"><small>${t}</small>${row("Ertelenen tutar", "%" + num(v[i * 2 + 1]), "warn")}${bar(v[i * 2 + 1], 100, "warn")}${row("Ertelenen emir oranı", "%" + num(v[i * 2]))}</div>`).join("")}`;
}
function filterCard() {
  return (
    '<div id="sieve">' +
    card(
      "5 USDT emir eleği",
      seg(
        "cap",
        caps.map((x) => num(x, 0) + " $"),
        caps.indexOf(capital),
        "pick",
      ) +
        '<input aria-label="Sermaye basamağı" id="capital" type="range" min="0" max="3" value="' +
        caps.indexOf(capital) +
        '"><div id="blocks">' +
        sieve() +
        '</div><p class="figfoot">Bloklar son arşiv gününe, oranlar ilgili dönemin tamamına aittir. Tam kapanış istisnası uygulanır. Erteleme kâr kaybı değildir.</p>',
      labTag(),
    ) +
    "</div>"
  );
}
function selectCap(i) {
  capital = caps[i];
  $("#capital").value = i;
  $("#blocks").innerHTML = sieve();
  document.querySelectorAll("[data-cap]").forEach((el, j) => {
    el.classList.toggle("active", i === j);
    el.setAttribute("aria-pressed", i === j);
  });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if ("node" in d) {
    node = +d.node;
    detail();
  }
  if ("block" in d) $("#orderInfo").textContent = b.getAttribute("aria-label");
  if ("reset" in d) {
    pauseLab();
    if (d.reset === "race") {
      elapsed = 0;
      drawRace();
    } else {
      crash = 0;
      drawCrash();
    }
    labels();
  }
  if ("speed" in d) {
    speed = [1, 5, 10][d.speed];
    document.querySelectorAll("[data-speed]").forEach((el, i) => {
      el.classList.toggle("active", i === +d.speed);
      el.setAttribute("aria-pressed", i === +d.speed);
    });
  }
  if ("play" in d) {
    const was = mode;
    pauseLab();
    if (was === d.play) return;
    mode = d.play;
    if (mode === "race" && elapsed >= 42) {
      elapsed = 0;
      drawRace();
    }
    if (mode === "crash" && crash >= maxCrash()) {
      crash = 0;
      drawCrash();
    }
    prev = performance.now();
    labels();
    raf = requestAnimationFrame(animate);
  }
});
document.addEventListener("input", ({ target: t }) => {
  if (t.id === "seek") {
    pauseLab();
    elapsed = +t.value;
    drawRace();
    labels();
  }
  if (t.id === "shock") {
    pauseLab();
    shock = +t.value;
    crash = 0;
    $("#goal").textContent = "−%" + shock;
    drawCrash();
    labels();
  }
  if (t.id === "capital") selectCap(+t.value);
  if (t.id === "window") {
    pauseLab();
    win = +t.value;
    elapsed = 0;
    timeline();
    drawRace();
    labels();
  }
});
window.addEventListener("resize", () => {
  if (tab === 3) drawRace();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseLab();
});
