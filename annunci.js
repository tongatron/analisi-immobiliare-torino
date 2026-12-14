// Catalogo automatico di Aurora.
const STATES = ["da ristrutturare", "buono", "ristrutturato", "nuovo"],
  TONES = { above: "#d1495b", near: "#8a98a3", below: "#257de0" };
let ads = [],
  adSel = null;

// La beta usa il perimetro di Aurora definito dalle zone statistiche dell’atlante.
const inAurora = (a) =>
  a.macro != null && DATA.rows[a.macro]?.name === "Aurora";

/* Zone e indirizzi. Coordinate in metri dal centro dell'atlante. */
function inRing(x, y, r) {
  let odd = false;
  for (let i = 0; i + 3 < r.length; i += 2) {
    const a = r[i],
      b = r[i + 1],
      c = r[i + 2],
      d = r[i + 3];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd;
  }
  return odd;
}
const zoneAt = (x, y) =>
  ZONE.find((z) => z.r.filter((r) => inRing(x, y, r)).length % 2);
let addressBook = null;
function loadAddresses() {
  addressBook ||= new Promise((done, fail) => {
    const script = document.createElement("script");
    script.src = "civici.js";
    script.onload = () =>
      done(
        Object.entries(CIVICI).map(([name, list]) => ({
          name,
          words: words(name),
          list,
        })),
      );
    script.onerror = () => {
      addressBook = null;
      fail(new Error("Elenco dei civici non disponibile."));
    };
    document.head.append(script);
  });
  return addressBook;
}
const KINDS = {
    CSO: "CORSO",
    "C.SO": "CORSO",
    "V.": "VIA",
    "V.LE": "VIALE",
    VLE: "VIALE",
    "P.ZA": "PIAZZA",
    "P.ZZA": "PIAZZA",
    PZA: "PIAZZA",
    PZZA: "PIAZZA",
    "L.GO": "LARGO",
    "STR.": "STRADA",
  },
  NUMBERS = {
    III: "TRE",
    IV: "QUATTRO",
    XI: "UNDICI",
    XX: "VENTI",
    XXV: "VENTICINQUE",
    3: "TRE",
    4: "QUATTRO",
    11: "UNDICI",
    20: "VENTI",
    25: "VENTICINQUE",
  };
function words(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .split(/\s+/)
    .map((w) => KINDS[w] || w)
    .join(" ")
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)
    .map((w) => (/^SAN(T|TA|TO|TI)?$/.test(w) ? "S" : NUMBERS[w] || w));
}
async function locate(address) {
  const m = address
    .trim()
    .match(/^(.+?)[\s,]+(\d+)\s*(bis|ter)?(?:\s*\/?\s*[a-z])?\s*$/i);
  if (!m)
    return { error: "Scrivi via e numero civico, per esempio Via Po 10." };
  const book = await loadAddresses(),
    wanted = words(m[1]);
  let found = book.filter((s) => wanted.every((w) => s.words.includes(w)));
  const exact = found.filter((s) => s.words.length === wanted.length);
  if (exact.length === 1) found = exact;
  if (found.length !== 1) {
    const last = wanted.at(-1) || "",
      hints = found.length
        ? found
        : book.filter((s) =>
            s.words.some(
              (w) => last.length > 3 && w.startsWith(last.slice(0, 4)),
            ),
          );
    return {
      error:
        (found.length ? "Più vie corrispondono" : "Via non trovata") +
        (hints.length
          ? ". Prova: " +
            hints
              .slice(0, 5)
              .map((s) => s.name)
              .join(", ") +
            "."
          : "."),
    };
  }
  const numbers = found[0].list.split(";").map((p) => p.split(",")),
    suffix = m[3] ? m[3][0].toLowerCase() : "",
    target = +m[2],
    key = target + { b: "b", t: "t", "": "" }[suffix];
  let hit = numbers.find((n) => n[0] === key);
  const approx = !hit;
  // Se il civico manca si usa il più vicino sullo stesso lato della via.
  hit ||= numbers
    .map((n) => [n, Math.abs(parseInt(n[0]) - target)])
    .sort((a, b) => a[1] + (a[1] % 2) * 3 - (b[1] + (b[1] % 2) * 3))[0][0];
  if (Math.abs(parseInt(hit[0]) - target) > 20)
    return {
      error: "Il civico " + target + " non risulta in " + found[0].name + ".",
    };
  const x = +hit[1],
    y = +hit[2],
    z = zoneAt(x, y);
  return { x, y, approx, zone: z ? z.n : "", macro: z ? z.m : null };
}

