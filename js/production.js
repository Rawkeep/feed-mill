/**
 * production.js
 *
 * Produktionslogik der Futtermuehle: aus einer Rezeptur und einer Zielmenge
 * (zielKg) wird deterministisch die Rohstoff-Bedarfsliste berechnet, gegen den
 * aktuellen Bestand geprueft (Unterdeckung => Charge blockiert), der Bestand
 * abgebucht und die Ist-Ausbeute mit Soll-Ist-Differenz (Mahlverlust)
 * ermittelt.
 *
 * Alle Funktionen sind reine, Node-testbare Funktionen (keine externen
 * Requests, kein DOM-Zugriff).
 *
 * Rundungsregel Bedarfsliste: bedarfKg je Zutat = Math.round(zielKg *
 * prozentX100 / 10000). Prozente liegen als Prozent x100 vor (Summe = 10000),
 * daher ist der Divisor konstant 10000.
 */
(function (global) {
  'use strict';

  var PERCENT_TOTAL_X100 = 10000;

  /**
   * Berechnet die Rohstoff-Bedarfsliste fuer eine Rezeptur und eine Zielmenge.
   * Liefert ein Array [{ rohstoffId, prozentX100, bedarfKg }].
   *
   * AKZEPTANZKRITERIUM 2 (Teil 1): Bedarfsliste = zielKg * prozent je Zutat.
   */
  function computeBedarfsliste(recipe, zielKg) {
    if (!recipe || !Array.isArray(recipe.zutaten)) {
      throw new Error('Ungueltige Rezeptur: zutaten fehlen.');
    }
    if (!Number.isInteger(zielKg) || zielKg <= 0) {
      throw new Error('Ungueltige Zielmenge (zielKg): muss ein positiver Integer sein.');
    }
    return recipe.zutaten.map(function (z) {
      var bedarfKg = Math.round((zielKg * z.prozentX100) / PERCENT_TOTAL_X100);
      return {
        rohstoffId: z.rohstoffId,
        prozentX100: z.prozentX100,
        bedarfKg: bedarfKg
      };
    });
  }

  /**
   * Erzeugt eine Lookup-Map rohstoffId -> RawMaterial aus einer Liste.
   */
  function indexMaterials(materials) {
    var map = {};
    if (Array.isArray(materials)) {
      for (var i = 0; i < materials.length; i += 1) {
        if (materials[i] && materials[i].id) {
          map[materials[i].id] = materials[i];
        }
      }
    }
    return map;
  }

  /**
   * Prueft die Bedarfsliste gegen den aktuellen Bestand. Liefert
   * { ok: boolean, fehlbestaende: [{ rohstoffId, bedarfKg, bestandKg, fehlKg }] }.
   *
   * AKZEPTANZKRITERIUM 2 (Teil 2): Bei Unterdeckung eines Rohstoffs wird die
   * Charge geblockt (ok=false) und der Fehlbestand (fehlKg) ausgewiesen.
   */
  function checkDeckung(bedarfsliste, materials) {
    var byId = Array.isArray(materials) ? indexMaterials(materials) : (materials || {});
    var fehlbestaende = [];
    for (var i = 0; i < bedarfsliste.length; i += 1) {
      var pos = bedarfsliste[i];
      var mat = byId[pos.rohstoffId];
      var bestandKg = mat && Number.isInteger(mat.bestandKg) ? mat.bestandKg : 0;
      if (pos.bedarfKg > bestandKg) {
        fehlbestaende.push({
          rohstoffId: pos.rohstoffId,
          bedarfKg: pos.bedarfKg,
          bestandKg: bestandKg,
          fehlKg: pos.bedarfKg - bestandKg
        });
      }
    }
    return { ok: fehlbestaende.length === 0, fehlbestaende: fehlbestaende };
  }

  /**
   * Bucht die Bedarfsmengen vom Bestand der Rohstoffe ab (Bestandsabbuchung
   * beim Chargenstart). Mutiert die uebergebenen RawMaterial-Objekte
   * (bestandKg) in-place und liefert die Liste der veraenderten Materialien
   * zurueck. Wirft bei Unterdeckung eine Exception (keine negativen Bestaende).
   *
   * AKZEPTANZKRITERIUM 3 (Teil 1): Bestandsabbuchung erfolgt beim Chargenstart.
   */
  function applyBestandsabbuchung(bedarfsliste, materials) {
    var byId = Array.isArray(materials) ? indexMaterials(materials) : (materials || {});
    var deckung = checkDeckung(bedarfsliste, byId);
    if (!deckung.ok) {
      throw new Error('Bestandsabbuchung blockiert: Unterdeckung bei ' + deckung.fehlbestaende.length + ' Rohstoff(en).');
    }
    var changed = [];
    for (var i = 0; i < bedarfsliste.length; i += 1) {
      var pos = bedarfsliste[i];
      var mat = byId[pos.rohstoffId];
      mat.bestandKg -= pos.bedarfKg;
      changed.push(mat);
    }
    return changed;
  }

  /**
   * Berechnet die Ist-Ausbeute inkl. Soll-Ist-Differenz (Mahlverlust).
   * Liefert { sollKg, istKg, verlustKg, verlustProzentX100 }.
   *
   * verlustKg = zielKg - istKg (positiv = Verlust, negativ = Mehrausbeute).
   * verlustProzentX100 = Math.round(verlustKg * 10000 / zielKg)
   *   (Prozent x100, z.B. 500 = 5,00 % Mahlverlust).
   *
   * AKZEPTANZKRITERIUM 3 (Teil 2): Ist-Ausbeute zeigt Soll-Ist-Differenz in
   * kg und % (Mahlverlust-KPI).
   */
  function computeAusbeute(zielKg, istKg) {
    if (!Number.isInteger(zielKg) || zielKg <= 0) {
      throw new Error('Ungueltige Zielmenge (zielKg): muss ein positiver Integer sein.');
    }
    if (!Number.isInteger(istKg) || istKg < 0) {
      throw new Error('Ungueltige Ist-Menge (istKg): muss ein nicht-negativer Integer sein.');
    }
    var verlustKg = zielKg - istKg;
    var verlustProzentX100 = Math.round((verlustKg * PERCENT_TOTAL_X100) / zielKg);
    return {
      sollKg: zielKg,
      istKg: istKg,
      verlustKg: verlustKg,
      verlustProzentX100: verlustProzentX100
    };
  }

  var FeedProduction = {
    computeBedarfsliste: computeBedarfsliste,
    indexMaterials: indexMaterials,
    checkDeckung: checkDeckung,
    applyBestandsabbuchung: applyBestandsabbuchung,
    computeAusbeute: computeAusbeute
  };

  global.FeedProduction = FeedProduction;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedProduction;
  }
})(typeof window !== 'undefined' ? window : globalThis);
