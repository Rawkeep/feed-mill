/**
 * costing.js
 *
 * Deterministische Herstellkosten- und Verkaufspreis-Kalkulation der
 * Futtermuehle. Alle Betraege sind Integer in der kleinsten Waehrungseinheit.
 *
 * AKZEPTANZKRITERIUM 4:
 *   Herstellkosten je kg = (Sum(zutatenKg * avgPreis) + nebenkosten) / istKg
 *   Preisvorschlag pro Sack = herstellkostenProKg * sackKg * (1 + zielmarge)
 *   -- alles Integer-Arithmetik mit dokumentierter Rundung.
 *
 * Rundungsregeln (einheitlich Math.round, kaufmaennische Rundung):
 *   - rohstoffkosten je Zutat = Math.round(bedarfKg * avgPreisProKg)
 *   - herstellkostenProKg     = Math.round(herstellkostenGesamt / istKg)
 *   - sackpreisVorschlag      = Math.round(herstellkostenProKg * sackKg *
 *                                (10000 + margeX100) / 10000)
 *
 * Die Zielmarge wird als Prozent x100 (margeX100) uebergeben, konsistent zu
 * den Rezeptur-Prozenten: 2000 = 20,00 % Aufschlag => Faktor (1 + 0,20).
 */
(function (global) {
  'use strict';

  var MARGE_BASIS_X100 = 10000; // 100,00 % Basis fuer den Margen-Faktor.

  /**
   * Berechnet die Rohstoffkosten (Integer) fuer eine Bedarfsliste anhand der
   * aktuellen Durchschnitts-Einkaufspreise der Rohstoffe.
   *
   * bedarfsliste: [{ rohstoffId, bedarfKg }]
   * materials:    Array von RawMaterial ODER Map rohstoffId -> RawMaterial.
   */
  function computeRohstoffkosten(bedarfsliste, materials) {
    var byId = materials;
    if (Array.isArray(materials)) {
      byId = {};
      for (var m = 0; m < materials.length; m += 1) {
        if (materials[m] && materials[m].id) {
          byId[materials[m].id] = materials[m];
        }
      }
    }
    var summe = 0;
    for (var i = 0; i < bedarfsliste.length; i += 1) {
      var pos = bedarfsliste[i];
      var mat = byId[pos.rohstoffId];
      var preis = mat && Number.isInteger(mat.avgPreisProKg) ? mat.avgPreisProKg : 0;
      summe += Math.round(pos.bedarfKg * preis);
    }
    return summe;
  }

  /**
   * Herstellkosten je kg (Integer) = Math.round((rohstoffkosten + nebenkosten)
   * / istKg). istKg (tatsaechliche Ausbeute) ist der Divisor -- so schlaegt
   * ein Mahlverlust korrekt auf die Stueckkosten durch.
   */
  function computeHerstellkostenProKg(rohstoffkosten, nebenkosten, istKg) {
    if (!Number.isInteger(rohstoffkosten) || rohstoffkosten < 0) {
      throw new Error('rohstoffkosten muss ein nicht-negativer Integer sein.');
    }
    if (!Number.isInteger(nebenkosten) || nebenkosten < 0) {
      throw new Error('nebenkosten muss ein nicht-negativer Integer sein.');
    }
    if (!Number.isInteger(istKg) || istKg <= 0) {
      throw new Error('istKg muss ein positiver Integer sein (Division durch Ist-Ausbeute).');
    }
    var gesamt = rohstoffkosten + nebenkosten;
    return Math.round(gesamt / istKg);
  }

  /**
   * Verkaufspreis-Vorschlag pro Sack (Integer) =
   *   Math.round(herstellkostenProKg * sackKg * (10000 + margeX100) / 10000).
   * margeX100: Zielmarge als Prozent x100 (2000 = 20,00 %).
   */
  function computeSackpreisVorschlag(herstellkostenProKg, sackKg, margeX100) {
    if (!Number.isInteger(herstellkostenProKg) || herstellkostenProKg < 0) {
      throw new Error('herstellkostenProKg muss ein nicht-negativer Integer sein.');
    }
    if (!Number.isInteger(sackKg) || sackKg <= 0) {
      throw new Error('sackKg muss ein positiver Integer sein.');
    }
    if (!Number.isInteger(margeX100) || margeX100 < 0) {
      throw new Error('margeX100 muss ein nicht-negativer Integer sein (Prozent x100).');
    }
    var faktorX100 = MARGE_BASIS_X100 + margeX100;
    return Math.round((herstellkostenProKg * sackKg * faktorX100) / MARGE_BASIS_X100);
  }

  /**
   * Komfort-Funktion: berechnet aus Bedarfsliste, Rohstoffen, Nebenkosten und
   * Ist-Ausbeute die komplette Kalkulation einer Charge und (optional) den
   * Sackpreis-Vorschlag. Liefert ein Objekt mit allen Zwischenwerten (alle
   * Integer).
   */
  function computeChargenKalkulation(params) {
    params = params || {};
    var rohstoffkosten = computeRohstoffkosten(params.bedarfsliste, params.materials);
    var nebenkosten = Number.isInteger(params.nebenkosten) ? params.nebenkosten : 0;
    var herstellkostenProKg = computeHerstellkostenProKg(rohstoffkosten, nebenkosten, params.istKg);
    var result = {
      rohstoffkosten: rohstoffkosten,
      nebenkosten: nebenkosten,
      herstellkostenGesamt: rohstoffkosten + nebenkosten,
      istKg: params.istKg,
      herstellkostenProKg: herstellkostenProKg
    };
    if (Number.isInteger(params.sackKg) && Number.isInteger(params.margeX100)) {
      result.sackKg = params.sackKg;
      result.margeX100 = params.margeX100;
      result.sackpreisVorschlag = computeSackpreisVorschlag(herstellkostenProKg, params.sackKg, params.margeX100);
    }
    return result;
  }

  var FeedCosting = {
    MARGE_BASIS_X100: MARGE_BASIS_X100,
    computeRohstoffkosten: computeRohstoffkosten,
    computeHerstellkostenProKg: computeHerstellkostenProKg,
    computeSackpreisVorschlag: computeSackpreisVorschlag,
    computeChargenKalkulation: computeChargenKalkulation
  };

  global.FeedCosting = FeedCosting;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedCosting;
  }
})(typeof window !== 'undefined' ? window : globalThis);
