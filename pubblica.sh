#!/bin/sh
# Copia sul server solo i file pubblici dell'atlante. Gli annunci locali non vengono mai copiati.
set -eu
cd "$(dirname "$0")"
# Copia server.example.json in server.json e indica il tuo server.
HOST=$(node -p 'require("./server.json").host')
DEST=$(node -p 'require("./server.json").dir')
TEMP=$(mktemp -d)
trap 'rm -rf "$TEMP"' EXIT
cp index.html style.css strade.png og.png favicon.svg apple-touch-icon.png robots.txt sitemap.xml dati.js zone.js storico.js civici.js \
  annunci.js strade.js andamento.js crescita.js analysis.js scelta.js tempo.js evidenza.js casa.js app.js "$TEMP"
# Esponi solo il token pubblico Mapbox. Non copiare altri contenuti del file.
node -e 'const fs=require("node:fs"),key=fs.readFileSync("mapbox-token.js","utf8").match(/"pk\.[A-Za-z0-9._-]+"/)?.[0];if(!key)throw Error("Token pubblico assente");console.log("const mapboxToken = "+key+";")' > "$TEMP/mapbox-token.js"
# Le due sorgenti private sono sempre vuote online.
echo "// Nessun annuncio precaricato." > "$TEMP/annunci-locali.js"
cp "$TEMP/annunci-locali.js" "$TEMP/annunci-email.js"
# Versione negli indirizzi: Cloudflare e i browser non riusano i file vecchi.
VERSION=$(cat "$TEMP"/* | shasum | cut -c1-10)
sed -i.bak -E "s/(src|href)=\"([a-z-]+\.(js|css))\"/\1=\"\2?v=$VERSION\"/g" "$TEMP/index.html"
sed -i.bak -E "s/\"(strade\.png|civici\.js)\"/\"\1?v=$VERSION\"/g" "$TEMP/app.js" "$TEMP/annunci.js"
rm "$TEMP"/*.bak
chmod 755 "$TEMP"; chmod 644 "$TEMP"/*
ssh "$HOST" "mkdir -p $DEST"
rsync -rtp --exclude=annunci-pubblici.json "$TEMP/" "$HOST:$DEST/"
echo "Copiati $(ls "$TEMP" | wc -l | tr -d ' ') file in $HOST:$DEST"