// Senza civico: punto centrale della via, solo se sta quasi tutta in una macrozona.
async function locateStreet(address) {
  const book = await loadAddresses(),
    wanted = words(
      address.replace(/[\s,]+(\d+|s\.?n\.?c\.?)\s*(bis|ter)?$/i, ""),
    ),
    found = book.filter(
      (s) =>
        s.words.length === wanted.length &&
        wanted.every((w) => s.words.includes(w)),
    );
  if (found.length !== 1) return { macro: null };
  const points = found[0].list.split(";").map((p) => {
      const [, x, y] = p.split(",");
      return { x: +x, y: +y, z: zoneAt(+x, +y) };
    }),
    votes = new Map();
  for (const p of points)
    if (p.z) votes.set(p.z.m, (votes.get(p.z.m) || 0) + 1);
  const [macro, n] = [...votes].sort((a, b) => b[1] - a[1])[0] || [];
  if (!(n >= points.length * 0.9)) return { macro: null };
  const inside = points.filter((p) => p.z?.m === macro),
    mx = median(inside.map((p) => p.x)),
    my = median(inside.map((p) => p.y)),
    mid = inside.sort(
      (a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my),
    )[0];
  return { x: mid.x, y: mid.y, approx: true, zone: mid.z.n, macro };
}

