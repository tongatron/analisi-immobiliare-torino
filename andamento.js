// Andamento dei valori OMI: serie concatenate sulle zone presenti in entrambi gli anni.
const OMI_YEARS = OMI.years.filter((_, i) =>
    OMI.zones.some((z) => z.sale[i] != null),
  ),
  OMI_GAPS = OMI.years.filter((y) => !OMI_YEARS.includes(y));
let sinceYear = 2021;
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
function series(macro, key = omiKey()) {
  const id = key + macro;
  if (!cache.has(id))
    cache.set(
      id,
      chain(
        macro === "city" ? OMI.zones : OMI.zones.filter((z) => z.m === macro),
        key,
      ),
    );
  return cache.get(id);
}
function since(macro, year = sinceYear) {
  const s = series(macro),
    from = s.find((p) => p.y === year);
  return from ? 100 * (s.at(-1).v / from.v - 1) : null;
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
      from: OMI.years[0],
      text: (v) => euro(v) + "/m²",
      label: "Valori OMI",
      names: true,
    },
  );
}
// Pochi anni ben distanziati, sempre con il primo e l'ultimo.
const yearMarks = (a, b, n) => {
  const step = Math.max(1, Math.ceil((b - a) / n)),
    out = [];
  for (let y = a; y <= b - step * 0.75; y += step) out.push(y);
  return [...out, b];
};
// Grafico a linee per anno: usato da Andamento e da Analisi Appartamento.
function lineChart(
  all0,
  { box, tip, keys, from, text, label, names, left = 46 },
) {
  const lines = all0.filter((l) => l.data.length),
    years = OMI_YEARS.filter((y) => y >= from),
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
    y1 = OMI.years.at(-1),
    X = (y) => L + ((y - y0) / (y1 - y0)) * (W0 - L - R),
    Y = (v) => H0 - B - ((v - ty[0]) / (ty.at(-1) - ty[0])) * (H0 - T - B);
  box.replaceChildren();
  svg.setAttribute("viewBox", "0 0 " + W0 + " " + H0);
  svg.setAttribute("tabindex", 0);
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    label +
      " dal " +
      y0 +
      " al " +
      y1 +
      ". Usa le frecce per leggere gli anni; i valori sono anche nella tabella.",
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
      { x: X(y), y: H0 - 8, "text-anchor": y === 2026 ? "end" : "middle" },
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
        el("b", y === 2026 ? "2026 · 1° semestre" : y),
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
  const city = series("city"),
    last = city.at(-1),
    peak = city.reduce((a, b) => (b.v > a.v ? b : a)),
    low = city
      .filter((p) => p.y > peak.y)
      .reduce((a, b) => (b.v < a.v ? b : a), last),
    own = series(sel);
  $("trendHead").textContent =
    "Torino: " +
    signed(100 * (last.v / peak.v - 1)) +
    " dal picco del " +
    peak.y +
    (low.y < last.y
      ? ", " + signed(100 * (last.v / low.v - 1)) + " dal minimo del " + low.y
      : "");
  $("facts").replaceChildren(
    ...[city[0], peak, low, last]
      .filter((p, i, list) => list.findIndex((q) => q.y === p.y) === i)
      .map((p) => {
        const box = el("div");
        box.append(
          el(
            "small",
            p === peak
              ? "Picco " + p.y
              : p === low && low !== last
                ? "Minimo " + p.y
                : p.y,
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
  $("trendNote").textContent = !used.length
    ? rows[sel].name +
      ": nessuna zona OMI abbinata. Il grafico mostra solo Torino."
    : "Zone OMI di " +
      rows[sel].name +
      ": " +
      used.map((z) => z.n).join(", ") +
      "." +
      (own[0].y > city[0].y ? " Serie disponibile dal " + own[0].y + "." : "");
  renderInside();
  $("trendGaps").textContent = OMI_GAPS.length
    ? "Anni non disponibili: " +
      OMI_GAPS.join(", ") +
      ". Nel grafico il tratto è tratteggiato."
    : "";
  $("since").value = sinceYear;
  const shownUnits = region ? pickedUnits() : [...rows.keys()];
  const all = shownUnits.map((u) => since(u)).filter((d) => d != null),
    up = all.filter((d) => d >= 0.5).length,
    down = all.filter((d) => d <= -0.5).length,
    still = all.length - up - down;
  $("balance").textContent =
    "Dal " +
    sinceYear +
    (sinceYear === peak.y
      ? ", anno del picco"
      : sinceYear === low.y
        ? ", anno del minimo"
        : "") +
    ": " +
    up +
    (up === 1 ? " zona salita, " : " zone salite, ") +
    down +
    (down === 1 ? " scesa" : " scese") +
    (still ? ", " + still + (still === 1 ? " stabile" : " stabili") : "") +
    ". Il risultato dipende molto dall’anno di partenza.";
  $("starts").replaceChildren(
    ...[
      [city[0].y, "Dal " + city[0].y],
      [peak.y, "Dal picco " + peak.y],
      [low.y, "Dal minimo " + low.y],
    ]
      .filter(
        ([y], i, l) => y !== last.y && l.findIndex((q) => q[0] === y) === i,
      )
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
    ...OMI_YEARS.map((y) => {
      const tr = el("tr"),
        cell = (s) => {
          const p = s.find((p) => p.y === y);
          return el("td", p ? euro(p.v) : "–");
        };
      tr.append(el("th", y), cell(city), cell(own));
      return tr;
    }),
  );
  $("trendCol").textContent = abbr[sel];
}
function initTrend() {
  $("splitOpen").onclick = () => {
    showTab("trend");
  };
  $("since").replaceChildren(
    ...OMI_YEARS.slice(0, -1).map(
      (y) => new Option("Dal " + y + " al 2026", y),
    ),
  );
  $("since").onchange = () => {
    sinceYear = +$("since").value;
    update();
  };
  new ResizeObserver(() => {
    if (!$("trendPanel").hidden && mode !== 2) renderLines(sel);
  }).observe($("trendPanel"));
}
