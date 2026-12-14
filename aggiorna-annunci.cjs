// Pubblica solo campi ammessi di schede pubbliche. Nessuna lettura della posta.
const fs = require("node:fs"),
  vm = require("node:vm"),
  { execFileSync } = require("node:child_process");
process.chdir(__dirname);
const file = "annunci-pubblici.json",
  read = (f) => fs.readFileSync(f, "utf8");
const today = new Date().toLocaleDateString("sv-SE", {
  timeZone: "Europe/Rome",
});
const previous = fs.existsSync(file) ? JSON.parse(read(file)) : [];
const candidates = JSON.parse(read("candidati-web.json"));
if (!Array.isArray(candidates) || candidates.length > 300)
  throw Error("Lotto non valido");
const { locate, inAurora } = vm.runInNewContext(
  ["dati.js", "zone.js", "civici.js", "annunci.js"].map(read).join("\n") +
    "\naddressBook=Promise.resolve(Object.entries(CIVICI).map(([name,list])=>({name,list,words:words(name)}))); ({locate,inAurora})",
);
const source =
  /^https:\/\/www\.(immobiliare\.it\/annunci|idealista\.it\/immobile)\/[0-9]{5,12}\/$/;
async function main() {
  const byLink = new Map();
  let accepted = 0;
  for (const item of [...previous, ...candidates]) {
    const { tipo, indirizzo, mq, prezzo, link } = item;
    const fresh = !previous.includes(item);
    const data = fresh ? today : item.data;
    if (
      !["vendita", "affitto"].includes(tipo) ||
      !Number.isInteger(mq) ||
      mq < 10 ||
      mq > 2000 ||
      !Number.isInteger(prezzo) ||
      prezzo < (tipo === "vendita" ? 5000 : 100) ||
      prezzo > (tipo === "vendita" ? 50000000 : 50000) ||
      typeof link !== "string" ||
      !source.test(link) ||
      typeof indirizzo !== "string" ||
      !/^(via|corso|viale|piazza|largo|strada|vicolo|lungo|piazzale|borgata|salita|passaggio|rondò)[\p{L}\d .’'-]{2,65} \d{1,4}( bis| ter)?$/iu.test(
        indirizzo,
      ) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data) ||
      Date.parse(today) - Date.parse(data) > 14 * 86400000
    )
      continue;
    const place = await locate(indirizzo);
    if (place.error || place.macro == null || place.approx) {
      console.log("Civico non confermato", link);
      continue;
    }
    if (!inAurora(place)) {
      if (fresh) console.log("Fuori Aurora", link);
      continue;
    }
    if (fresh) accepted++;
    byLink.set(link, { tipo, indirizzo, mq, prezzo, link, data, ...place });
  }
  if (candidates.length && !accepted)
    throw Error("Nessuna scheda valida nel lotto");
  const unique = new Map();
  for (const a of [...byLink.values()].sort((a, b) =>
    a.data.localeCompare(b.data),
  ))
    unique.set([a.tipo, a.x, a.y, a.mq, a.prezzo].join("/"), a);
  const output = JSON.stringify([...unique.values()]);
  console.log({
    ricevuti: candidates.length,
    validi: accepted,
    totale: unique.size,
  });
  if (process.argv.includes("--test")) return;
  fs.writeFileSync(file + ".tmp", output);
  fs.renameSync(file + ".tmp", file);
  fs.writeFileSync("annunci-pubblici.js", "window.catalogoWeb=" + output + ";");
  if (process.argv.includes("--pubblica")) {
    const { host, dir } = JSON.parse(read("server.json"));
    execFileSync(
      "ssh",
      [
        "-o",
        "BatchMode=yes",
        "-o",
        "ConnectTimeout=10",
        host,
        "set -eu; cd " +
          dir +
          '; tmp=$(mktemp .annunci.XXXXXX); cat > "$tmp"; chmod 644 "$tmp"; mv "$tmp" ' +
          file,
      ],
      { input: output, timeout: 60000 },
    );
    const remote = execFileSync(
      "ssh",
      ["-o", "BatchMode=yes", host, "cat " + dir + "/" + file],
      { timeout: 30000, maxBuffer: 16000000 },
    );
    if (remote.toString() !== output) throw Error("Verifica remota fallita");
    console.log("Pubblicazione verificata");
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
