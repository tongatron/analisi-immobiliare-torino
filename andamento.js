// Andamento: annunci di Immobiliare.it (mensili) oppure quotazioni OMI (annuali).
// Le serie OMI sono concatenate sulle zone presenti in entrambi gli anni.
const OMI_YEARS = OMI.years.filter((_, i) =>
    OMI.zones.some((z) => z.sale[i] != null),
  ),
  OMI_GAPS = OMI.years.filter((y) => !OMI_YEARS.includes(y));
let sinceYear = 2021,
  // Fonte scelta, la stessa in tutte le viste.
  dataSource = "immo";
// Mese i-esimo degli annunci (0 = agosto 2018) come anno con decimali, e ritorno.
const monthY = (i) => 2018 + (i + 7) / 12,
  monthIndex = (y) => Math.round((y - 2018) * 12) - 7;
// «at» è il punto da cui parte il confronto per un anno: novembre, o il primo mese.
const SRC = {
  omi: {
    name: "OMI",
    years: OMI_YEARS,
    first: OMI_YEARS[0],
    last: OMI_YEARS.at(-1),
    at: (year) => year,
    label: (y) => String(Math.round(y)),
    long: (y) => (Math.round(y) === 2026 ? "2026 · 1° semestre" : Math.round(y)),
    filmMs: 620,
    step: 1,
  },
  immo: {
    name: "Immobiliare.it",
    years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
    first: monthY(0),
    last: monthY(IMMO.city.sale.length - 1),
    at: (year) => monthY(year === 2018 ? 0 : (year - 2018) * 12 + 3),
    label: (y) => monthText(monthIndex(y)),
    long: (y) => monthText(monthIndex(y), MONTHS_LONG),
    filmMs: 1200,
    step: 1 / 12,
  },
};
const src = () => SRC[dataSource];
const average1 = (list) => list.reduce((a, b) => a + b, 0) / list.length;
function chain(zones, key) {
  // Parte dal livello più recente e torna indietro con la variazione delle zone comuni.
  const at = (z, y) => z[key][y - OMI.years[0]],
    last = OMI_YEARS.at(-1),
    live = zones.filter((z) => at(z, last) != null);
  if (!live.length) return [];
  const out = [{ y: last, v: average1(live.map((z) => at(z, last))) }];
  for (let i = OMI_YEARS.length - 2; i >= 0; i--) {
    const y = OMI_YEARS[i],
      next = OMI_YEARS[i + 1],
      both = zones.filter((z) => at(z, y) != null && at(z, next) != null);
    if (!both.length) break;
    const ratio = Math.exp(
      average1(both.map((z) => Math.log(at(z, y) / at(z, next)))),
    );
    out.unshift({ y, v: out[0].v * ratio });
  }
  return out;
}
// Serie delle zone scelte; nessuna quando si guarda tutta Torino.
const pickedUnits = () => (region ? [...region] : []);
const omiKey = () => (mode === 1 ? "rent" : "sale"),
  cache = new Map();
function series(macro, key = omiKey(), kind = dataSource) {
  const id = kind + key + macro;
  if (cache.has(id)) return cache.get(id);
  let data;
  if (kind === "omi")
    data = chain(
      macro === "city" ? OMI.zones : OMI.zones.filter((z) => z.m === macro),
      key,
    );
  else {
    // Il portale ha un solo valore per Aurora e Barriera e Rebaudengo.
    const list =
      macro === "city"
        ? IMMO.city[key]
        : IMMO.zones.find((z) => z.m === (macro === 17 ? 7 : macro))[key];
    data = list.map((v, i) => ({ y: monthY(i), v }));
  }
  cache.set(id, data);
  return data;
}
function since(macro, year = sinceYear) {
  const s = series(macro),
    from = s.find((p) => p.y === src().at(year));
  return from ? 100 * (s.at(-1).v / from.v - 1) : null;
}
// Cambia fonte in tutte le viste insieme.
function setSource(next) {
  if (next === dataSource) return;
  const playing = filmOn();
  if (playing) pauseFilm();
  switchGrowthSource(next);
  dataSource = next;
  // I limiti scritti a mano valgono per i numeri di una sola fonte.
  $("low").value = $("high").value = "";
  const years = src().years;
  sinceYear = Math.min(years.at(-2), Math.max(years[0], sinceYear));
  syncSource();
  if (playing) {
    film = src().first;
    setFilmRange();
  }
  update();
  if (playing)
    matchMedia("(prefers-reduced-motion: reduce)").matches
      ? showFilm()
      : playFilm();
  if (!$("growthPanel").hidden) {
    renderGrowth();
    autoplayGrowth();
  }
  if (!$("homePanel").hidden) renderHome();
}
function syncSource() {
  for (const b of document.querySelectorAll("[data-source]"))
    b.setAttribute("aria-pressed", String(b.dataset.source === dataSource));
  for (const n of document.querySelectorAll("[data-only]"))
    n.hidden = n.dataset.only !== dataSource;
}
const signed = (v, n = 0) =>
  (+v.toFixed(n) > 0 ? "+" : +v.toFixed(n) < 0 ? "−" : "") +
  fmt(Math.abs(v), n) +
  "%";

