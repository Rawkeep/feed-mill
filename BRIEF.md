# Brief 05 — feed-mill

**Position in der Kette:** Verarbeitung / Value Addition. Roher Mais wird
billig verkauft — als Tierfutter (Broiler-/Legehennen-/Schweinefutter) ist er
ein Mehrfaches wert. TCHA AGRO produziert bereits Tierfutter für die eigene
Hühnerfarm; dieselbe Kompetenz als Produkt = zusätzlicher Umsatzkanal mit
gesicherter Eigen-Nachfrage als Basis-Auslastung.

## Copy-&-Paste-Auftrag (CLI/UI)

```
Eine offline-first Web-App "feed-mill" für kleine Futtermittel-Produzenten in Westafrika: Rohstoffe verwalten (Mais, Sojaschrot, Fischmehl, Kleie, Muschelkalk, Prämix; je Rohstoff Bestand kg und Einkaufspreis pro kg in XOF/NGN), Rezepturen definieren (Zutaten in Prozent, Summe muss exakt 100 Prozent ergeben, je Rezeptur Zielprodukt wie Broiler-Starter, Broiler-Finisher, Legehennen-Futter), Produktionschargen fahren (Rezeptur plus Zielmenge kg ergibt automatische Rohstoff-Bedarfsliste, Bestandsabbuchung, Chargennummer, tatsächliche Ausbeute erfassen mit Soll-Ist-Differenz), Herstellkosten je Charge deterministisch berechnen (Rohstoffkosten nach aktuellem Durchschnittspreis plus konfigurierbare Mahl-/Energie-/Sackkosten) und daraus Verkaufspreis-Vorschlag pro 25-kg-Sack mit Zielmarge, Fertigwaren-Lager je Produkt in Säcken, Verkäufe mit Belegdruck, Einkäufe von Rohstoffen mit Lieferanten, Dashboard mit Bestandswarnungen (Reichweite in Produktionstagen je Rohstoff), Margen je Produkt und Chargen-Historie. Vanilla JS + localStorage/IndexedDB, keine externen Requests, UI Französisch und Englisch, Beträge und Gewichte als Integer (kg bzw. kleinste Währungseinheit).
```

## Zielgruppe & Nutzenversprechen

- **Nutzer:** Futtermühle/Farm mit eigener Mühle, 1–2 Bediener; Strom
  unzuverlässig (Produktion läuft, wenn Strom da ist — die App immer).
- **Nutzen:** Rezepturen reproduzierbar (Qualitätskonstanz = Kundenbindung),
  echte Herstellkosten je Charge statt Bauchgefühl, Ausbeute-Verluste
  sichtbar, Rohstoff-Reichweite verhindert Produktionsstopps.

## Kern-Datenmodell

| Tabelle | Felder (Auszug) |
|---|---|
| `raw_materials` | rohstoff_id, name_fr, name_en, bestand_kg, avg_preis_pro_kg, lieferant_id |
| `recipes` | rezept_id, name, zielprodukt, zutaten [{rohstoff_id, prozent_x100}] — Σ = 10000 |
| `batches` | charge_nr, rezept_id, ziel_kg, ist_kg, ts, rohstoffkosten, nebenkosten, herstellkosten_pro_kg |
| `finished_goods` | produkt_id, bestand_saecke, sack_kg, vk_preis_sack |
| `purchases` / `sales` | Belege mit Menge, Preis, Partner, Beleg-Nr. |

## Akzeptanzkriterien (prüfbar)

1. Rezeptur mit Σ ≠ 100,00 % kann nicht gespeichert werden.
2. Charge anlegen: Bedarfsliste = ziel_kg × prozent je Zutat; bei
   Unterdeckung eines Rohstoffs wird die Charge geblockt und der
   Fehlbestand angezeigt.
3. Bestandsabbuchung erfolgt beim Chargenstart; Ist-Ausbeute erfassen
   zeigt Soll-Ist-Differenz in kg und % (Mahlverlust-KPI).
4. Herstellkosten je kg = (Σ zutaten_kg × avg_preis + nebenkosten) ÷ ist_kg;
   Preisvorschlag pro Sack = herstellkosten × sack_kg × (1 + zielmarge) —
   alles Integer-Arithmetik mit dokumentierter Rundung, Unit-Tests dafür.
5. Rohstoff-Reichweite = bestand ÷ Ø-Tagesverbrauch (letzte 30 Tage);
   unter konfigurierbarer Schwelle → Warnung auf Dashboard.
6. Verkaufsbeleg druckbar; Fertigwaren-Bestand konsistent
   (Σ Chargen-Säcke − Σ verkaufte Säcke).
7. Vollständig offline, FR/EN, keine externen Requests.

## Ausbau-Ideen (nicht Teil des MVP)

Nährwert-Rechner (Protein/Energie je Rezeptur), Lohnverarbeitung
(Kunde bringt eigenen Mais), Anbindung agri-aggregator als
Rohstoff-Beschaffung, Etikettendruck mit Charge/QR (agri-trace).
