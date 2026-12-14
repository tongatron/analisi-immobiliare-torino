<div align="center">

# Analisi immobiliare di Torino

**Quanto costa casa a Torino, zona per zona, dal 2004 a oggi.**<br>
Una mappa 3D interattiva di prezzi, affitti e loro variazioni.

[![Apri il sito](https://img.shields.io/badge/▶_APRI_IL_SITO-mercatoimmobilitaretorino.tongatron.org-0d4a8b?style=for-the-badge)](https://mercatoimmobilitaretorino.tongatron.org)

[![Licenza MIT](https://img.shields.io/badge/licenza-MIT-ec9730)](LICENSE)
![Senza framework](https://img.shields.io/badge/JavaScript-senza_framework-15191c)
[![Autore](https://img.shields.io/badge/di-tongatron.org-4b91d7)](https://tongatron.org)

<a href="https://mercatoimmobilitaretorino.tongatron.org"><img src="docs/mappa.png" alt="Mappa 3D di Torino con la zona Aurora evidenziata e il suo andamento" width="100%"></a>

</div>

## Cosa puoi fare

| | |
|---|---|
| **Esplorare la mappa** | 18 zone in 3D: più una zona è alta e scura, più costa. Scegli vendita, affitto o resa lorda. |
| **Tornare indietro nel tempo** | Un filmato mostra i valori anno per anno, dal 2004 al 2026. |
| **Trovare chi cresce** | 47 zone OMI a confronto, per variazione di prezzi e affitti. |
| **Analizzare un appartamento** | Indirizzo, metri quadri, prezzo e anno di acquisto: ottieni una stima di quanto vale oggi. I dati restano nel tuo browser. |
| **Vedere gli annunci** *(beta)* | Case in vendita e in affitto ad Aurora, su mappa stradale. |

### I prezzi dal 2004 al 2026

<img src="docs/prezzi-2004-2026.gif" alt="Animazione dei valori OMI di Torino dal 2004 al 2026" width="680">

### Dove crescono prezzi e affitti

[<img src="docs/crescita.png" alt="Grafico che incrocia la variazione di prezzi e affitti in 47 zone" width="100%">](https://mercatoimmobilitaretorino.tongatron.org/#crescita)

<details>
<summary><b>Com’è sul telefono</b></summary>
<br>
<img src="docs/telefono.png" alt="Il sito su uno schermo da telefono" width="300">
</details>

## Provalo sul tuo computer

Non c’è niente da installare: scarica il progetto e apri `index.html`.

```bash
git clone https://github.com/tongatron/analisi-immobiliare-torino.git
cd analisi-immobiliare-torino
python3 -m http.server 8000 --bind 127.0.0.1
```

Poi visita [127.0.0.1:8000](http://127.0.0.1:8000).

La mappa 3D funziona senza chiavi. Per la mappa stradale degli annunci copia `mapbox-token.example.js` in `mapbox-token.js` e inserisci il tuo token pubblico Mapbox (`pk.`). Il catalogo degli annunci non è incluso nel repository.

## Com’è fatto

JavaScript, Canvas e SVG, senza framework né passaggi di compilazione.

| File | Contenuto |
|---|---|
| `app.js` | Mappa 3D, etichette, classifica |
| `evidenza.js` | Riquadro della zona selezionata |
| `andamento.js` · `tempo.js` | Serie storiche e filmato |
| `crescita.js` | Confronto fra prezzi e affitti |
| `casa.js` | Analisi Appartamento |
| `annunci.js` · `strade.js` | Annunci e mappa stradale |
| `dati.js` · `storico.js` | Prezzi degli annunci e quotazioni OMI |
| `zone.js` · `civici.js` · `strade.png` | Confini, numeri civici e disegno delle vie |

<details>
<summary><b>Rigenerare i dati</b></summary>

- **Quotazioni OMI:** `python3 prepare-omi.py CARTELLA`, con un file `AAAA.json` per anno. Crea `storico.js`.
- **Confini e civici:** metti in una cartella `zone_statistiche_geo.shp`, `zone_statistiche_geo.dbf` e i [civici 2020](https://risorse.comune.torino.it/opendata/geodata/civici_WGS84_EPSG4326_csv_202010.csv) come `civici.csv`, poi esegui `python3 prepare-geo.py CARTELLA`. Crea `zone.js` e `civici.js`.
- **Inflazione:** le variazioni ISTAT sono in `casa.js` e vanno aggiornate a mano.

</details>

<details>
<summary><b>Pubblicare su un tuo server</b></summary>

Copia `server.example.json` in `server.json` e indica l’host SSH e la cartella del sito.

- `./pubblica.sh` copia i file del sito. Serve anche `mapbox-token.js`: il token è visibile a chi apre la pagina, quindi limitalo al tuo dominio nelle impostazioni Mapbox.
- `node aggiorna-annunci.cjs --test` controlla gli annunci in `candidati-web.json`: un array di oggetti con `tipo` (vendita o affitto), `indirizzo` con civico, `mq`, `prezzo` e `link` alla scheda.
- `node aggiorna-annunci.cjs --pubblica` aggiorna il catalogo online. Esclude i duplicati, gli annunci fuori da Aurora e quelli non confermati da 14 giorni.

</details>

<details>
<summary><b>Vista Kepler.gl</b></summary>

`kepler.html` mostra le 18 zone in Kepler.gl 3.2.6. Con Node 20 o successivo esegui `npm ci --legacy-peer-deps --ignore-scripts`, poi `npm run build` e `npm start`. Il token Mapbox è facoltativo.

</details>

## Statistiche di visita

Il sito pubblico conta le visite con un [Umami](https://umami.is) ospitato in proprio, senza cookie. Lo script agisce solo sul dominio del sito: in locale o in una tua copia non invia nulla. Per usare le tue statistiche cambia i dati dello script in `index.html`. I dati dell’Analisi Appartamento non vengono inviati.

## Come leggere i numeri

**Due misure diverse.** La mappa usa i prezzi *richiesti negli annunci*. Filmato, andamento, crescita e analisi dell’appartamento usano le *quotazioni OMI*. I valori non coincidono e non vanno confrontati fra loro.

- **Novembre 2025** è una stima, ricavata dalle variazioni annue pubblicate.
- **Il 2026 OMI** comprende solo il primo semestre.
- **Aurora** è separata da Barriera di Milano e Rebaudengo, ma il prezzo degli annunci è lo stesso: il portale pubblica un solo valore per le tre zone.
- **Nel 2024** le zone OMI sono cambiate: le serie sono raccordate con la variazione media delle zone presenti in anni consecutivi.
- **I confini** delle 18 zone sono un abbinamento nostro, approssimato.

È un confronto statistico, non una perizia né un consiglio finanziario.

## Fonti dei dati

| Dati | Fonte |
|---|---|
| Prezzi e affitti richiesti, novembre 2026 | [Immobiliare.it](https://www.immobiliare.it/mercato-immobiliare/piemonte/torino/) |
| Quotazioni 2004–2026 | Agenzia delle Entrate – OMI, tramite [3eurotools.it](https://3eurotools.it/api-quotazioni-immobiliari) |
| Zone statistiche | [Città di Torino](http://geoportale.comune.torino.it/geodati/zip/zone_statistiche_geo.zip), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it) |
| Numeri civici 2020 | [Città di Torino](https://www.dati.gov.it/node/view-dataset/dataset?id=30ca3c4a-1979-4fe0-97f3-d05d16bc6d26), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it) |
| Inflazione | [ISTAT](https://www.istat.it), indice FOI senza tabacchi |

## Licenza

Il codice è distribuito con [licenza MIT](LICENSE): puoi usarlo, modificarlo e ridistribuirlo, anche per lavoro, **mantenendo la nota di copyright e il testo della licenza**.

Se lo riusi, cita la fonte così:

> Basato su [Analisi immobiliare di Torino](https://github.com/tongatron/analisi-immobiliare-torino) di [Giovanni Bindi – tongatron.org](https://tongatron.org)

La licenza riguarda il codice. I **dati** restano delle rispettive fonti, con le loro condizioni d’uso: verificale prima di ripubblicarli.

<div align="center">
<br>

**[▶ Apri il sito](https://mercatoimmobilitaretorino.tongatron.org)** · un progetto di **[tongatron.org](https://tongatron.org)**

</div>
