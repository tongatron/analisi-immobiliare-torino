const $ = (id) => document.getElementById(id),
  cv = $("map"),
  ctx = cv.getContext("2d"),
  img = new Image(),
  rows = DATA.rows,
  labels = ["Vendita", "Affitto", "Resa lorda"],
  abbr = [
    "Centro",
    "Crocetta",
    "Gran Madre",
    "Superga",
    "San Paolo",
    "Lingotto",
    "Vanchiglia",
    "Aurora",
    "Falchera",
    "Borgo Vittoria",
    "Lucento",
    "Parella",
    "Santa Rita",
    "San Donato",
    "Sassi",
    "Mirafiori Sud",
    "San Salvario",
    "Barriera e Rebaudengo",
  ];
let mode = 0,
  sel = 7,
  asc = false,
  angle = 0,
  zoom = 1,
  dx = 0,
  dy = 0,
  W,
  H,
  drag = null,
  items = [],
  hover = -1,
  anim = 0;
const fmt = (x, n = 0) =>
    x.toLocaleString("it-IT", {
      minimumFractionDigits: n,
      maximumFractionDigits: n,
    }),
  num = (x, m = mode) =>
    Number.isFinite(x)
      ? fmt(x, m ? 2 : 0) + (m === 2 ? "%" : " €")
      : "senza dati",
  unit = () => ["€/m²", "€/m² al mese", "% annua"][mode],
  // Vendita, affitto e resa della fonte scelta. y = true: un anno prima.
  values = (r, y = false) => {
    let a, b;
    if (dataSource === "omi") {
      const u = r === DATA.city ? "city" : rows.indexOf(r),
        // Senza zone OMI abbinate (Sassi) il valore manca: NaN, mostrato «senza dati».
        at = (key) => series(u, key, "omi").at(y ? -2 : -1)?.v ?? NaN;
      [a, b] = [at("sale"), at("rent")];
    } else {
      // Il valore di un anno prima si ricava dalla variazione pubblicata.
      a = r.sale / (y ? 1 + r.saleYoY / 100 : 1);
      b = r.rent / (y ? 1 + r.rentYoY / 100 : 1);
    }
    return [a, b, (1200 * b) / a];
  },
  val = (r) => values(r)[mode],
  // Solo il portale dà lo stesso prezzo ad Aurora e a Barriera e Rebaudengo.
  shared = (r) => r.shared && dataSource === "immo",
  limits = () =>
    [0, 1]
      .flatMap((y) => rows.map((r) => values(r, y)[mode]))
      .filter(Number.isFinite),
  lo = () => Math.min(...limits()),
  hi = () => Math.max(...limits());
