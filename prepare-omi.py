"""Genera storico.js dalle quotazioni OMI annuali di Torino (abitazioni civili, stato normale).

Uso: python3 prepare-omi.py CARTELLA
CARTELLA contiene un file AAAA.json per anno: {"B1": {"abitazioni_civili": {...}}, ...}.
Gli anni assenti o incompleti restano vuoti.
"""
import json
import sys
from pathlib import Path

# Zone OMI in vigore nel 2026 -> macrozona (indice di DATA.rows). Abbinamento nostro.
ZONES = {
    "B1": ("Roma", 0), "B2": ("Carlo Emanuele II", 0), "B3": ("Solferino", 0),
    "B4": ("Vinzaglio", 0), "B5": ("Garibaldi", 0), "B6": ("Castello", 0), "B7": ("Rocca", 0),
    "B8": ("San Salvario", 16), "C1": ("Valentino", 16), "C2": ("Dante", 16),
    "B9": ("Stati Uniti", 1), "C3": ("San Secondo", 1), "C4": ("Galileo Ferraris", 1),
    "C5": ("De Gasperi", 1), "C6": ("Politecnico", 1), "C15": ("Duca d’Aosta", 1),
    "C11": ("Michelotti", 2), "C12": ("Crimea", 2), "E1": ("Collinare Villa della Regina", 2),
    "E3": ("Collinare Cavoretto", 2), "E2": ("Collinare Superga", 3),
    "C22": ("Adriano - Bernini - Rivoli", 4), "C23": ("Cenisia", 4), "C24": ("San Paolo", 4),
    "D16": ("Nizza Millefonti", 5), "D17": ("Filadelfia - Traiano", 5),
    "C18": ("Vanchiglia - Borgo Rossini", 6), "C20": ("Vanchiglietta", 6),
    "C17": ("Porta Palazzo - Maria Ausiliatrice", 7), "C19": ("Aurora", 7),
    "D11": ("Spina 4 - Docks Dora", 17), "D20": ("Barriera di Milano", 17),
    "D21": ("Rebaudengo - Regio Parco", 17), "D15": ("Barca - Bertolla", 8),
    "D22": ("Corona Nord", 8), "D9": ("Spina 3 - Eurotorino", 9),
    "D10": ("Madonna di Campagna", 10), "D23": ("Lucento - Vallette", 10),
    "D24": ("Parella", 11), "D25": ("Aeronautica - Lesna", 11), "D26": ("Pozzo Strada", 11),
    "D18": ("Santa Rita", 12), "D19": ("Mirafiori Nord", 12),
    "C7": ("Duchessa Jolanda", 13), "C8": ("San Donato", 13), "C21": ("Campidoglio - Martinetto", 13),
    "D6": ("Mirafiori Sud", 15),
}

# Zone in vigore fino al 1° semestre 2024. C14 e D1, chiuse nel 2013, non hanno
# una descrizione disponibile: contano solo nella media cittadina.
OLD = {
    "C9": ("Porta Palazzo", 7), "C10": ("Palermo", 7), "D12": ("Rebaudengo", 17),
    "D14": ("Cimitero Monumentale - Botticelli", 17), "C13": ("San Paolo - Spina 1 - Marmolada", 4),
    "C16": ("Vanchiglia - Belgio", 6), "D13": ("Corona Nord-Ovest", 8), "D2": ("Carducci", 5),
    "D3": ("Unità d’Italia", 5), "D4": ("Lingotto", 5), "D5": ("Santa Rita - Mirafiori", 12),
    "D7": ("Pozzo Strada", 11), "D8": ("Aeronautica - Parella", 11),
}


def main(folder):
    years = list(range(2004, 2027))
    data = {}
    for y in years:
        path = folder / f"{y}.json"
        raw = json.loads(path.read_text()) if path.exists() else {}
        data[y] = {z: v["abitazioni_civili"] for z, v in raw.items()
                   if isinstance(v, dict) and "abitazioni_civili" in v}
    codes = sorted({z for d in data.values() for z in d})
    assert set(ZONES) <= set(codes)
    zones = []
    for z in codes:
        name, macro = {**OLD, **ZONES}.get(z, (None, None))
        pick = lambda key: [data[y].get(z, {}).get(key) for y in years]
        zones.append({"c": z, "n": name, "m": macro,
                      "sale": pick("prezzo_acquisto_medio"), "rent": pick("prezzo_affitto_medio")})
    Path("storico.js").write_text(
        "// Agenzia delle Entrate - OMI, tramite 3eurotools.it. Generato da prepare-omi.py.\nconst OMI="
        + json.dumps({"years": years, "zones": zones}, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print("anni mancanti:", [y for y in years if not data[y]])


main(Path(sys.argv[1]))
