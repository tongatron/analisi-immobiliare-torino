// I prezzi nel tempo: i volumi 3D seguono le serie OMI dal primo all'ultimo anno.
// film = anno mostrato (con decimali fra un anno e l'altro), null quando è spento.
let film = null,
  filmRun = 0;
const FIRST = OMI_YEARS[0],
  LAST = OMI_YEARS.at(-1),
  filmOn = () => film != null;
// Valore di una zona nell'anno mostrato, con passaggio graduale fra due anni.
function filmValue(u, y = film) {
  const s = series(u),
    b = s.find((p) => p.y >= y - 1e-6),
    a = s.findLast((p) => p.y <= y + 1e-6);
  if (!a || !b) return null;
  return a === b ? a.v : a.v + ((b.v - a.v) * (y - a.y)) / (b.y - a.y);
}
// Variazione dal primo anno; null se la zona allora non aveva un valore.
const filmChange = (u) => {
  const v = filmValue(u),
    first = filmValue(u, FIRST);
  return v == null || first == null ? null : 100 * (v / first - 1);
};
// Le scale restano ferme per tutto il filmato, così gli anni si confrontano.
const filmTop = () =>
  Math.max(...rows.flatMap((_, u) => series(u).map((p) => p.v)));
function showFilm() {
  const year = Math.round(film),
    city = filmValue("city"),
    d = filmChange("city");
  $("filmYear").textContent = year;
  $("filmRange").value = film;
  $("filmRange").setAttribute("aria-valuetext", String(year));
  $("filmText").textContent =
    "Torino " +
    num(city) +
    "/m²" +
    (year === FIRST ? "" : " · " + signed(d) + " dal " + FIRST);
  renderFocus();
  draw();
}
function pauseFilm() {
  cancelAnimationFrame(filmRun);
  filmRun = 0;
  $("filmPlay").textContent = "▶";
  $("filmPlay").setAttribute("aria-label", "Riprendi");
}
function playFilm() {
  if (film >= LAST) film = FIRST;
  $("filmPlay").textContent = "❚❚";
  $("filmPlay").setAttribute("aria-label", "Pausa");
  let before = performance.now(),
    wait = film === FIRST ? 700 : 0;
  const step = (t) => {
    const dt = Math.min(80, t - before);
    before = t;
    if (wait > 0) wait -= dt;
    else film = Math.min(LAST, film + dt / 620);
    showFilm();
    if (film >= LAST) pauseFilm();
    else filmRun = requestAnimationFrame(step);
  };
  filmRun = requestAnimationFrame(step);
}
function startFilm() {
  film = FIRST;
  $("filmBar").hidden = false;
  $("filmStart").hidden = true;
  update();
  // Chi preferisce meno movimento parte fermo e usa il cursore.
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    pauseFilm();
    showFilm();
  } else playFilm();
  $("filmPlay").focus({ preventScroll: true });
}
function stopFilm() {
  if (!filmOn()) return;
  pauseFilm();
  film = null;
  $("filmBar").hidden = true;
  $("filmStart").hidden = mode === 2;
  update();
}
function initFilm() {
  $("filmRange").min = FIRST;
  $("filmRange").max = LAST;
  $("filmStart").textContent = "▶ Valori OMI dal " + FIRST + " a oggi";
  $("filmStart").onclick = startFilm;
  $("filmPlay").onclick = () => (filmRun ? pauseFilm() : playFilm());
  $("filmClose").onclick = stopFilm;
  $("filmRange").oninput = () => {
    pauseFilm();
    film = +$("filmRange").value;
    showFilm();
  };
}
