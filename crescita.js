// Due fonti con le stesse funzioni. Il «tempo» è l'anno per le quotazioni OMI,
// il numero del mese (0 = agosto 2018) per gli annunci di Immobiliare.it.
const MONTHS = "gen feb mar apr mag giu lug ago set ott nov dic".split(" "),
  MONTHS_LONG = (
    "gennaio febbraio marzo aprile maggio giugno luglio " +
    "agosto settembre ottobre novembre dicembre"
  ).split(" "),
  // Indice del mese → [mese 0-11, anno].
  monthOf = (i) => [(i + 7) % 12, 2018 + Math.floor((i + 7) / 12)],
  monthText = (i, names = MONTHS) => {
    const [m, y] = monthOf(Math.round(i));
    return names[m] + " " + y;
  };
const SOURCES = {
  omi: {
    zones: () => OMI.zones,
    // Come il filmato della mappa: dal primo anno delle quotazioni.
    first: OMI_YEARS[0],
    last: OMI.years.at(-1),
    // Il menu indica l'anno di partenza.
    start: (year) => year,
    index: (t) => t - OMI.years[0],
    perMs: 1 / 1200,
    year: (t) => Math.round(t),
    label: (t) => Math.round(t),
    pick: "C8",
  },
  immo: {
    zones: () =>
      IMMO.zones.map((z) => ({
        ...z,
        c: z.n,
        full: z.n,
        // Aurora e Barriera hanno un solo valore sul portale.
        n: z.m === 7 ? "Aurora e Barriera" : abbr[z.m],
      })),
    first: 0,
    last: IMMO.city.sale.length - 1,
    // Novembre dell'anno scelto.
    start: (year) => (year - 2018) * 12 + 3,
    index: (t) => t,
    perMs: 1 / 100,
    year: (t) => monthOf(Math.round(t))[1],
    label: (t) => monthText(t),
    pick: "Campidoglio, San Donato, Cit Turin",
  },
};
const source = () => SOURCES[dataSource];
// Variazione fra «from» e «at»: con i decimali il passaggio è graduale.
function growthData(from, at = source().last) {
  const src = source(),
    start = src.index(from),
    pos = src.index(at),
    i = Math.floor(pos),
    value = (list) =>
      pos === i ? list[i] : list[i] + (list[i + 1] - list[i]) * (pos - i);
  return src.zones().flatMap((z) => {
    // Restano solo le zone che esistono ancora nell'ultimo periodo.
    if (!(z.sale.at(-1) > 0 && z.rent.at(-1) > 0)) return [];
    const price = value(z.sale),
      rent = value(z.rent),
      before = z.sale[start],
      oldRent = z.rent[start];
    if (
      ![price, rent, before, oldRent].every((v) => Number.isFinite(v) && v > 0)
    )
      return [];
    return [
      {
        z,
        price,
        rent,
        before,
        oldRent,
        saleChange: 100 * (price / before - 1),
        rentChange: 100 * (rent / oldRent - 1),
      },
    ];
  });
}

// Scheda Crescita: grafico prezzi-affitti, zona scelta ed elenco filtrato.
let growthPick = source().pick,
  growthDots = [],
  // La scheda si apre sul filmato.
  growthLong = true,
  growthTime = source().last,
  growthRun = 0,
  growthScene = null;
// Dove stava ogni nome al fotogramma precedente, per non farlo saltare.
const growthSpots = new Map(),
  growthSince = () =>
    growthLong ? source().first : source().start(+$("growthFrom").value);
const wideGrowth = matchMedia("(min-width: 821px)"),
  growthOpen = () => !$("growthPanel").hidden,
  bothUp = (a) => a.saleChange > 0 && a.rentChange > 0;