function renderLines(macro) {
  lineChart(
    [
      { name: "Torino", data: series("city"), className: "city" },
      ...pickedUnits()
        .filter((u) => u !== macro)
        .map((u) => ({
          name: abbr[u],
          data: series(u),
          className: "other",
        })),
      { name: abbr[macro], data: series(macro), className: "zone" },
    ],
    {
      box: $("trendPlot"),
      tip: $("trendTip"),
      keys: $("trendKeys"),
      from: src().first,
      text: (v) => euro(v) + "/m²",
      label: dataSource === "omi" ? "Valori OMI" : "Prezzi richiesti",
      names: true,
    },
  );
}
// Pochi anni ben distanziati, sempre con il primo e l'ultimo anno intero.
const yearMarks = (from, to, n) => {
  const a = Math.ceil(from),
    b = Math.floor(to),
    step = Math.max(1, Math.ceil((b - a) / n)),
    out = [];
  for (let y = a; y <= b - step * 0.75; y += step) out.push(y);
  return [...out, b];
};
// Grafico a linee nel tempo: usato da Andamento e da Analisi Appartamento.
function lineChart(
  all0,
  { box, tip, keys, from, text, label, names, left = 46, kind = dataSource },
) {
  const lines = all0.filter((l) => l.data.length),
    years = [...new Set(lines.flatMap((l) => l.data.map((p) => p.y)))]
      .filter((y) => y >= from)
      .sort((a, b) => a - b),
    NS = "http://www.w3.org/2000/svg",
    W0 = Math.max(280, box.clientWidth || 340),
    H0 = 250,
    L = left,
    // Con più zone scelte i nomi stanno accanto alla fine di ogni linea.
    named = names && lines.length > 2 && lines.length < 9,
    R = named ? 134 : 14,
    T = 14,
    B = 28,
    svg = document.createElementNS(NS, "svg"),
    add = (tag, attrs, text) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      if (text != null) n.textContent = text;
      svg.append(n);
      return n;
    },
    all = lines.flatMap((l) => l.data.map((p) => p.v)),
    ty = ticks(Math.min(...all) * 0.95, Math.max(...all) * 1.02),
    y0 = from,
    y1 = SRC[kind].last,
    X = (y) => L + ((y - y0) / (y1 - y0)) * (W0 - L - R),
    Y = (v) => H0 - B - ((v - ty[0]) / (ty.at(-1) - ty[0])) * (H0 - T - B);
  box.replaceChildren();
  svg.setAttribute("viewBox", "0 0 " + W0 + " " + H0);
  svg.setAttribute("tabindex", 0);
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    label +
      " da " +
      SRC[kind].long(y0) +
      " a " +
      SRC[kind].long(y1) +
      ". Usa le frecce per scorrere nel tempo.",
  );
  for (const v of ty) {
    add("line", { x1: L, x2: W0 - R, y1: Y(v), y2: Y(v), class: "grid" });
    add(
      "text",
      { x: L - 7, y: Y(v) + 4, "text-anchor": "end" },
      fmt(v, v % 1 ? 1 : 0),
    );
  }
  for (const y of yearMarks(y0, y1, named ? 3 : 5))
    add(
      "text",
      {
        x: X(y),
        y: H0 - 8,
        "text-anchor": X(y) > W0 - R - 16 ? "end" : "middle",
      },
      y,
    );
  for (const { data, className } of lines) {
    for (let i = 1; i < data.length; i++) {
      const a = data[i - 1],
        b = data[i];
      // Tratteggio dove manca un anno intermedio.
      add("line", {
        x1: X(a.y),
        y1: Y(a.v),
        x2: X(b.y),
        y2: Y(b.v),
        class: "trend " + className + (b.y - a.y > 1 ? " gap" : ""),
      });
    }
    const end = data.at(-1);
    add("circle", {
      cx: X(end.y),
      cy: Y(end.v),
      r: 4.5,
      class: "end " + className,
    });
  }
  if (named) {
    const tags = lines
      .map((l) => ({ l, y: Y(l.data.at(-1).v) + 4 }))
      .sort((a, b) => a.y - b.y);
    // Distanza minima fra i nomi, poi si rientra nel grafico dal basso.
    tags.forEach((t, i) => {
      if (i) t.y = Math.max(t.y, tags[i - 1].y + 14);
    });
    for (let i = tags.length - 1, floor = H0 - B; i >= 0; i--) {
      tags[i].y = Math.min(tags[i].y, floor);
      floor = tags[i].y - 14;
    }
    for (const { l, y } of tags)
      add("text", { x: W0 - R + 9, y, class: "name " + l.className }, l.name);
  }
  const cross = add("line", {
      y1: T,
      y2: H0 - B,
      class: "cross",
      visibility: "hidden",
    }),
    last = years.length - 1;
  let current = last;
  const show = (i) => {
      current = i;
      const y = years[i],
        x = X(y);
      cross.setAttribute("x1", x);
      cross.setAttribute("x2", x);
      cross.setAttribute("visibility", "visible");
      tip.replaceChildren(
        el("b", SRC[kind].long(y)),
        ...lines.map((l) => {
          const p = l.data.find((p) => p.y === y);
          return el(
            "span",
            l.name + " · " + (p ? text(p.v) : "serie non disponibile"),
          );
        }),
      );
      tip.hidden = false;
      const scale = box.clientWidth / W0;
      tip.style.left =
        (x * scale > box.clientWidth / 2
          ? x * scale - tip.offsetWidth - 10
          : x * scale + 10) + "px";
      tip.style.top = "8px";
    },
    hide = () => {
      cross.setAttribute("visibility", "hidden");
      tip.hidden = true;
    };
  svg.onpointermove = svg.onpointerdown = (e) => {
    const r = svg.getBoundingClientRect(),
      year =
        y0 +
        ((((e.clientX - r.left) / r.width) * W0 - L) / (W0 - L - R)) *
          (y1 - y0);
    show(
      years
        .map((y, i) => [Math.abs(y - year), i])
        .sort((a, b) => a[0] - b[0])[0][1],
    );
  };
  svg.onpointerleave = svg.onblur = hide;
  svg.onfocus = () => show(current);
  svg.onkeydown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    show(Math.max(0, Math.min(last, current + step)));
  };
  box.append(svg);
  keys.replaceChildren(
    // Le altre zone scelte hanno lo stesso colore: una voce sola, i nomi sono nel riquadro.
    ...lines
      .filter(
        (l, i) => lines.findIndex((o) => o.className === l.className) === i,
      )
      .map((l) => {
        const s = el(
          "span",
          l.className === "other" ? "Altre zone scelte" : l.name,
        );
        s.prepend(el("i", null, l.className));
        return s;
      }),
  );
}

