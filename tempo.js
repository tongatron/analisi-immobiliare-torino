// I prezzi nel tempo: i volumi 3D seguono la fonte scelta, dal primo dato all'ultimo.
// film = momento mostrato (anno con decimali), null quando è spento.
let film = null,
  filmRun = 0;
const filmOn = () => film != null;
// Valore di una zona nell'anno mostrato, con passaggio graduale fra due anni.
function filmValue(u, y = film) {
  const s = series(u),
    b = s.find((p) => p.y >= y - 1e-6),
    a = s.findLast((p) => p.y <= y + 1e-6);
  if (!a || !b) return null;
  return a === b ? a.v : a.v + ((b.v - a.v) * (y - a.y)) / (b.y - a.y);
}
// Variazione dal primo dato; null se la zona allora non aveva un valore.
const filmChange = (u) => {
  const v = filmValue(u),
    first = filmValue(u, src().first);
  return v == null || first == null ? null : 100 * (v / first - 1);
};
// Le scale restano ferme per tutto il filmato, così i periodi si confrontano.
const filmTop = () =>
  Math.max(...rows.flatMap((_, u) => series(u).map((p) => p.v)));
// Il primo fotogramma non ha ancora una variazione da mostrare.
const filmStarted = () => src().label(film) !== src().label(src().first);
function showFilm() {
  const s = src(),
    city = filmValue("city"),
    d = filmChange("city");
  $("filmYear").textContent = s.label(film);
  $("filmRange").value = film;
  $("filmRange").setAttribute("aria-valuetext", s.long(film));
  $("filmText").textContent =
    "Torino " +
    num(city) +
    "/m²" +
    (filmStarted() ? " · " + signed(d) + " dal " + s.years[0] : "");
  renderFocus();
  draw();
}
function setFilmRange() {
  const s = src();
  $("filmRange").step = s.step;
  $("filmRange").min = s.first;
  $("filmRange").max = s.last;
}
function pauseFilm() {
  cancelAnimationFrame(filmRun);
  filmRun = 0;
  $("filmPlay").textContent = "▶";
  $("filmPlay").setAttribute("aria-label", "Riprendi");
}
function playFilm() {
  const { first, last, filmMs } = src();
  if (film >= last - 0.001) film = first;
  $("filmPlay").textContent = "❚❚";
  $("filmPlay").setAttribute("aria-label", "Pausa");
  let before = performance.now(),
    wait = film === first ? 700 : 0;
  const step = (t) => {
    const dt = Math.min(80, t - before);
    before = t;
    if (wait > 0) wait -= dt;
    else film = Math.min(last, film + dt / filmMs);
    showFilm();
    if (film >= last) pauseFilm();
    else filmRun = requestAnimationFrame(step);
  };
  filmRun = requestAnimationFrame(step);
}
// auto: avvio all'apertura della pagina, senza spostare il fuoco.
function startFilm(auto = false) {
  film = src().first;
  setFilmRange();
  $("filmBar").hidden = false;
  $("filmStart").hidden = true;
  update();
  // Chi preferisce meno movimento parte fermo e usa il cursore.
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    pauseFilm();
    showFilm();
  } else playFilm();
  if (!auto) $("filmPlay").focus({ preventScroll: true });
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
  $("filmStart").onclick = () => startFilm();
  $("filmPlay").onclick = () => (filmRun ? pauseFilm() : playFilm());
  $("filmClose").onclick = stopFilm;
  $("filmRange").oninput = () => {
    pauseFilm();
    film = +$("filmRange").value;
    showFilm();
  };
}
