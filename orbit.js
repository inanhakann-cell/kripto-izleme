"use strict";
let bubbleMode = false,
  orbitTimer,
  prices = new Map();
const positionsNow = () =>
  Object.entries(Live.book())
    .filter(([s, w]) => /^[A-Z0-9]{1,20}$/.test(s) && ok(w) && w)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
function tracking() {
  const items = positionsNow();
  if (!items.length) return "";
  const long = items.reduce((n, [, w]) => n + Math.max(w, 0), 0),
    short = items.reduce((n, [, w]) => n + Math.max(-w, 0), 0);
  return `<div class="scope"><div class="tape"><strong>NET AĞIRLIK</strong><div>${items.map(([s, w]) => `<button data-orbit="${s}"><i class="${tone(w)}"></i>${s} <b class="${tone(w)}">${pct(w, true)}</b></button>`).join("")}</div></div>
 <div class="bias"><i style="width:${(100 * long) / (long + short)}%"></i></div><div class="between"><small>Uzun <b class="up">${pct(long)}</b></small><small>Kısa <b class="down">${pct(short)}</b></small><small>Net <b>${pct(long - short, true)}</b></small></div></div>`;
}
function ringView() {
  const g = days.at(-1);
  if (!g) return "";
  const keys = Object.keys(names);
  const nodes = [
    ...keys.map((k) => [
      names[k],
      pct(g.kol_kz?.[k], true),
      tone(g.kol_kz?.[k]),
    ]),
    [
      "Hasar kilidi",
      Array.isArray(g.kilit?.hasar) ? g.kilit.hasar.length + " varlık" : "—",
      "",
    ],
    [
      "Stabil kilidi",
      typeof g.kilit?.stabil === "boolean"
        ? g.kilit.stabil
          ? "Devrede"
          : "Kapalı"
        : "—",
      "",
    ],
    ["Kayma", ok(g.kayma?.ort) ? num(g.kayma.ort * 10000) + " bp" : "—", ""],
    [
      "Fonlama",
      pct(g.ayrisim?.fonlama_etkisi, true),
      tone(g.ayrisim?.fonlama_etkisi),
    ],
  ];
  const coords = [
    [124, 46],
    [276, 46],
    [276, 224],
    [124, 224],
    [112, 135],
    [288, 135],
    [34, 214],
    [366, 214],
  ];
  const point = (x, y, label, value, c, attr) =>
    `<g transform="translate(${x} ${y})" role="button" tabindex="0" ${attr} class="${c}"><circle r="23" fill="transparent"/><circle r="13" class="port"/><circle r="5" fill="currentColor"/><text y="-19">${label}</text><text y="29" class="read">${value}</text></g>`;
  let links = "",
    dots = "";
  nodes.forEach(([n, v, c], i) => {
    const [x, y] = coords[i];
    links += `<path d="M200 135 Q${x} 135 ${x} ${y}" class="${c}"/>`;
    dots += point(x, y, n, v, c, `data-sensor="${i}"`);
  });
  positionsNow()
    .slice(0, 2)
    .forEach(([s, w], i) => {
      const x = i ? 366 : 34;
      links += `<path d="M200 135 Q${x} 130 ${x} 56" class="${tone(w)}"/>`;
      dots += point(x, 56, s, pct(w, true), tone(w), `data-orbit="${s}"`);
    });
  return `<g class="links">${links}</g>${dots}`;
}
function clusterView() {
  const list = positionsNow(),
    placed = [{ x: 200, y: 135, r: 34 }];
  if (!list.length) return "";
  for (const [s, w] of list) {
    const r = 15 + 15 * Math.sqrt(Math.abs(w / list[0][1]));
    let found = false;
    for (let j = 1; j <= 2200; j++) {
      const x = 200 + Math.cos(j * 2.4) * Math.sqrt(j) * 5.2,
        y = 135 + Math.sin(j * 2.4) * Math.sqrt(j) * 3.6;
      if (
        x < r ||
        400 - x < r ||
        y < r ||
        270 - y < r ||
        placed.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + r + 2)
      )
        continue;
      placed.push({ s, w, x, y, r });
      found = true;
      break;
    }
    if (!found) {
      const n = Math.ceil(Math.sqrt(list.length * 1.5)),
        h = Math.ceil(list.length / n);
      return list
        .map(([s, w], i) =>
          bubble(
            s,
            w,
            (((i % n) + 0.5) * 400) / n,
            ((Math.floor(i / n) + 0.5) * 270) / h,
            Math.min(196 / n, 132 / h) *
              (0.67 + 0.3 * Math.abs(w / list[0][1])),
          ),
        )
        .join("");
    }
  }
  return (
    hub() +
    placed
      .slice(1)
      .map(({ s, w, x, y, r }) => bubble(s, w, x, y, r))
      .join("")
  );
}
function bubble(s, w, x, y, r) {
  return `<g transform="translate(${x} ${y})" class="${tone(w)}" role="button" tabindex="0" data-orbit="${s}"><circle r="${r}" stroke="currentColor" fill="url(#${tone(w)}Ball)"/><text style="font-size:${Math.min(11, (2.8 * r) / s.length)}px" y="-1">${s}</text><text class="read" y="10" style="font-size:${Math.min(9, r / 2.3)}px">${pct(w, true)}</text></g>`;
}
function hub() {
  return `<circle cx="200" cy="135" r="34" class="hub"/><circle cx="200" cy="135" r="30" class="marks"/><text x="200" y="132">AŞAMA 1</text><text x="200" y="147" class="read">${days.length} gün</text>`;
}
function mapSVG() {
  return `<svg viewBox="0 0 400 270" class="orb" aria-label="Aşama 1 karar ağı"><defs>${["up", "down"].map((c) => `<radialGradient id="${c}Ball" cx=".32" cy=".22" r=".85"><stop stop-color="var(--${c})" stop-opacity=".6"/><stop offset="1" stop-color="var(--${c})" stop-opacity=".09"/></radialGradient>`).join("")}</defs>
 <g class="reticle">${[53, 83, 112, 132].map((r) => `<circle cx="200" cy="135" r="${r}"/>`).join("")}<path d="M0 135H400M200 0V270"/></g>
 <path class="beam" d="M200 135 L200 3 A132 132 0 0 1 302 51Z"/>
 ${bubbleMode ? clusterView() : ringView() + hub()}</svg>`;
}
function brief() {
  const g = days.at(-1),
    l = positionsNow();
  if (!g) return [];
  return [
    `${g.tarih} · ${l.length} net pozisyon. ${l.filter(([, w]) => w > 0).length} uzun, ${l.filter(([, w]) => w < 0).length} kısa.`,
    Object.entries(names)
      .map(([k, n]) => n + " " + pct(g.kol_kz?.[k], true))
      .join(" · "),
    `En büyük net pozisyonlar · ${
      l
        .slice(0, 3)
        .map(([s, w]) => s + " " + pct(w, true))
        .join(" · ") || "—"
    }`,
    `Günlük net ${pct(g.portfoy_kz, true)} · Fonlama ${pct(g.ayrisim?.fonlama_etkisi, true)} · Kayma ve maliyet ${pct(g.ayrisim?.kayma_ve_maliyet, true)}`,
  ];
}
function orbital() {
  if (!days.length) return "";
  return `<article class="station"><div class="between"><h2>ORBITAL KARAR AĞI</h2><small>${esc(days.at(-1).tarih)} UTC</small></div>
 <div class="between orbitNav">${seg("view", ["Orbital ağ", "Baloncuklar"], +bubbleMode)}<button id="brief">▷ Kararı canlandır</button></div>
 <div id="orbital">${mapSVG()}</div><div id="readout" aria-live="polite">${brief()[0]}</div>
 <div class="pilot"><button id="voice" aria-label="Günlük özeti seslendir" title="Günlük özeti seslendir"></button><button id="notes">Günlük brifing</button></div><div id="briefText" hidden></div>
 <div class="between market"><span id="signal">Piyasa akışı bekleniyor</span><b id="quote">BTC/USDT · —</b></div></article>`;
}
function displaySymbol(s) {
  const el = $("#readout");
  if (!el) return;
  const w = Live.book()[s];
  const parts = Object.entries(names)
    .filter(([k]) => ok(data.agirlik?.[k]?.[s]))
    .map(([k, n]) => n + " " + pct(data.agirlik[k][s], true));
  el.innerHTML = `<strong>${s} · Net ${pct(w, true)}</strong><br>Kol içi paylar · ${parts.join(" / ") || "—"}`;
  const q = prices.get(s);
  if (q)
    el.append(
      ` · Spot ${num(q.v, q.v < 1 ? 7 : 3)} USDT · ${new Date(q.t).toISOString().slice(11, 19)} UTC`,
    );
}
function feedStatus() {
  if (!$("#signal")) return;
  const q = prices.get("BTC"),
    age = q ? Math.max(0, Math.floor((Date.now() - q.t) / 1000)) : null;
  $("#signal").textContent =
    age === null
      ? "Spot akış yok"
      : (age < 20 ? "● WS · " : "Son fiyat · ") + age + " sn önce";
  $("#signal").className = age !== null && age < 20 ? "up" : "warn";
  $("#quote").textContent = "BTC/USDT · " + (q ? num(q.v) : "—");
}
// Fiyatlar aşağıdaki canlı akıştan gelir; ikinci bağlantı açılmaz
function orbitPrice(s, v, t) {
  prices.set(s, { v, t });
}
setInterval(feedStatus, 1000);
document.addEventListener("click", (e) => {
  const t = e.target.closest("button,[data-sensor],[data-orbit]");
  if (!t) return;
  const d = t.dataset;
  const playing = !!orbitTimer;
  if (t.id === "flip") {
    const shelf = $(".balance").parentElement;
    shelf.scrollTo({
      left: shelf.scrollLeft > 20 ? 0 : shelf.scrollWidth,
      behavior: "smooth",
    });
  }
  if (d.tab || d.orbit || d.sensor || d.view || t.id === "brief") stopOrbit();
  if (!$("#readout")) return;
  if (d.view) {
    bubbleMode = d.view === "1";
    $("#orbital").innerHTML = mapSVG();
    document.querySelectorAll("[data-view]").forEach((b) => {
      b.classList.toggle("active", b === t);
      b.setAttribute("aria-pressed", b === t);
    });
    $("#readout").textContent = bubbleMode
      ? "Balon boyu net ağırlığı gösterir. Bir coin seçin."
      : brief()[0];
  }
  if (d.orbit && /^[A-Z0-9]{1,20}$/.test(d.orbit)) displaySymbol(d.orbit);
  if (d.sensor) {
    const g = days.at(-1),
      k = Object.keys(names)[+d.sensor];
    $("#readout").textContent = k
      ? `${names[k]} · Günlük getiri ${pct(g.kol_kz?.[k], true)} · ${Object.keys(data.agirlik?.[k] || {}).length} sembol`
      : [
          "Hasar kilidi · " + (g.kilit?.hasar?.join(", ") || "—"),
          "Stabil kilidi · " +
            (typeof g.kilit?.stabil === "boolean"
              ? g.kilit.stabil
                ? "Devrede"
                : "Kapalı"
              : "—"),
          "Günlük ortalama kayma · " +
            (ok(g.kayma?.ort) ? num(g.kayma.ort * 10000) + " bp" : "—"),
          "Fonlama etkisi · " + pct(g.ayrisim?.fonlama_etkisi, true),
        ][+d.sensor - 4];
  }
  if (t.id === "brief" && !playing) {
    let i = 0;
    const list = brief();
    const next = () => {
      if (!$("#readout") || i === list.length) {
        stopOrbit();
        return;
      }
      $("#readout").textContent = `${i + 1}/4 · ${list[i++]}`;
      t.textContent = "Ⅱ Durdur";
      $(".station").dataset.step = i;
    };
    next();
    orbitTimer = setInterval(next, 3200);
  }
  if (t.id === "notes" || t.id === "voice") {
    const box = $("#briefText");
    box.innerHTML = brief()
      .map((x) => `<p>${esc(x)}</p>`)
      .join("");
    box.hidden = t.id === "notes" ? !box.hidden : false;
    if (t.id === "voice" && window.speechSynthesis) {
      if (speechSynthesis.speaking) {
        speechSynthesis.cancel();
        return;
      }
      const msg = new SpeechSynthesisUtterance(brief().join(". "));
      msg.lang = "tr-TR";
      speechSynthesis.speak(msg);
    }
  }
});
function stopOrbit() {
  clearInterval(orbitTimer);
  orbitTimer = null;
  const t = $("#brief");
  if (!t) return;

  t.textContent = "▷ Kararı canlandır";
  delete $(".station").dataset.step;
}
document.addEventListener("keydown", (e) => {
  const t = e.target.closest("[data-sensor],[data-orbit]:not(button)");
  if (t && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    t.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }
});