// Ogni zona OMI con la propria serie: la media della macrozona può nasconderla.
function renderInside() {
  // Le zone interne esistono solo nelle quotazioni OMI.
  if (dataSource !== "omi") {
    $("insideBox").hidden = true;
    return;
  }
  const key = omiKey(),
    all = OMI.zones
      .filter((z) => z.m === sel)
      .map((z) => ({
        z,
        data: OMI.years
          .map((y, i) => ({ y, v: z[key][i] }))
          .filter((p) => p.v != null && p.y >= sinceYear),
      }))
      .filter((r) => r.data.length),
    now = all.filter((r) => r.data.at(-1).y === OMI_YEARS.at(-1)),
    past = all.filter((r) => !now.includes(r)),
    top = Math.max(...all.flatMap((r) => r.data.map((p) => p.v))),
    low = Math.min(...all.flatMap((r) => r.data.map((p) => p.v))),
    span = OMI.years.at(-1) - sinceYear || 1,
    NS = "http://www.w3.org/2000/svg";
  const row = ({ z, data }) => {
    const li = el("li"),
      svg = document.createElementNS(NS, "svg"),
      name = el("span", z.n),
      end = data.at(-1),
      X = (y) => ((y - sinceYear) / span) * 88,
      Y = (v) => 27 - ((v - low) / (top - low || 1)) * 24,
      d = 100 * (end.v / data[0].v - 1),
      box = el("div");
    svg.setAttribute("viewBox", "0 0 88 30");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(NS, "path"),
      dot = document.createElementNS(NS, "circle");
    path.setAttribute(
      "d",
      data.map((p, i) => (i ? "L" : "M") + X(p.y) + " " + Y(p.v)).join(""),
    );
    dot.setAttribute("cx", X(end.y));
    dot.setAttribute("cy", Y(end.v));
    dot.setAttribute("r", 3);
    svg.append(path, dot);
    name.append(el("small", euro(data[0].v) + " → " + euro(end.v)));
    box.append(
      el("b", data.length > 1 ? signed(d) : "–"),
      el("small", data[0].y + "–" + end.y),
    );
    li.append(name, svg, box);
    return li;
  };
  const sort = (list) =>
    list.sort(
      (a, b) => b.data.at(-1).v / b.data[0].v - a.data.at(-1).v / a.data[0].v,
    );
  $("insideBox").hidden = !now.length;
  $("inside").replaceChildren(...sort(now).map(row));
  $("past").replaceChildren(...sort(past).map(row));
  $("pastBox").hidden = !past.length;
  $("insideText").textContent =
    "La media della macrozona può nascondere andamenti opposti. " +
    (now.some((r) => r.data[0].y === 2024 && sinceYear < 2024)
      ? "Le zone nate con la revisione del 2024 partono da quell’anno: i periodi non sono tutti uguali."
      : "Valori OMI al m² dal " + sinceYear + ".");
}

