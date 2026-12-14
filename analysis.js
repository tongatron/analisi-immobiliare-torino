// Le fasce usano la stessa precisione della classifica.
let visible = [],
  region = null;
const annual = (r) =>
  100 * (values(r, false)[mode] / values(r, true)[mode] - 1);
const displayValue = (r) => +val(r).toFixed(mode ? 2 : 0);
function filterRows() {
  const source = rows.filter((r, i) => !region || region.has(i));
  const min = $("low").value === "" ? -Infinity : +$("low").value;
  const max = $("high").value === "" ? Infinity : +$("high").value;
  // Senza limiti restano visibili anche le zone senza dati.
  const open = min === -Infinity && max === Infinity;
  visible = source.filter((r) => {
    const v = displayValue(r);
    return Number.isNaN(v) ? open : v >= min && v <= max;
  });
  if (visible.length && !visible.includes(rows[sel])) {
    sel = rows.indexOf(visible[0]);
    focused = false;
  }
  document.querySelector(".pad").hidden = !visible.length;
  $("sort").hidden = !visible.length;
  $("count").textContent = visible.length + " di " + rows.length;
  $("rankTitle").textContent = visible.length
    ? "Macrozone · " + visible.length
    : "Nessuna zona trovata";
  $("rangeTitle").textContent = labels[mode] + " · " + unit();
  const sorted = visible
      .map(val)
      .filter(Number.isFinite)
      .sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2);
  $("summary").textContent = sorted.length
    ? "Mediana delle zone visibili · " +
      num((sorted[mid] + sorted[sorted.length - 1 - mid]) / 2)
    : "Amplia l’intervallo o azzera i filtri.";
  const factor = mode ? 100 : 1,
    start = Math.floor(lo() * factor),
    step = Math.ceil((hi() * factor - start + 1) / 10);
  $("hist").replaceChildren();
  const bins = Array.from({ length: 10 }, (_, i) => {
    const a = (start + i * step) / factor,
      b = (start + (i + 1) * step - 1) / factor;
    return {
      a,
      b,
      n: source.filter((r) => displayValue(r) >= a && displayValue(r) <= b)
        .length,
    };
  });
  const peak = Math.max(1, ...bins.map((b) => b.n));
  for (const { a, b, n } of bins) {
    const button = document.createElement("button");
    button.title = num(a) + " – " + num(b) + " · " + n + " macrozone";
    button.setAttribute("aria-label", button.title);
    button.disabled = !n;
    button.textContent = n || "";
    button.style.height = (n ? 15 + (27 * n) / peak : 3) + "px";
    button.style.opacity = b < min || a > max ? ".35" : "1";
    button.onclick = () => {
      $("low").value = a;
      $("high").value = b;
      update();
    };
    $("hist").append(button);
  }
  $("unbrush").hidden = !region;
  renderPicker();
  hover = -1;
  $("tip").hidden = true;
}
function showWarning() {
  $("warning").textContent =
    (mode === 2 ? "Canone lordo annuo" : "Importo") +
    " calcolato sulla media dell’intera macrozona. La simulazione non valuta il singolo immobile.";
}
function initAnalysis() {
  for (const id of ["low", "high"]) $(id).oninput = update;
  $("unbrush").onclick = () => {
    region = null;
    update();
  };
  $("clear").onclick = () => {
    $("search").value = $("low").value = $("high").value = "";
    searchPicker();
    focused = false;
    $("unbrush").click();
  };
}
