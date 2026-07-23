/**
 * dashboard.js
 *
 * Kennzahlen fuer das Dashboard der Futtermuehle: Rohstoff-Reichweite (in
 * Produktionstagen) mit Warnung unter einer konfigurierbaren Schwelle sowie
 * Produkt-Margen. Deterministische Integer-/Zeit-Berechnung, keine externen
 * Requests.
 */
(function (global) {
  'use strict';

  var DEFAULT_WINDOW_DAYS = 30;
  var DEFAULT_SCHWELLE_TAGE = 7;

  /**
   * Summiert den Rohstoff-Verbrauch (kg) eines Rohstoffs innerhalb eines
   * Zeitfensters (letzte windowDays Tage bis refDate, inklusive).
   *
   * verbrauchEvents: [{ rohstoffId, mengeKg, date (YYYY-MM-DD) }]
   * ISO-Datumsstrings sind lexikographisch vergleichbar.
   */
  function sumVerbrauch(verbrauchEvents, rohstoffId, refDate, windowDays) {
    var days = Number.isInteger(windowDays) && windowDays > 0 ? windowDays : DEFAULT_WINDOW_DAYS;
    var startDate = subtractDays(refDate, days);
    var summe = 0;
    if (!Array.isArray(verbrauchEvents)) {
      return 0;
    }
    for (var i = 0; i < verbrauchEvents.length; i += 1) {
      var ev = verbrauchEvents[i];
      if (
        ev &&
        ev.rohstoffId === rohstoffId &&
        Number.isInteger(ev.mengeKg) &&
        typeof ev.date === 'string' &&
        ev.date > startDate &&
        ev.date <= refDate
      ) {
        summe += ev.mengeKg;
      }
    }
    return summe;
  }

  /**
   * Zieht anzahl Tage von einem ISO-Datum (YYYY-MM-DD) ab und liefert wieder
   * ein ISO-Datum. Reine Datums-Arithmetik ohne Zeitzone-Drift (UTC).
   */
  function subtractDays(isoDate, anzahl) {
    var parts = String(isoDate).split('-');
    var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    d.setUTCDate(d.getUTCDate() - anzahl);
    var y = d.getUTCFullYear();
    var m = String(d.getUTCMonth() + 1).padStart(2, '0');
    var day = String(d.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  /**
   * Berechnet die Reichweite eines Rohstoffs in Produktionstagen.
   *
   * AKZEPTANZKRITERIUM 5: Reichweite = bestand / Ø-Tagesverbrauch (letzte 30
   * Tage). Ohne Verbrauch (Tagesverbrauch 0) ist die Reichweite unbegrenzt
   * (null = keine Warnung moeglich/noetig).
   *
   * Liefert { rohstoffId, bestandKg, verbrauchKg, tagesverbrauch,
   *   reichweiteTage, warnung }. tagesverbrauch/reichweiteTage sind Floats fuer
   *   die Anzeige; die Warn-Entscheidung selbst ist deterministisch.
   */
  function computeReichweite(material, verbrauchEvents, options) {
    options = options || {};
    var windowDays = Number.isInteger(options.windowDays) && options.windowDays > 0 ? options.windowDays : DEFAULT_WINDOW_DAYS;
    var schwelleTage = Number.isInteger(options.schwelleTage) && options.schwelleTage >= 0 ? options.schwelleTage : DEFAULT_SCHWELLE_TAGE;
    var refDate = typeof options.refDate === 'string' ? options.refDate : isoToday();

    var bestandKg = material && Number.isInteger(material.bestandKg) ? material.bestandKg : 0;
    var verbrauchKg = sumVerbrauch(verbrauchEvents, material ? material.id : null, refDate, windowDays);
    var tagesverbrauch = verbrauchKg / windowDays;

    var reichweiteTage = null;
    var warnung = false;
    if (tagesverbrauch > 0) {
      reichweiteTage = bestandKg / tagesverbrauch;
      warnung = reichweiteTage < schwelleTage;
    }
    return {
      rohstoffId: material ? material.id : null,
      bestandKg: bestandKg,
      verbrauchKg: verbrauchKg,
      tagesverbrauch: tagesverbrauch,
      reichweiteTage: reichweiteTage,
      schwelleTage: schwelleTage,
      warnung: warnung
    };
  }

  /**
   * Berechnet die Reichweite fuer alle Rohstoffe und liefert eine Liste; die
   * Warnpositionen (warnung=true) koennen ueber .filter() gefiltert werden.
   */
  function computeReichweiteAlle(materials, verbrauchEvents, options) {
    if (!Array.isArray(materials)) {
      return [];
    }
    return materials.map(function (mat) {
      return computeReichweite(mat, verbrauchEvents, options);
    });
  }

  /**
   * Produkt-Marge je Sack (Integer) = vkPreisSack - herstellkostenProKg *
   * sackKg. Positiv = Gewinn je Sack.
   */
  function computeProduktMargeProSack(vkPreisSack, herstellkostenProKg, sackKg) {
    var vk = Number.isInteger(vkPreisSack) ? vkPreisSack : 0;
    var hk = Number.isInteger(herstellkostenProKg) ? herstellkostenProKg : 0;
    var kg = Number.isInteger(sackKg) ? sackKg : 0;
    return vk - hk * kg;
  }

  function isoToday() {
    var d = new Date();
    var y = d.getUTCFullYear();
    var m = String(d.getUTCMonth() + 1).padStart(2, '0');
    var day = String(d.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  var FeedDashboard = {
    DEFAULT_WINDOW_DAYS: DEFAULT_WINDOW_DAYS,
    DEFAULT_SCHWELLE_TAGE: DEFAULT_SCHWELLE_TAGE,
    subtractDays: subtractDays,
    sumVerbrauch: sumVerbrauch,
    computeReichweite: computeReichweite,
    computeReichweiteAlle: computeReichweiteAlle,
    computeProduktMargeProSack: computeProduktMargeProSack
  };

  global.FeedDashboard = FeedDashboard;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedDashboard;
  }
})(typeof window !== 'undefined' ? window : globalThis);
