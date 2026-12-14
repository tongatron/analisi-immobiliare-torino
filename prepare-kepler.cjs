const fs = require("node:fs");
fs.mkdirSync("vendor", { recursive: true });
for (const [file, path] of Object.entries({
  "react.js": "react/umd/react.production.min.js",
  "react-dom.js": "react-dom/umd/react-dom.production.min.js",
  "redux.js": "redux/dist/redux.min.js",
  "react-redux.js": "react-redux/dist/react-redux.min.js",
  "styled.js": "styled-components/dist/styled-components.min.js",
  "keplergl.min.js": "kepler.gl/umd/keplergl.min.js",
  "keplergl.min.css": "kepler.gl/umd/keplergl.min.css",
  "maplibre-gl.css": "maplibre-gl/dist/maplibre-gl.css",
  "mapbox-gl.css": "mapbox-gl/dist/mapbox-gl.css",
}))
  fs.copyFileSync("node_modules/" + path, "vendor/" + file);
if (!fs.existsSync("mapbox-token.js"))
  fs.copyFileSync("mapbox-token.example.js", "mapbox-token.js");
fs.writeFileSync(
  "vendor/base.js",
  'const torinoImage="data:image/png;base64,' +
    fs.readFileSync("citta.png", "base64") +
    '";',
);
