"use strict";
let bubbleMode = false,
  orbitTimer,
  socketDesk,
  prices = new Map(),
  lastSymbols = "",
  nextAttempt = 0;
const positionsNow = () =>
  Object.entries(days.at(-1)?.poz || {})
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
  const w = days.at(-1)?.poz?.[s];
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
function streamDesk() {
  if (tab !== 0 || !data || document.hidden || offline) {
    socketDesk?.close();
    socketDesk = null;
    return;
  }
  const symbols = [
    ...new Set(["BTC", ...positionsNow().map(([s]) => s)]),
  ].slice(0, 50);
  const key = symbols.join(",");
  if (socketDesk?.readyState < 2 && lastSymbols === key) return;
  if (Date.now() < nextAttempt) return;
  nextAttempt = Date.now() + 60000;
  socketDesk?.close();
  lastSymbols = key;
  try {
    const ws = (socketDesk = new WebSocket(
      "wss://stream.binance.com:443/stream?streams=" +
        symbols.map((s) => s.toLowerCase() + "usdt@miniTicker").join("/"),
    ));
    ws.onmessage = (e) => {
      try {
        const d = JSON.parse(e.data).data,
          s = d.s.slice(0, -4);
        if (
          ws === socketDesk &&
          symbols.includes(s) &&
          d.s === s + "USDT" &&
          ok(d.E) &&
          d.E > 0 &&
          d.E <= Date.now() + 60000 &&
          ok(+d.c) &&
          +d.c > 0
        )
          prices.set(s, { v: +d.c, t: d.E });
      } catch {}
    };
  } catch {}
}
setInterval(() => {
  streamDesk();
  feedStatus();
}, 1000);
document.addEventListener("visibilitychange", streamDesk);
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
