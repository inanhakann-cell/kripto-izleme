"use strict";
const $ = (s) => document.querySelector(s),
  ok = Number.isFinite,
  esc = (x) =>
    String(x ?? "—").replace(/[<>&"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const num = (n, p = 2) =>
  ok(n)
    ? n.toLocaleString("tr-TR", {
        minimumFractionDigits: p,
        maximumFractionDigits: p,
      })
    : "—";
const pct = (n, signed = false) =>
    ok(n)
      ? (n < 0 ? "−" : signed && n > 0 ? "+" : "") +
        "%" +
        num(Math.abs(100 * n))
      : "—",
  usd = (n) => (ok(n) ? num(n) + " $" : "—"),
  tone = (n) => (!ok(n) || !n ? "" : n > 0 ? "up" : "down");
const day = 86400000,
  stamp = (s) => Date.parse(s + "T00:00:00Z"),
  valid = (s) => typeof s === "string" && ok(stamp(s));
const date = (t) =>
  ok(t)
    ? new Date(t).toLocaleDateString("tr-TR", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      })
    : "—";
const clocks = (t) =>
  ok(t)
    ? date(t) +
      " · " +
      new Date(t).toISOString().slice(11, 16) +
      " UTC / " +
      new Date(t + 3 * 3600000).toISOString().slice(11, 16) +
      " TR"
    : "Saat yayımlanmadı";
const icon = (d) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>';
const tabs = ["Genel bakış", "Pozisyonlar", "Güvenlik", "Simülasyon"],
  titles = [
    "Portföy özeti",
    "Açık pozisyonlar",
    "Risk ve yürütme",
    "Tarihsel simülasyon",
  ],
  paths = [
    "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    "M3 20V9m6 11V4m6 16v-8m6 8V7",
    "M12 2L3 6v6q0 6 9 10 9-4 9-10V6zM8 12l3 3 5-6",
    "M9 3h6M10 3v7L4 20q0 1 2 1h12q2 0 2-1L14 10V3M8 14h8",
  ];
const read = (k, f) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? f;
    } catch {
      return f;
    }
  },
  save = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };
let tab = 0,
  period = 0,
  capital = 2500,
  shock = 20,
  cost = 0,
  range = 0,
  side = 0,
  query = "",
  busy = false,
  offline = false,
  historyBusy = false;
let data,
  days = [],
  m,
  a = [],
  mix = [],
  archive = read("miks-history-v1", {}) || {},
  sim,
  published;
const updateTime = () => {
  if (tab !== 3)
    $("#time").textContent = ok(published)
      ? "Son veri yayını · " + clocks(published)
      : "Kayıt ölçümü · " + clocks(Date.parse(data?.kaydedici?.olcum));
};
const wait = "İlk gece kararı (00:00 UTC) bekleniyor";
const row = (key, val, cls = "") =>
  '<div class="row"><span>' +
  key +
  '</span><b class="' +
  cls +
  '">' +
  val +
  "</b></div>";
const card = (title, content, extra = "") =>
  '<article><div class="between head"><h2>' +
  title +
  "</h2>" +
  extra +
  "</div>" +
  content +
  "</article>";
const bar = (value, max, cls = "up") =>
  '<div class="track"><i class="' +
  cls +
  '" style="width:' +
  (ok(value) ? Math.min(100, Math.max(0, (100 * value) / max)) : 0) +
  '%"></i></div>';
const tag = (s, c = "") => '<span class="badge ' + c + '">' + s + "</span>";
const seg = (k, labels, n, pick = "") =>
  '<div class="seg ' +
  pick +
  '">' +
  labels
    .map(
      (x, i) =>
        "<button data-" +
        k +
        '="' +
        i +
        '" class="' +
        (n === i ? "active" : "") +
        '" aria-pressed="' +
        (n === i) +
        '">' +
        x +
        "</button>",
    )
    .join("") +
  "</div>";
