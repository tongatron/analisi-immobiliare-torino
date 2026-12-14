// Scelta multipla delle macrozone. region = insieme scelto, null = tutta Torino.
const MINE = "torino-zone-v1";
let mine = [];
function readMine() {
  try {
    const list = JSON.parse(localStorage.getItem(MINE));
    mine = Array.isArray(list)
      ? list.filter((i) => Number.isInteger(i) && rows[i])
      : [];
  } catch {
    mine = [];
  }
}
// La ricerca trova anche i quartieri statistici: «Vallette», «Borgo Dora»…
const places = DATA.rows.map((r, i) =>
  [r.name, ...ZONE.filter((z) => z.m === i).map((z) => z.n)]
    .join(" · ")
    .toLowerCase(),
);
function setRegion(list) {
  const valid = [...list];
  region = valid.length && valid.length < rows.length ? new Set(valid) : null;
  if (region && !region.has(sel)) sel = valid[0];
  update();
}
function toggleZone(i) {
  // Da «Tutta Torino» il primo clic sceglie quella sola zona.
  const next = new Set(region || []);
  if (next.has(i)) next.delete(i);
  else {
    next.add(i);
    sel = i;
  }
  setRegion(next);
}
const regionName = () =>
  !region
    ? "Tutta Torino"
    : region.size <= 2
      ? [...region].map((i) => abbr[i]).join(", ")
      : region.size + " zone scelte";
const sameAsMine = () =>
  mine.length > 0 &&
  (region ? region.size === mine.length : false) &&
  mine.every((i) => region.has(i));
function renderPicker() {
  $("pickName").textContent = regionName();
  $("pickAll").checked = !region;
  $("pickMine").hidden = !mine.length;
  $("pickMine").textContent = "★ Le mie zone · " + mine.length;
  $("pickMine").setAttribute("aria-pressed", String(sameAsMine()));
  $("pickSave").hidden = !region || sameAsMine();
  $("pickForget").hidden = !sameAsMine();
  for (const box of $("pickList").querySelectorAll("input"))
    box.checked = !!region?.has(+box.value);
}
function searchPicker() {
  const query = $("search").value.trim().toLowerCase();
  let found = 0;
  for (const label of $("pickList").children) {
    const i = +label.firstChild.value,
      hit = places[i].includes(query);
    label.hidden = !hit;
    found += hit;
    // Se il nome cercato è un quartiere interno, dice quale.
    const inner =
      query && !rows[i].name.toLowerCase().includes(query)
        ? ZONE.find((z) => z.m === i && z.n.toLowerCase().includes(query))?.n
        : null;
    label.lastChild.textContent = inner || "";
  }
  $("pickNone").hidden = found > 0;
}
function storeMine(list) {
  mine = list;
  try {
    localStorage.setItem(MINE, JSON.stringify(mine));
  } catch {
    $("pickNone").textContent = "Il browser non permette di salvare le zone.";
    $("pickNone").hidden = false;
  }
  renderPicker();
}
function initPicker() {
  readMine();
  const order = rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => a.r.name.localeCompare(b.r.name, "it"));
  $("pickList").replaceChildren(
    ...order.map(({ r, i }) => {
      const label = el("label"),
        box = el("input");
      box.type = "checkbox";
      box.value = i;
      box.onchange = () => toggleZone(i);
      label.append(box, el("span", r.name), el("small"));
      return label;
    }),
  );
  $("pickAll").onchange = () => setRegion([]);
  $("pickMine").onclick = () => setRegion(mine);
  $("pickSave").onclick = () => storeMine([...region]);
  $("pickForget").onclick = () => storeMine([]);
  $("search").oninput = searchPicker;
  // Si chiude con Esc o toccando fuori.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !$("picker").open) return;
    $("picker").open = false;
    $("picker").firstElementChild.focus();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!$("picker").contains(e.target) && e.target !== cv)
      $("picker").open = false;
  });
}