/* Lettura e controllo dei valori. */
function number(text) {
  let s = String(text ?? "").replace(/[^\d.,-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return s === "" ? NaN : +s;
}
function clean(raw) {
  const text = (k) => String(raw[k] ?? "").trim(),
    low = (k) => text(k).toLowerCase(),
    floor = low("piano"),
    lift = low("ascensore"),
    ad = {
      tipo: low("tipo").startsWith("a") ? "affitto" : "vendita",
      indirizzo: text("indirizzo"),
      mq: number(raw.mq),
      prezzo: number(raw.prezzo),
      piano: /terra|rialzato|^t$/.test(floor)
        ? 0
        : floor === "" || Number.isNaN(parseInt(floor))
          ? null
          : parseInt(floor),
      ascensore: /^s|^1$|^true/.test(lift)
        ? "sì"
        : /^n|^0$|^false/.test(lift)
          ? "no"
          : "",
      stato: STATES.includes(low("stato")) ? low("stato") : "",
      data: /^\d{4}-\d{2}-\d{2}$/.test(text("data")) ? text("data") : "",
      link: /^https?:\/\//i.test(text("link")) ? text("link") : "",
      note: text("note"),
    };
  if (!ad.indirizzo) return { error: "manca l’indirizzo" };
  if (!(ad.mq >= 10 && ad.mq <= 2000))
    return { error: "superficie fuori da 10–2.000 m²" };
  if (!(ad.prezzo > 0)) return { error: "prezzo non valido" };
  return { ad };
}
const same = (a, b) =>
  a.tipo === b.tipo &&
  a.mq === b.mq &&
  a.prezzo === b.prezzo &&
  words(a.indirizzo).join() === words(b.indirizzo).join();
/* Selezione e confronto con la media della macrozona. */
const kind = () => ["vendita", "affitto", ""][mode],
  perSqm = (a) => a.prezzo / a.mq,
  average = (a) =>
    a.macro == null
      ? null
      : rows[a.macro][a.tipo === "affitto" ? "rent" : "sale"],
  gap = (a) => (average(a) ? 100 * (perSqm(a) / average(a) - 1) : null),
  tone = (a) => {
    const g = gap(a);
    return g == null || Math.abs(g) <= 10 ? "near" : g > 0 ? "above" : "below";
  },
  shown = () => ads.filter((a) => inAurora(a) && a.tipo === kind()),
  gapText = (a) => {
    const g = gap(a);
    return g == null
      ? "senza confronto"
      : (g > 0 ? "+" : g < 0 ? "−" : "") +
          fmt(Math.abs(g)) +
          "% sulla media della macrozona";
  },
  euro = (v) => fmt(v, mode === 1 ? 2 : 0) + " €",
  median = (list) => {
    const s = [...list].sort((a, b) => a - b),
      k = s.length >> 1;
    return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
  };
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function describe(a) {
  return [
    a.mq + " m²",
    a.piano == null ? "" : a.piano ? a.piano + "° piano" : "piano terra",
    a.ascensore === "sì"
      ? "ascensore"
      : a.ascensore === "no"
        ? "senza ascensore"
        : "",
    a.stato,
  ]
    .filter(Boolean)
    .join(" · ");
}
function pick(id) {
  adSel = id;
  streets.focus(id);
  renderAds();
  draw();
  document
    .querySelector('#adList [data-id="' + id + '"]')
    ?.scrollIntoView({ block: "nearest" });
}

/* Grafico: superficie in orizzontale, prezzo al m² in verticale. */
function ticks(min, max) {
  const raw = (max - min) / 4 || 1,
    p = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw),
    out = [];
  for (let v = Math.floor(min / step) * step; v < max + step; v += step)
    out.push(v);
  return out;
}
function renderPlot(list) {
  const box = $("adPlot");
  box.replaceChildren();
  $("plotTip").hidden = true;
  if (!list.length) return;
  const NS = "http://www.w3.org/2000/svg",
    W0 = Math.max(280, box.clientWidth || 340),
    H0 = 230,
    L = 50,
    R = 12,
    T = 12,
    B = 36,
    svg = document.createElementNS(NS, "svg"),
    add = (tag, attrs, text) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      if (text != null) n.textContent = text;
      svg.append(n);
      return n;
    },
    macros = new Set(list.map((a) => a.macro)),
    ref = macros.size === 1 ? average(list[0]) : null,
    ys = list.map(perSqm).concat(ref || []),
    xs = list.map((a) => a.mq),
    tx = ticks(Math.min(...xs) * 0.9, Math.max(...xs) * 1.05),
    ty = ticks(Math.min(...ys) * 0.93, Math.max(...ys) * 1.04),
    X = (v) => L + ((v - tx[0]) / (tx.at(-1) - tx[0])) * (W0 - L - R),
    Y = (v) => H0 - B - ((v - ty[0]) / (ty.at(-1) - ty[0])) * (H0 - T - B);
  svg.setAttribute("viewBox", "0 0 " + W0 + " " + H0);
  svg.setAttribute("role", "group");
  svg.setAttribute(
    "aria-label",
    "Prezzo al metro quadro e superficie di " +
      list.length +
      " annunci. I valori sono nell’elenco.",
  );
  for (const v of ty) {
    add("line", { x1: L, x2: W0 - R, y1: Y(v), y2: Y(v), class: "grid" });
    add(
      "text",
      { x: L - 7, y: Y(v) + 4, "text-anchor": "end" },
      fmt(v, v % 1 ? 1 : 0),
    );
  }
  for (const v of tx)
    add(
      "text",
      { x: X(v), y: H0 - B + 17, "text-anchor": "middle" },
      fmt(v, v % 1 ? 1 : 0),
    );
  add("text", { x: W0 - R, y: H0 - 3, "text-anchor": "end" }, "Superficie, m²");
  if (ref) {
    add("line", { x1: L, x2: W0 - R, y1: Y(ref), y2: Y(ref), class: "ref" });
    add(
      "text",
      { x: W0 - R, y: Y(ref) - 6, "text-anchor": "end", class: "refText" },
      "Media macrozona " + euro(ref),
    );
  }
  for (const a of [...list].sort(
    (p, q) => (p.id === adSel) - (q.id === adSel),
  )) {
    const at = { cx: X(a.mq), cy: Y(perSqm(a)) };
    add("circle", {
      ...at,
      r: a.id === adSel ? 8 : 5.5,
      fill: TONES[tone(a)],
      class: a.id === adSel ? "dot chosen" : "dot",
    });
    const target = add("circle", {
        ...at,
        r: 13,
        fill: "transparent",
        tabindex: 0,
        role: "button",
        "aria-label":
          a.indirizzo +
          ", " +
          a.mq +
          " m², " +
          euro(perSqm(a)) +
          " al m², " +
          gapText(a),
      }),
      show = () => {
        const tip = $("plotTip");
        tip.replaceChildren(
          el("b", euro(perSqm(a)) + "/m²"),
          el("span", a.indirizzo + " · " + a.mq + " m²"),
          el("span", gapText(a)),
        );
        tip.hidden = false;
        const scale = box.clientWidth / W0;
        tip.style.left =
          Math.max(
            0,
            Math.min(
              box.clientWidth - tip.offsetWidth,
              at.cx * scale - tip.offsetWidth / 2,
            ),
          ) + "px";
        tip.style.top =
          (at.cy * scale > tip.offsetHeight + 16
            ? at.cy * scale - tip.offsetHeight - 14
            : at.cy * scale + 16) + "px";
      },
      hide = () => {
        $("plotTip").hidden = true;
      };
    target.onpointerenter = target.onfocus = show;
    target.onpointerleave = target.onblur = hide;
    target.onclick = () => pick(a.id);
    target.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick(a.id);
      }
    };
  }
  box.append(svg);
}