const names = {
  trend: "BTC Trend",
  fk: "Fonlama Karşıtı",
  akis: "Emir Akışı",
  th: "Ters Hafıza",
};
function snapshot(d) {
  data = d;
  days = d.gunler
    .filter((g) => valid(g?.tarih))
    .sort((x, y) => stamp(x.tarih) - stamp(y.tarih));
  let e = 1;
  a = days.map((g) => {
    e = ok(e) && ok(g.portfoy_kz) ? e * (1 + g.portfoy_kz) : null;
    return [stamp(g.tarih) + day, ok(e) ? e - 1 : null];
  });
  if (a.length) a.unshift([a[0][0] - day, 0]);
  m = valid(d.miks?.tarih) ? d.miks : null;
  if (m) {
    archive[m.tarih] = ok(m.net_getiri) ? m.net_getiri : null;
    save("miks-history-v1", archive);
    mix = Object.entries(archive)
      .filter(([s]) => valid(s) && s <= m.tarih)
      .map(([s, v]) => [stamp(s), v])
      .sort((x, y) => x[0] - y[0]);
  } else mix = [];
}
function balance(isMix) {
  const val = isMix ? m?.net_getiri : a.at(-1)?.[1],
    cap = isMix ? m?.sermaye : 1000,
    delta = isMix ? m?.gunluk_getiri : days.at(-1)?.portfoy_kz;
  const total = isMix ? m?.bakiye : ok(val) ? cap * (1 + val) : null;
  const title =
    '<div class="between"><div class="flex"><i class="dot ' +
    (isMix ? "second" : "up") +
    '"></i><h2>' +
    (isMix ? "Miks 1×" : "Aşama 1") +
    "</h2></div><small>" +
    (isMix && !m ? "Planlanan 2.500 $" : "Başlangıç " + usd(cap)) +
    "</small></div>";
  return (
    '<article class="balance">' +
    title +
    (isMix && !m
      ? '<div class="value"><span class="large second">—</span>' +
        tag("Beklemede") +
        "</div><p>" +
        wait +
        "</p>"
      : '<div class="value"><b class="large">' +
        usd(total) +
        '</b><b class="pill ' +
        tone(val) +
        '">' +
        pct(val, true) +
        '</b></div><div class="sub"><span>Net K/Z <b class="' +
        tone(val) +
        '">' +
        usd(ok(total) && ok(cap) ? total - cap : null) +
        '</b></span><span>Günlük <b class="' +
        tone(delta) +
        '">' +
        pct(delta, true) +
        "</b></span><span>" +
        esc(isMix ? m.tarih : days.at(-1)?.tarih) +
        "</span></div>") +
    "</article>"
  );
}
function chart() {
  const box = $(".chart");
  if (!box) return;
  const W = box.clientWidth,
    H = box.clientHeight,
    R = W - 62,
    B = H - 28;
  const end = Math.max(...a.concat(mix).map((p) => p[0])),
    start = Math.max(
      Math.min(...a.concat(mix).map((p) => p[0])),
      end - [Infinity, 30, 7][range] * day,
    );
  const groups = [a, mix].map((g) =>
      g.filter((p) => p[0] >= start && ok(p[1])),
    ),
    pts = groups.flat();
  if (!pts.length) {
    box.textContent = "Henüz doğrulanmış getiri yok.";
    return;
  }
  const values = pts.map((p) => p[1]),
    max = Math.max(0, ...values),
    min = Math.min(0, ...values),
    pad = (max - min || 0.01) * 0.13;
  const X = (t) => 6 + ((t - start) / (end - start || day)) * (R - 6),
    Y = (v) => 12 + ((max + pad - v) / (max - min + 2 * pad)) * (B - 12);
  let svg =
    '<svg role="img" aria-label="Başlangıçtan itibaren yüzde getiri" viewBox="0 0 ' +
    W +
    " " +
    H +
    '"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="var(--up)" stop-opacity=".15"/><stop offset="1" stop-color="var(--up)" stop-opacity="0"/></linearGradient></defs>';
  const label = (x, y, s, align = "start") =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" text-anchor="' +
    align +
    '" font-size="11" fill="var(--mut)">' +
    s +
    "</text>";
  for (let i = 0; i <= 4; i++) {
    const v = min + ((max - min || 0.01) * i) / 4;
    if (max === min && i) break;
    svg +=
      '<path d="M6 ' +
      Y(v) +
      "H" +
      R +
      '" stroke="var(--edge)" stroke-dasharray="' +
      (v ? "3 4" : "0") +
      '"/>' +
      label(W - 1, Y(v) + 4, pct(v), "end");
  }
  const dates = [...new Set(pts.map((p) => p[0]))].sort((x, y) => x - y);
  let prev = -100;
  for (const t of dates) {
    if (t === end || (X(t) - prev > 72 && R - X(t) > 60)) {
      svg += label(X(t), H - 4, date(t), t === end ? "end" : "start");
      prev = X(t);
    }
  }
  groups.forEach((g, i) => {
    const col = i ? "var(--second)" : "var(--up)";
    for (let j = 0; j < g.length; j++) {
      let k = j;
      while (k + 1 < g.length && g[k + 1][0] - g[k][0] === day) k++;
      const path = g
        .slice(j, k + 1)
        .map(([t, v]) => X(t) + " " + Y(v))
        .join("L");
      if (!i)
        svg +=
          '<path d="M' +
          path +
          "V" +
          Y(0) +
          "H" +
          X(g[j][0]) +
          'Z" fill="url(#area)"/>';
      svg +=
        '<path d="M' +
        path +
        '" fill="none" stroke="' +
        col +
        '" stroke-width="2.5" stroke-linejoin="round" ' +
        (i ? 'stroke-dasharray="6 4"' : "") +
        "/>";
      j = k;
    }
    g.forEach(([t, v], j) => {
      if (g.length < 32 || j === g.length - 1 || t - g[j - 1]?.[0] > day)
        svg +=
          '<circle cx="' +
          X(t) +
          '" cy="' +
          Y(v) +
          '" r="' +
          (j === g.length - 1 ? 4.8 : 3.4) +
          '" fill="' +
          col +
          '" stroke="var(--card)" stroke-width="2"/>';
    });
  });
  box.innerHTML = svg + '</svg><div class="tip" hidden></div>';
  const tip = box.lastChild;
  box.onpointermove = box.onpointerdown = (e) => {
    const x = e.clientX - box.getBoundingClientRect().left,
      t = dates.reduce((l, r) =>
        Math.abs(X(l) - x) < Math.abs(X(r) - x) ? l : r,
      );
    tip.hidden = false;
    tip.innerHTML =
      date(t) +
      " UTC" +
      groups
        .map(
          (g, i) =>
            "<br>" +
            (i ? "Miks" : "Aşama 1") +
            " &nbsp; " +
            pct(g.find((p) => p[0] === t)?.[1], true),
        )
        .join("");
    tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x + 10)) + "px";
  };
  box.onpointerleave = () => (tip.hidden = true);
}
function arms() {
  const last = days.at(-1);
  return card(
    "Strateji kolları",
    '<div class="between"><small>Brüt ağırlık</small><small>Günlük kol getirisi</small></div>' +
      Object.entries(names)
        .map(([k, n]) => {
          const w = data.agirlik?.[k],
            gross = w
              ? Object.values(w)
                  .filter(ok)
                  .reduce((s, v) => s + Math.abs(v), 0) / 4
              : null,
            g = last?.kol_kz?.[k];
          return (
            '<div class="arm"><div class="between"><span>' +
            n +
            " <small>" +
            pct(gross) +
            '</small></span><b class="' +
            tone(g) +
            '">' +
            pct(g, true) +
            "</b></div>" +
            bar(gross, 0.25, "second") +
            "</div>"
          );
        })
        .join("") +
      '<p class="figfoot">Her kola %25 sermaye ayrılır. Çubuklar netleştirme öncesi kullanımı gösterir.</p>',
    tag("Aşama 1"),
  );
}
function gates() {
  const n = m?.gates?.gun;
  return card(
    "Doğrulama takvimi",
    [42, 180]
      .map(
        (limit, i) =>
          '<div class="arm"><div class="between"><span>' +
          (i ? "Geçiş değerlendirmesi" : "Sanal doğrulama") +
          "</span><b>" +
          (ok(n) ? n : "—") +
          " / " +
          limit +
          "</b></div>" +
          bar(n, limit) +
          "</div>",
      )
      .join("") +
      '<p class="figfoot">' +
      (m
        ? "Başarılı karar günleri sayılır. Gerçek işlem otomatik açılmaz."
        : wait) +
      "</p>",
    tag("Miks 1×"),
  );
}
function positions() {
  const p = days.at(-1)?.poz || {},
    old = days.at(-2)?.poz;
  return (
    Object.entries(p)
      .filter(
        ([k, v]) =>
          ok(v) &&
          v &&
          k.toUpperCase().includes(query.toUpperCase()) &&
          (!side || (side === 1 && v > 0) || (side === 2 && v < 0)),
      )
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .map(([k, v]) => {
        const diff = old ? v - (old[k] ?? 0) : null;
        return (
          '<div class="positions"><strong>' +
          esc(k) +
          '</strong><span class="' +
          tone(v) +
          '">' +
          (v > 0 ? "Uzun" : "Kısa") +
          "</span><b><small>Net ağırlık</small>" +
          pct(v, true) +
          "</b><b><small>Günlük fark</small>" +
          (ok(diff) ? num(100 * diff) + " puan" : "—") +
          "</b></div>"
        );
      })
      .join("") || "<p>Eşleşen pozisyon yok.</p>"
  );
}
function book() {
  return card(
    "Net pozisyonlar",
    seg("side", ["Tümü", "Uzun", "Kısa"], side) +
      '<div class="positions labels"><span>Varlık</span><span>Yön</span><span>Net ağırlık</span><span>Günlük fark</span></div><div id="rows">' +
      positions() +
      "</div>",
    '<input type="search" aria-label="Varlık ara" placeholder="Varlık ara" value="' +
      esc(query) +
      '">',
  );
}
function security() {
  const bp = m?.kayma_bp,
    c = !ok(bp) ? "second" : bp >= 32 ? "down" : bp >= 24 ? "warn" : "up";
  const risk = card(
    "Havuz sigortası",
    row(
      "Vadeli defter",
      esc(m?.sigorta),
      m && m.sigorta !== "normal" ? "down" : "",
    ) +
      row("Portföy düşüşü", pct(m?.dusus), tone(m?.dusus)) +
      row("Havuz eşiğine mesafe", m?.sigorta === "çıkış" ? "Tetiklendi" : "—") +
      '<div class="track" style="border-right:3px solid var(--down)"></div><div class="between"><small>Zirve</small><small class="down">−%20 · Kapanış</small></div><p class="note">Havuz zirvesi ve soğuma başlangıcı yayımlanmıyor. Portföy düşüşü bu hesapta kullanılamaz. Kapanıştan 14 tam gün sonra ilk uygun UTC ay başında dönüş mümkündür.</p>',
    tag("15 dk"),
  );
  const slip = card(
    "30 günlük kayma",
    '<b class="large ' +
      c +
      '">' +
      num(bp) +
      " bp</b>" +
      bar(bp, 32, c) +
      '<div class="between"><small>0 bp</small><small class="warn">24 bp · Uyarı</small><small class="down">32 bp · Duruş</small></div><p class="note">En az 100 ana emir ve 10 işlem günü gerekir. Uyarı üç, duruş iki ardışık onayla oluşur. Dönüş için yedi uygun gölge günü ve manuel onay gerekir.</p>' +
      row("Ertelenen emirler", pct(m?.ertelenen_oran)) +
      row(
        "Yetersiz derinlik",
        Array.isArray(m?.derinlik) ? esc(m.derinlik.join(", ") || "Yok") : "—",
      ),
    tag(
      esc(m?.uyari),
      m?.uyari === "durdu" ? "down" : m?.uyari === "uyarı" ? "warn" : "",
    ),
  );
  return (
    '<div class="pair"><div class="stack">' +
    gates() +
    risk +
    '</div><div class="stack">' +
    slip +
    health() +
    "</div></div>"
  );
}
function health() {
  const k = data?.kaydedici;
  return card(
    "Sistem sağlığı",
    row(
      "Aşama 1 · Kayıt",
      esc(k?.durum),
      k?.durum === "aktif" ? "up" : "warn",
    ) +
      row(
        "Aşama 1 · Disk",
        ok(k?.disk_yuzde) ? "%" + num(k.disk_yuzde, 1) : "—",
      ) +
      row(
        "Miks · WebSocket",
        esc(m?.ws),
        m?.ws === "iyi" ? "up" : m ? "warn" : "",
      ) +
      row("Miks · Hata sayısı", esc(m?.hata_sayisi)) +
      row("Miks · Disk", ok(m?.disk_yuzde) ? "%" + num(m.disk_yuzde, 1) : "—") +
      row(
        "Sürümler",
        esc(data?.kod_surumu?.slice?.(0, 7)) +
          " / " +
          esc(m?.kod_surumu?.slice?.(0, 7)),
      ),
  );
}
function stress() {
  const hit = shock >= 20;
  return (
    '<div class="between"><span>Havuz düşüşü</span><b class="large ' +
    (hit ? "down" : "") +
    '">−%' +
    shock +
    '</b></div><input aria-label="Havuz düşüşü" type="range" min="5" max="35" value="' +
    shock +
    '"><div class="between"><small>−%5</small><small class="down">−%20 · Eşik</small><small>−%35</small></div><div id="scenario"></div>'
  );
}
function scenario() {
  const hit = shock >= 20;
  $("#scenario").innerHTML =
    row(
      "Üç vadeli kol",
      hit ? "Tam çıkış denenir" : 20 - shock + " puan kaldı",
      hit ? "down" : "",
    ) +
    row("Spot BTC", "Ayrı kalır") +
    row("Soğuma", hit ? "Çıkıştan sonra 14 gün" : "Başlamadı") +
    '<p class="note">Bu senaryo vadeli havuzun zirveden kaybını kullanır. Piyasa fiyatındaki düşüş tek başına havuz kaybını belirlemez. Kontrol 15 dakikada bir yapılır. Gerçekleşen zarar %20’yi aşabilir.</p>';
}
function simulation() {
  if (!sim)
    return "<p>Denetim dosyası bekleniyor. Bağlantınızı kontrol edin.</p>";
  const values = sim.sermaye[capital];
  return (
    '<div class="pair">' +
    card(
      "5 USDT alt sınırı",
      "<p>Net vadeli defter · %50 dengeleme</p>" +
        seg(
          "cap",
          ["1.000 $", "2.500 $", "10.000 $"],
          [1000, 2500, 10000].indexOf(capital),
          "pick",
        ) +
        sim.donem
          .map(
            (t, i) =>
              '<div class="arm"><small>' +
              t +
              "</small>" +
              row("Ertelenen tutar", "%" + num(values[i * 2 + 1]), "warn") +
              bar(values[i * 2 + 1], 100, "warn") +
              row("Ertelenen emir adedi", "%" + num(values[i * 2])) +
              "</div>",
          )
          .join("") +
        '<p class="note">Sabit sermaye ile ölçülen günlük talepler. Tekrarlanan ertelemeler dahildir. Bu oranlar kâr kaybını göstermez.</p>',
    ) +
    card("Havuz stres testi", stress(), tag("Senaryo")) +
    "</div>" +
    card(
      "Geçmiş performans",
      '<div class="pair">' +
        sim.donem
          .map(
            (p, i) =>
              "<div><h3>" +
              p +
              "</h3>" +
              ["Aşama 1", "Miks 1×"]
                .map((name, j) => {
                  const series = sim.sistem[j].slice(cost * 3);
                  return (
                    '<div class="note"><strong>' +
                    name +
                    "</strong>" +
                    row(
                      "Yıllık bileşik net getiri",
                      "%" + num(series[0][i]),
                      "up",
                    ) +
                    row("Sharpe", num(series[1][i])) +
                    row("Azami düşüş", "%" + num(series[2][i]), "down") +
                    "</div>"
                  );
                })
                .join("") +
              "</div>",
          )
          .join("") +
        '</div><p class="figfoot">2.466 gün · 191 sembol · Tek yön maliyeti. Sermaye seçimi yalnız erteleme ölçümünü değiştirir. Denetim getirilerinde tarihsel minimum emir ve derinlik uygulanmadı. Geçmiş sonuçlar gelecek getiri garantisi vermez.</p><a href="denetim.json">Denetim verileri ve kaynakları</a>',
      seg("cost", ["12 bp", "24 bp"], cost),
    )
  );
}
function render() {
  $("h1").textContent = titles[tab];
  $("nav").innerHTML = tabs
    .map(
      (n, i) =>
        '<button data-tab="' +
        i +
        '" ' +
        (tab === i ? 'class="active" aria-current="page"' : "") +
        ">" +
        icon(paths[i]) +
        n +
        "</button>",
    )
    .join("");
  $("#time").textContent =
    tab === 3
      ? "Mart 2020 – Kasım 2026 · Canlı defterden bağımsız"
      : "Kayıt ölçümü · " + clocks(Date.parse(data?.kaydedici?.olcum));
  updateTime();
  $("#state").innerHTML =
    '<i class="dot ' +
    (offline ? "warn" : "") +
    '"></i>' +
    (tab === 3 ? "Tarihsel veri" : offline ? "Son kayıt" : "Sanal portföy");
  const box = $("#app");
  box.className = "stack";
  if (tab === 3) {
    box.innerHTML = simulation();
    if (sim) scenario();
    return;
  }
  if (!data) {
    box.textContent = busy
      ? "Veriler okunuyor…"
      : "Veri alınamadı. Yenile düğmesini kullanın.";
    return;
  }
  if (tab === 2) {
    box.innerHTML = security();
    return;
  }
  if (tab === 1) {
    box.innerHTML =
      '<div class="grid">' +
      book() +
      '<div class="stack">' +
      arms() +
      card(
        "Miks · %50 kısmi dengeleme",
        '<p>Net vadeli hedef ile mevcut pozisyon arasındaki farkın yarısı uygulanır. Spot tam dengelenir.</p><p class="note">' +
          (m
            ? "Miks kol ağırlıkları ve son dengeleme farkı yayımlanmıyor."
            : wait) +
          "</p>",
      ) +
      "</div></div>";
    return;
  }
  const g = days.at(-1);
  box.innerHTML =
    '<div class="grid"><div class="stack"><div class="pair">' +
    balance(false) +
    balance(true) +
    "</div>" +
    card(
      "Birikimli net getiri",
      '<div class="legend"><span><i class="up"></i>Aşama 1</span><span><i class="second" style="border-top-style:dashed"></i>Miks 1×' +
        (!m ? " · bekleniyor" : "") +
        '</span></div><div class="chart"></div><p class="figfoot">Başlangıç sermayesine göre yüzde değişim · UTC kapanışları. ' +
        (m ? "Miks için yalnız erişilen günlük kayıtlar gösterilir." : "") +
        "</p>",
      seg("range", ["Tümü", "30 G", "7 G"], range),
    ) +
    card(
      "Son günlük karar",
      row(
        "Aşama 1 · Net getiri",
        pct(g?.portfoy_kz, true),
        tone(g?.portfoy_kz),
      ) +
        row(
          "Vadeli fiyatlarla",
          pct(g?.portfoy_kz_vadeli, true),
          tone(g?.portfoy_kz_vadeli),
        ) +
        row("Fonlama etkisi", pct(g?.ayrisim?.fonlama_etkisi, true)) +
        row("Kayma ve maliyet", pct(g?.ayrisim?.kayma_ve_maliyet)) +
        '<p class="figfoot">Miks sanal komisyonu spotta 10 bp, vadelide 5 bp. Gerçek hesapla doğrulanmadı.</p>',
      tag(esc(g?.tarih)),
    ) +
    '</div><div class="stack side">' +
    arms() +
    gates() +
    health() +
    "</div></div>";
  chart();
}
function theme(light) {
  document.documentElement.classList.toggle("light", light);
  document.querySelector("meta[name=theme-color]").content = light
    ? "#ffffff"
    : "#101316";
  save("desk-light", light);
  $("#theme").innerHTML = icon(
    light
      ? "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"
      : "M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  );
}
theme(read("desk-light", false));
$("#theme").onclick = () =>
  theme(!document.documentElement.classList.contains("light"));
$("#refresh").innerHTML = icon("M20 10a8 8 0 1 0-1 7M20 4v6h-6");
$("#refresh").onclick = () => reload(true);
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if ("tab" in d) {
    tab = +d.tab;
    scrollTo(0, 0);
  } else if ("side" in d) side = +d.side;
  else if ("cap" in d) capital = [1000, 2500, 10000][d.cap];
  else if ("cost" in d) cost = +d.cost;
  else if ("range" in d) range = +d.range;
  else return;
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.type === "range") {
    shock = +e.target.value;
    const n = e.target.previousElementSibling.lastChild;
    n.textContent = "−%" + shock;
    n.className = "large " + (shock >= 20 ? "down" : "");
    scenario();
  }
  if (e.target.type === "search") {
    query = e.target.value;
    $("#rows").innerHTML = positions();
  }
});
let frame;
window.addEventListener("resize", () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(chart);
});
async function json(url) {
  const ctrl = new AbortController(),
    id = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(url, { cache: "no-store", signal: ctrl.signal });
    if (!r.ok) throw Error();
    return await r.json();
  } finally {
    clearTimeout(id);
  }
}
async function historyLoad() {
  if (historyBusy || !data) return;
  const current = data;
  historyBusy = true;
  try {
    const repo = "inanhakann-cell/kripto-izleme";
    const url =
      "https://api.github.com/repos/" +
      repo +
      "/commits?path=durum.json&per_page=100&page=";
    for (let page = 1; page <= 3; page++) {
      const commits = await json(url + page);
      if (data !== current) return;
      if (page === 1 && commits.length) {
        published = Date.parse(commits[0].commit.committer.date);
        updateTime();
      }
      if (!m || !ok(m.gates?.gun) || mix.length >= m.gates.gun) return;
      for (const { sha, commit } of commits) {
        if (data !== current || !m || !sha.match(/^[a-f0-9]{40}$/)) return;
        const dt = commit.committer.date.slice(0, 10);
        if (dt in archive) continue;
        const v = (
          await json(
            "https://raw.githubusercontent.com/" +
              repo +
              "/" +
              sha +
              "/durum.json",
          )
        ).miks;
        if (!v || current !== data) return;
        if (
          valid(v.tarih) &&
          ok(v.net_getiri) &&
          v.tarih < m.tarih &&
          !(v.tarih in archive)
        ) {
          archive[v.tarih] = v.net_getiri;
          snapshot(data);
          chart();
          if (mix.length >= m.gates.gun) return;
        }
      }
      if (commits.length < 100) break;
    }
  } catch {
  } finally {
    historyBusy = false;
  }
}
async function reload(force = false) {
  if (busy) return;
  busy = true;
  $("#refresh").disabled = true;
  try {
    const d = await json("durum.json?t=" + Date.now());
    if (!Array.isArray(d.gunler)) throw Error();
    const changed =
      offline || force || JSON.stringify(data) !== JSON.stringify(d);
    offline = false;
    $("#alert").textContent = "";
    if (changed) {
      published = null;
      snapshot(d);
      save("desk-last", d);
      render();
      historyLoad();
    }
  } catch {
    offline = true;
    $("#alert").textContent =
      "Güncelleme alınamadı. Son başarılı kayıt varsa gösteriliyor.";
    render();
  } finally {
    busy = false;
    $("#refresh").disabled = false;
    if (!data) render();
  }
}
let cache = read("desk-last", null);
if (Array.isArray(cache?.gunler)) {
  snapshot(cache);
  offline = true;
}
json("denetim.json")
  .then((x) => {
    sim = x;
    if (tab === 3) render();
  })
  .catch(() => {});
reload();
render();
setInterval(() => {
  if (!document.hidden) reload();
}, 60000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) reload();
});
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