/* Canlı sahne ve Jarvis. Salt okunur: yalnız açık fiyatlar okunur, emir yolu yoktur.
   Ekrandaki her hareket gerçek bir fiyata bağlıdır; fiyat yoksa sahne durur. */
const Live = (() => {
  const SPOT = "https://data-api.binance.vision/api/v3/",
    FUT = "https://fapi.binance.com/fapi/v1/",
    WS = "wss://data-stream.binance.vision/stream?streams=",
    LIQ = "wss://fstream.binance.com/ws/!forceOrder@arr",
    BOT = "https://borsa-asistan-bot.onrender.com/jarvis/";
  const KEYS = ["trend", "fk", "akis", "th"],
    STEP = 300000,
    calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    today = () => Math.floor(Date.now() / day) * day,
    clock = (t) =>
      new Date(t).toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Istanbul",
      });
  const px = new Map(), // coin -> {open, last, ws, at}
    symbol = new Map(); // coin -> [adres, sembol]
  let hist = null, // {start, series: Map(coin -> getiri[])}
    socket = null,
    socketKey = "",
    lastTick = 0,
    lastRest = 0,
    ticks = [],
    busyPrices = false,
    busyHist = false,
    picked = null,
    memo = null,
    replay = null,
    liquid = null,
    liqWait = 30000;

  // ---------- hesap ----------
  function book() {
    const n = {};
    for (const k of KEYS)
      for (const [s, w] of Object.entries(data?.agirlik?.[k] || {}))
        if (ok(w)) n[s] = (n[s] || 0) + w / KEYS.length;
    for (const s of Object.keys(n)) if (Math.abs(n[s]) < 5e-5) delete n[s];
    return n;
  }
  const base = () => 1000 * (1 + (a.at(-1)?.[1] ?? 0));
  const ret = (s) => {
    const p = px.get(s);
    return p && p.day === today() && p.open > 0 ? p.last / p.open - 1 : null;
  };
  function histRet(s, t) {
    const v = hist?.series.get(s);
    if (!v?.length) return null;
    const x = Math.max(0, Math.min(v.length - 1, (t - hist.start) / STEP)),
      i = Math.floor(x),
      l = v[i],
      r = v[Math.min(v.length - 1, i + 1)];
    return l + (r - l) * (x - i);
  }
  function rows(at) {
    return Object.entries(book()).map(([s, w]) => {
      const r = at ? histRet(s, at) : ret(s);
      return { s, w, r, gain: r === null ? null : w * r };
    });
  }
  function total(at) {
    const list = rows(at),
      known = list.filter((x) => x.gain !== null),
      gross = list.reduce((n, x) => n + Math.abs(x.w), 0),
      seen = known.reduce((n, x) => n + Math.abs(x.w), 0);
    return {
      list,
      missing: list.length - known.length,
      kz:
        gross && seen / gross >= 0.9
          ? known.reduce((n, x) => n + x.gain, 0)
          : null,
    };
  }
  function arm(k) {
    const w = Object.entries(data?.agirlik?.[k] || {});
    if (!w.length) return 0;
    let v = 0;
    for (const [s, x] of w) {
      const r = ret(s);
      if (r === null) return null;
      v += x * r;
    }
    return v;
  }
  const streaming = () =>
      socket?.readyState === 1 && Date.now() - lastTick < 15000,
    fresh = () => streaming() || Date.now() - lastRest < 150000;
  // Gece kararı bugüne ait mi? (00:00-00:10 UTC arası ve gecikmede hayır)
  const current = () => {
    const g = days.at(-1);
    return !!g && stamp(g.tarih) + day === today();
  };

  // ---------- fiyatlar ----------
  const get = async (url) => {
    const c = new AbortController(),
      id = setTimeout(() => c.abort(), 12000);
    try {
      const r = await fetch(url, { signal: c.signal });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    } finally {
      clearTimeout(id);
    }
  };
  function put(s, src, sym, open, last) {
    if (!(open > 0) || !(last > 0)) return;
    symbol.set(s, [src, sym]);
    const old = px.get(s),
      keep = streaming() && old?.ws && old.day === today();
    px.set(s, {
      open,
      last: keep ? old.last : last,
      ws: !!keep,
      at: Date.now(),
      day: today(),
    });
  }
  async function single(s) {
    for (const [src, sym] of [
      [SPOT, s + "USDT"],
      [FUT, s + "USDT"],
      [FUT, "1000" + s + "USDT"],
    ]) {
      const k = (
        await get(src + "klines?interval=1d&limit=1&symbol=" + sym)
      )?.[0];
      if (k && +k[0] === today()) return put(s, src, sym, +k[1], +k[4]);
    }
  }
  async function prices() {
    if (busyPrices || !data || document.hidden) return;
    busyPrices = true;
    try {
      const list = Object.keys(book()),
        spot = list.filter((s) => symbol.get(s)?.[0] !== FUT),
        q = encodeURIComponent(JSON.stringify(spot.map((s) => s + "USDT"))),
        all = spot.length
          ? await get(SPOT + "ticker/tradingDay?type=MINI&symbols=" + q)
          : null;
      const found = new Set();
      if (Array.isArray(all))
        for (const x of all) {
          const s = x.symbol?.slice(0, -4);
          if (!spot.includes(s)) continue;
          put(s, SPOT, x.symbol, +x.openPrice, +x.lastPrice);
          found.add(s);
        }
      await Promise.all(list.filter((s) => !found.has(s)).map(single));
      if (list.some((s) => ret(s) !== null)) lastRest = Date.now();
      connect();
      history();
    } finally {
      busyPrices = false;
      refresh();
    }
  }
  function connect() {
    const list = Object.keys(book())
        .filter((s) => symbol.get(s)?.[0] === SPOT)
        .sort(),
      key = list.join();
    if (!list.length || (socket?.readyState < 2 && key === socketKey)) return;
    if (socket) {
      socket.onclose = null;
      socket.close();
    }
    const names = Object.fromEntries(list.map((s) => [symbol.get(s)[1], s]));
    if (!names.BTCUSDT) names.BTCUSDT = "BTC";
    try {
      const ws = (socket = new WebSocket(
        WS +
          Object.keys(names)
            .map((x) => x.toLowerCase() + "@miniTicker")
            .join("/"),
      ));
      socketKey = key;
      ws.onmessage = (e) => {
        try {
          const d = JSON.parse(e.data).data,
            s = names[d.s],
            v = +d.c;
          if (ws === socket && s && v > 0) tick(s, v, +d.E);
        } catch {}
      };
      ws.onclose = ws.onerror = () => {
        if (ws === socket) socket = null;
      };
    } catch {
      socket = null;
    }
  }
  function tick(s, v, t) {
    lastTick = Date.now();
    ticks.push(lastTick);
    orbitPrice(s, v, t);
    const p = px.get(s);
    if (!p || p.day !== today()) return;
    const move = v / p.last - 1;
    p.last = v;
    p.ws = true;
    p.at = lastTick;
    if (move && !replay)
      Sea.pulse(s, ((book()[s] || 0) * (v - v / (1 + move))) / p.open);
  }
  async function history() {
    const start = today();
    if (
      busyHist ||
      (hist?.start === start && Date.now() - hist.at < 10 * 60000)
    )
      return;
    busyHist = true;
    try {
      const series = new Map();
      await Promise.all(
        Object.keys(book()).map(async (s) => {
          const [src, sym] = symbol.get(s) || [];
          if (!src) return;
          const k = await get(
            src +
              "klines?interval=5m&limit=288&symbol=" +
              sym +
              "&startTime=" +
              start,
          );
          if (!k?.length || +k[0][0] !== start) return;
          const o = +k[0][1];
          series.set(s, [0, ...k.map((x) => +x[4] / o - 1)]);
        }),
      );
      if (series.size) hist = { start, series, at: Date.now() };
    } finally {
      busyHist = false;
    }
    refresh();
  }
  function curve() {
    if (hist?.start !== today()) return [];
    const n = Math.max(...[...hist.series.values()].map((v) => v.length)),
      out = [];
    if (memo?.hist === hist && memo.data === data) out.push(...memo.out);
    else {
      for (let i = 0; i < n; i++) {
        const t = Math.min(hist.start + i * STEP, Date.now()),
          kz = total(hist.start + i * STEP).kz;
        if (kz !== null) out.push([t, kz]);
      }
      memo = { hist, data, out: [...out] };
    }
    const now = total().kz;
    if (now !== null && fresh()) out.push([Date.now(), now]);
    return out;
  }
  function liquidations() {
    if (liquid || document.hidden || !data) return;
    try {
      const ws = (liquid = new WebSocket(LIQ));
      ws.onopen = () => (liqWait = 30000);
      ws.onmessage = (e) => {
        try {
          const o = JSON.parse(e.data).o,
            s = o.s.replace(/USDT$/, "").replace(/^10+(?=[A-Z])/, ""),
            size = +o.q * +(+o.ap || o.p);
          if (!(s in book()) || !(size >= 25000)) return;
          Sea.burst(s);
          say(
            s +
              " piyasasında " +
              num(size / 1000, 0) +
              " bin dolarlık " +
              (o.S === "SELL" ? "yükseliş" : "düşüş") +
              " bahsi zorla kapatıldı.",
          );
        } catch {}
      };
      ws.onclose = ws.onerror = () => {
        if (ws !== liquid) return;
        liquid = null;
        setTimeout(liquidations, liqWait);
        liqWait = Math.min(600000, liqWait * 2);
      };
    } catch {
      liquid = null;
    }
  }

  // ---------- görünüm ----------
  const css = (n) =>
    getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let pal = {};
  const palette = () => {
    pal = Object.fromEntries(
      ["up", "down", "ink", "mut", "card", "bg", "edge", "second", "well"].map(
        (n) => [n, css("--" + n)],
      ),
    );
    pal.light = document.documentElement.classList.contains("light");
  };
  const fit = (cv) => {
    const w = cv.clientWidth,
      h = cv.clientHeight,
      d = Math.min(3, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
      cv.width = Math.round(w * d);
      cv.height = Math.round(h * d);
    }
    const c = cv.getContext("2d");
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    return [c, w, h];
  };

  // Renk karıştırma ve ışıklı küre (bir kez çizilir, sonra kopyalanır)
  const rgb = (x) => {
    const h = x.length < 5 ? x.replace(/[0-9a-f]/gi, "$&$&") : x;
    return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const mix = (x, y, k, alpha = 1) => {
    const p = rgb(x),
      q = rgb(y);
    return (
      "rgba(" +
      p.map((v, i) => Math.round(v + (q[i] - v) * k)).join() +
      "," +
      alpha +
      ")"
    );
  };
  const spheres = new Map();
  function sphere(col, r) {
    const d = Math.min(3, devicePixelRatio || 1),
      R = Math.round(r * d * 1.12),
      key = col + R;
    if (spheres.has(key)) return spheres.get(key);
    if (spheres.size > 240) spheres.clear();
    const cv = document.createElement("canvas");
    cv.width = cv.height = 2 * R + 4;
    const c = cv.getContext("2d");
    c.translate(R + 2, R + 2);
    const g = c.createRadialGradient(-R * 0.36, -R * 0.44, R * 0.05, 0, 0, R);
    g.addColorStop(0, mix(col, "#ffffff", 0.42));
    g.addColorStop(0.42, col);
    g.addColorStop(0.8, mix(col, "#000000", 0.14));
    g.addColorStop(1, mix(col, "#000000", 0.42));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, R, 0, 7);
    c.fill();
    c.save();
    c.clip();
    // Alttan yansıyan ışık
    const low = c.createRadialGradient(0, R * 1.05, 0, 0, R * 1.05, R * 0.75);
    low.addColorStop(0, mix(col, "#ffffff", 0.65, 0.5));
    low.addColorStop(1, mix(col, "#ffffff", 0.65, 0));
    c.fillStyle = low;
    c.fillRect(-R, -R, 2 * R, 2 * R);
    // Keskin parlama
    c.rotate(-0.5);
    const top = c.createLinearGradient(0, -R * 0.93, 0, -R * 0.58);
    top.addColorStop(0, "rgba(255,255,255,.85)");
    top.addColorStop(1, "rgba(255,255,255,.06)");
    c.fillStyle = top;
    c.beginPath();
    c.ellipse(0, -R * 0.74, R * 0.44, R * 0.17, 0, 0, 7);
    c.fill();
    c.restore();
    spheres.set(key, cv);
    return cv;
  }

  const Sea = (() => {
    const balls = new Map();
    const GAP = 5,
      STEP_S = 1 / 120;
    let sparks = [],
      drops = [],
      air = [],
      surf = [], // su yüzeyinin yüksekliği ve hızı; dalgayı gerçek fiyat vuruşları başlatır
      flow = [],
      left = 0,
      swell = 0,
      time = 0,
      W = 0,
      H = 0,
      level = 0, // su çizgisi (piksel)
      lift = 0, // birim getiri başına yükseklik; üstte ve altta aynıdır
      drag = null,
      settled = "";
    function sync() {
      const list = total(replay?.t).list.sort(
          (x, y) => Math.abs(y.w) - Math.abs(x.w),
        ),
        top = Math.abs(list[0]?.w || 1),
        scale = Math.min(1.25, Math.max(0.92, W / 560));
      const seen = new Set();
      list.forEach((x, i) => {
        seen.add(x.s);
        let b = balls.get(x.s);
        if (!b) {
          b = {
            x: W * (0.08 + 0.84 * ((i * 0.618034) % 1)),
            y: -30 - i * 14,
            fresh: true, // yukarıdan sahneye girer
            free: 2.2, // serbest düşüş: bu sürede su çizgisi zorlanmaz
            vx: 0,
            vy: 0,
            hit: 0,
            heat: 0,
          };
          balls.set(x.s, b);
        }
        b.home = 0.08 + 0.84 * ((i * 0.618034) % 1);
        b.r = (12 + 14 * Math.sqrt(Math.abs(x.w) / top)) * scale;
        b.w = x.w;
        if (x.gain && b.gain && x.gain > 0 !== b.gain > 0) b.free = 0.35;
        b.gain = x.gain;
        // Yükseklik = pozisyonun bugünkü getirisi (yön dahil); %6'da doyar
        const own = x.r === null ? 0 : Math.sign(x.w) * x.r;
        b.to = Math.tanh(own / 0.045);
      });
      for (const s of balls.keys()) if (!seen.has(s)) balls.delete(s);
      // Su çizgisi, en çok kazanan ve kaybedeni sığdıracak yere kayar
      const all = [...balls.values()],
        up = Math.max(0.25, ...all.map((b) => b.to)),
        low = Math.max(0.25, ...all.map((b) => -b.to)),
        edge = Math.max(12, ...all.map((b) => b.r)) + 8,
        k = (H - 2 * edge) / (up + low),
        z = Math.max(H * 0.3, Math.min(H * 0.7, edge + up * k)),
        ease = level && !calm() ? 0.03 : 1;
      lift += (k - lift) * ease;
      level += (z - level) * ease;
    }
    const swellAt = (x) =>
      swell *
      (Math.sin(x / 62 + time * 1.5) +
        0.4 * Math.sin(x / 27 - time * 2.1) +
        0.2 * Math.sin(x / 13 + time * 3.3));
    function water(x) {
      const i = Math.max(0, Math.min(surf.length - 1.001, x / GAP)),
        k = Math.floor(i),
        l = surf[k] || 0;
      return level + l + ((surf[k + 1] || 0) - l) * (i - k) + swellAt(x);
    }
    function poke(x, power, wide = 3) {
      const c = Math.round(x / GAP);
      for (let i = -wide * 2; i <= wide * 2; i++)
        if (flow[c + i] !== undefined)
          flow[c + i] += power * Math.exp((-i * i) / (wide * wide));
    }
    function splash(b, speed) {
      const power = Math.min(1, Math.abs(speed) / 620);
      poke(b.x, Math.sign(speed) * power * 2.6, Math.max(2, b.r / GAP / 1.6));
      const n = Math.round(4 + 16 * power);
      for (let i = 0; i < n && drops.length < 160; i++) {
        const side = i % 2 ? 1 : -1;
        drops.push({
          x: b.x + side * b.r * (0.4 + 0.6 * Math.random()),
          y: water(b.x) - 2,
          vx: side * (30 + 170 * Math.random() * power),
          vy: -(90 + 330 * power * (0.35 + 0.65 * Math.random())),
          r: 0.9 + 2 * Math.random(),
        });
      }
    }
    function pulse(s, gain) {
      const b = balls.get(s);
      if (!b || !gain || calm()) return;
      const usdMove = gain * base(),
        force = Math.min(1, Math.abs(usdMove) / 0.06),
        dir = gain > 0 ? -1 : 1;
      b.hit = 1;
      b.sign = Math.sign(gain);
      b.vy += dir * (40 + 170 * force);
      const near = Math.exp(-Math.abs(b.y - level) / 70);
      poke(b.x, dir * (0.25 + 1.5 * force) * near);
      if (b.y > level)
        for (let i = 0; i < 2 + 4 * force && air.length < 90; i++)
          air.push({
            x: b.x + (Math.random() - 0.5) * b.r * 1.5,
            y: b.y - b.r * 0.6,
            r: 1 + 2.4 * Math.random(),
            p: 7 * Math.random(),
          });
      if (Math.abs(usdMove) >= 0.005 && sparks.length < 14)
        sparks.push({
          x: b.x,
          y: b.y - b.r - 4,
          life: 1,
          text: (usdMove > 0 ? "+" : "−") + num(Math.abs(usdMove)),
          sign: b.sign,
        });
    }
    const burst = (s) => {
      const b = balls.get(s);
      if (!b) return;
      b.heat = 1;
      if (!calm()) poke(b.x, 4, 5);
    };
    function collide(list) {
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const p = list[i],
            q = list[j],
            dx = q.x - p.x || 0.01,
            dy = q.y - p.y,
            room = p.r + q.r + 2;
          if (Math.abs(dx) > room || Math.abs(dy) > room) continue;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d >= room) continue;
          const ux = dx / d,
            uy = dy / d,
            mp = p === drag?.b ? 0 : 1 / (p.r * p.r),
            mq = q === drag?.b ? 0 : 1 / (q.r * q.r),
            all = mp + mq || 1,
            fix = ((room - d) * 0.6) / all;
          p.x -= ux * fix * mp;
          p.y -= uy * fix * mp;
          q.x += ux * fix * mq;
          q.y += uy * fix * mq;
          // Kütleye göre gerçek çarpışma
          const hit = (q.vx - p.vx) * ux + (q.vy - p.vy) * uy;
          if (hit >= 0) continue;
          const push = (-(hit < -60 ? 1.45 : 1) * hit) / all;
          p.vx -= ux * push * mp;
          p.vy -= uy * push * mp;
          q.vx += ux * push * mq;
          q.vy += uy * push * mq;
        }
    }
    function step(dt) {
      const list = [...balls.values()],
        damp = Math.exp(-5.4 * dt),
        still = calm();
      time += dt;
      for (const b of list) {
        b.hit = Math.max(0, b.hit - dt * 2.4);
        b.heat = Math.max(0, b.heat - dt * 0.6);
        b.free = Math.max(0, b.free - dt);
        if (b.y > b.r + 2) b.fresh = false;
        if (b === drag?.b) continue;
        const near = Math.exp(-Math.abs(b.y - level) / 60),
          wave = still ? 0 : (water(b.x) - level) * near,
          to = level - b.to * lift + wave;
        b.vx = (b.vx + (b.home * W - b.x) * 5 * dt) * damp;
        b.vy = (b.vy + (to - b.y) * 24 * dt) * damp;
        const over = b.y < water(b.x);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (!still && over !== b.y < water(b.x) && Math.abs(b.vy) > 45)
          splash(b, b.vy);
        // Kazanan suyun üstünde, kaybeden altında kalır
        if (!b.free && b.gain) {
          const edge = level + (b.gain > 0 ? -5 : 5);
          if (b.gain > 0 ? b.y > edge : b.y < edge)
            b.y += (edge - b.y) * Math.min(1, dt * 22);
        }
      }
      collide(list);
      for (const b of list) {
        const x = Math.max(b.r + 2, Math.min(W - b.r - 2, b.x));
        if (x !== b.x) b.vx *= -0.4;
        b.x = x;
        const y = Math.max(
          b.fresh ? -1e4 : b.r + 2,
          Math.min(H - b.r - 2, b.y),
        );
        if (y !== b.y) b.vy *= -0.4;
        b.y = y;
      }
      if (still) return;
      for (let i = 0; i < flow.length; i++)
        flow[i] =
          (flow[i] +
            0.24 *
              ((surf[i - 1] ?? surf[i]) +
                (surf[i + 1] ?? surf[i]) -
                2 * surf[i]) -
            0.0016 * surf[i]) *
          0.991;
      for (let i = 0; i < flow.length; i++) surf[i] += flow[i];
      for (const p of drops) {
        p.vy += 980 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.vy > 0 && p.y > water(p.x)) {
          p.dead = true;
          poke(p.x, 0.1 * p.r, 1);
        }
      }
      for (const p of air) {
        p.y -= (34 + 16 * p.r) * dt;
        p.x += Math.sin(time * 6 + p.p) * 14 * dt;
        p.dead = p.y < water(p.x) + 1;
      }
      for (const s of sparks) {
        s.y -= 58 * dt * s.life;
        s.life -= dt * 1.05;
      }
      if (drops.some((p) => p.dead)) drops = drops.filter((p) => !p.dead);
      if (air.some((p) => p.dead)) air = air.filter((p) => !p.dead);
      sparks = sparks.filter((s) => s.life > 0);
    }
    function shore(c, off = 0) {
      c.beginPath();
      c.moveTo(-4, water(0) + off);
      for (let x = 0; x <= W + 4; x += 4) c.lineTo(x, water(x) + off);
    }
    function stamp3(c, b, col, x, y, flip = 1) {
      const pic = sphere(col, b.r),
        // Hız yönünde esneme, çarpınca basılma
        k = Math.max(
          -0.13,
          Math.min(0.13, (Math.abs(b.vy) - Math.abs(b.vx)) / 3200),
        ),
        pop = 1 + 0.12 * b.hit * b.hit,
        w = 2 * b.r * pop * (1 - k),
        h = 2 * b.r * pop * (1 + k) * flip;
      c.save();
      c.translate(x, y);
      if (flip < 0) c.scale(1, -1);
      c.drawImage(pic, -w / 2, -Math.abs(h) / 2, w, Math.abs(h));
      c.restore();
    }
    function draw(cv, t, dt) {
      const [c, w, h] = fit(cv);
      if (!w) return;
      if (w !== W || h !== H) {
        const kx = W ? w / W : 1;
        W = w;
        H = h;
        level = 0;
        surf = Array(Math.ceil(W / GAP) + 2).fill(0);
        flow = surf.map(() => 0);
        for (const b of balls.values()) b.x *= kx;
      }
      sync();
      const still = calm(),
        alive = replay || fresh();
      if (still) {
        // Hareketi azalt: yerleşim yalnız sonuçlar değişince ve tek seferde yenilenir
        const key = W + [...balls].map(([s, b]) => s + b.to.toFixed(2)).join();
        if (key !== settled) for (let i = 0; i < 700; i++) step(STEP_S);
        settled = key;
        swell = 0;
      } else {
        // Deniz, piyasa ne kadar hareketliyse o kadar dalgalıdır
        const rate = ticks.length / 60;
        swell +=
          ((alive ? 0.8 + Math.min(2.6, rate * 0.16) : 0) - swell) * 0.02;
        left = Math.min(0.06, left + dt);
        for (; left >= STEP_S; left -= STEP_S) step(STEP_S);
      }
      const dark = !pal.light,
        list = [...balls],
        colour = (b) =>
          b.gain === null || !alive ? pal.mut : b.gain >= 0 ? pal.up : pal.down;
      // Su: yüzeyde aydınlık, dipte koyu
      const deep = c.createLinearGradient(0, level - 6, 0, H);
      if (dark) {
        deep.addColorStop(0, mix(pal.second, "#0b1430", 0.55));
        deep.addColorStop(0.25, mix(pal.second, "#0b1430", 0.72));
        deep.addColorStop(1, mix(pal.second, "#070c1c", 0.93));
      } else {
        deep.addColorStop(0, mix(pal.second, "#ffffff", 0.72));
        deep.addColorStop(0.3, mix(pal.second, "#ffffff", 0.58));
        deep.addColorStop(1, mix(pal.second, "#ffffff", 0.22));
      }
      c.fillStyle = deep;
      shore(c);
      c.lineTo(W + 4, H);
      c.lineTo(-4, H);
      c.closePath();
      c.fill();
      // Üstteki topların sudaki yansıması
      c.save();
      c.clip();
      for (const [, b] of list) {
        const y = water(b.x),
          far = y - b.y;
        if (far < -b.r) continue;
        c.globalAlpha = Math.max(0, 0.32 - far / 260);
        if (c.globalAlpha > 0.02)
          stamp3(
            c,
            b,
            colour(b),
            b.x,
            y + Math.max(b.r * 0.4, far * 0.55),
            -0.62,
          );
      }
      c.restore();
      c.globalAlpha = 1;
      for (const p of air) {
        c.strokeStyle = dark
          ? "rgba(214,228,255,.75)"
          : "rgba(255,255,255,.95)";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, 7);
        c.stroke();
      }
      for (const [s, b] of list) {
        const col = colour(b);
        if (b.hit > 0 && !still) {
          const k = 1 - b.hit,
            out = 1 - (1 - k) ** 3;
          c.globalAlpha = b.hit;
          c.strokeStyle = b.sign > 0 ? pal.up : pal.down;
          c.lineWidth = 0.6 + 2.4 * b.hit;
          c.beginPath();
          c.arc(b.x, b.y, b.r + 2 + 20 * out, 0, 7);
          c.stroke();
        }
        if (b.heat > 0)
          for (const k of [1, 0.6]) {
            c.globalAlpha = b.heat;
            c.strokeStyle = pal.ink;
            c.lineWidth = 2.5 * b.heat + 0.5;
            c.beginPath();
            c.arc(b.x, b.y, b.r + 70 * k * (1 - b.heat ** 3), 0, 7);
            c.stroke();
          }
        c.globalAlpha = 1;
        stamp3(c, b, col, b.x, b.y);
        if (s === picked) {
          c.strokeStyle = pal.ink;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(b.x, b.y, b.r + 3, 0, 7);
          c.stroke();
        }
      }
      // Topların önündeki ince su tabakası ve ışık alan yüzey çizgisi
      c.globalAlpha = dark ? 0.1 : 0.08;
      c.fillStyle = dark ? mix(pal.second, "#0b1430", 0.35) : pal.second;
      shore(c);
      c.lineTo(W + 4, H);
      c.lineTo(-4, H);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
      c.lineWidth = 1.5;
      c.strokeStyle = dark ? mix(pal.second, "#ffffff", 0.45) : pal.second;
      shore(c);
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = "#fff";
      c.lineCap = "round";
      for (let x = 0; x < W; x += 6) {
        const tilt = water(x) - water(x + 6);
        if (tilt < 0.35) continue;
        c.globalAlpha = Math.min(0.9, tilt * 0.45);
        c.beginPath();
        c.moveTo(x, water(x) + 1);
        c.lineTo(x + 6, water(x + 6) + 1);
        c.stroke();
      }
      c.globalAlpha = 1;
      c.fillStyle = dark ? mix(pal.second, "#ffffff", 0.6) : pal.second;
      for (const p of drops) {
        const l = Math.min(7, Math.abs(p.vy) / 60);
        c.beginPath();
        c.ellipse(p.x, p.y, p.r, p.r + l * 0.4, Math.atan2(-p.vx, p.vy), 0, 7);
        c.fill();
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (const [s, b] of list) {
        c.fillStyle = pal.light ? "#fff" : "#0c0d0a";
        const size = Math.max(8, Math.min(b.r * 0.58, (b.r * 2.35) / s.length));
        c.font = "700 " + size + "px system-ui, sans-serif";
        const money = b.r > 19 && b.gain !== null;
        c.fillText(s, b.x, b.y - (money ? size * 0.42 : 0));
        if (money) {
          c.font =
            "600 " + Math.max(8, size * 0.8) + "px system-ui, sans-serif";
          const v = b.gain * base();
          c.fillText(
            (v < 0 ? "−" : "+") + num(Math.abs(v)),
            b.x,
            b.y + size * 0.62,
          );
        }
      }
      c.font = "700 14px system-ui, sans-serif";
      c.lineJoin = "round";
      c.lineWidth = 4;
      c.strokeStyle = pal.card;
      for (const s of sparks) {
        c.globalAlpha = Math.min(1, s.life * 2.4);
        c.strokeText(s.text, s.x, s.y);
        c.fillStyle = s.sign > 0 ? pal.up : pal.down;
        c.fillText(s.text, s.x, s.y);
      }
      c.globalAlpha = 1;
    }
    function at(x, y) {
      let best = null,
        near = 1e9;
      for (const [s, b] of balls) {
        const d = Math.hypot(b.x - x, b.y - y);
        if (d < b.r + 8 && d < near) {
          near = d;
          best = [s, b];
        }
      }
      return best;
    }
    function bind(cv) {
      const pos = (e) => {
        const r = cv.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      };
      cv.onpointerdown = (e) => {
        const [x, y] = pos(e),
          hit = at(x, y);
        if (!hit) return;
        drag = { b: hit[1], x, y, t: performance.now() };
        hit[1].free = 9;
        choose(hit[0]);
        if (e.pointerType === "mouse") cv.setPointerCapture(e.pointerId);
      };
      cv.onpointermove = (e) => {
        const [x, y] = pos(e);
        cv.style.cursor = at(x, y) ? "grab" : "";
        if (!drag) return;
        const now = performance.now(),
          dt = Math.max(8, now - drag.t) / 1000;
        drag.b.vx = Math.max(-1500, Math.min(1500, (x - drag.x) / dt));
        drag.b.vy = Math.max(-1500, Math.min(1500, (y - drag.y) / dt));
        drag.b.x = x;
        drag.b.y = y;
        Object.assign(drag, { x, y, t: now });
      };
      cv.onpointerup =
        cv.onpointercancel =
        cv.onpointerleave =
          () => {
            if (drag) drag.b.free = 2.2;
            drag = null;
          };
    }
    return {
      draw,
      pulse,
      burst,
      bind,
      balls,
      line: () => level,
      surface: () => surf,
    };
  })();

  function drawDay(cv) {
    const [c, w, h] = fit(cv),
      pts = curve();
    if (!w || pts.length < 2) return;
    const start = hist.start,
      end = Date.now(),
      ys = pts.map((p) => p[1]),
      hi = Math.max(0, ...ys),
      lo = Math.min(0, ...ys),
      pad = (hi - lo || 0.001) * 0.12,
      X = (t) => 2 + ((t - start) / (end - start)) * (w - 10),
      Y = (v) => 4 + ((hi + pad - v) / (hi - lo + 2 * pad)) * (h - 8),
      stop = replay?.t ?? end;
    c.strokeStyle = pal.edge;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, Y(0));
    c.lineTo(w, Y(0));
    c.stroke();
    const line = () => {
      c.beginPath();
      pts.forEach(([t, v], i) =>
        i ? c.lineTo(X(t), Y(v)) : c.moveTo(X(t), Y(v)),
      );
    };
    const part = (top, bottom, col, dim) => {
      if (bottom <= top) return;
      c.save();
      c.beginPath();
      c.rect(0, top, dim ? w : X(stop), bottom - top);
      c.clip();
      line();
      c.globalAlpha = dim ? 0.3 : 1;
      c.strokeStyle = col;
      c.lineWidth = 2.4;
      c.lineJoin = "round";
      c.stroke();
      if (!dim) {
        c.lineTo(X(pts.at(-1)[0]), Y(0));
        c.lineTo(X(start), Y(0));
        c.globalAlpha = 0.16;
        c.fillStyle = col;
        c.fill();
      }
      c.restore();
    };
    for (const dim of replay ? [true, false] : [false]) {
      part(0, Y(0), pal.up, dim);
      part(Y(0), h, pal.down, dim);
    }
    const v = total(replay?.t).kz;
    if (v !== null) {
      c.fillStyle = pal.ink;
      c.beginPath();
      c.arc(X(stop), Y(v), 5, 0, 7);
      c.fill();
    }
  }

  // ---------- Jarvis küresi ----------
  let mood = "idle",
    level = 0;
  let gaze = null;
  addEventListener(
    "pointermove",
    (e) => (gaze = { x: e.clientX, y: e.clientY, t: performance.now() }),
    { passive: true },
  );
  function drawOrb(cv, t) {
    const [c, w, h] = fit(cv);
    if (!w) return;
    const R = w * 0.32,
      still = calm(),
      voice = Math.abs(Math.sin(t * 9) * Math.sin(t * 3.7)),
      power =
        mood === "listen"
          ? 0.03 + level * 0.3
          : mood === "speak"
            ? 0.03 + 0.06 * voice
            : mood === "think"
              ? 0.05
              : 0.02,
      speed = mood === "idle" ? 1.1 : mood === "think" ? 5 : 3;
    const col = mood === "listen" ? pal.down : pal.second;
    const lift = still ? 0 : Math.sin(t * 1.7) * h * 0.018;
    c.translate(w / 2, h / 2 + lift);
    const glow = c.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 1.55);
    glow.addColorStop(0, mix(col, col, 0, mood === "idle" ? 0.34 : 0.6));
    glow.addColorStop(1, mix(col, col, 0, 0));
    c.fillStyle = glow;
    c.fillRect(-w / 2, -h / 2 - lift, w, h);
    c.beginPath();
    for (let i = 0; i <= 72; i++) {
      const q = (i / 72) * Math.PI * 2,
        n = still
          ? 0
          : Math.sin(q * 3 + t * speed) * 0.6 +
            Math.sin(q * 5 - t * speed * 1.3) * 0.4,
        r = R * (1 + n * power);
      c[i ? "lineTo" : "moveTo"](Math.cos(q) * r, Math.sin(q) * r);
    }
    c.closePath();
    const g = c.createRadialGradient(
      -R * 0.35,
      -R * 0.45,
      R * 0.05,
      0,
      0,
      R * 1.05,
    );
    g.addColorStop(0, mix(col, "#ffffff", 0.6));
    g.addColorStop(0.45, col);
    g.addColorStop(1, mix(col, "#050a1c", 0.55));
    c.fillStyle = g;
    c.fill();
    c.save();
    c.rotate(-0.5);
    const top = c.createLinearGradient(0, -R * 0.92, 0, -R * 0.56);
    top.addColorStop(0, "rgba(255,255,255,.9)");
    top.addColorStop(1, "rgba(255,255,255,.05)");
    c.fillStyle = top;
    c.beginPath();
    c.ellipse(0, -R * 0.73, R * 0.42, R * 0.15, 0, 0, 7);
    c.fill();
    c.restore();
    // Gözler parmağı ya da imleci izler
    let gx = 0,
      gy = 0;
    if (!still) {
      if (gaze && performance.now() - gaze.t < 4000) {
        const box = cv.getBoundingClientRect(),
          dx = gaze.x - box.left - w / 2,
          dy = gaze.y - box.top - h / 2,
          d = Math.hypot(dx, dy) || 1,
          k = Math.min(1, d / 120);
        gx = (dx / d) * k;
        gy = (dy / d) * k;
      } else if (mood === "think") {
        gx = Math.sin(t * 2.2);
        gy = -0.7;
      } else gx = [0, 0, 0.8, 0, -0.8][Math.floor(t / 1.7) % 5];
    }
    c.fillStyle = pal.light ? "#fff" : "#0c0d0a";
    for (const s of [-1, 1]) {
      const p = (t % 4.3) / 0.16,
        blink = !still && p < 1 ? Math.max(0.1, Math.abs(1 - 2 * p)) : 1;
      c.beginPath();
      c.ellipse(
        s * R * 0.33 + gx * R * 0.2,
        gy * R * 0.18 - R * 0.02,
        R * 0.12,
        R * 0.24 * blink,
        0,
        0,
        7,
      );
      c.fill();
    }
    if (mood === "speak") {
      c.beginPath();
      c.ellipse(
        gx * R * 0.2,
        R * 0.48,
        R * 0.2,
        R * (0.04 + 0.14 * voice),
        0,
        0,
        7,
      );
      c.fill();
    }
  }

  // ---------- sayfa ----------
  function scene() {
    return `<section class="scene" aria-label="Aşama 1 canlı sahne">
<div class="now"><div><span id="liveMode" class="mode"></span><b id="liveUsd" class="live">—</b><span id="livePct" class="livePct"></span></div>
<button id="play">${icon("M8 5v14l11-7z")}<span>Günü oynat</span></button></div>
<canvas id="sea" aria-label="Suyun üstündeki coinler bugün kazandırıyor, altındakiler kaybettiriyor"></canvas>
<p id="pickLine" aria-live="polite"></p>
<canvas id="dayLine" aria-label="Bugünkü kazanç çizgisi"></canvas>
<div class="between axis"><small>03:00</small><small>Yaklaşık, kesin sonuç gece</small><small id="axisEnd"></small></div></section>`;
  }
  function jarvisBar() {
    return `<button class="jbar" data-jarvis><canvas class="orbit-j" aria-hidden="true"></canvas><span><strong>Jarvis</strong><span id="jline"></span></span>${icon("M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5 11a7 7 0 0 0 14 0M12 18v3")}</button>`;
  }
  function race() {
    return card(
      "Günün yarışı",
      '<div id="race5"><p>Canlı fiyat bekleniyor.</p></div>',
      '<button data-tab="1">Tümü</button>',
    );
  }
  let shown = null,
    raceAt = 0,
    note = "",
    noteAt = 0,
    typed = 0,
    turn = 0;
  function mount() {
    palette();
    const cv = $("#sea");
    if (!cv) return;
    Sea.bind(cv);
    const line = $("#dayLine");
    const scrub = (e) => {
      if (e.type === "pointermove" && !e.buttons) return;
      if (hist?.start !== today()) return;
      const r = line.getBoundingClientRect(),
        f = Math.max(0, Math.min(1, (e.clientX - r.left - 2) / (r.width - 10)));
      replay = { t: hist.start + f * (Date.now() - hist.start), hold: true };
      refresh();
    };
    line.onpointerdown = line.onpointermove = scrub;
    raceAt = 0;
    refresh();
  }
  function choose(s) {
    picked = s;
    pickLine();
  }
  function pickLine() {
    const el = $("#pickLine");
    if (!el) return;
    if (!picked || !(picked in book())) {
      el.textContent =
        "Suyun üstündekiler kazandırıyor, altındakiler kaybettiriyor. Birine dokun ya da fırlat.";
      return;
    }
    const w = book()[picked],
      p = px.get(picked),
      r = replay ? histRet(picked, replay.t) : ret(picked);
    el.innerHTML =
      "<strong>" +
      esc(picked) +
      "</strong> " +
      (w > 0 ? "yükselişine" : "düşüşüne") +
      " oynuyoruz (" +
      pct(Math.abs(w)) +
      "). " +
      (r === null
        ? "Fiyat gelmedi."
        : "Coin bugün " +
          pct(r, true) +
          (p && !replay
            ? ", fiyatı " + num(p.last, p.last < 1 ? 5 : 2) + " $"
            : "") +
          '. Bize etkisi <b class="' +
          tone(w * r) +
          '">' +
          usd(w * r * base(), true) +
          "</b>");
  }
  // Yalnız değişen rakam döner (kilometre sayacı gibi)
  function roll(el, text, up) {
    const old = el.textContent;
    if (old === text) return;
    if (calm() || replay || old.length !== text.length) {
      el.textContent = text;
      return;
    }
    el.innerHTML = [...text].map((x) => "<span>" + x + "</span>").join("");
    [...el.children].forEach((x, i) => {
      if (text[i] === old[i]) return;
      x.animate(
        [
          { transform: "translateY(" + (up ? 65 : -65) + "%)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 300, easing: "cubic-bezier(.16,1,.3,1)" },
      );
    });
  }
  function refresh() {
    ticks = ticks.filter((t) => Date.now() - t < 60000);
    if (tab === 1) return liveRows();
    if (tab !== 0 || !$("#sea")) return;
    const { kz, missing } = total(replay?.t),
      usable = kz !== null && (replay || fresh()),
      el = $("#liveUsd"),
      m1 = $("#liveMode");
    if (usable) {
      const to = kz * base(),
        was = shown,
        flash = shown !== null && Math.abs(to - shown) >= 0.005 && !replay;
      if (flash && !calm()) {
        el.classList.remove("flash");
        void el.offsetWidth;
        el.classList.add("flash");
      }
      shown = to;
      roll(el, usd(to, true), flash && to > was);
      el.className = "live " + tone(to) + (flash && !calm() ? " flash" : "");
      $("#livePct").textContent = pct(kz, true);
    } else {
      shown = null;
      el.textContent = "—";
      el.className = "live";
      $("#livePct").textContent = "";
    }
    m1.className = "mode " + (replay ? "again" : streaming() ? "on" : "");
    const mode = replay
      ? "Tekrar, saat " + clock(replay.t)
      : !usable
        ? lastRest
          ? "Fiyat akışı durdu, yeniden deneniyor"
          : "Canlı fiyatlar yükleniyor"
        : !current()
          ? "Son bilinen pozisyonlarla, yeni karar bekleniyor"
          : (streaming() ? "Bugün canlı" : "Bugün, dakikada bir") +
            (missing ? ", " + missing + " coin fiyatsız" : "");
    m1.textContent = "Aşama 1 · " + mode;
    $("#play span").textContent = replay ? "Canlıya dön" : "Günü oynat";
    $("#play").disabled = !replay && hist?.start !== today();
    $("#axisEnd").textContent = "şimdi " + clock(Date.now());
    drawDay($("#dayLine"));
    pickLine();
    liveArms();
    if (Date.now() - raceAt > (replay ? 350 : 2500)) liveRace();
  }
  function liveArms() {
    if (replay) return;
    const foot = $("#armFoot");
    if (!fresh()) {
      if (foot?.dataset.live)
        foot.textContent = "Fiyat akışı durdu. Bunlar son görülen değerler.";
      return;
    }
    const v = KEYS.map(arm),
      top = Math.max(1e-9, ...v.map((x) => Math.abs(x || 0)));
    KEYS.forEach((k, i) => {
      const el = document.querySelector('[data-arm="' + k + '"]');
      if (!el || v[i] === null) return;
      el.querySelector("b").textContent = pct(v[i], true);
      el.querySelector("b").className = tone(v[i]);
      const bar = el.querySelector(".split i");
      bar.className = tone(v[i]);
      bar.style.cssText =
        "width:" +
        (50 * Math.abs(v[i])) / top +
        "%;" +
        (v[i] < 0 ? "right" : "left") +
        ":50%";
    });
    const { kz } = total();
    if (foot && kz !== null) foot.dataset.live = 1;
    if (foot && kz !== null)
      foot.innerHTML =
        'Bugün canlı ortalama: <b class="' +
        tone(kz) +
        '">' +
        pct(kz, true) +
        "</b>. Küçük yazı dünkü sonuç.";
  }
  function liveRace() {
    const box = $("#race5");
    if (!box) return;
    raceAt = Date.now();
    const list = total(replay?.t)
      .list.filter((x) => x.gain !== null)
      .sort((x, y) => y.gain - x.gain);
    if (!list.length || !(replay || fresh())) return;
    const pick = [
        ...list.filter((x) => x.gain > 0).slice(0, 3),
        ...list.filter((x) => x.gain < 0).slice(-3),
      ],
      top = Math.max(...pick.map((x) => Math.abs(x.gain)), 1e-9),
      old = new Map(
        [...box.querySelectorAll("[data-coin]")].map((e) => [
          e.dataset.coin,
          e.getBoundingClientRect().top,
        ]),
      ),
      bars = new Map(
        [...box.querySelectorAll("[data-coin]")].map((e) => [
          e.dataset.coin,
          e.querySelector(".split i").style.width,
        ]),
      );
    box.innerHTML = pick
      .map(
        (x) =>
          '<button class="line" data-coin="' +
          esc(x.s) +
          '"><span>' +
          esc(x.s) +
          "<small>" +
          (x.w > 0 ? "Yükseliş" : "Düşüş") +
          "</small></span>" +
          split(x.gain, top) +
          '<b class="' +
          tone(x.gain) +
          '">' +
          usd(x.gain * base(), true) +
          "</b></button>",
      )
      .join("");
    if (calm()) return;
    for (const e of box.children) {
      const line = e.querySelector(".split i");
      line.animate(
        [
          { width: bars.get(e.dataset.coin) || "0%" },
          { width: line.style.width },
        ],
        { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" },
      );
      const was = old.get(e.dataset.coin),
        now = e.getBoundingClientRect().top;
      if (was === undefined && old.size)
        e.animate([{ opacity: 0 }, { opacity: 1 }], 350);
      else if (was !== undefined && Math.abs(was - now) > 1)
        e.animate(
          [
            { transform: "translateY(" + (was - now) + "px)" },
            { transform: "none" },
          ],
          { duration: 480, easing: "cubic-bezier(.16,1,.3,1)" },
        );
    }
  }
  function liveRows() {
    for (const e of document.querySelectorAll("[data-live]")) {
      const s = e.dataset.live,
        r = ret(s),
        g = r === null || !fresh() ? null : r * book()[s] * base();
      e.textContent = g === null ? "" : "bugün " + usd(g, true);
      e.className = tone(g);
    }
  }

  // ---------- Jarvis'in canlı cümlesi (yalnız ölçülen verilerden) ----------
  function facts() {
    const { kz, list } = total(),
      out = {},
      live = kz !== null && fresh(),
      s = list.filter((x) => x.gain !== null).sort((x, y) => y.gain - x.gain),
      say = (x) =>
        x.s +
        " " +
        (x.w > 0 ? "yükseliş" : "düşüş") +
        " pozisyonu " +
        usd(x.gain * base(), true);
    if (live) {
      out.kz =
        "Aşama 1 bugün " +
        usd(Math.abs(kz * base())) +
        (kz >= 0 ? " kârda" : " zararda") +
        ", yani " +
        pct(kz, true) +
        ".";
      const win = s.filter((x) => x.gain > 0),
        lose = s.filter((x) => x.gain < 0);
      if (win[0]) out.best = "En çok kazandıran " + say(win[0]) + ".";
      if (lose.length) out.worst = "En çok zorlayan " + say(lose.at(-1)) + ".";
      out.count =
        s.length +
        " coinin " +
        win.length +
        " tanesi kazandırıyor, " +
        lose.length +
        " tanesi kaybettiriyor.";
    }
    const val = a.at(-1)?.[1];
    if (ok(val))
      out.stage =
        "Aşama 1 " +
        days.length +
        ". günde; başlangıçtan beri sonucu " +
        pct(val, true) +
        ", kapanış değeri " +
        usd(base()) +
        ".";
    if (m)
      out.miks =
        "Miks 1× " +
        (m.gates?.gun ?? "—") +
        ". deneme gününde, gece bakiyesi " +
        usd(m.bakiye) +
        ".";
    const left = day - (Date.now() % day),
      hour = Math.floor(left / 3600000);
    out.next =
      "Sonraki karar " +
      (hour ? hour + " saat " : "") +
      Math.floor((left % 3600000) / 60000) +
      " dakika sonra, 03:00'te.";
    return out;
  }
  function say(text) {
    note = text;
    noteAt = performance.now();
    typed = 0;
  }
  function speakLine(t) {
    const el = $("#jline");
    if (!el || !data) return;
    if (!note || performance.now() - noteAt > 9000) {
      const f = facts(),
        list = ["kz", "best", "count", "worst", "miks", "next"]
          .map((k) => f[k])
          .filter(Boolean);
      say(list[turn++ % list.length]);
    }
    const n = calm()
      ? note.length
      : Math.floor((performance.now() - noteAt) / 22);
    if (n !== typed || el.textContent === "") {
      typed = n;
      el.textContent = note.slice(0, n);
    }
  }

  // ---------- Jarvis sohbeti ----------
  let talk = [],
    recorder = null,
    voiceTurn = 0,
    audioUrl = null;
  const player = new Audio(),
    SILENT =
      "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
  const setMood = (x) => {
    mood = x;
    const el = $("#jstate");
    if (el)
      el.textContent = {
        idle: "Hazır",
        listen: "Dinliyor",
        think: "Düşünüyor",
        speak: "Konuşuyor",
      }[x];
    $("#jmic")?.classList.toggle("on", x === "listen");
  };
  for (const e of ["pause", "ended", "error"])
    player.addEventListener(e, () => mood === "speak" && setMood("idle"));
  const wishes = () => {
    const x = read("jarvisTalimat", []);
    return Array.isArray(x) ? x : [];
  };
  function context() {
    const f = Object.values(facts()),
      g = days.at(-1),
      w = book(),
      live = fresh();
    if (g)
      f.push(
        "Dünkü kapanış (" +
          g.tarih +
          "): portföy " +
          pct(g.portfoy_kz, true) +
          "; kollar " +
          KEYS.map((k) => names[k] + " " + pct(g.kol_kz?.[k], true)).join(
            ", ",
          ) +
          ". Hasar kilidi: " +
          (g.kilit?.hasar?.join(", ") || "yok") +
          ". Stabil kilit: " +
          (g.kilit?.stabil ? "devrede" : "kapalı") +
          ".",
      );
    if (live)
      f.push(
        "Bugün canlı kollar: " +
          KEYS.map((k) => names[k] + " " + pct(arm(k), true)).join(", ") +
          ".",
      );
    if (m)
      f.push(
        "Miks 1×: Aşama 1'den ayrı, yanında çalışan ikinci sanal portföy; 4 kol yüzde 25, 42 gün deneme, gerçek para değerlendirmesi için 180 gün. Net " +
          pct(m.net_getiri, true) +
          ", havuz sigortası " +
          m.sigorta +
          ", kayma uyarısı " +
          m.uyari +
          ", hata sayısı " +
          m.hata_sayisi +
          " (gece ölçümü).",
      );
    f.push(
      "Kaydedici (gece ölçümü): " +
        (data?.kaydedici?.durum ?? "bilinmiyor") +
        ". Gün içi arızalar yalnız Telegram'a gelir, panel bilmez.",
    );
    f.push(
      "Aşama 1 güncel pozisyonlar (artı yükseliş, eksi düşüş; ağırlık / coinin bugünkü değişimi / bize etkisi): " +
        Object.entries(w)
          .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
          .map(([s, x]) => {
            const r = live ? ret(s) : null;
            return (
              s +
              " " +
              pct(x, true) +
              (r === null
                ? ""
                : " / " + pct(r, true) + " / " + usd(x * r * base(), true))
            );
          })
          .join("; "),
    );
    return f.join("\n");
  }
  function local(q) {
    const f = facts(),
      t = q.toLocaleLowerCase("tr-TR"),
      s = Object.keys(book()).find((x) =>
        new RegExp("(^|[^a-z])" + x.toLowerCase() + "([^a-z]|$)").test(t),
      );
    if (s) {
      const w = book()[s],
        r = ret(s);
      return (
        s +
        (w > 0 ? " yükselişine" : " düşüşüne") +
        " oynuyoruz, ağırlığı " +
        pct(Math.abs(w)) +
        (r !== null && fresh()
          ? ". Bugün " +
            pct(r, true) +
            ", bize etkisi " +
            usd(w * r * base(), true) +
            "."
          : ". Canlı fiyatı şu an yok.")
      );
    }
    if (/miks/.test(t)) return f.miks || "Miks verisi henüz yok.";
    if (/kazandır|kaybet|lider|en çok/.test(t) && f.count)
      return [f.best, f.worst].filter(Boolean).join(" ");
    if (/karar|saat|zaman/.test(t)) return f.next;
    if (/sorun|sunucu|sağlık/.test(t)) {
      const x = issues();
      return x.length
        ? x.join(" ")
        : "Gece kaydında sorun görünmüyor. Gün içi alarmlar Telegram'a gelir.";
    }
    return [f.kz || "Canlı fiyatlar henüz gelmedi.", f.stage]
      .filter(Boolean)
      .join(" ");
  }
  function bubble(who, text) {
    const log = $("#jlog"),
      p = document.createElement("p");
    p.className = who;
    p.textContent = text;
    log.append(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }
  const post = async (path, body, type, ms) => {
    const c = new AbortController(),
      id = setTimeout(() => c.abort(), ms);
    try {
      const r = await fetch(BOT + path, {
        method: "POST",
        headers: { "Content-Type": type },
        body,
        signal: c.signal,
      });
      return r.ok ? r : null;
    } catch {
      return null;
    } finally {
      clearTimeout(id);
    }
  };
  function act(e) {
    if (e === "tema_koyu" || e === "tema_acik") theme(e === "tema_acik");
    else if (e === "canlandir") playDay();
    else if (/^kol_|^grafik/.test(e || "") && tab === 0)
      $(e.startsWith("kol") ? "[data-arm]" : ".chart")?.scrollIntoView({
        behavior: calm() ? "auto" : "smooth",
        block: "center",
      });
  }
  async function ask(q, audio) {
    if (mood === "think") return;
    if (!audio && !q.trim()) return;
    const mine = bubble("me", audio ? "Ses kaydı" : q);
    setMood("think");
    const reply = bubble("ai", "Düşünüyorum");
    const slow = setTimeout(
      () =>
        (reply.textContent =
          "Sunucu uyanıyor, ilk cevap bir dakikayı bulabilir."),
      6000,
    );
    const r = await post(
      "sor",
      JSON.stringify({
        soru: q || "",
        baglam: context(),
        gecmis: talk.slice(-8),
        talimatlar: wishes(),
        ...(audio || {}),
      }),
      "text/plain",
      60000,
    );
    const d = await r?.json().catch(() => null);
    clearTimeout(slow);
    if (d?.duyulan) mine.textContent = d.duyulan;
    if (d?.talimat_ekle)
      save("jarvisTalimat", [...wishes(), d.talimat_ekle].slice(-10));
    const text =
      d?.cevap ||
      (audio
        ? "Sesini anlayamadım ya da bağlantı kurulamadı. Yazarak da sorabilirsin."
        : local(q) + " (Jarvis'e ulaşılamadı, bu cevap paneldeki veriden.)");
    reply.textContent = text;
    $("#jlog").scrollTop = $("#jlog").scrollHeight;
    talk.push(
      { rol: "user", metin: d?.duyulan || q || "(sesli soru)" },
      { rol: "model", metin: text },
    );
    talk = talk.slice(-8);
    setMood("idle");
    act(d?.eylem);
    if (read("jarvis-ses", true)) speak(text);
  }
  async function speak(text) {
    const id = ++voiceTurn;
    hush(false);
    const r = await post("ses", text, "text/plain", 20000);
    if (id !== voiceTurn) return;
    try {
      if (!r) throw 0;
      const blob = await r.blob();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      player.src = audioUrl = URL.createObjectURL(blob);
      setMood("speak");
      await player.play();
    } catch {
      setMood("idle");
      if (!window.speechSynthesis) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "tr-TR";
      u.onstart = () => setMood("speak");
      u.onend = u.onerror = () => setMood("idle");
      speechSynthesis.speak(u);
    }
  }
  function hush(next = true) {
    if (next) voiceTurn++;
    try {
      player.pause();
      window.speechSynthesis?.cancel();
    } catch {}
  }
  async function listen() {
    if (recorder) return recorder.stop();
    hush();
    let media;
    try {
      media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      return bubble(
        "ai",
        "Mikrofona ulaşamadım. İzin verebilir ya da yazarak sorabilirsin.",
      );
    }
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(
      (x) => window.MediaRecorder?.isTypeSupported?.(x),
    );
    const end = () => media.getTracks().forEach((x) => x.stop());
    let ctx, timer;
    const parts = [];
    try {
      recorder = new MediaRecorder(
        media,
        type ? { mimeType: type } : undefined,
      );
    } catch {
      end();
      recorder = null;
      return bubble(
        "ai",
        "Bu tarayıcı ses kaydını desteklemiyor. Yazarak sorabilirsin.",
      );
    }
    const rec = recorder;
    rec.ondataavailable = (e) => e.data?.size && parts.push(e.data);
    rec.onstop = async () => {
      clearInterval(timer);
      ctx?.close().catch(() => {});
      end();
      recorder = null;
      level = 0;
      setMood("idle");
      const blob = new Blob(parts, {
        type: (rec.mimeType || "audio/webm").split(";")[0],
      });
      if (blob.size < 1200)
        return bubble("ai", "Sesini duyamadım. Mikrofona basıp tekrar dene.");
      const url = await new Promise((done) => {
        const f = new FileReader();
        f.onload = () => done(f.result);
        f.readAsDataURL(blob);
      });
      ask("", { ses: url.split(",")[1], tur: blob.type });
    };
    rec.start(200);
    setMood("listen");
    const t0 = Date.now();
    let spoke = false,
      last = t0,
      buf,
      an;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume();
      an = ctx.createAnalyser();
      an.fftSize = 1024;
      ctx.createMediaStreamSource(media).connect(an);
      buf = new Uint8Array(an.fftSize);
    } catch {}
    timer = setInterval(() => {
      let peak = 0;
      if (an) {
        an.getByteTimeDomainData(buf);
        for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      }
      level = Math.min(1, peak / 64);
      if (peak > 14) {
        spoke = true;
        last = Date.now();
      }
      const quiet = Date.now() - last,
        run = Date.now() - t0;
      if (
        (spoke && quiet > 1000) ||
        (an && !spoke && run > 8000) ||
        run > 20000
      )
        rec.state === "recording" && rec.stop();
    }, 100);
  }
  function sheet() {
    const el = document.createElement("section");
    el.id = "jarvis";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Jarvis");
    el.innerHTML = `<div class="between"><div class="flex"><canvas class="orbit-j" aria-hidden="true"></canvas><div><h2>Jarvis</h2><small id="jstate">Hazır</small></div></div><div class="flex jtools"><button id="jvoice"></button><button id="jclose" aria-label="Kapat">${icon("M6 6l12 12M18 6L6 18")}</button></div></div>
<div id="jlog" aria-live="polite"></div><div class="chips">${["Bugün ne durumdayız?", "En çok kim kazandırdı?", "Miks nasıl?", "Bir sorun var mı?"].map((x) => "<button>" + x + "</button>").join("")}</div>
<form><input id="jtext" autocomplete="off" maxlength="400" placeholder="Bir şey sor" aria-label="Jarvis'e soru"><button type="submit" aria-label="Gönder">${icon("M5 12h14M13 6l6 6-6 6")}</button><button type="button" id="jmic" aria-label="Mikrofonla sor">${icon("M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5 11a7 7 0 0 0 14 0M12 18v3")}</button></form>
<small>Yalnız okur ve anlatır. Emir veremez, kural değiştiremez.</small>`;
    document.body.append(el);
    const voice = () =>
      ($("#jvoice").textContent = read("jarvis-ses", true)
        ? "Ses açık"
        : "Ses kapalı");
    voice();
    const unlock = () => {
      if (player.src) return;
      player.src = SILENT;
      player.play().catch(() => {});
    };
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      unlock();
      if (b.id === "jclose") close();
      else if (b.id === "jmic") listen();
      else if (b.id === "jvoice") {
        save("jarvis-ses", !read("jarvis-ses", true));
        hush();
        voice();
      } else if (b.closest(".chips")) ask(b.textContent);
    });
    el.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      unlock();
      const q = $("#jtext").value;
      if (mood === "think" || !q.trim()) return;
      $("#jtext").value = "";
      ask(q);
    });
  }
  function open() {
    palette();
    $("#jarvis").hidden = false;
    if (!$("#jlog").children.length)
      bubble(
        "ai",
        "Merhaba! " +
          (facts().kz || "Canlı fiyatları bekliyorum.") +
          " Ne merak ediyorsun?",
      );
    if (matchMedia("(min-width: 741px)").matches) $("#jtext").focus();
  }
  function close() {
    if (recorder) recorder.stop();
    hush();
    setMood("idle");
    $("#jarvis").hidden = true;
  }

  // ---------- döngü ----------
  function playDay() {
    if (replay) replay = null;
    else if (hist?.start === today()) {
      replay = { t: hist.start };
      $("#sea")?.scrollIntoView({
        behavior: calm() ? "auto" : "smooth",
        block: "center",
      });
    }
    refresh();
  }
  let prev = 0,
    painted = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || now - prev < (calm() ? 1000 : 14)) return;
    const dt = (now - prev) / 1000;
    prev = now;
    if (!pal.up) palette();
    const t = now / 1000,
      cv = $("#sea");
    if (cv && tab === 0) {
      if (replay && !replay.hold) {
        replay.t += (Math.min(dt, 0.2) * (Date.now() - hist.start)) / 16;
        if (replay.t >= Date.now()) replay = null;
      }
      const box = cv.getBoundingClientRect();
      if (box.bottom > 0 && box.top < innerHeight) Sea.draw(cv, t, dt);
      if (replay && now - painted > 45) {
        painted = now;
        refresh();
      }
      speakLine(t);
    }
    for (const x of document.querySelectorAll(".orbit-j")) drawOrb(x, t);
  }
  function start() {
    sheet();
    const b = document.createElement("button");
    b.dataset.jarvis = "";
    b.className = "jtop";
    b.setAttribute("aria-label", "Jarvis'i aç");
    b.innerHTML = '<canvas class="orbit-j" aria-hidden="true"></canvas>';
    $(".tools").prepend(b);
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-jarvis]")) open();
      else if (e.target.closest("#play")) playDay();
      const c = e.target.closest("[data-coin]");
      if (c) {
        choose(c.dataset.coin);
        $("#sea")?.scrollIntoView({
          behavior: calm() ? "auto" : "smooth",
          block: "center",
        });
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("#jarvis").hidden) close();
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) prices();
    });
    setInterval(prices, 60000);
    setInterval(refresh, 1000);
    setTimeout(liquidations, 4000);
    requestAnimationFrame(frame);
  }
  return {
    scene,
    jarvisBar,
    race,
    mount,
    start,
    book,
    total,
    ret,
    prices,
    palette,
    refresh,
    facts,
    context,
    local,
    playDay,
    tick,
    curve,
    sea: Sea,
    get replay() {
      return replay;
    },
  };
})();