/* Immobili simili: più basso è il punteggio, più l'annuncio somiglia. */
function distance(a, want) {
  let d = Math.abs(Math.log(a.mq / want.mq)) / Math.log(1.2);
  if (want.piano != null)
    d +=
      a.piano == null ? 0.5 : Math.min(2, Math.abs(a.piano - want.piano) / 2);
  if (want.ascensore)
    d += a.ascensore === "" ? 0.5 : a.ascensore === want.ascensore ? 0 : 1;
  if (want.stato)
    d +=
      a.stato === ""
        ? 0.5
        : 0.7 * Math.abs(STATES.indexOf(a.stato) - STATES.indexOf(want.stato));
  return d;
}
function renderSimilar(list) {
  const out = $("similar"),
    want = {
      mq: +$("wantSqm").value,
      piano: $("wantFloor").value === "" ? null : +$("wantFloor").value,
      ascensore: $("wantLift").value,
      stato: $("wantState").value,
    };
  out.replaceChildren();
  if (!(want.mq >= 10 && want.mq <= 2000)) {
    out.append(el("p", "Inserisci una superficie fra 10 e 2.000 m²."));
    return;
  }
  const best = list
    .map((a) => ({ a, d: distance(a, want) }))
    .sort((p, q) => p.d - q.d)
    .slice(0, 5)
    .map((p) => p.a);
  if (best.length < 3) {
    out.append(
      el(
        "p",
        "Servono almeno 3 annunci per una fascia di prezzo. Qui ce ne sono " +
          best.length +
          ".",
      ),
    );
    return;
  }
  const unitPrices = best.map(perSqm),
    low = Math.min(...unitPrices),
    high = Math.max(...unitPrices),
    month = mode === 1 ? " al mese" : "";
  out.append(
    el(
      "b",
      fmt(low * want.mq) + " – " + fmt(high * want.mq) + " €" + month,
      "range",
    ),
    el(
      "p",
      "Mediana " +
        fmt(median(unitPrices) * want.mq) +
        " €" +
        month +
        " · " +
        euro(median(unitPrices)) +
        "/m². Sui " +
        best.length +
        " annunci più simili fra " +
        list.length +
        ".",
    ),
  );
  for (const a of best) {
    const b = el("button", null, a.id === adSel ? "chosen" : "");
    b.append(
      el("span", a.indirizzo + (a.web ? " · Web" : "")),
      el("b", euro(perSqm(a)) + "/m²"),
      el("small", describe(a)),
    );
    b.onclick = () => pick(a.id);
    out.append(b);
  }
  out.append(
    el(
      "p",
      (list.length < 10 ? "Pochi annunci: indicazione debole. " : "") +
        "Sono prezzi richiesti, non prezzi di vendita.",
    ),
  );
}

