// Analisi Appartamento: quanto vale oggi rispetto a quanto è stata pagata. Resta tutto nel browser.
const HOME = "torino-casa-v1",
  // ISTAT, FOI senza tabacchi: variazione % della media annua sull'anno prima.
  FOI = {
    2005: 1.7,
    2006: 2.0,
    2007: 1.7,
    2008: 3.2,
    2009: 0.7,
    2010: 1.6,
    2011: 2.7,
    2012: 3.0,
    2013: 1.1,
    2014: 0.2,
    2015: -0.1,
    2016: -0.1,
    2017: 1.1,
    2018: 1.1,
    2019: 0.5,
    2020: -0.3,
    2021: 1.9,
    2022: 8.1,
    2023: 5.4,
    2024: 0.8,
    2025: 1.4,
    // Ottobre 2026 sulla media 2025 (indice 105,4 con base 2025 = 100).
    2026: 5.4,
  },
  inflation = (from, to) => {
    let k = 1;
    for (let y = from + 1; y <= to; y++) k *= 1 + FOI[y] / 100;
    return k;
  };
let home = null;
const money = (v) => fmt(Math.round(v / 100) * 100) + " €",
  // «da −3% a +8%», oppure un solo valore quando coincidono.
  span = (a, b, n = 0) =>
    signed(a, n) === signed(b, n)
      ? signed(a, n)
      : "da " + signed(a, n) + " a " + signed(b, n),
  yearly = (ratio, years) => 100 * (ratio ** (1 / years) - 1);

