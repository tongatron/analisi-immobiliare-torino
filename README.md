<div align="center">

# Analisi immobiliare di Torino

**Quanto costa casa a Torino, zona per zona, dal 2004 a oggi.**<br>
Una mappa 3D interattiva di prezzi, affitti e loro variazioni.

[![Apri il sito](https://img.shields.io/badge/▶_APRI_IL_SITO-tongatron.org%2Fanalisi--immobiliare--torino-0d4a8b?style=for-the-badge)](https://tongatron.org/analisi-immobiliare-torino/)

[![Licenza MIT](https://img.shields.io/badge/licenza-MIT-ec9730)](LICENSE)
![Senza framework](https://img.shields.io/badge/JavaScript-senza_framework-15191c)
[![Autore](https://img.shields.io/badge/di-tongatron.org-4b91d7)](https://tongatron.org)

<a href="https://tongatron.org/analisi-immobiliare-torino/"><img src="docs/mappa.png" alt="Mappa 3D di Torino con la zona Aurora evidenziata e il suo andamento" width="100%"></a>

</div>

## Cosa puoi fare

| | |
|---|---|
| **Esplorare la mappa** | 18 zone in 3D: più una zona è alta e scura, più costa. Scegli vendita, affitto o resa lorda. |
| **Tornare indietro nel tempo** | Un filmato mostra i prezzi degli annunci mese per mese dal 2018, oppure le quotazioni OMI dal 2004. |
| **Seguire l’andamento** | Come sono cambiati prezzi e affitti in città e in ogni zona, con la classifica di chi è salito e chi è sceso. |
| **Trovare chi cresce** | 17 zone del portale o 47 zone OMI a confronto, per variazione di prezzi e affitti. |
| **Analizzare un appartamento** | Indirizzo, metri quadri, prezzo e anno di acquisto: ottieni una stima di quanto vale oggi. I dati restano nel tuo browser. |

### I prezzi dal 2004 al 2026

<img src="docs/prezzi-2004-2026.gif" alt="Animazione dei valori OMI di Torino dal 2004 al 2026" width="680">

### Dove crescono prezzi e affitti

[<img src="docs/crescita.png" alt="Grafico che incrocia la variazione di prezzi e affitti richiesti nelle 17 zone di Immobiliare.it" width="100%">](https://tongatron.org/analisi-immobiliare-torino/#crescita)

## Come leggere i numeri

**Due misure diverse, mai mescolate.** Scegli la fonte per tutto il sito: prezzi *richiesti negli annunci* (dal 2018) o *quotazioni OMI* (dal 2004). I valori non coincidono e non vanno confrontati fra loro.

- **Gli annunci stanno sopra le quotazioni OMI**: nel primo semestre 2026, circa +5% per la vendita e quasi +60% per l’affitto.
- **Il 2026 OMI** comprende solo il primo semestre.
- **Aurora** è separata da Barriera di Milano e Rebaudengo, ma il prezzo degli annunci è lo stesso: il portale pubblica un solo valore per le tre zone.
- **Nel 2024** le zone OMI sono cambiate: le serie sono raccordate con la variazione media delle zone presenti in anni consecutivi.
- **I confini** delle 18 zone sono un abbinamento nostro, approssimato.

È un confronto statistico, non una perizia né un consiglio finanziario.

## Fonti dei dati

| Dati | Fonte |
|---|---|
| Prezzi e affitti richiesti, agosto 2018 – novembre 2026 | [Immobiliare.it](https://www.immobiliare.it/mercato-immobiliare/piemonte/torino/) |
| Quotazioni 2004–2026 | Agenzia delle Entrate – OMI, tramite [3eurotools.it](https://3eurotools.it/api-quotazioni-immobiliari) |
| Zone statistiche | [Città di Torino](http://geoportale.comune.torino.it/geodati/zip/zone_statistiche_geo.zip), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it) |
| Numeri civici 2020 | [Città di Torino](https://www.dati.gov.it/node/view-dataset/dataset?id=30ca3c4a-1979-4fe0-97f3-d05d16bc6d26), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it) |
| Inflazione | [ISTAT](https://www.istat.it), indice FOI senza tabacchi |

## Provalo sul tuo computer

Non c’è niente da installare: scarica il progetto e apri `index.html`.

```bash
git clone https://github.com/tongatron/analisi-immobiliare-torino.git
cd analisi-immobiliare-torino
python3 -m http.server 8000 --bind 127.0.0.1
```

Poi visita [127.0.0.1:8000](http://127.0.0.1:8000).

Non servono chiavi né account.

## Com’è fatto

JavaScript, Canvas e SVG, senza framework né passaggi di compilazione.

| File | Contenuto |
|---|---|
| `app.js` | Mappa 3D, etichette, classifica |
| `evidenza.js` | Riquadro della zona selezionata |
| `andamento.js` · `tempo.js` | Serie storiche e filmato |
| `crescita.js` | Confronto fra prezzi e affitti |
| `casa.js` | Analisi Appartamento |
| `comuni.js` | Indirizzi e civici, schede, funzioni condivise |
| `dati.js` · `immobiliare.js` · `storico.js` | Prezzi degli annunci, serie mensili dal 2018 e quotazioni OMI |
| `zone.js` · `civici.js` · `strade.png` | Confini, numeri civici e disegno delle vie |

<details>
<summary><b>Rigenerare i dati</b></summary>

- **Quotazioni OMI:** `python3 prepare-omi.py CARTELLA`, con un file `AAAA.json` per anno. Crea `storico.js`.
- **Confini e civici:** metti in una cartella `zone_statistiche_geo.shp`, `zone_statistiche_geo.dbf` e i [civici 2020](https://risorse.comune.torino.it/opendata/geodata/civici_WGS84_EPSG4326_csv_202010.csv) come `civici.csv`, poi esegui `python3 prepare-geo.py CARTELLA`. Crea `zone.js` e `civici.js`.
- **Annunci:** `dati.js` (ultimo mese) e `immobiliare.js` (serie mensili) sono copiati dalle pagine di mercato di Immobiliare.it, rilevate il 14 dicembre 2026. Non c’è uno script che li aggiorni.
- **Inflazione:** le variazioni ISTAT sono in `casa.js` e vanno aggiornate a mano.

</details>

<details>
<summary><b>Pubblicazione</b></summary>

Il sito è su GitHub Pages: ogni `git push` su `main` aggiorna la versione online. Non ci sono passaggi di compilazione.

</details>

<details>
<summary><b>Vista Kepler.gl</b></summary>

`kepler.html` mostra le 18 zone in Kepler.gl 3.2.6. Con Node 20 o successivo esegui `npm ci --legacy-peer-deps --ignore-scripts`, poi `npm run build` e `npm start`. Il token Mapbox è facoltativo.

</details>

## Statistiche di visita

Il sito pubblico conta le visite con un [Umami](https://umami.is) ospitato in proprio, senza cookie. Lo script agisce solo sul dominio `tongatron.org`: in locale o in una tua copia non invia nulla. Per usare le tue statistiche cambia i dati dello script in `index.html`. I dati dell’Analisi Appartamento non vengono inviati.

## Licenza

Il codice è distribuito con [licenza MIT](LICENSE): puoi usarlo, modificarlo e ridistribuirlo, anche per lavoro, **mantenendo la nota di copyright e il testo della licenza**.

Se lo riusi, cita la fonte così:

> Basato su [Analisi immobiliare di Torino](https://github.com/tongatron/analisi-immobiliare-torino) di [Giovanni Bindi – tongatron.org](https://tongatron.org)

La licenza riguarda il codice. I **dati** restano delle rispettive fonti, con le loro condizioni d’uso: verificale prima di ripubblicarli.

<div align="center">
<br>

**[▶ Apri il sito](https://tongatron.org/analisi-immobiliare-torino/)** · un progetto di **[tongatron.org](https://tongatron.org)**

</div>