function renderAds() {
  const usable = kind() !== "";
  const list = shown();
  streets.sync();
  $("adBody").hidden = !usable || !list.length;
  $("adEmpty").hidden = usable && list.length > 0;
  $("adEmpty").textContent = !usable
    ? "Scegli Vendita o Affitto sopra la mappa per vedere gli annunci."
    : "Nessun annuncio di " +
      kind() +
      " disponibile ad Aurora. Il catalogo si aggiorna automaticamente.";
  if (!usable || !list.length) return;
  const lost = list.filter((a) => a.macro == null).length;
  $("adCount").textContent =
    list.length +
    (list.length === 1 ? " annuncio" : " annunci") +
    " · mediana " +
    euro(median(list.map(perSqm))) +
    "/m²" +
    (lost ? " · " + lost + " senza posizione" : "");
  renderPlot(list);
  renderSimilar(list);
  $("adList").replaceChildren(
    ...[...list]
      .sort((a, b) => perSqm(a) - perSqm(b))
      .map((a) => {
        const li = el("li", null, a.id === adSel ? "chosen" : "");
        li.dataset.id = a.id;
        const main = el("button", null, "main");
        main.append(
          el("span", a.indirizzo + (a.web ? " · Web" : "")),
          el("b", fmt(a.prezzo) + " €"),
          el("small", describe(a)),
          el("small", euro(perSqm(a)) + "/m²"),
          el("small", gapText(a), "wide"),
        );
        main.onclick = () => pick(a.id);
        li.append(main);
        if (a.id === adSel) {
          const more = el("div", null, "more");
          more.append(
            el(
              "p",
              [
                a.macro == null
                  ? "Senza posizione: correggi l’indirizzo."
                  : "Zona statistica " +
                    a.zone +
                    (a.approx ? " · posizione approssimata" : ""),
                a.data &&
                  "Rilevato il " + a.data.split("-").reverse().join("/"),
                a.note,
              ]
                .filter(Boolean)
                .join(" · "),
            ),
          );
          if (a.link) {
            const link = el("a", "Apri annuncio ↗");
            link.href = a.link;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            more.append(link);
          }
          li.append(more);
        }
        return li;
      }),
  );
}

const TABS = {
    zone: "Zone",
    trend: "Trend",
    growth: "Growth",
    ads: "Ads",
    home: "Home",
  },
  PANELS = {
    zone: "zonePanel",
    trend: "trendPanel",
    growth: "growthPanel",
    ads: "adPanel",
    home: "homePanel",
  };
function showTab(name) {
  for (const k in PANELS) {
    $(PANELS[k]).hidden = k !== name;
    if (k === "home") {
      $("homeOpen").setAttribute("aria-expanded", String(name === "home"));
      continue;
    }
    $(k === "zone" ? "tabZones" : "tab" + TABS[k]).setAttribute(
      "aria-selected",
      String(k === name),
    );
  }
  placeGrowth();
  streets.toggle(name === "ads");
  if (name === "ads") renderAds();
  if (name === "trend") renderTrend();
  if (name === "growth") renderGrowth();
  if (name === "home") renderHome();
}
async function initAds() {
  $("tabZones").onclick = () => showTab("zone");
  $("tabAds").onclick = () => showTab("ads");
  $("tabTrend").onclick = () => showTab("trend");
  initGrowth();
  for (const id of ["wantSqm", "wantFloor", "wantLift", "wantState"])
    $(id).oninput = () => renderSimilar(shown());
  new ResizeObserver(() => {
    if (!$("adPanel").hidden && !$("adBody").hidden) renderPlot(shown());
  }).observe($("adPanel"));
  await loadPublicAds();
  renderAds();
  draw();
}