function calc() {
  let a = +$("sqm").value,
    v = values(rows[sel]);
  $("amount").textContent =
    a >= 1 && a <= 2000
      ? !Number.isFinite(v[mode])
        ? "senza dati"
        : mode === 0
        ? fmt(v[0] * a) + " €"
        : fmt(v[1] * a * (mode === 2 ? 12 : 1)) +
          (mode === 2 ? " €/anno" : " €/mese")
      : "Inserisci 1–2.000 m²";
  showWarning();
}
function choose(i, fromMap) {
  sel = i;
  focused = true;
  hover = -1;
  $("tip").hidden = true;
  update();
  // Dalla mappa la pagina resta ferma: i dati sono nel riquadro accanto.
  !fromMap &&
    window.innerWidth <= 820 &&
    $("area").scrollIntoView({ block: "nearest" });
}
function renderLede() {
  if (growthLede()) return;
  const order = rows
      .map((r, i) => ({ v: val(r), i }))
      .filter((p) => Number.isFinite(p.v) && (!region || region.has(p.i)))
      .sort((a, b) => b.v - a.v),
    top = order[0],
    last = order.at(-1),
    name = (i) => abbr[i],
    when =
      dataSource === "omi"
        ? "Quotazioni OMI, primo semestre 2026."
        : "Medie degli annunci, novembre 2026.",
    what = ["prezzo", "canone", "rendimento"][mode];
  if (filmOn()) {
    $("lede").textContent =
      "Come sono cambiati i " +
      (mode ? "canoni" : "prezzi") +
      " dal " +
      src().years[0];
    $("ledeText").textContent =
      dataSource === "immo"
        ? "Prezzi richiesti negli annunci di Immobiliare.it, mese per mese."
        : "Quotazioni OMI dell’Agenzia delle Entrate, anno per anno. Non sono i prezzi degli annunci.";
    return;
  }
  if (!order.length) {
    $("lede").textContent = "Nessun dato OMI per la scelta fatta";
    $("ledeText").textContent = when;
    return;
  }
  if (region?.size === 1) {
    const city = val(DATA.city);
    $("lede").textContent =
      name(top.i) +
      ": " +
      fmt(Math.abs(top.v / city - 1) * 100) +
      "% " +
      (top.v > city ? "sopra" : "sotto") +
      " la media di Torino";
    $("ledeText").textContent =
      num(top.v) +
      ["/m²", "/m² al mese", " lordo annuo"][mode] +
      ", contro " +
      num(city) +
      " in città. " +
      when;
    return;
  }
  $("lede").textContent = region
    ? "Nelle " +
      region.size +
      " zone scelte il " +
      what +
      " cambia fino a " +
      fmt(top.v / last.v, 1) +
      " volte"
    : ["Prezzi delle case", "Affitti", "Rendimenti degli affitti"][mode] +
      " a Torino, zona per zona";
  $("ledeText").textContent =
    "Massimo in " +
    name(top.i) +
    ": " +
    num(top.v) +
    ["/m²", "/m² al mese", " lordo annuo"][mode] +
    ". Minimo in " +
    name(last.i) +
    ": " +
    num(last.v) +
    ". " +
    when;
}
function update() {
  filterRows();
  renderLede();
  $("trend").innerHTML = [true, false]
    .map((y) => {
      const x = values(rows[sel], y)[mode];
      return (
        "<div><span>" +
        (dataSource === "omi" ? "" : "Nov ") +
        (y ? "2025" : "2026") +
        '</span><i style="width:' +
        ((100 * x) / hi() || 0) +
        '%"></i><b>' +
        num(x) +
        "</b></div>"
      );
    })
    .join("");
  let r = rows[sel],
    v = values(r),
    d = (values(r, false)[mode] / values(r, true)[mode] - 1) * 100,
    city = val(DATA.city);
  const omiNow = dataSource === "omi";
  $("caption").textContent =
    (omiNow ? "1° semestre 2026" : "Novembre 2026") + " / " + labels[mode];
  $("area").textContent = r.name;
  $("price").innerHTML =
    num(v[mode]) +
    (Number.isFinite(d)
      ? (mode === 2 ? "" : mode === 0 ? "/m²" : "/m² mese") +
        '<em class="' +
        (d < 0 ? "neg" : "") +
        '">' +
        (d >= 0 ? "+" : "") +
        fmt(d, 1) +
        (omiNow ? "% sul 2025</em>" : "% annuo</em>")
      : "");
  // Aurora e Barriera hanno lo stesso prezzo sul portale, ma valori OMI diversi.
  $("splitNote").hidden = !shared(r);
  if (shared(r)) {
    const omi = (i) =>
      euro(series(i, omiKey(), "omi").at(-1).v).replace(" ", "\u00a0") + "/m²";
    $("splitText").textContent =
      "Prezzo comune: Immobiliare.it pubblica un solo valore per Aurora, Barriera di Milano e Rebaudengo." +
      (mode === 2
        ? ""
        : " Le quotazioni OMI 2026 le distinguono: Aurora " +
          omi(7) +
          ", Barriera e Rebaudengo " +
          omi(17) +
          ".");
  }
  $("reference").textContent = !Number.isFinite(v[mode])
    ? "Nessuna zona OMI abbinata a questa macrozona."
    : "Torino " +
    num(city) +
    (mode === 2 ? "" : mode === 0 ? "/m²" : "/m² mese") +
    " · " +
    fmt(Math.abs(v[mode] / city - 1) * 100, 1) +
    "% " +
    (v[mode] > city ? "sopra" : "sotto") +
    " la media";
  $("stats").innerHTML = v
    .map(
      (x, i) =>
        "<div><small>" +
        ["Vendita/m²", "Affitto/m²", "Resa lorda"][i] +
        "</small><b>" +
        num(x, i) +
        "</b></div>",
    )
    .join("");
  calc();
  $("rank").replaceChildren();
  rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => visible.includes(r))
    // Le zone senza dati restano in fondo in entrambi i versi.
    .sort(
      (a, b) =>
        !Number.isFinite(val(a.r)) - !Number.isFinite(val(b.r)) ||
        (val(b.r) - val(a.r)) * (asc ? -1 : 1),
    )
    .forEach(({ r, i }) => {
      let b = document.createElement("button");
      b.className = i === sel ? "chosen" : "";
      b.innerHTML =
        "<span>" +
        r.name +
        (shared(r) ? " <small>prezzo comune</small>" : "") +
        "</span><b>" +
        num(val(r)) +
        '</b><i style="width:' +
        ((100 * val(r)) / hi() || 0) +
        '%"></i>';
      b.onclick = () => choose(i);
      $("rank").append(b);
    });
  $("sort").textContent = asc ? "Crescente" : "Decrescente";
  [...$("modes").children].forEach((b, i) =>
    b.classList.toggle("active", mode === i),
  );
  $("legend").innerHTML =
    "<b>" +
    labels[mode] +
    " · " +
    unit() +
    "</b><i></i><span>" +
    num(hi()) +
    "</span>" +
    num(lo());
  if (filmOn())
    $("legend").innerHTML =
      "<b>" +
      labels[mode] +
      (dataSource === "omi" ? " OMI · " : " annunci · ") +
      unit() +
      "</b><i></i><span>" +
      num(filmTop()) +
      "</span>" +
      num(0) +
      "<small>Bianco per le zone senza dati</small>";
  $("filmStart").hidden = filmOn() || mode === 2;
  $("filmStart").textContent =
    dataSource === "immo"
      ? "▶ Prezzi degli annunci dal 2018"
      : "▶ Valori OMI dal " + SRC.omi.first + " a oggi";
  $("omiInfo").hidden = mode === 2;
  if (!$("trendPanel").hidden) renderTrend();
  renderFocus();
  transition();
}
let heights = rows.map(() => 0);
function transition() {
  cancelAnimationFrame(anim);
  let start = performance.now(),
    from = heights.slice(),
    max = hi(),
    to = rows.map((r) => val(r) / max || 0);
  function frame(t) {
    let p = 1 - Math.pow(1 - Math.min(1, (t - start) / 420), 3);
    heights = from.map((x, i) => x + p * (to[i] - x));
    draw();
    if (p < 1) anim = requestAnimationFrame(frame);
  }
  anim = requestAnimationFrame(frame);
}
const outlineOf = (zones) => {
  const path = new Path2D();
  let sum = 0,
    cx = 0,
    cy = 0;
  for (const z of zones)
    for (const r of z.r) {
      for (let i = 0; i < r.length; i += 2) {
        if (i) path.lineTo(r[i] / 1000, r[i + 1] / 1000);
        else path.moveTo(r[i] / 1000, r[i + 1] / 1000);
        if (i + 3 < r.length) {
          const w = r[i] * r[i + 3] - r[i + 2] * r[i + 1];
          sum += w;
          cx += (r[i] + r[i + 2]) * w;
          cy += (r[i + 1] + r[i + 3]) * w;
        }
      }
      path.closePath();
    }
  return { path, x: cx / sum / 3000, y: cy / sum / 3000 };
};
const areas = rows.map((_, m) => outlineOf(ZONE.filter((z) => z.m === m)));
let unproject = () => [0, 0];
const ramp = [
  [207, 227, 250],
  [75, 145, 215],
  [12, 50, 110],
];
/* Volumi: ogni macrozona è estrusa fino al suo valore. Un bordo in comune mostra
   solo la parete fra le due altezze; gli altri partono da terra. */
