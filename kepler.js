if (!window.KeplerGl) {
  document.querySelector("#app p").textContent =
    "Kepler non disponibile. Esegui npm run build nella cartella del progetto.";
} else {
  const K = window.KeplerGl,
    h = React.createElement,
    app = document.getElementById("app");
  const view = {
    latitude: 45.068,
    longitude: 7.678,
    zoom: Math.min(
      11.9,
      Math.log2(
        Math.max(
          240,
          Math.min(
            innerHeight - 110,
            innerWidth - (innerWidth < 700 ? 0 : 600),
          ),
        ) * 3.65,
      ),
    ),
    pitch: 0,
    bearing: 0,
  };
  const store = Redux.createStore(
    Redux.combineReducers({
      keplerGl: K.keplerGlReducer.initialState({
        mapState: view,
        uiState: {
          currentModal: null,
          activeSidePanel: innerWidth < 700 ? null : "layer",
        },
        mapStyle: { styleType: "torino" },
      }),
    }),
    Redux.applyMiddleware(...K.enhanceReduxMiddleware([])),
  );
  const west = 7.678 - 9 / 78.6,
    east = 7.678 + 9 / 78.6,
    north = 45.068 + 9 / 111.12,
    south = 45.068 - 9 / 111.12;
  const swatch = (color) =>
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><path fill="' +
        color +
        '" d="M0 0h40v30H0z"/></svg>',
    );
  const styles = [
    {
      id: "torino",
      label: "Torino · civici",
      icon: swatch("#35566b"),
      style: {
        version: 8,
        name: "Torino",
        sources: {
          civici: {
            type: "image",
            url: torinoImage,
            coordinates: [
              [west, north],
              [east, north],
              [east, south],
              [west, south],
            ],
          },
        },
        layers: [
          {
            id: "sfondo",
            type: "background",
            paint: { "background-color": "#101f2d" },
          },
          { id: "civici", type: "raster", source: "civici" },
        ],
      },
    },
  ];
  const fields = [
    "Macrozona",
    "latitude",
    "longitude",
    "Vendita €/m²",
    "Affitto €/m² mese",
    "Resa %",
    "Δ vendita %",
    "Δ affitto %",
    "Vendita 2025* €/m²",
    "Affitto 2025* €/m² mese",
  ].map((name, i) => ({ name, type: i ? "real" : "string" }));
  const rows = DATA.rows.map((r) => [
    r.name,
    r.lat,
    r.lon,
    r.sale,
    r.rent,
    +((1200 * r.rent) / r.sale).toFixed(2),
    r.saleYoY,
    r.rentYoY,
    Math.round(r.sale / (1 + r.saleYoY / 100)),
    +(r.rent / (1 + r.rentYoY / 100)).toFixed(2),
  ]);
  function load() {
    store.dispatch(
      K.addDataToMap({
        datasets: {
          info: { id: "zone", label: "Torino · Novembre 2026" },
          data: { fields, rows },
        },
        options: { centerMap: false, readOnly: false },
        config: {
          version: "v1",
          config: {
            mapState: view,
            mapStyle: { styleType: styles[0].id },
            visState: {
              layers: [
                {
                  id: "prezzi",
                  type: "point",
                  config: {
                    dataId: "zone",
                    label: "Vendita · €/m²",
                    columns: { lat: "latitude", lng: "longitude" },
                    isVisible: true,
                    color: [60, 220, 192],
                    visConfig: {
                      radius: 17,
                      opacity: 0.9,
                      filled: true,
                      outline: true,
                      strokeColor: [255, 255, 255],
                      colorRange: {
                        name: "Torino",
                        type: "sequential",
                        category: "Custom",
                        colors: [
                          "#5299f3",
                          "#3bcbd2",
                          "#45e6b5",
                          "#ffd574",
                          "#ff9559",
                        ],
                      },
                    },
                  },
                  visualChannels: {
                    colorField: fields[3],
                    colorScale: "quantile",
                  },
                },
              ],
            },
          },
        },
      }),
    );
  }
  // Gli stili si scaricano prima dell'avvio: se uno fallisce resta la base locale.
  const token =
    typeof mapboxToken === "string" ? mapboxToken.trim() : "";
  async function loadMapbox() {
    if (!token) return "Base locale · Per le strade aggiungi il token Mapbox";
    if (!token.startsWith("pk."))
      return "Base locale · Serve un token Mapbox pubblico (pk.)";
    const results = await Promise.all(
      [
        ["strade", "Mapbox · strade", "streets-v11", "#f2d98b"],
        ["satellite", "Mapbox · satellite", "satellite-streets-v11", "#4c6b45"],
        ["chiara", "Mapbox · chiara", "light-v10", "#e8ebed"],
        ["scura", "Mapbox · scura", "dark-v10", "#2b2f33"],
      ].map(async ([id, label, name, color]) => {
        try {
          const response = await fetch(
            "https://api.mapbox.com/styles/v1/mapbox/" +
              name +
              "?access_token=" +
              encodeURIComponent(token),
            { signal: AbortSignal.timeout(8000) },
          );
          if (!response.ok) return { status: response.status };
          return {
            map: {
              id,
              label,
              icon: swatch(color),
              url: "mapbox://styles/mapbox/" + name,
              style: await response.json(),
            },
          };
        } catch {
          return { status: 0 };
        }
      }),
    );
    const maps = results.flatMap((r) => r.map || []);
    styles.unshift(...maps);
    if (maps.length) return "";
    return results.some((r) => r.status === 401 || r.status === 403)
      ? "Base locale · Token Mapbox rifiutato"
      : "Base locale · Mapbox non raggiungibile";
  }
  const root = ReactDOM.createRoot(app);
  function render() {
    root.render(
      h(
        ReactRedux.Provider,
        { store },
        h(K.KeplerGl, {
          id: "torino",
          width: app.clientWidth,
          height: app.clientHeight,
          mapboxApiAccessToken: token,
          mapStyles: styles,
          mapStylesReplaceDefault: true,
          onKeplerGlInitialized: load,
        }),
      ),
    );
  }
  loadMapbox().then((notice) => {
    document.getElementById("notice").textContent = notice;
    render();
    window.addEventListener("resize", render);
  });
}