function analyse({ unit, mq, paid, year }) {
  const u = +unit,
    // Gli annunci partono dal 2018: per gli acquisti precedenti si usa l'OMI.
    kind = year >= 2018 ? dataSource : "omi",
    end = OMI_YEARS.at(-1),
    start = SRC[kind].at(year),
    own = series(u, "sale", kind),
    city = series("city", "sale", kind),
    at = (s, y) => s.find((p) => p.y === y)?.v ?? null,
    // Senza un valore della zona nell'anno d'acquisto si usa l'andamento cittadino.
    local = at(own, start) != null,
    path = (local ? own : city).filter((p) => p.y >= start),
    growth = path.at(-1).v / path[0].v,
    today = at(own, SRC[kind].last),
    byTrend = paid * growth,
    byZone = today == null ? null : today * mq,
    values = [byTrend, byZone ?? byTrend].sort((a, b) => a - b),
    rent = series(u, "rent", kind).at(-1)?.v ?? null,
    prices = inflation(year, end);
  return {
    kind,
    name: rows[u].name,
    local,
    end,
    years: end - year,
    path: path.map((p) => ({ y: p.y, v: (paid * p.v) / path[0].v })),
    growth: 100 * (growth - 1),
    city: 100 * (city.at(-1).v / at(city, start) - 1),
    then: at(own, start),
    perSqm: paid / mq,
    byTrend,
    byZone,
    values,
    gain: values.map((v) => 100 * (v / paid - 1)),
    real: values.map((v) => 100 * (v / (paid * prices) - 1)),
    worth: paid * prices,
    rent: rent == null ? null : rent * mq,
    asking: rows[u].sale * mq,
  };
}
function renderHome() {
  $("homeResult").hidden = !home;
  $("homeForget").hidden = !home;
  if (!home) return;
  const r = analyse(home),
    omi = r.kind === "omi",
    [low, high] = r.values,
    close = high / low < 1.03,
    // Il confronto con l'inflazione è facoltativo.
    real = $("homeReal").checked,
    item = (title, text) => {
      const li = el("li");
      li.append(el("b", title), el("span", text));
      return li;
    },
    fact = (label, value) => {
      const div = el("div");
      div.append(el("small", label), el("b", value));
      return div;
    };
  $("homeWhere").textContent =
    (home.address ? home.address + " · " : "") +
    r.name +
    " · " +
    home.mq +
    " m²";
  $("homeHead").textContent = close
    ? "Oggi potrebbe valere circa " + money((low + high) / 2)
    : "Oggi potrebbe valere fra " + money(low) + " e " + money(high);
  $("homeSub").textContent =
    "Pagata " +
    fmt(home.paid) +
    " € nel " +
    home.year +
    (omi
      ? ". Stima sui valori OMI, per una casa in stato normale."
      : ". Stima sui prezzi richiesti negli annunci di Immobiliare.it.") +
    (omi && dataSource === "immo"
      ? " Gli annunci partono dal 2018: per questo acquisto uso l’OMI."
      : "");
  $("homeFacts").replaceChildren(
    fact("Sul prezzo pagato", span(...r.gain)),
    ...(r.years
      ? [
          fact(
            "In media all’anno",
            span(
              yearly(low / home.paid, r.years),
              yearly(high / home.paid, r.years),
              1,
            ),
          ),
          ...(real ? [fact("Tolta l’inflazione", span(...r.real))] : []),
        ]
      : []),
  );
  const gap = r.then ? 100 * (r.perSqm / r.then - 1) : null,
    list = [];
  if (r.years && real)
    list.push(
      item(
        r.real[0] >= 0.5
          ? "Ha battuto l’inflazione"
          : r.real[1] <= -0.5
            ? "Ha reso meno dell’inflazione"
            : r.real[1] - r.real[0] > 6
              ? "Contro l’inflazione l’esito è incerto"
              : "Ha tenuto il passo dell’inflazione",
        fmt(home.paid) +
          " € del " +
          home.year +
          " equivalgono a " +
          money(r.worth) +
          " di ottobre 2026.",
      ),
    );
  list.push(
    gap == null
      ? item(
          "Prezzo d’acquisto non confrontabile",
          "Per questa zona non c’è un valore nel " + home.year + ".",
        )
      : item(
          Math.abs(gap) < 5
            ? "Comprata al prezzo della zona"
            : gap < 0
              ? "Comprata sotto la media"
              : "Comprata sopra la media",
          fmt(r.perSqm) +
            " €/m² contro " +
            fmt(r.then) +
            " €/m² della zona nel " +
            home.year +
            " (" +
            signed(gap) +
            "). Può dipendere da stato, piano e ascensore.",
        ),
  );
  if (r.years)
    list.push(
      r.local
        ? item(
            Math.abs(r.growth - r.city) < 1
              ? "La zona è andata come Torino"
              : r.growth > r.city
                ? "La zona è andata meglio di Torino"
                : "La zona è andata peggio di Torino",
            signed(r.growth) +
              " dal " +
              home.year +
              ", contro " +
              signed(r.city) +
              " in città.",
          )
        : item(
            "Andamento stimato con la media di Torino",
            "Per questa zona la serie OMI non copre il " +
              home.year +
              ": uso la città, " +
              signed(r.city) +
              ".",
          ),
    );
  if (r.rent)
    list.push(
      item(
        "Se la affittassi: circa " +
          fmt(Math.round(r.rent / 10) * 10) +
          " € al mese",
        "Resa lorda " +
          fmt((1200 * r.rent) / home.paid, 1) +
          "% l’anno sul prezzo pagato" +
          (r.byZone
            ? ", " +
              fmt((1200 * r.rent) / r.byZone, 1) +
              "% sul valore medio di oggi"
            : "") +
          ". Prima di tasse, spese e mesi sfitti.",
      ),
    );
  if (omi)
    list.push(
      item(
        "Prezzo da annuncio: circa " + money(r.asking),
        "Media richiesta su Immobiliare.it " +
          (rows[home.unit].shared
            ? "per Aurora, Barriera di Milano e Rebaudengo insieme"
            : "nella macrozona " + rows[home.unit].name) +
          ". Chi vende spesso chiede più di quanto incassa.",
      ),
    );
  $("homeList").replaceChildren(...list);
  $("homeHow").textContent =
    "I due valori: " +
    money(r.byTrend) +
    " è il prezzo pagato aggiornato con l’andamento " +
    (r.local ? "della zona" : "di Torino") +
    (r.byZone
      ? "; " +
        money(r.byZone) +
        (omi
          ? " è il valore medio OMI della zona per i tuoi m²."
          : " è il prezzo medio richiesto oggi nella zona per i tuoi m².")
      : ". Per questa zona manca il valore medio di oggi.") +
    " Una casa ristrutturata può valere di più, una da sistemare di meno.";
  $("homeRealBox").hidden = !r.years;
  $("homeChartTitle").textContent = real
    ? "Valore, inflazione e prezzo pagato"
    : "Valore e prezzo pagato";
  $("homeChart").hidden = r.years < 2;
  if (r.years >= 2) {
    const years = r.path.map((p) => p.y);
    lineChart(
      [
        {
          name: "Prezzo pagato",
          data: years.map((y) => ({ y, v: home.paid })),
          className: "paid",
        },
        ...(real
          ? [
              {
                name: "Pari all’inflazione",
                data: years.map((y) => ({
                  y,
                  v: home.paid * inflation(home.year, y),
                })),
                className: "city",
              },
            ]
          : []),
        {
          name: r.local ? "Andamento della zona" : "Andamento di Torino",
          data: r.path,
          className: "zone",
        },
      ],
      {
        box: $("homePlot"),
        tip: $("homeTip"),
        keys: $("homeKeys"),
        from: years[0],
        kind: r.kind,
        left: 62,
        text: (v) => money(v),
        label: "Valore stimato della casa anno per anno",
      },
    );
  }
}
function showHomeOnMap() {
  if (region && !region.has(+home.unit)) setRegion([]);
  choose(+home.unit);
}
// Segnalino sulla mappa, solo se l'indirizzo è stato trovato.
function drawHome(project) {
  if (!home || home.x == null) return;
  const [x, y0] = project(home.x / 1000, home.y / 1000),
    y = y0 - tall[home.unit];
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6, -9);
  ctx.arc(0, -19, 12, Math.PI * 0.8, Math.PI * 0.2);
  ctx.lineTo(6, -9);
  ctx.closePath();
  ctx.fillStyle = "#15191c";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  for (const [a, b] of [
    [0, -26],
    [7, -19],
    [5, -19],
    [5, -13],
    [-5, -13],
    [-5, -19],
    [-7, -19],
  ])
    ctx.lineTo(a, b);
  ctx.closePath();
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
}
let place = null;
const homeSay = (text, bad) => {
  $("homeStatus").textContent = text;
  $("homeStatus").classList.toggle("bad", !!bad);
};
async function findHome() {
  const form = $("homeForm"),
    address = form.address.value.trim();
  place = null;
  if (!address) {
    homeSay("Scrivi un indirizzo con il numero civico.", true);
    return false;
  }
  homeSay("Cerco l’indirizzo…");
  let hit;
  try {
    hit = await locate(address);
  } catch {
    hit = { error: "Non riesco a caricare gli indirizzi." };
  }
  if (form.address.value.trim() !== address) return false;
  if (hit.error || hit.macro == null) {
    homeSay(
      (hit.error || "L’indirizzo è fuori dalle zone di Torino.") +
        " Puoi anche scegliere il quartiere qui sotto.",
      true,
    );
    return false;
  }
  form.unit.value = String(hit.macro);
  place = { address, x: hit.x, y: hit.y, unit: form.unit.value };
  homeSay(
    "Trovato: " +
      hit.zone +
      ", zona " +
      rows[form.unit.value].name +
      (hit.approx ? ". Il civico è approssimato." : "."),
  );
  return true;
}
async function submitHome(e) {
  e.preventDefault();
  const form = $("homeForm"),
    address = form.address.value.trim();
  // L'indirizzo scritto e non ancora cercato si cerca adesso.
  if (address && place?.address !== address && !form.unit.value)
    if (!(await findHome())) return;
  const mq = number(form.mq.value),
    paid = number(form.paid.value),
    error = !form.unit.value
      ? "Cerca l’indirizzo o scegli il quartiere."
      : !(mq >= 10 && mq <= 2000)
        ? "La superficie deve stare fra 10 e 2.000 m²."
        : !(paid >= 1000 && paid <= 50e6)
          ? "Scrivi il prezzo pagato in euro, per esempio 150.000."
          : !form.year.value
            ? "Scegli l’anno di acquisto."
            : "";
  if (error) {
    homeSay(error, true);
    return;
  }
  const exact = place?.address === address && place.unit === form.unit.value;
  home = {
    unit: form.unit.value,
    mq,
    paid,
    year: +form.year.value,
    address: exact ? address : "",
    x: exact ? place.x : null,
    y: exact ? place.y : null,
  };
  let saved = true;
  try {
    localStorage.setItem(HOME, JSON.stringify(home));
  } catch {
    saved = false;
  }
  homeSay(
    saved
      ? "Dati salvati solo in questo browser."
      : "Analisi pronta. Il browser non permette di salvare i dati.",
  );
  renderHome();
  showHomeOnMap();
  $("homeResult").scrollIntoView({ block: "start", behavior: "smooth" });
}
function initHome() {
  const form = $("homeForm");
  form.unit.append(
    ...rows
      .map((r, u) => ({ u, name: r.name }))
      .sort((a, b) => a.name.localeCompare(b.name, "it"))
      .map(({ u, name }) => new Option(name, u)),
  );
  form.year.append(...OMI_YEARS.toReversed().map((y) => new Option(y, y)));
  form.onsubmit = submitHome;
  $("homeFind").onclick = findHome;
  form.address.onkeydown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    findHome();
  };
  form.paid.onblur = () => {
    const v = number(form.paid.value);
    if (v > 0) form.paid.value = fmt(v);
  };
  $("homeReal").onchange = renderHome;
  $("homeOpen").onclick = () => {
    showTab("home");
    $("homePanel").scrollIntoView({ block: "nearest" });
    form.address.focus({ preventScroll: window.innerWidth > 820 });
  };
  $("homeForget").onclick = () => {
    home = place = null;
    try {
      localStorage.removeItem(HOME);
    } catch {}
    form.reset();
    $("homeReal").checked = false;
    homeSay("Dati cancellati da questo browser.");
    renderHome();
    draw();
  };
  try {
    const h = JSON.parse(localStorage.getItem(HOME));
    // Codici usati prima di dividere Aurora e Barriera.
    if (h) h.unit = { p0: "7", p1: "17" }[h.unit] || h.unit;
    if (
      h &&
      rows[h.unit] &&
      h.mq > 0 &&
      h.paid > 0 &&
      OMI_YEARS.includes(h.year)
    ) {
      home = h;
      form.address.value = h.address || "";
      form.unit.value = h.unit;
      form.mq.value = h.mq;
      form.paid.value = fmt(h.paid);
      form.year.value = h.year;
      if (h.x != null)
        place = { address: h.address, x: h.x, y: h.y, unit: h.unit };
    }
  } catch {}
  new ResizeObserver(() => {
    if (!$("homePanel").hidden) renderHome();
  }).observe($("homePanel"));
  draw();
}
