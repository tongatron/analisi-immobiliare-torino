// Confronto diretto fra zone OMI che hanno dati validi in entrambi i periodi.
function growthData(year) {
  const start = OMI.years.indexOf(year);
  return OMI.zones.flatMap((z) => {
    const price = z.sale.at(-1),
      rent = z.rent.at(-1),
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
let growthPick = "C8",
  growthDots = [];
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
  const year = +$("growthFrom").value,
    all = growthData(year);
  $("lede").textContent = "Dove cresce il valore delle case?";
  $("ledeText").textContent =
    "In " +
    all.filter(bothUp).length +
    " zone su " +
    all.length +
    " aumentano sia le quotazioni di vendita sia i canoni. Dati OMI, dal " +
    year +
    " al primo semestre 2026.";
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
  const year = +$("growthFrom").value,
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
  drawGrowth(all, new Set(list), picked);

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
    el("p", "Zona OMI " + picked.z.c + " · " + year + " → 1° semestre 2026"),
    pair,
    open,
  );

  const city = el("div", null, "growthRow");
  city.append(
    el("strong", "Mediana Torino"),
    change(median(all.map((a) => a.saleChange))),
    change(median(all.map((a) => a.rentChange))),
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
      name.append(el("small", a.z.c + " · " + abbr[a.z.m]));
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
function pickGrowth(code) {
  growthPick = code;
  renderGrowth();
  $("growthCard").scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function drawGrowth(all, listed, picked) {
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
    sales = all.map((a) => a.saleChange),
    rents = all.map((a) => a.rentChange),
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

  // Nomi: prima la zona scelta, poi quelle più lontane dal gruppo, se c'è posto.
  const pen = document.createElement("canvas").getContext("2d"),
    used = [],
    far = (d) =>
      Math.hypot(d.a.saleChange / (x1 - x0), d.a.rentChange / (y1 - y0));
  pen.font = "600 12px system-ui";
  for (const d of [...growthDots].sort(
    (a, b) => (b.a === picked) - (a.a === picked) || far(b) - far(a),
  )) {
    if (used.length >= (narrow ? 4 : 11)) break;
    const w = pen.measureText(d.a.z.n).width,
      off = d.a === picked ? 18 : 12,
      spots = [
        [d.x + off, d.y + 4],
        [d.x - off - w, d.y + 4],
        [d.x - w / 2, d.y - off],
        [d.x - w / 2, d.y + off + 9],
      ].filter(
        ([x, y]) =>
          x > L + 2 &&
          x + w < R &&
          y > T + 10 &&
          y < B - 2 &&
          !used.some(
            (u) =>
              x < u.x + u.w + 8 && x + w + 8 > u.x && Math.abs(y - u.y) < 17,
          ),
      ),
      clear = spots.find(
        ([x, y]) =>
          !growthDots.some(
            (o) =>
              o !== d &&
              o.x > x - 9 &&
              o.x < x + w + 9 &&
              Math.abs(o.y - y + 4) < 13,
          ),
      ),
      spot = clear || (d.a === picked && spots[0]);
    if (!spot) continue;
    used.push({ x: spot[0], y: spot[1], w });
    add(
      "text",
      {
        class: d.a === picked ? "name on" : "name",
        x: spot[0],
        y: spot[1],
      },
      d.a.z.n,
    );
  }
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