const walls = (() => {
  const map = new Map();
  for (const z of ZONE)
    for (const r of z.r)
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length,
          a = r[i] + "," + r[i + 1],
          b = r[j] + "," + r[j + 1];
        if (a === b) continue;
        const key = a < b ? a + "|" + b : b + "|" + a,
          w = map.get(key);
        if (w) w.m.push(z.m);
        else
          map.set(key, {
            m: [z.m],
            p: [r[i] / 1000, r[i + 1] / 1000, r[j] / 1000, r[j + 1] / 1000],
          });
      }
  return [...map.values()].filter((w) => w.m.length < 2 || w.m[0] !== w.m[1]);
})();
const VOLUME = 1.3;
// Nel filmato i volumi sono più alti, sempre da zero: gli scarti si leggono meglio.
const FILM_VOLUME = 3.2;
// Centro e raggio della città: la vista 3D ruota attorno a questo punto.
const hub = (() => {
  const xs = walls.flatMap(({ p }) => [p[0], p[2]]),
    ys = walls.flatMap(({ p }) => [p[1], p[3]]),
    ends = (list) =>
      list.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [99, -99]),
    [l, r] = ends(xs),
    [t, b] = ends(ys),
    x = (l + r) / 2,
    y = (t + b) / 2;
  return {
    x,
    y,
    r: Math.max(...xs.map((v, i) => Math.hypot(v - x, ys[i] - y))),
  };
})();
// Etichette: se il baricentro è troppo vicino al bordo, usa il punto più interno.
areas.forEach((area, m) => {
  const own = walls.filter((w) => w.m.includes(m)).map((w) => w.p),
    room = (x, y) =>
      zoneAt(x * 1000, y * 1000)?.m === m
        ? Math.min(...own.map((p) => Math.hypot(p[0] - x, p[1] - y)))
        : 0;
  if (room(area.x, area.y) > 0.4) return;
  let best = 0;
  for (let x = -9; x < 9; x += 0.3)
    for (let y = -9; y < 9; y += 0.3) {
      const d = room(x, y);
      if (d > best) {
        best = d;
        area.x = x;
        area.y = y;
      }
    }
});
let tall = rows.map(() => 0);
function drawVolumes(ox, oy, scale, pitch) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    colors = new Map(items.map((p) => [p.i, p.col])),
    none = [236, 238, 236];
  const shade = (i, k) =>
      "rgb(" +
      (colors.get(i) || none).map((v) => Math.round(v * k)).join(",") +
      ")",
    faces = walls
      .map(({ m, p }) => {
        const hs = m.map((i) => tall[i]),
          top = Math.max(...hs),
          low = m.length > 1 ? Math.min(...hs) : 0;
        if (top - low < 0.3) return null;
        let a = [(p[0] * c - p[1] * s) * scale, (p[0] * s + p[1] * c) * scale],
          b = [(p[2] * c - p[3] * s) * scale, (p[2] * s + p[3] * c) * scale];
        if (a[0] > b[0]) [a, b] = [b, a];
        // Luce da sinistra: le pareti cambiano tono con l'orientamento.
        const slope =
          (b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
        return {
          a,
          b,
          low,
          top,
          y: a[1] + b[1],
          fill: shade(m[hs.indexOf(top)], 0.72 + 0.12 * slope),
        };
      })
      .filter(Boolean)
      .sort((p, q) => p.y - q.y),
    levels = [...new Set([0, ...tall])].sort((a, b) => a - b);
  // Dal basso in alto: un punto più alto copre sempre quelli sotto di lui.
  levels.forEach((level, n) => {
    if (n) {
      const under = levels[n - 1];
      for (const f of faces) {
        if (f.low >= level || f.top <= under) continue;
        ctx.beginPath();
        ctx.moveTo(ox + f.a[0], oy + f.a[1] * pitch - under);
        ctx.lineTo(ox + f.b[0], oy + f.b[1] * pitch - under);
        ctx.lineTo(ox + f.b[0], oy + f.b[1] * pitch - level);
        ctx.lineTo(ox + f.a[0], oy + f.a[1] * pitch - level);
        ctx.closePath();
        ctx.fillStyle = ctx.strokeStyle = f.fill;
        ctx.lineWidth = 0.7;
        ctx.fill();
        ctx.stroke();
      }
    }
    areas.forEach(({ path }, i) => {
      if (tall[i] !== level) return;
      const on = (i === sel || i === hover) && colors.has(i);
      ctx.save();
      ctx.translate(ox, oy - level);
      ctx.scale(scale, scale * pitch);
      ctx.rotate(angle);
      ctx.lineJoin = "round";
      ctx.strokeStyle = on ? "#15191c" : "#fff";
      ctx.lineWidth = (on ? 5 : 2) / scale;
      ctx.stroke(path);
      ctx.fillStyle = shade(i, 1);
      ctx.fill(path);
      ctx.strokeStyle = "#ffffff80";
      ctx.lineWidth = 0.6 / scale;
      ctx.stroke(path);
      if (img.naturalWidth) {
        ctx.clip(path);
        ctx.globalAlpha = 0.3;
        ctx.drawImage(img, -9, -9, 18, 18);
      }
      ctx.restore();
    });
  });
  // Contorno leggero anche dove un volume più alto copre la zona scelta.
  if (colors.has(sel)) {
    ctx.save();
    ctx.translate(ox, oy - tall[sel]);
    ctx.scale(scale, scale * pitch);
    ctx.rotate(angle);
    ctx.strokeStyle = "#15191c99";
    ctx.lineWidth = 1.5 / scale;
    ctx.beginPath();
    for (const { m, p } of walls)
      if (m.includes(sel)) {
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(p[2], p[3]);
      }
    ctx.stroke();
    ctx.restore();
  }
}
// Macrozona visibile in quel punto: si scende dalla quota più alta.
const frontZone = (x, y) => {
  for (let h = Math.max(...tall); h > -1; h -= 1) {
    const z = zoneAt(...unproject(x, y + h).map((v) => v * 1000));
    if (z && tall[z.m] >= h - 0.5) return z.m;
  }
  return -1;
};
const volumeHit = (x, y) => {
  const m = frontZone(x, y);
  return m >= 0 && visible.includes(rows[m]) ? m : -1;
};
function draw() {
  if (!W) return;
  const c = Math.cos(angle),
    s = Math.sin(angle),
    pitch = 0.66,
    small = W < 550,
    scale = Math.min(W / (1.9 * hub.r), (H - ninety()) / (1.45 * hub.r)) * zoom,
    ox = W * 0.49 + dx - (hub.x * c - hub.y * s) * scale,
    // Durante il filmato la città scende un poco, per fare posto ai volumi.
    lift = filmOn() ? (FILM_VOLUME - VOLUME) * 0.12 * scale : 0,
    oy = H * 0.53 + dy + lift - (hub.x * s + hub.y * c) * scale * pitch;
  function ninety() {
    return small ? 110 : 94;
  }
  const project = (x, y) => [
    ox + (x * c - y * s) * scale,
    oy + (x * s + y * c) * scale * pitch,
  ];
  unproject = (u, v) => {
    const a = (u - ox) / scale,
      b = (v - oy) / scale / pitch;
    return [a * c + b * s, b * c - a * s];
  };
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale * pitch);
  ctx.rotate(angle);
  ctx.strokeStyle = "#15191c0a";
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  for (let i = -12; i <= 12; i++) {
    ctx.moveTo(-12, i);
    ctx.lineTo(12, i);
    ctx.moveTo(i, -12);
    ctx.lineTo(i, 12);
  }
  ctx.stroke();
  ctx.restore();
  let low = lo(),
    high = hi(),
    pal = ramp;
  const ceiling = filmOn() ? filmTop() : 1,
    filmHeight = (u) => ((filmValue(u) ?? 0) / ceiling) * scale * FILM_VOLUME,
    filmColor = (u) => {
      const v = filmValue(u);
      return v == null ? [250, 250, 248] : tint((2 * v) / ceiling);
    };
  const tint = (t) => {
    const j = t < 1 ? 0 : 1;
    return pal[j].map((v, k) => v + (pal[j + 1][k] - v) * (t - j));
  };
  items = rows
    .map((r, i) => {
      let [x, y] = project((r.lon - 7.678) * 78.6, (45.068 - r.lat) * 111.12),
        h = filmOn() ? filmHeight(i) : heights[i] * scale * VOLUME,
        col = filmOn()
          ? filmColor(i)
          : Number.isFinite(val(r))
          ? tint(((val(r) - low) / (high - low)) * 2)
          : [250, 250, 248];
      if (focused && i === sel) col = [236, 151, 48];
      return {
        x,
        y,
        h,
        i,
        col,
      };
    })
    .filter((p) => visible.includes(rows[p.i]))
    .sort((a, b) => a.y - b.y);
  tall = rows.map((_, i) => items.find((p) => p.i === i)?.h ?? 0);
  drawVolumes(ox, oy, scale, pitch);
  drawNames();
  drawHome(project);
  function drawNames() {
    let used = [];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let { h, i } of [...items].sort(
      (a, b) =>
        (b.i === hover) * 3 +
        (b.i === sel) * 2 -
        (a.i === hover) * 3 -
        (a.i === sel) * 2,
    )) {
      const amount = filmOn()
        ? filmValue(i) == null
          ? "senza dati"
          : num(filmValue(i))
        : num(val(rows[i]));
      let selected = i === sel || i === hover,
        txt = abbr[i] + (selected ? "  " + amount : ""),
        [x, yy] = project(areas[i].x, areas[i].y);
      yy -= h;
      // Il nome della zona evidenziata sta sopra, per non coprirla.
      if (focused && i === sel) yy = Math.max(14, yy - 30);
      ctx.font =
        (selected ? "bold " : "600 ") + (small ? 12 : 13) + "px system-ui";
      let width = ctx.measureText(txt).width + 14,
        xx = Math.min(W - width / 2 - 3, Math.max(width / 2 + 3, x));
      if (small && !selected && yy < 110) continue;
      if (
        x < 0 ||
        x > W ||
        yy < 0 ||
        yy > H ||
        (!selected &&
          used.some(
            ([a, b, w]) =>
              Math.abs(a - xx) < (w + width) / 2 && Math.abs(b - yy) < 26,
          ))
      )
        continue;
      used.push([xx, yy, width]);
      if (selected) {
        ctx.fillStyle = "#15191c";
        ctx.beginPath();
        ctx.roundRect(xx - width / 2, yy - 12, width, 24, 5);
        ctx.fill();
      } else {
        ctx.lineJoin = "round";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#ffffffe0";
        ctx.strokeText(txt, xx, yy);
      }
      ctx.fillStyle = selected ? "#fff" : "#15191c";
      ctx.fillText(txt, xx, yy);
    }
  }
}
function resize() {
  let d = Math.min(2, devicePixelRatio);
  W = cv.clientWidth;
  H = cv.clientHeight;
  cv.width = W * d;
  cv.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  draw();
}
// Macrozona sotto il puntatore, anche se al momento è esclusa.
const anyZone = frontZone,
  hit = volumeHit;
