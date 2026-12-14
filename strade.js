async function loadPublicAds() {
  try {
    let feed;
    if (location.protocol === "file:") {
      await new Promise((ok, fail) => {
        const s = document.createElement("script");
        s.src = "annunci-pubblici.js";
        s.onload = ok;
        s.onerror = fail;
        document.head.append(s);
      });
      feed = window.catalogoWeb;
    } else {
      const r = await fetch(
        "annunci-pubblici.json?v=" + Math.floor(Date.now() / 300000),
        { cache: "no-store" },
      );
      if (!r.ok) throw Error();
      feed = await r.json();
    }
    const live = feed.filter(
      (a) =>
        inAurora(a) &&
        Date.now() - Date.parse(a.data + "T23:59:59Z") <= 14 * 86400000,
    );
    for (const a of live) {
      if (
        ads.some(
          (b) =>
            b.link === a.link ||
            same(a, b) ||
            (a.x === b.x &&
              a.y === b.y &&
              a.tipo === b.tipo &&
              a.mq === b.mq &&
              a.prezzo === b.prezzo),
        )
      )
        continue;
      const { ad } = clean(a);
      if (
        !ad ||
        !Number.isFinite(a.x) ||
        !Number.isFinite(a.y) ||
        !rows[a.macro]
      )
        continue;
      ads.push({
        ...ad,
        x: a.x,
        y: a.y,
        zone: a.zone,
        macro: a.macro,
        web: true,
        id: "web-" + a.link.replace(/[^a-z0-9]/gi, ""),
      });
    }
    const last = live
      .map((a) => a.data)
      .sort()
      .at(-1);
    $("feedStatus").textContent =
      live.length +
      " annunci pubblici" +
      (last
        ? " · ultima rilevazione " + last.split("-").reverse().join("/")
        : "") +
      ". Aggiornamento automatico giornaliero. Verifica la disponibilità sulla fonte.";
  } catch {
    $("feedStatus").textContent =
      "Archivio pubblico non disponibile. Riprova tra poco.";
  }
}
const streets = (() => {
  let map,
    popup,
    loading,
    active = false,
    ready = false,
    timeout,
    previous = "";
  const positions = () =>
    shown().filter(
      (a) => a.macro != null && Number.isFinite(a.x) && Number.isFinite(a.y),
    );
  const point = (a) => [7.678 + a.x / 78600, 45.068 - a.y / 111120];
  const style = () => "mapbox://styles/mapbox/" + $("baseMap").value;
  const on = (id) => $(id).getAttribute("aria-pressed") === "true";
  function fit() {
    if (!ready || !active) return;
    const list = positions();
    if (!list.length) return;
    const bounds = new mapboxgl.LngLatBounds();
    list.forEach((a) => bounds.extend(point(a)));
    map.fitBounds(bounds, { padding: 50, maxZoom: 16, duration: 350 });
  }
  function sync() {
    if (!active) return;
    $("lede").textContent =
      mode === 1 ? "Case in affitto ad Aurora" : "Case in vendita ad Aurora";
    $("ledeText").textContent =
      positions().length +
      " annunci sulla mappa · Blu sotto la media di zona, grigio entro il 10%, rosso sopra.";
    $("deal").selectedIndex = mode === 1 ? 1 : 0;
    if (!ready) return;
    const list = positions(),
      key = mode + ":" + list.map((a) => a.id).join(",");
    map.getSource("annunci")?.setData({
      type: "FeatureCollection",
      features: list.map((a) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: point(a) },
        properties: {
          id: a.id,
          color: TONES[tone(a)],
          selected: a.id === adSel,
        },
      })),
    });
    if (previous !== key) {
      previous = key;
      popup?.remove();
      fit();
    }
  }
  function focus(id) {
    if (!ready || !active) return;
    const a = positions().find((b) => b.id === id);
    popup?.remove();
    if (!a) return;
    const body = el("div");
    body.append(
      el("strong", a.indirizzo),
      el(
        "div",
        fmt(a.prezzo) +
          " €" +
          (mode === 1 ? "/mese" : "") +
          " · " +
          a.mq +
          " m²",
      ),
      el(
        "div",
        euro(perSqm(a)) + "/m²" + (a.approx ? " · posizione indicativa" : ""),
      ),
    );
    if (a.link) {
      const link = el("a", "Apri annuncio ↗");
      link.href = a.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      body.append(link);
    }
    map.easeTo({ center: point(a), zoom: Math.max(14, map.getZoom()) });
    popup = new mapboxgl.Popup({ offset: 12, maxWidth: "270px" })
      .setLngLat(point(a))
      .setDOMContent(body)
      .addTo(map);
  }
  function layers() {
    if (map.getSource("composite"))
      map.addLayer({
        id: "volumi",
        source: "composite",
        "source-layer": "building",
        type: "fill-extrusion",
        minzoom: 14,
        layout: { visibility: on("buildings") ? "visible" : "none" },
        paint: {
          "fill-extrusion-color": "#7f95b4",
          "fill-extrusion-opacity": 0.65,
          "fill-extrusion-height": ["get", "height"],
        },
      });
    map.addSource("annunci", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    map.addLayer({
      id: "densita",
      type: "heatmap",
      source: "annunci",
      layout: { visibility: on("density") ? "visible" : "none" },
      paint: { "heatmap-radius": 42, "heatmap-opacity": 0.65 },
    });
    map.addLayer({
      id: "case",
      type: "circle",
      source: "annunci",
      paint: {
        "circle-color": ["get", "color"],
        "circle-radius": ["case", ["get", "selected"], 12, 8],
        "circle-stroke-color": "white",
        "circle-stroke-width": 2,
      },
    });
    ready = true;
    clearTimeout(timeout);
    sync();
  }
  function fail() {
    clearTimeout(timeout);
    active = false;
    ready = false;
    $("streetView").hidden = true;
    map?.remove();
    map = null;
    previous = "";
    renderLede();
    $("streetStatus").textContent =
      "Mapbox non disponibile. Puoi usare la mappa delle zone. ";
    const retry = el("button", "Riprova");
    retry.onclick = () => toggle(true);
    $("streetStatus").append(retry);
  }
  function library() {
    if (window.mapboxgl) return Promise.resolve();
    if (!loading)
      loading = new Promise((ok, fail) => {
        const url = "https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.";
        const css = document.createElement("link"),
          s = document.createElement("script");
        css.rel = "stylesheet";
        css.href = url + "css";
        s.src = url + "js";
        s.onload = ok;
        s.onerror = fail;
        document.head.append(css, s);
      }).catch((e) => {
        loading = null;
        throw e;
      });
    return loading;
  }
  async function toggle(open) {
    active = open;
    $("streetView").hidden = !open;
    if (!open) {
      popup?.remove();
      renderLede();
      return;
    }
    if (filmOn()) stopFilm();
    if (mode === 2) $("modes").children[0].click();
    if (map) {
      map.resize();
      sync();
      return;
    }
    $("streetStatus").textContent = "Caricamento della mappa…";
    try {
      if (typeof mapboxToken !== "string" || !mapboxToken.startsWith("pk."))
        throw Error();
      await library();
      if (!active || map) return;
      $("streetStatus").textContent = "Caricamento della mappa…";
      map = new mapboxgl.Map({
        container: "streets",
        accessToken: mapboxToken,
        style: style(),
        center: [7.687, 45.082],
        zoom: 13,
        language: "it",
      });
      timeout = setTimeout(fail, 18000);
      map.on("error", (e) => {
        if (!ready && [401, 403].includes(e.error?.status)) fail();
      });
      map.on("style.load", layers);
      map.on("idle", () => {
        $("streetStatus").textContent = "";
      });
      map.on("click", "case", (e) => pick(e.features[0].properties.id));
      map.on(
        "mouseenter",
        "case",
        () => (map.getCanvas().style.cursor = "pointer"),
      );
      map.on("mouseleave", "case", () => (map.getCanvas().style.cursor = ""));
      map.addControl(new mapboxgl.NavigationControl());
    } catch {
      fail();
    }
  }
  // L’app principale inizializza $ dopo il caricamento di questo file.
  document.addEventListener("DOMContentLoaded", () => {
    if (location.hash === "#annunci") showTab("ads");
    window.addEventListener("hashchange", () => {
      if (location.hash === "#annunci") showTab("ads");
    });
    $("backAtlas").onclick = () => showTab("zone");
    $("deal").onchange = () => {
      $("modes").children[$("deal").selectedIndex].click();
    };
    $("fitAds").onclick = fit;
    $("baseMap").onchange = () => {
      if (map) {
        ready = false;
        clearTimeout(timeout);
        timeout = setTimeout(fail, 18000);
        map.setStyle(style(), { diff: false });
      }
    };
    for (const [id, layer] of [
      ["buildings", "volumi"],
      ["density", "densita"],
    ])
      $(id).onclick = () => {
        if (!ready || !map.getLayer(layer)) return;
        $(id).setAttribute("aria-pressed", String(!on(id)));
        map.setLayoutProperty(layer, "visibility", on(id) ? "visible" : "none");
        if (id === "buildings")
          map.easeTo({
            pitch: on(id) ? 55 : 0,
            zoom: on(id) ? Math.max(15, map.getZoom()) : map.getZoom(),
          });
      };
  });
  return { sync, focus, toggle };
})();