function renderTrend() {
  const ok = mode !== 2;
  $("trendEmpty").hidden = ok;
  $("trendBody").hidden = !ok;
  if (!ok) return;
  const immo = dataSource === "immo",
    s = src(),
    city = series("city"),
    last = city.at(-1),
    peak = city.reduce((a, b) => (b.v > a.v ? b : a)),
    // OMI: il minimo dopo il picco. Annunci: il minimo di tutta la serie.
    low = city
      .filter((p) => immo || p.y > peak.y)
      .reduce((a, b) => (b.v < a.v ? b : a), last),
    own = series(sel),
    fromLow = signed(100 * (last.v / low.v - 1)),
    of = immo ? " di " : " del ";
  $("trendHead").textContent =
    peak === last
      ? "Torino: ai massimi dal " +
        s.years[0] +
        ", " +
        fromLow +
        " sul minimo" +
        of +
        s.long(low.y)
      : "Torino: " +
        signed(100 * (last.v / peak.v - 1)) +
        " dal picco" +
        of +
        (immo ? s.long(peak.y) : peak.y) +
        (low.y < last.y
          ? ", " + fromLow + " dal minimo" + of + (immo ? s.long(low.y) : low.y)
          : "");
  $("trendTitle").textContent = immo
    ? "Prezzo richiesto al m², da agosto 2018"
    : "Valore al m² dal " + s.first;
  $("facts").replaceChildren(
    ...[city[0], peak, low, last]
      .filter((p, i, list) => list.findIndex((q) => q.y === p.y) === i)
      .sort((a, b) => a.y - b.y)
      .map((p) => {
        const box = el("div");
        box.append(
          el(
            "small",
            p === peak && p !== last
              ? "Picco " + s.label(p.y)
              : p === low && low !== last
                ? "Minimo " + s.label(p.y)
                : s.label(p.y),
          ),
          el("b", euro(p.v)),
        );
        return box;
      }),
  );
  renderLines(sel);
  const used = OMI.zones
    .filter((z) => z.m === sel)
    .filter((z) => z.sale.at(-1) != null);
  $("trendNote").textContent = immo
    ? "Media mensile degli annunci per " +
      (rows[sel].shared
        ? "Aurora, Barriera di Milano e Rebaudengo insieme."
        : "la macrozona " + rows[sel].name + ".")
    : !used.length
      ? rows[sel].name +
        ": nessuna zona OMI abbinata. Il grafico mostra solo Torino."
      : "Zone OMI di " +
        rows[sel].name +
        ": " +
        used.map((z) => z.n).join(", ") +
        "." +
        (own[0].y > city[0].y
          ? " Serie disponibile dal " + own[0].y + "."
          : "");
  renderInside();
  $("trendGaps").textContent = !immo && OMI_GAPS.length
    ? "Anni non disponibili: " +
      OMI_GAPS.join(", ") +
      ". Nel grafico il tratto è tratteggiato."
    : "";
  if ($("since").dataset.source !== dataSource) fillSince();
  $("since").value = sinceYear;
  const shownUnits = region ? pickedUnits() : [...rows.keys()];
  const all = shownUnits.map((u) => since(u)).filter((d) => d != null),
    up = all.filter((d) => d >= 0.5).length,
    down = all.filter((d) => d <= -0.5).length,
    still = all.length - up - down;
  const mark = immo
    ? ""
    : sinceYear === peak.y
      ? ", anno del picco"
      : sinceYear === low.y
        ? ", anno del minimo"
        : "";
  $("balance").textContent =
    (immo ? "Da " + s.long(s.at(sinceYear)) : "Dal " + sinceYear) +
    mark +
    ": " +
    up +
    (up === 1 ? " zona salita, " : " zone salite, ") +
    down +
    (down === 1 ? " scesa" : " scese") +
    (still ? ", " + still + (still === 1 ? " stabile" : " stabili") : "") +
    ". Il risultato dipende molto dal punto di partenza.";
  const starts = immo
    ? [
        [2018, "Dal 2018"],
        [2021, "Dal 2021"],
        [2025, "Ultimo anno"],
      ]
    : [
        [city[0].y, "Dal " + city[0].y],
        [peak.y, "Dal picco " + peak.y],
        [low.y, "Dal minimo " + low.y],
      ].filter(
        ([y], i, l) => y !== last.y && l.findIndex((q) => q[0] === y) === i,
      );
  $("starts").replaceChildren(
    ...starts
      .map(([y, text]) => {
        const b = el("button", text);
        b.setAttribute("aria-pressed", String(y === sinceYear));
        b.onclick = () => {
          sinceYear = y;
          update();
        };
        return b;
      }),
  );
  const list = shownUnits
      .map((i) => ({ i, d: since(i) }))
      .sort((a, b) => (b.d ?? -1e9) - (a.d ?? -1e9)),
    known = list.filter((p) => p.d != null),
    reach = Math.max(
      1,
      Math.abs(since("city")),
      ...known.map((p) => Math.abs(p.d)),
    );
  const line = (name, d, i) => {
    const b = el(
        i == null ? "div" : "button",
        null,
        i === sel ? "row chosen" : "row",
      ),
      track = el("span", null, "track"),
      bar = el("i", null, d < 0 ? "down" : "up");
    bar.style.width = (50 * Math.abs(d)) / reach + "%";
    track.append(bar);
    b.append(el("span", name), track, el("b", signed(d)));
    if (i != null) b.onclick = () => choose(i);
    return b;
  };
  $("changes").replaceChildren(
    line("Torino", since("city")),
    ...known.map((p) => line(abbr[p.i], p.d, p.i)),
  );
  $("changes").firstChild.classList.add("total");
  const missing = list.filter((p) => p.d == null).map((p) => abbr[p.i]);
  $("missing").textContent = missing.length
    ? "Senza dati confrontabili dal " +
      sinceYear +
      ": " +
      missing.join(", ") +
      "."
    : "";
  $("trendTable").replaceChildren(
    ...s.years.map((year) => {
      const at = s.at(year),
        tr = el("tr"),
        cell = (list) => {
          const p = list.find((p) => p.y === at);
          return el("td", p ? euro(p.v) : "–");
        };
      tr.append(el("th", s.label(at)), cell(city), cell(own));
      return tr;
    }),
  );
  $("trendCol").textContent = abbr[sel];
}
function fillSince() {
  const s = src();
  $("since").dataset.source = dataSource;
  $("since").replaceChildren(
    ...s.years
      .slice(0, -1)
      .map(
        (y) =>
          new Option(
            dataSource === "immo"
              ? "Da " + s.label(s.at(y)) + " a " + s.label(s.last)
              : "Dal " + y + " al 2026",
            y,
          ),
      ),
  );
}
function initTrend() {
  $("splitOpen").onclick = () => {
    showTab("trend");
  };
  for (const b of document.querySelectorAll("[data-source]"))
    b.onclick = () => setSource(b.dataset.source);
  syncSource();
  $("since").onchange = () => {
    sinceYear = +$("since").value;
    update();
  };
  new ResizeObserver(() => {
    if (!$("trendPanel").hidden && mode !== 2) renderLines(sel);
  }).observe($("trendPanel"));
}