// Su schermi larghi il grafico prende il posto della mappa, sul telefono sta nel pannello.
function placeGrowth() {
  const wide = growthOpen() && wideGrowth.matches;
  const view = $("growthView"),
    home = wide ? $("stage") : $("growthPanel");
  if (view.parentNode !== home)
    home.insertBefore(view, wide ? null : $("growthCard"));
  for (const node of $("stage").children)
    if (node.id !== "growthView") node.inert = wide;
}
function growthLede() {
  if (!growthOpen() || !wideGrowth.matches) return false;
  const year = growthSince(),
    all = growthData(year);
  const immo = dataSource === "immo";
  $("lede").textContent = "Dove cresce il valore delle case?";
  $("ledeText").textContent =
    "In " +
    all.filter(bothUp).length +
    " zone su " +
    all.length +
    (immo
      ? " aumentano sia i prezzi di vendita sia i canoni richiesti. Annunci di Immobiliare.it, da " +
        monthText(year, MONTHS_LONG) +
        " a " +
        monthText(source().last, MONTHS_LONG) +
        "."
      : " aumentano sia le quotazioni di vendita sia i canoni. Dati OMI, dal " +
        year +
        " al primo semestre 2026.");
  return true;
}
// Con il punto delle migliaia «2.025 €» non si confonde con l'anno.
const euros = (v, d) =>
  v.toLocaleString("it-IT", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
    useGrouping: "always",
  });
