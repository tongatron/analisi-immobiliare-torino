// Funzioni condivise: indirizzi e civici, numeri, piccoli aiuti per la pagina, schede.

/* Zone e indirizzi. Coordinate in metri dal centro dell'atlante. */
function inRing(x, y, r) {
  let odd = false;
  for (let i = 0; i + 3 < r.length; i += 2) {
    const a = r[i],
      b = r[i + 1],
      c = r[i + 2],
      d = r[i + 3];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd;
  }
  return odd;
}
const zoneAt = (x, y) =>
  ZONE.find((z) => z.r.filter((r) => inRing(x, y, r)).length % 2);
let addressBook = null;
function loadAddresses() {
  addressBook ||= new Promise((done, fail) => {
    const script = document.createElement("script");
    script.src = "civici.js";
    script.onload = () =>
      done(
        Object.entries(CIVICI).map(([name, list]) => ({
          name,
          words: words(name),
          list,
        })),
      );
    script.onerror = () => {
      addressBook = null;
      fail(new Error("Elenco dei civici non disponibile."));
    };
    document.head.append(script);
  });
  return addressBook;
}
const KINDS = {
    CSO: "CORSO",
    "C.SO": "CORSO",
    "V.": "VIA",
    "V.LE": "VIALE",
    VLE: "VIALE",
    "P.ZA": "PIAZZA",
    "P.ZZA": "PIAZZA",
    PZA: "PIAZZA",
    PZZA: "PIAZZA",
    "L.GO": "LARGO",
    "STR.": "STRADA",
  },
  NUMBERS = {
    III: "TRE",
    IV: "QUATTRO",
    XI: "UNDICI",
    XX: "VENTI",
    XXV: "VENTICINQUE",
    3: "TRE",
    4: "QUATTRO",
    11: "UNDICI",
    20: "VENTI",
    25: "VENTICINQUE",
  };
function words(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .split(/\s+/)
    .map((w) => KINDS[w] || w)
    .join(" ")
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)
    .map((w) => (/^SAN(T|TA|TO|TI)?$/.test(w) ? "S" : NUMBERS[w] || w));
}
async function locate(address) {
  const m = address
    .trim()
    .match(/^(.+?)[\s,]+(\d+)\s*(bis|ter)?(?:\s*\/?\s*[a-z])?\s*$/i);
  if (!m)
    return { error: "Scrivi via e numero civico, per esempio Via Po 10." };
  const book = await loadAddresses(),
    wanted = words(m[1]);
  let found = book.filter((s) => wanted.every((w) => s.words.includes(w)));
  const exact = found.filter((s) => s.words.length === wanted.length);
  if (exact.length === 1) found = exact;
  if (found.length !== 1) {
    const last = wanted.at(-1) || "",
      hints = found.length
        ? found
        : book.filter((s) =>
            s.words.some(
              (w) => last.length > 3 && w.startsWith(last.slice(0, 4)),
            ),
          );
    return {
      error:
        (found.length ? "Più vie corrispondono" : "Via non trovata") +
        (hints.length
          ? ". Prova: " +
            hints
              .slice(0, 5)
              .map((s) => s.name)
              .join(", ") +
            "."
          : "."),
    };
  }
  const numbers = found[0].list.split(";").map((p) => p.split(",")),
    suffix = m[3] ? m[3][0].toLowerCase() : "",
    target = +m[2],
    key = target + { b: "b", t: "t", "": "" }[suffix];
  let hit = numbers.find((n) => n[0] === key);
  const approx = !hit;
  // Se il civico manca si usa il più vicino sullo stesso lato della via.
  hit ||= numbers
    .map((n) => [n, Math.abs(parseInt(n[0]) - target)])
    .sort((a, b) => a[1] + (a[1] % 2) * 3 - (b[1] + (b[1] % 2) * 3))[0][0];
  if (Math.abs(parseInt(hit[0]) - target) > 20)
    return {
      error: "Il civico " + target + " non risulta in " + found[0].name + ".",
    };
  const x = +hit[1],
    y = +hit[2],
    z = zoneAt(x, y);
  return { x, y, approx, zone: z ? z.n : "", macro: z ? z.m : null };
}

/* Lettura e controllo dei valori. */
function number(text) {
  let s = String(text ?? "").replace(/[^\d.,-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return s === "" ? NaN : +s;
}
const euro = (v) => fmt(v, mode === 1 ? 2 : 0) + " €",
  median = (list) => {
    const s = [...list].sort((a, b) => a - b),
      k = s.length >> 1;
    return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
  };
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

/* Valori "tondi" per gli assi dei grafici. */
function ticks(min, max) {
  const raw = (max - min) / 4 || 1,
    p = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw),
    out = [];
  for (let v = Math.floor(min / step) * step; v < max + step; v += step)
    out.push(v);
  return out;
}

/* Schede del pannello. */
const TABS = { zone: "Zones", trend: "Trend", growth: "Growth" },
  PANELS = {
    zone: "zonePanel",
    trend: "trendPanel",
    growth: "growthPanel",
    home: "homePanel",
  };
function showTab(name) {
  for (const k in PANELS) {
    $(PANELS[k]).hidden = k !== name;
    if (k === "home")
      $("homeOpen").setAttribute("aria-expanded", String(name === "home"));
    else $("tab" + TABS[k]).setAttribute("aria-selected", String(k === name));
  }
  placeGrowth();
  if (name === "trend") renderTrend();
  if (name === "growth") renderGrowth();
  if (name === "home") renderHome();
}
function initTabs() {
  $("tabZones").onclick = () => showTab("zone");
  $("tabTrend").onclick = () => showTab("trend");
  initGrowth();
}
