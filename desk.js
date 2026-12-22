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
  usd = (n, signed = false) =>
    ok(n)
      ? (n < 0 ? "−" : signed && n > 0 ? "+" : "") + num(Math.abs(n)) + " $"
      : "—",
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
    "Genel bakış",
    "Açık pozisyonlar",
    "Risk ve yürütme",
    "Simülasyon kokpiti",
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
  historyBusy = false,
  more = false;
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
    $("#time").textContent =
      "Son veri: " + clocks(published ?? Date.parse(data?.kaydedici?.olcum)) +
      (tab === 0 ? ". Gün içi alarmlar Telegram'a gelir." : "");
  verdict();
};
const wait = "Miks özeti henüz yayımlanmadı.";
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
    delta = isMix ? m?.gunluk_getiri : days.at(-1)?.portfoy_kz,
    total = isMix ? m?.bakiye : ok(val) ? cap * (1 + val) : null;
  return (
    '<article class="balance"><div><h2><i class="key ' +
    (isMix ? "second" : "") +
    '"></i>' +
    (isMix ? "Miks 1×" : "Aşama 1") +
    "</h2><small>" +
    (isMix && !m ? "Planlanan 2.500 $" : usd(cap) + " ile başladı") +
    "</small></div>" +
    (isMix && !m
      ? "<p>" + wait + "</p>"
      : '<div class="sum"><b class="large">' +
        usd(total) +
        '</b><span class="' +
        tone(val) +
        '">' +
        usd(ok(total) && ok(cap) ? total - cap : null, true) +
        " (" +
        pct(val, true) +
        ')</span></div><small class="last">Son gün <b class="' +
        tone(delta) +
        '">' +
        pct(delta, true) +
        "</b></small>") +
    "</article>"
  );
}
function issues() {
  const k = data?.kaydedici,
    at = published ?? Date.parse(k?.olcum),
    list = [];
  if (offline) list.push("Panel güncel veriyi alamadı, son kayıt gösteriliyor.");
  if (!ok(at) || Date.now() - at > 26 * 3600000)
    list.push("Gece verisi gecikti. Son kayıt: " + clocks(at) + ".");
  if (k?.durum !== "aktif") list.push("Veri kaydedici aktif görünmüyor.");
  if (!m) list.push(wait);
  else {
    if (m.sigorta !== "normal") list.push("Miks sigortası: " + m.sigorta + ".");
    if (m.uyari !== "normal") list.push("Miks kayma koruması: " + m.uyari + ".");
    if (m.hata_sayisi !== 0) list.push("Miks hata sayısı: " + (m.hata_sayisi ?? "bilinmiyor") + ".");
    if (m.ws !== "iyi") list.push("Miks canlı veri bağlantısı: " + (m.ws ?? "bilinmiyor") + ".");
  }
  if (days.at(-1)?.kilit?.stabil) list.push("Stabil coin kilidi devrede.");
  return list;
}
function verdict() {
  if (tab !== 0 || !data) return;
  const list = issues();
  $("h1").textContent = list.length
    ? list.length + " konuya bakmak gerekiyor"
    : "Gece kaydında sorun yok";
  $("h1").className = list.length ? "warn" : "";
  const box = $("#issues");
  if (box)
    box.innerHTML = list.map((x) => "<li>" + esc(x) + "</li>").join("");
}
function trial() {
  const n = m?.gates?.gun,
    done = ok(n) ? Math.min(42, Math.max(0, n)) : 0;
  return card(
    "Miks deneme süresi",
    '<div class="days" role="img" aria-label="42 günün ' +
      done +
      ' tanesi tamamlandı">' +
      Array.from(
        { length: 42 },
        (_, i) => '<i class="' + (i < done ? "on" : "") + '"></i>',
      ).join("") +
      "</div><p>" +
      (ok(n)
        ? n < 42
          ? "42 başarılı günün " + n + " tanesi tamam, " + (42 - n) + " gün kaldı."
          : "42 günlük deneme tamamlandı."
        : wait) +
      " Gerçek parayı değerlendirmek için 180 gün gerekir; geçiş otomatik olmaz.</p>",
    '<b class="big">' + (ok(n) ? n : "—") + " / 42</b>",
  );
}
function book5() {
  const list = positionsNow();
  if (!list.length) return card("Pozisyonlar", "<p>Açık pozisyon yok.</p>");
  const long = list.reduce((n, [, w]) => n + Math.max(w, 0), 0),
    short = list.reduce((n, [, w]) => n + Math.max(-w, 0), 0),
    top = Math.abs(list[0][1]);
  return card(
    "Aşama 1 pozisyonları",
    '<div class="bias"><i style="width:' +
      (100 * long) / (long + short) +
      '%"></i></div><div class="between ends"><span>Yükseliş <b class="up">' +
      pct(long) +
      '</b></span><span>Düşüş <b class="down">' +
      pct(short) +
      "</b></span></div>" +
      list
        .slice(0, 5)
        .map(
          ([k, w]) =>
            '<div class="line"><span>' +
            esc(k) +
            "</span>" +
            split(w, top) +
            '<b class="' +
            tone(w) +
            '">' +
            pct(w, true) +
            "</b></div>",
        )
        .join("") +
      '<button class="wide" data-tab="1">' +
      list.length +
      " pozisyonun tümünü gör</button>",
  );
}
const split = (v, max) => {
  const w = ok(v) && max ? Math.min(50, (50 * Math.abs(v)) / max) : 0;
  return (
    '<span class="split" aria-hidden="true"><i class="' +
    tone(v) +
    '" style="width:' +
    w +
    "%;" +
    (v < 0 ? "right" : "left") +
    ':50%"></i></span>'
  );
};
function guard() {
  const loss = pool().loss,
    bp = m?.kayma_bp;
  return card(
    "Miks korumaları",
    row(
      "Havuz sigortası<small>Zirveden %20 düşüşte satar</small>",
      m ? esc(m.sigorta) : "—",
      m && m.sigorta !== "normal" ? "down" : "",
    ) +
      row(
        "Havuz düşüşü<small>Sınır %20</small>",
        ok(loss) ? "%" + num(loss) : "Veri gelmedi",
      ) +
      row(
        "İşlem kayması<small>24 bp uyarı, 32 bp duruş</small>",
        ok(bp) ? num(bp, 1) + " bp" : "Henüz ölçülmedi",
        ok(bp) ? (bp >= 32 ? "down" : bp >= 24 ? "warn" : "") : "",
      ) +
      '<button class="wide" data-tab="2">Güvenlik ayrıntıları</button>',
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
    pad = (max - min || 0.01) * 0.13,
    raw = (max - min || 0.01) / 3,
    mag = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 5, 10].find((k) => k * mag >= raw) * mag;
  const X = (t) => 6 + ((t - start) / (end - start || day)) * (R - 6),
    Y = (v) => 12 + ((max + pad - v) / (max - min + 2 * pad)) * (B - 12);
  let svg =
    '<svg role="img" aria-label="Başlangıçtan itibaren yüzde getiri" viewBox="0 0 ' +
    W +
    " " +
    H +
    '"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="var(--first)" stop-opacity=".12"/><stop offset="1" stop-color="var(--first)" stop-opacity="0"/></linearGradient></defs>';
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
  for (let i = Math.ceil((min - pad) / step); i * step <= max + pad; i++) {
    const v = i * step;
    svg +=
      '<path d="M6 ' +
      Y(v) +
      "H" +
      R +
      '" stroke="var(--edge)" stroke-dasharray="' +
      "0" +
      '" stroke-width="' +
      (v ? 1 : 2) +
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
    const col = i ? "var(--second)" : "var(--first)";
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
  const last = days.at(-1),
    list = Object.entries(names).map(([k, n]) => {
      const w = data.agirlik?.[k];
      return {
        n,
        v: last?.kol_kz?.[k],
        gross: w
          ? Object.values(w)
              .filter(ok)
              .reduce((s, v) => s + Math.abs(v), 0) / 4
          : null,
      };
    }),
    top = Math.max(...list.map((x) => (ok(x.v) ? Math.abs(x.v) : 0)));
  return card(
    "Hangi strateji ne yaptı",
    list
      .map(
        (x) =>
          '<div class="line wide-name"><span>' +
          x.n +
          "<small>" +
          (x.gross === 0 ? "Pozisyon yok" : "Sermaye " + pct(x.gross)) +
          "</small></span>" +
          split(x.v, top) +
          '<b class="' +
          tone(x.v) +
          '">' +
          pct(x.v, true) +
          "</b></div>",
      )
      .join("") +
      '<p class="figfoot">Portföyün günlük sonucu bu dördünün ortalamasıdır: <b class="' +
      tone(last?.portfoy_kz) +
      '">' +
      pct(last?.portfoy_kz, true) +
      "</b></p>",
    "<small>Aşama 1, " + date(stamp(last?.tarih)) + "</small>",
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
    old = days.at(-2)?.poz,
    top = Math.max(0, ...Object.values(p).filter(ok).map(Math.abs));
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
          '<div class="line pos"><span>' +
          esc(k) +
          "<small>" +
          (v > 0 ? "Uzun" : "Kısa") +
          "</small></span>" +
          split(v, top) +
          '<b class="' +
          tone(v) +
          '">' +
          pct(v, true) +
          "<small>" +
          (ok(diff)
            ? Math.abs(diff) < 0.00005
              ? "değişmedi"
              : (diff < 0 ? "−" : "+") + num(Math.abs(100 * diff)) + " puan"
            : "—") +
          "</small></b></div>"
        );
      })
      .join("") || "<p>Eşleşen pozisyon yok.</p>"
  );
}
function book() {
  return card(
    "Aşama 1 pozisyonları",
    seg("side", ["Tümü", "Uzun", "Kısa"], side) +
      '<p class="hint">Portföydeki pay ve bir önceki güne göre değişim. Uzun yükselişten, kısa düşüşten kazanır.</p><div id="rows">' +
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
      poolText(),
    tag("15 dk"),
  );
  const slip = card(
    "30 günlük kayma",
    dial("cost") +
      '<p class="note">24 bp üç günlük onayla uyarı, 32 bp iki günlük onayla duruş. 30 günlük pencere için en az 100 ana emir ve 10 işlem günü gerekir.</p>' +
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
        "Miks · WebSocket (gece ölçümü)",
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
function simulation() {
  if (!sim || !lab) return "<p>Denetim arşivi yükleniyor…</p>";
  return (
    launchpad() +
    replay() +
    '<div class="pair">' +
    crashCard() +
    filterCard() +
    "</div>" +
    universe() +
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
      tag(cost ? "24 bp" : "12 bp"),
    )
  );
}
function render() {
  clearInterval(orbitTimer);
  orbitTimer = null;
  $("h1").textContent = titles[tab];
  $("h1").className = "";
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
  $("#state").className =
    "badge " + (tab === 3 || offline ? "warn" : "");
  $("#state").innerHTML =
    tab === 3
      ? "Simülasyon"
      : offline
        ? "Çevrimdışı, son kayıt"
        : data
          ? "Sanal para"
          : "Bağlanıyor";
  const box = $("#app");
  box.className = "stack";
  if (tab === 3) {
    box.innerHTML = simulation();
    if (sim && lab) {
      drawRace();
      depthDraw();
      drawCrash();
      labels();
    }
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
      "<div class=stack>" +
      book() +
      universe() +
      "</div>" +
      '<div class="stack">' +
      arms() +
      flow() +
      "</div></div>";
    detail();
    return;
  }
  const g = days.at(-1);
  box.innerHTML =
    '<ul id="issues"></ul><div class="grid"><div class="stack"><div class="ledger">' +
    balance(false) +
    balance(true) +
    "</div>" +
    card(
      "Başlangıçtan bugüne",
      '<div class="legend"><span><i></i>Aşama 1</span><span class="second"><i style="border-top-style:dashed"></i>Miks 1×' +
        (!m ? " (bekleniyor)" : "") +
        '</span></div><div class="chart"></div>',
      seg("range", ["Tümü", "30 gün", "7 gün"], range),
    ) +
    trial() +
    guard() +
    '</div><div class="stack side">' +
    arms() +
    book5() +
    '</div></div><details id="more"' +
    (more ? " open" : "") +
    "><summary>Teknik ayrıntılar" +
    icon("M6 9l6 6 6-6") +
    '</summary><div class="grid"><div class="stack">' +
    orbital() +
    flow() +
    blackBox() +
    '</div><div class="stack side">' +
    card("Karar saati", radar()) +
    instruments() +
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
      "<small>" + esc(g?.tarih) + "</small>",
    ) +
    health() +
    "</div></div></details>";
  $("#more").ontoggle = (e) => (more = e.target.open);
  verdict();
  chart();
  tickClock();
  streamDesk();
  feedStatus();
  detail();
}
function theme(light) {
  document.documentElement.classList.toggle("light", light);
  document.querySelector("meta[name=theme-color]").content = light
    ? "#ffffff"
    : "#141412";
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
    pauseLab();
    tab = +d.tab;
    scrollTo(0, 0);
  } else if ("side" in d) side = +d.side;
  else if ("cap" in d) return selectCap(+d.cap);
  else if ("cost" in d) cost = +d.cost;
  else if ("range" in d) range = +d.range;
  else return;
  render();
});
document.addEventListener("input", (e) => {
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
  if (location.hostname === "kokpit.invalid" && url.startsWith("durum.json"))
    url = publicDesk + url;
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
      if (tab !== 3) render();
      historyLoad();
    }
  } catch {
    offline = true;
    $("#alert").textContent =
      "Güncelleme alınamadı. Son başarılı kayıt varsa gösteriliyor.";
    if (tab !== 3) render();
  } finally {
    busy = false;
    $("#refresh").disabled = false;
    if (!data && tab !== 3) render();
  }
}
let cache = read("desk-last", null);
if (Array.isArray(cache?.gunler)) {
  snapshot(cache);
  offline = true;
}
Promise.all([json("denetim.json"), json("lab.json")])
  .then(([x, l]) => {
    lab = l;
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
if (location.hostname !== "kokpit.invalid" && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
