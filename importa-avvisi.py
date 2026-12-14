"""Unisce ad annunci-email.js gli annunci letti dagli avvisi dei portali.

Uso: python3 importa-avvisi.py NUOVI.json [USCITA.js]
NUOVI.json è una lista di oggetti: tipo, indirizzo, mq, prezzo, piano, ascensore,
stato, data (AAAA-MM-GG, giorno dell'email), link. Obbligatori: tipo, indirizzo, mq, prezzo, data.
"""
import json
import re
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

HEAD = "// Annunci letti dagli avvisi email. Solo su questo computer: escluso da Git.\nconst ANNUNCI_EMAIL="
PORTALS = {"immobiliare.it": "Immobiliare.it", "idealista.it": "Idealista"}
STATES = {"da ristrutturare", "buono", "ristrutturato", "nuovo"}


def check(raw):
    """Accetta solo campi e valori previsti: il testo delle email non è affidabile."""
    tipo = raw.get("tipo")
    if tipo not in ("vendita", "affitto"):
        raise ValueError("tipo non valido")
    address = " ".join(str(raw.get("indirizzo") or "").split())
    if not re.fullmatch(r"[\w .,'’/()-]{5,90}", address):
        raise ValueError("indirizzo non valido")
    size, price = float(raw.get("mq") or 0), float(raw.get("prezzo") or 0)
    if not 10 <= size <= 2000:
        raise ValueError("superficie non valida")
    low, high = (10_000, 20_000_000) if tipo == "vendita" else (50, 50_000)
    if not low <= price <= high:
        raise ValueError("prezzo non valido")
    day = date.fromisoformat(str(raw.get("data") or "")).isoformat()
    ad = {"tipo": tipo, "indirizzo": address, "mq": size, "prezzo": price, "data": day}
    if raw.get("piano") is not None and -2 <= int(raw["piano"]) <= 40:
        ad["piano"] = int(raw["piano"])
    if raw.get("ascensore") in ("sì", "no"):
        ad["ascensore"] = raw["ascensore"]
    if raw.get("stato") in STATES:
        ad["stato"] = raw["stato"]
    url = urlsplit(str(raw.get("link") or ""))
    host = (url.hostname or "").removeprefix("www.")
    number = re.search(r"\d{5,}", url.path)
    if url.scheme in ("http", "https") and host in PORTALS and number:
        ad["link"] = f"https://www.{host}{url.path}"
        ad["note"] = "Da avviso " + PORTALS[host]
        ad["chiave"] = host + ":" + number[0]
    else:
        ad["note"] = "Da avviso email"
        ad["chiave"] = f"{tipo}:{address.lower()}:{size:g}"
    return ad


def main(source, out):
    known = {}
    if out.exists():
        text = out.read_text(encoding="utf-8")
        known = {a["chiave"]: a for a in json.loads(text[text.index("=") + 1:].rstrip().rstrip(";"))}
    added = changed = repeated = 0
    errors = []
    items = json.loads(source.read_text(encoding="utf-8"))
    for i, raw in enumerate(items, 1):
        try:
            ad = check(raw)
        except (ValueError, TypeError, AttributeError) as e:
            errors.append(f"annuncio {i}: {e}")
            continue
        old = known.get(ad["chiave"])
        if old is None:
            added += 1
        elif ad["data"] < old["data"] or ad["prezzo"] == old["prezzo"]:
            repeated += 1
            continue
        else:
            changed += 1
            ad = {**old, **ad, "prima": old["prezzo"]}
        known[ad["chiave"]] = ad
    rows = ",\n".join(json.dumps(a, ensure_ascii=False).replace("<", "\\u003c") for a in known.values())
    temp = out.with_suffix(".tmp")
    temp.write_text(HEAD + "[\n" + rows + "\n];\n", encoding="utf-8")
    temp.replace(out)
    print(f"nuovi {added}, prezzo cambiato {changed}, già presenti {repeated}, scartati {len(errors)}, totale {len(known)}")
    for e in errors:
        print(e)


def public_links(archive):
    """Restituisce solo URL canonici da controllare sui portali."""
    if not archive.exists():
        return
    text = archive.read_text(encoding="utf-8")
    entries = json.loads(text[text.index("=") + 1:].rstrip().rstrip(";"))
    for entry in sorted(entries, key=lambda a: a["data"], reverse=True):
        url = entry.get("link", "")
        if re.fullmatch(r"https://www\.(immobiliare\.it/annunci|idealista\.it/immobile)/[0-9]{5,12}/?", url):
            print(url.rstrip("/") + "/")


if __name__ == "__main__":
    archive = Path(__file__).with_name("annunci-email.js")
    if sys.argv[1:] == ["--link-pubblici"]:
        public_links(archive)
    else:
        main(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else archive)