cv.onpointerdown = (e) => {
  cv.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, a: angle, dx, dy };
  $("tip").hidden = true;
};
cv.onpointermove = (e) => {
  if (drag) {
    let u = e.clientX - drag.x,
      v = e.clientY - drag.y;
    if (e.shiftKey || zoom > 1.3) {
      dx = drag.dx + u;
      dy = drag.dy + v;
    } else angle = drag.a + u * 0.008;
    draw();
    return;
  }
  hover = hit(e.offsetX, e.offsetY);
  const t = $("tip");
  t.hidden = hover < 0;
  if (hover >= 0) {
    t.style.left = Math.max(0, Math.min(W - 232, e.offsetX + 12)) + "px";
    t.style.top = Math.max(4, e.offsetY - 105) + "px";
    t.textContent = filmOn()
      ? filmTip(hover)
      : rows[hover].name +
        (Number.isFinite(val(rows[hover]))
          ? " · " +
            fmt(val(rows[hover]), mode ? 2 : 0) +
            " " +
            unit() +
            (shared(rows[hover]) ? " · prezzo comune" : "") +
            " · Δ " +
            fmt(annual(rows[hover]), 1) +
            "%"
          : " · senza dati");
  }
  draw();
};
cv.onpointerup = (e) => {
  if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) {
    if (e.shiftKey) {
      const z = anyZone(e.offsetX, e.offsetY);
      if (z >= 0) toggleZone(z);
      drag = null;
      return;
    }
    let i = hit(e.offsetX, e.offsetY);
    if (i >= 0) {
      if ($("trendPanel").hidden && $("homePanel").hidden) showTab("zone");
      // Un secondo clic sulla stessa zona toglie l'evidenza.
      if (focused && i === sel) clearFocus();
      else choose(i, true);
    } else clearFocus();
  }
  drag = null;
};
cv.onpointercancel = () => {
  drag = null;
};
cv.onpointerleave = () => {
  hover = -1;
  $("tip").hidden = true;
  draw();
};
function filmTip(u) {
  const v = filmValue(u),
    d = filmChange(u);
  return (
    rows[u].name +
    " · " +
    src().label(film) +
    ": " +
    (v == null
      ? "senza dati"
      : num(v) + "/m²" + (dataSource === "omi" ? " OMI" : "")) +
    (d == null || !filmStarted()
      ? ""
      : " · " + signed(d) + " dal " + src().years[0])
  );
}
function scaleBy(f) {
  zoom = Math.max(0.65, Math.min(4, zoom * f));
  draw();
}
cv.onwheel = (e) => {
  e.preventDefault();
  scaleBy(Math.exp(-e.deltaY * 0.001));
};
$("plus").onclick = () => scaleBy(1.23);
$("minus").onclick = () => scaleBy(1 / 1.23);
$("turn").onclick = () => {
  angle += Math.PI / 6;
  draw();
};
$("reset").onclick = () => {
  dx = dy = angle = 0;
  zoom = 1;
  angle = 1.05;
  draw();
};
[...$("modes").children].forEach(
  (b, i) =>
    (b.onclick = () => {
      if (mode !== i) $("low").value = $("high").value = "";
      mode = i;
      if (i === 2) stopFilm();
      update();
    }),
);
$("sort").onclick = () => {
  asc = !asc;
  update();
};
$("sqm").oninput = calc;
$("sources").onclick = () => $("dialog").showModal();
initAnalysis();
initPicker();
initFilm();
initFocus();
angle = 1.05;
$("modeInfo").onclick = () => $("modeSource").showModal();
$("omiInfo").onclick = () =>
  $(dataSource === "omi" ? "omiSource" : "priceSource").showModal();
img.onload = draw;
img.src = "strade.png";
new ResizeObserver(resize).observe(cv);
resize();
update();
initTrend();
initTabs();
initHome();
// La mappa parte animata, salvo su un'altra scheda o se si preferisce meno movimento.
if (
  !$("zonePanel").hidden &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches
)
  startFilm(true);
