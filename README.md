# feed-mill — Provenderie / Feed Mill

Offline-first Web-App fuer kleine Futtermittel-Produzenten in Westafrika
(Broiler-/Legehennen-/Schweinefutter). Vanilla JS, **kein Build-Tool, keine
externen Requests** (kein CDN, kein `fetch`/XHR). UI zweisprachig **FR/EN**.
Alle Betraege sind Integer in der kleinsten Waehrungseinheit (XOF/NGN),
Gewichte in ganzzahligen kg — deterministische Rundung.

## Starten

Reine statische App. Einfach `index.html` mit einem lokalen Webserver
ausliefern (fuer IndexedDB genuegt jeder Static-Server), z.B.:

```bash
cd apps/feed-mill
python3 -m http.server 5180   # dann http://localhost:5180
```

Es ist kein `npm install` noetig — die App laeuft ohne Abhaengigkeiten.

## Funktionsumfang (gegen Brief 05)

- **Rohstoffe** (`raw_materials`): Bestand kg + gewichteter Ø-Einkaufspreis/kg.
- **Rezepturen** (`recipes`): Zutaten in Prozent (als Prozent ×100 gespeichert),
  Summe muss exakt **10000 (= 100,00 %)** ergeben, sonst abgelehnt.
- **Produktionschargen** (`batches`): Rezept + Zielmenge → automatische
  Bedarfsliste, Deckungspruefung (Unterdeckung blockiert + Fehlbestand),
  Bestandsabbuchung beim Chargenstart, Ist-Ausbeute mit Soll-Ist-Differenz
  (Mahlverlust-KPI in kg und %).
- **Herstellkosten** deterministisch: `herstellkosten/kg =
  (Σ zutaten_kg × Ø-preis + nebenkosten) ÷ ist_kg`.
- **Sackpreis-Vorschlag**: `herstellkosten/kg × sack_kg × (1 + zielmarge)`.
- **Fertigwaren-Lager** (`finished_goods`): Bestand in Saecken, Marge je Produkt.
- **Einkauf/Verkauf** (`purchases`/`sales`): Belege, Verkaufsbeleg druckbar
  (Browser-Druckdialog → "Als PDF speichern", keine externe Bibliothek).
- **Dashboard**: Rohstoff-Reichweite (Bestand ÷ Ø-Tagesverbrauch der letzten
  30 Tage) mit Warnung unter konfigurierbarer Schwelle.

## Architektur

| Datei | Rolle |
|---|---|
| `js/models.js` | Factory-Funktionen + Validierung (u.a. Rezeptursumme = 10000) |
| `js/storage.js` | Persistenz: IndexedDB primaer + localStorage-Fallback (Promise-basiert) |
| `js/i18n.js` | Woerterbuch FR/EN + Sprachumschaltung |
| `js/production.js` | Bedarfsliste, Deckung, Abbuchung, Ausbeute (reine Funktionen) |
| `js/costing.js` | Herstellkosten/kg + Sackpreis-Vorschlag (Integer-Arithmetik) |
| `js/inventory.js` | Ø-Einkaufspreis, Fertigwaren-Bestand |
| `js/dashboard.js` | Reichweite-Berechnung + Warnungen, Produkt-Marge |
| `js/receipt.js` | Druckbarer Verkaufsbeleg (String-Fragment) |
| `js/app.js` | Orchestrierung der UI (keine Fachlogik) |

Jedes Modul ist eine IIFE, die ihre API an `globalThis`/`window` haengt und
zusaetzlich per `module.exports` fuer Node-Tests exportiert (dual-export).

## Tests

Reine Node-Tests ueber `node --test`, **keine npm-Abhaengigkeiten**:

```bash
node --test tests/*.test.js     # alle Tests
node --test                     # alternativ (Auto-Discovery ab cwd)
npm test                        # = node --test tests/*.test.js
```

Abgedeckt: Rezeptursumme ≠ 100 % wird abgelehnt; Bedarfsliste + Blockade bei
Unterdeckung; Bestandsabbuchung; Ist-Ausbeute (Mahlverlust); Herstellkosten-
und Sackpreis-Berechnung mit festen Beispielwerten; Reichweite-Warnung;
gewichteter Ø-Einkaufspreis; FR/EN-Vollstaendigkeit; Beleg-Erzeugung.
`tests/syntax.test.js` fuehrt zusaetzlich `node --check` fuer **jede**
`js/`-Datei aus (auch `npm run check`).
