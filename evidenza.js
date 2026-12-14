// Zona evidenziata sulla mappa: cifra e andamento della fonte scelta.
let focused = false;
// Serie della misura scelta. La resa si ricava da affitti e prezzi dello stesso anno.
function focusSeries(u) {
  if (mode !== 2) return series(u);
  const sale = series(u, "sale");
  return series(u, "rent").flatMap((p) => {
    const s = sale.find((q) => q.y === p.y);
    return s ? [{ y: p.y, v: (1200 * p.v) / s.v }] : [];
  });
}
function clearFocus() {
  if (!focused) return;
  focused = false;
  renderFocus();
  draw();
}
function renderFocus() {
  const on = focused && visible.includes(rows[sel]);
  $("focusCard").hidden = !on;
  $("focusHint").hidden = on;
  if (!on) return;
  const r = rows[sel],
    data = focusSeries(sel),
    s = src(),
    shown = filmOn() ? filmValue(sel) : val(r),
    change = annual(r),
    per = ["/m²", "/m² al mese", ""][mode];
  $("focusName").textContent = abbr[sel];
  $("focusValue").textContent = Number.isFinite(shown)
    ? num(shown) + per
    : "Senza dati";
  $("focusYear").textContent =
    filmOn() || !Number.isFinite(change)
      ? ""
      : (change < 0 ? "▼ " : "▲ ") +
        signed(change, 1) +
        (dataSource === "omi" ? " sul 2025" : " annuo");
  $("focusYear").className = change < 0 ? "neg" : "";
  $("focusNote").textContent = filmOn()
    ? (dataSource === "omi" ? "Quotazione OMI, " : "Annunci, ") + s.label(film)
    : dataSource === "omi"
      ? "Quotazione OMI, 1° semestre 2026"
      : "Annunci, novembre 2026" + (shared(r) ? " · prezzo comune" : "");
  // La scheda Andamento copre vendita e affitto, non la resa.
  $("focusMore").hidden = mode === 2 || data.length < 2;
  if (data.length < 2) {
    $("focusPlot").replaceChildren();
    $("focusText").textContent = "Storico non disponibile per questa zona.";
    return;
  }
  const W0 = $("focusPlot").clientWidth || 208,
    H0 = 66,
    top = Math.max(...data.map((p) => p.v)),
    low = Math.min(...data.map((p) => p.v)),
    first = data[0],
    last = data.at(-1),
    X = (y) => 4 + ((W0 - 8) * (y - first.y)) / (last.y - first.y),
    Y = (v) => 44 - (38 * (v - low)) / (top - low || 1),
    at = filmOn() ? Math.max(first.y, film) : last.y,
    value = filmOn() ? (filmValue(sel, at) ?? first.v) : last.v,
    brief = (v) => num(v).replace(" ", "\u00a0");
  $("focusPlot").innerHTML =
    `<svg viewBox="0 0 ${W0} ${H0}" role="img" aria-label="Andamento ${s.name} da ${s.label(first.y)} a ${s.label(last.y)}">` +
    `<path class="base" d="M4 48H${W0 - 4}"/>` +
    `<path d="M${data.map((p) => X(p.y).toFixed(1) + " " + Y(p.v).toFixed(1)).join("L")}"/>` +
    `<circle cx="${X(at)}" cy="${Y(value)}" r="4.5"/>` +
    `<text x="4" y="62">${s.label(first.y)}: ${brief(first.v)}</text>` +
    `<text x="${W0 - 4}" y="62" text-anchor="end">${s.label(last.y)}: ${brief(last.v)}</text></svg>`;
  const kind = dataSource === "omi" ? "OMI" : "annunci";
  $("focusText").textContent =
    mode === 2
      ? "Resa " +
        kind +
        ": " +
        (last.v >= first.v ? "+" : "−") +
        fmt(Math.abs(last.v - first.v), 1) +
        " punti dal " +
        s.years[0]
      : "Andamento " +
        kind +
        ": " +
        signed(100 * (last.v / first.v - 1)) +
        " dal " +
        s.years[0];
}
function initFocus() {
  $("focusClose").onclick = clearFocus;
  $("focusMore").onclick = () => {
    showTab("trend");
    if (window.innerWidth <= 820)
      $("tabTrend").scrollIntoView({ block: "start" });
  };
  document.addEventListener("keydown", (e) => {
    if (
      e.key === "Escape" &&
      !$("picker").open &&
      !document.querySelector("dialog[open]")
    )
      clearFocus();
  });
}