function renderGrowth() {
  if (filmOn()) stopFilm();
  const year = growthSince(),
    all = growthData(year),
    filter = $("growthFilter").value,
    sort = $("growthSort").value,
    cap = $("growthMax").value === "" ? Infinity : +$("growthMax").value,
    keep = {
      all: () => true,
      sale: (a) => a.saleChange > 0,
      rent: (a) => a.rentChange > 0,
      both: bothUp,
    }[filter],
    order = {
      cost: (a, b) => a.price - b.price,
      rent: (a, b) => b.rentChange - a.rentChange,
      sale: (a, b) => b.saleChange - a.saleChange,
    }[sort],
    list = all
      .filter((a) => a.price <= cap && keep(a))
      .sort((a, b) => order(a, b) || a.z.n.localeCompare(b.z.n, "it"));
  const immo = dataSource === "immo",
    src = source(),
    period = immo
      ? monthText(year) + " → " + monthText(src.last)
      : year + " → 1° semestre 2026";
  $("growthIntro").textContent = immo
    ? "Confronta i prezzi e i canoni richiesti negli annunci di Immobiliare.it nelle 17 zone del portale, fino a novembre 2026."
    : "Confronta le quotazioni di vendita e i canoni delle zone OMI di tutta Torino. Il confronto termina al primo semestre 2026.";
  $("growthZoneHead").textContent = immo ? "Zona" : "Zona OMI";
  if (!all.some((a) => a.z.c === growthPick)) growthPick = all[0].z.c;
  const picked = all.find((a) => a.z.c === growthPick),
    change = (v) => el("b", signed(v, 1), v > 0 ? "gain" : v < 0 ? "loss" : "");

  placeGrowth();
  renderLede();
  $("growthKey").textContent =
    {
      both: "Prezzi e affitti in aumento",
      sale: "Prezzi in aumento",
      rent: "Affitti in aumento",
      all: "Zone in elenco",
    }[filter] + (cap < Infinity ? ", fino a " + fmt(cap) + " €/m²" : "");
  growthScene = {
    all,
    codes: new Set(all.filter((a) => a.price <= cap).map((a) => a.z.c)),
    keep,
    // Nel filmato gli assi restano fermi su tutti gli anni, così si confrontano.
    range: growthLong
      ? Array.from({ length: src.last - year + 1 }, (_, k) =>
          growthData(year, year + k),
        ).flat()
      : all,
  };
  $("growthRecent").setAttribute("aria-pressed", String(!growthLong));
  $("growthLong").setAttribute("aria-pressed", String(growthLong));
  $("growthLong").textContent = "Dal " + SRC[dataSource].years[0];
  $("growthFrom").closest("label").hidden = growthLong;
  $("growthBar").hidden = !growthLong;
  drawFrame();

  const open = el("button", "Vedi andamento · " + abbr[picked.z.m] + " →"),
    pair = el("div", null, "growthPair");
  for (const [name, v, from, to, d, per] of [
    ["Vendita", picked.saleChange, picked.before, picked.price, 0, " €/m²"],
    [
      "Affitto mensile",
      picked.rentChange,
      picked.oldRent,
      picked.rent,
      2,
      " €/m²",
    ],
  ]) {
    const box = el("div");
    box.append(
      el("small", name),
      change(v),
      el("small", "da " + euros(from, d) + " a " + euros(to, d) + per),
    );
    pair.append(box);
  }
  open.hidden = immo;
  open.onclick = () => {
    if (mode === 2) mode = 0;
    $("low").value = $("high").value = "";
    region = null;
    sel = picked.z.m;
    sinceYear = year;
    showTab("trend");
    update();
    $("trendHead").scrollIntoView({ block: "center" });
  };
  $("growthCard").replaceChildren(
    el("strong", picked.z.n),
    el(
      "p",
      immo
        ? "Annunci · " + period
        : "Zona OMI " + picked.z.c + " · " + period,
    ),
    pair,
    open,
  );

  const city = el("div", null, "growthRow"),
    cityChange = (list) => 100 * (list.at(-1) / list[year] - 1);
  city.append(
    el("strong", immo ? "Torino" : "Mediana Torino"),
    change(
      immo
        ? cityChange(IMMO.city.sale)
        : median(all.map((a) => a.saleChange)),
    ),
    change(
      immo
        ? cityChange(IMMO.city.rent)
        : median(all.map((a) => a.rentChange)),
    ),
  );
  $("growthCity").replaceChildren(city);
  $("growthCount").textContent = list.length
    ? list.length + " zone su " + all.length + " in elenco"
    : "Nessuna zona trovata. Prova ad aumentare il limite di prezzo.";
  $("growthList").replaceChildren(
    ...list.map((a) => {
      const row = el("button", null, "growthRow"),
        name = el("span", a.z.n),
        sale = el("span"),
        rent = el("span");
      name.append(el("small", a.z.full || a.z.c + " · " + abbr[a.z.m]));
      sale.append(change(a.saleChange), el("small", fmt(a.price) + " €/m²"));
      rent.append(change(a.rentChange), el("small", fmt(a.rent, 2) + " €/m²"));
      row.append(name, sale, rent);
      row.setAttribute("aria-pressed", String(a === picked));
      row.dataset.zone = a.z.c;
      row.onclick = () => {
        pickGrowth(a.z.c);
        $("growthList")
          .querySelector('[data-zone="' + a.z.c + '"]')
          ?.focus({ preventScroll: true });
      };
      return row;
    }),
  );
}
function drawFrame() {
  const { all, codes, keep, range } = growthScene,
    year = growthSince(),
    shown = growthLong ? growthData(year, growthTime) : all;
  if (growthLong) {
    $("growthRange").min = source().first;
    $("growthRange").max = source().last;
    $("growthRange").value = growthTime;
    $("growthYear").textContent = source().label(growthTime);
    $("growthRange").setAttribute(
      "aria-valuetext",
      String(source().label(growthTime)),
    );
  }
  drawGrowth(
    shown,
    new Set(shown.filter((a) => codes.has(a.z.c) && keep(a))),
    shown.find((a) => a.z.c === growthPick),
    range,
  );
}
function pauseGrowth() {
  cancelAnimationFrame(growthRun);
  growthRun = 0;
  $("growthPlay").textContent = "▶";
  $("growthPlay").setAttribute("aria-label", "Riproduci");
}
function playGrowth() {
  const { first, last, perMs } = source();
  if (growthTime >= last) growthTime = first;
  $("growthPlay").textContent = "❚❚";
  $("growthPlay").setAttribute("aria-label", "Pausa");
  let before = performance.now(),
    wait = growthTime === first ? 700 : 0;
  const step = (now) => {
    if (!growthOpen() || !growthLong) return pauseGrowth();
    const dt = Math.max(0, Math.min(80, now - before));
    before = now;
    if (wait > 0) wait -= dt;
    else growthTime = Math.min(last, growthTime + dt * perMs);
    drawFrame();
    if (growthTime >= last) pauseGrowth();
    else growthRun = requestAnimationFrame(step);
  };
  cancelAnimationFrame(growthRun);
  growthRun = requestAnimationFrame(step);
}
// Con un altro periodo o un'altra fonte la vista animata riparte dall'inizio.
function restartGrowth() {
  growthSpots.clear();
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  growthTime = growthLong && !still ? source().first : source().last;
}
function switchGrowthSource(next) {
  pauseGrowth();
  source().pick = growthPick;
  growthPick = SOURCES[next].pick;
  growthSpots.clear();
  growthTime = growthLong ? SOURCES[next].first : SOURCES[next].last;
}
function setGrowth(long) {
  if (long === growthLong) return;
  pauseGrowth();
  growthLong = long;
  openGrowth();
}
// Disegna la scheda e fa partire il filmato. Chi preferisce meno movimento
// vede l'ultimo periodo e usa il cursore.
function openGrowth() {
  restartGrowth();
  renderGrowth();
  autoplayGrowth();
}
function autoplayGrowth() {
  if (growthLong && growthTime !== source().last) playGrowth();
}
function pickGrowth(code) {
  growthPick = code;
  renderGrowth();
  $("growthCard").scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function drawGrowth(all, listed, picked, range = all) {
  const box = $("growthPlot"),
    W0 = box.clientWidth,
    H0 = box.clientHeight;
  if (W0 < 50 || H0 < 50) return;
  const NS = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(NS, "svg"),
    add = (tag, attrs, text) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      if (text != null) n.textContent = text;
      svg.append(n);
      return n;
    },
    narrow = W0 < 520,
    L = 46,
    R = W0 - 12,
    T = 26,
    B = H0 - 44,
    bounds = (values, step) => [
      Math.floor((Math.min(0, ...values) - step / 8) / step) * step,
      Math.ceil((Math.max(0, ...values) + step / 8) / step) * step,
    ],
    stepOf = (values) => {
      const span = Math.max(0, ...values) - Math.min(0, ...values);
      return [2, 4, 5, 10, 20].find((n) => span / n <= 6) || 40;
    },
    sales = range.map((a) => a.saleChange),
    rents = range.map((a) => a.rentChange),
    sx = stepOf(sales),
    sy = stepOf(rents),
    [x0, x1] = bounds(sales, sx),
    [y0, y1] = bounds(rents, sy),
    X = (v) => L + ((R - L) * (v - x0)) / (x1 - x0),
    Y = (v) => B - ((B - T) * (v - y0)) / (y1 - y0);
  svg.setAttribute("viewBox", "0 0 " + W0 + " " + H0);
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    (growthLong ? source().label(growthTime) + ". " : "") +
      "Variazione dei prezzi e degli affitti in " +
      all.length +
      " zone OMI. Gli stessi valori sono nell’elenco.",
  );
  add("rect", {
    class: "up",
    x: X(0),
    y: T,
    width: R - X(0),
    height: Y(0) - T,
  });
  for (let v = x0; v <= x1; v += sx) {
    add("path", { class: v ? "grid" : "zero", d: `M${X(v)} ${T}V${B}` });
    // Sul telefono, con molte tacche, si scrive una cifra sì e una no.
    if (!narrow || (x1 - x0) / sx <= 6 || Math.round(v / sx) % 2 === 0)
      add(
        "text",
        { x: X(v), y: B + 18, "text-anchor": v === x1 ? "end" : "middle" },
        signed(v),
      );
  }
  for (let v = y0; v <= y1; v += sy) {
    add("path", { class: v ? "grid" : "zero", d: `M${L} ${Y(v)}H${R}` });
    add("text", { x: L - 8, y: Y(v) + 4, "text-anchor": "end" }, signed(v));
  }
  add("text", { class: "axis", x: 2, y: 13 }, "↑ Variazione degli affitti");
  add(
    "text",
    { class: "axis", x: R, y: H0 - 6, "text-anchor": "end" },
    "Variazione dei prezzi →",
  );

  if (growthLong)
    add(
      "text",
      { class: "bigYear", x: L + 12, y: T + 44 },
      source().year(growthTime),
    );

  growthDots = all.map((a) => ({
    a,
    x: X(a.saleChange),
    y: Y(a.rentChange),
  }));
  const level = (d) => (d.a === picked ? 2 : listed.has(d.a) ? 1 : 0);
  for (const d of [...growthDots].sort((a, b) => level(a) - level(b))) {
    if (d.a === picked)
      add("circle", { class: "ring", cx: d.x, cy: d.y, r: narrow ? 10 : 13 });
    add("circle", {
      class: ["other", "listed", "picked"][level(d)],
      cx: d.x,
      cy: d.y,
      r: (narrow ? 5 : 7) + (d.a === picked ? 1 : 0),
    });
  }

  // Nomi: quanti ne stanno senza coprire punti o altri nomi. Prima la zona scelta,
  // poi quelle in elenco, dalle più lontane dal gruppo. Chi non ha posto accanto
  // al proprio punto va un poco più in là, con un filo che lo collega.
  const pen = document.createElement("canvas").getContext("2d"),
    used = [],
    lines = [],
    radius = narrow ? 5 : 7,
    far = (d) =>
      Math.hypot(d.a.saleChange / (x1 - x0), d.a.rentChange / (y1 - y0)),
    // Distanza di un punto da un rettangolo.
    away = (px, py, b) =>
      Math.hypot(
        Math.max(b.x - px, 0, px - b.x - b.w),
        Math.max(b.y - py, 0, py - b.y - b.h),
      ),
    free = (b, own) =>
      b.x > L + 2 &&
      b.x + b.w < R &&
      b.y > T &&
      b.y + b.h < B - 2 &&
      !used.some(
        (u) =>
          b.x < u.x + u.w + 4 &&
          b.x + b.w + 4 > u.x &&
          b.y < u.y + u.h + 1 &&
          b.y + b.h + 1 > u.y,
      ) &&
      !growthDots.some((o) => o !== own && away(o.x, o.y, b) < radius + 3) &&
      !lines.some(([px, py]) => away(px, py, b) < 2),
    // Punti lungo il filo fra il punto e il nome; null se attraversa qualcosa.
    thread = (d, b) => {
      const ex = Math.max(b.x, Math.min(d.x, b.x + b.w)),
        ey = Math.max(b.y, Math.min(d.y, b.y + b.h)),
        out = [];
      for (let k = 1; k < 10; k++) {
        const px = d.x + ((ex - d.x) * k) / 10,
          py = d.y + ((ey - d.y) * k) / 10;
        if (
          used.some((u) => away(px, py, u) < 1) ||
          growthDots.some(
            (o) =>
              o !== d &&
              Math.hypot(o.x - d.x, o.y - d.y) > radius &&
              Math.hypot(o.x - px, o.y - py) < radius,
          )
        )
          return null;
        out.push([px, py]);
      }
      return { ex, ey, out };
    },
    order = [...growthDots].sort(
      (a, b) =>
        (b.a === picked) - (a.a === picked) ||
        (growthLong ? 0 : level(b) - level(a) || far(b) - far(a)),
    );
  pen.font = "600 " + (narrow ? 11 : 12) + "px system-ui";
  const named = new Set();
  // Prima chi può restare dov'era, poi tutti gli altri.
  for (const reach of [null, ...(narrow ? [0] : [0, 14, 28, 44])]) {
    for (const d of order) {
      const kept = growthLong ? growthSpots.get(d.a.z.c) : null;
      if (named.has(d) || (reach === null && !kept)) continue;
      const far_ = reach ?? kept.reach,
        w = pen.measureText(d.a.z.n).width,
        gap = (d.a === picked ? 18 : radius + 4) + far_,
        up = (radius + 3 + far_) * 0.8,
        spots = [
          [gap, -6],
          [-gap - w, -6],
          [-w / 2, -gap - 12],
          [-w / 2, gap],
          [up, -up - 12],
          [-up - w, -up - 12],
          [up, up],
          [-up - w, up],
        ]
          .map(([ox, oy]) => ({ x: d.x + ox, y: d.y + oy, w, h: 12 }))
          .map((b, side) => ({ b, side })),
        spot = (reach === null ? [spots[kept.side]] : spots)
          .map((s) => ({ ...s, t: far_ ? thread(d, s.b) : null }))
          .find(({ b, t }) => free(b, d) && (!far_ || t));
      if (!spot) continue;
      const { b, t, side } = spot;
      growthSpots.set(d.a.z.c, { reach: far_, side });
      named.add(d);
      used.push(b);
      if (t) {
        lines.push(...t.out);
        add("path", { class: "leader", d: `M${d.x} ${d.y}L${t.ex} ${t.ey}` });
      }
      const label = add(
        "text",
        {
          class: d.a === picked ? "name on" : "name",
          x: b.x,
          y: b.y + 10,
        },
        d.a.z.n,
      );
      if (narrow) label.style.fontSize = "11px";
    }
  }
  // I fili stanno sotto i punti.
  const firstDot = svg.querySelector("circle");
  for (const line of svg.querySelectorAll(".leader"))
    svg.insertBefore(line, firstDot);
  $("growthTip").hidden = true;
  box.replaceChildren(svg);
}
function initGrowth() {
  const box = $("growthPlot"),
    tip = $("growthTip"),
    near = (e) => {
      const q = box.getBoundingClientRect(),
        x = e.clientX - q.left,
        y = e.clientY - q.top;
      let best = null,
        gap = 24;
      for (const d of growthDots) {
        const n = Math.hypot(d.x - x, d.y - y);
        if (n < gap) [best, gap] = [d, n];
      }
      return best;
    };
  $("tabGrowth").onclick = () => showTab("growth");
  $("growthRecent").onclick = () => setGrowth(false);
  $("growthLong").onclick = () => setGrowth(true);
  $("growthPlay").onclick = () => (growthRun ? pauseGrowth() : playGrowth());
  $("growthRange").oninput = () => {
    pauseGrowth();
    growthTime = +$("growthRange").value;
    drawFrame();
  };
  for (const id of ["growthFrom", "growthSort", "growthFilter", "growthMax"])
    $(id).oninput = renderGrowth;
  box.onclick = (e) => {
    const d = near(e);
    if (d) pickGrowth(d.a.z.c);
  };
  box.onpointermove = (e) => {
    const d = e.pointerType === "mouse" && near(e);
    tip.hidden = !d;
    box.style.cursor = d ? "pointer" : "";
    if (!d) return;
    tip.replaceChildren(
      el("b", d.a.z.n),
      el("span", "Vendita " + signed(d.a.saleChange, 1)),
      el("span", "Affitto " + signed(d.a.rentChange, 1)),
    );
    tip.style.left =
      Math.max(
        0,
        Math.min(box.clientWidth - tip.offsetWidth, d.x - tip.offsetWidth / 2),
      ) + "px";
    tip.style.top =
      (d.y > tip.offsetHeight + 18 ? d.y - tip.offsetHeight - 16 : d.y + 16) +
      "px";
  };
  box.onpointerleave = () => (tip.hidden = true);
  new ResizeObserver(() => growthOpen() && renderGrowth()).observe(box);
  wideGrowth.addEventListener("change", () => {
    placeGrowth();
    if (growthOpen()) renderGrowth();
    renderLede();
  });
  function openLink() {
    if (location.hash !== "#crescita") return;
    showTab("growth");
    if (!wideGrowth.matches) $("tabGrowth").scrollIntoView({ block: "start" });
  }
  openLink();
  window.addEventListener("hashchange", openLink);
}
