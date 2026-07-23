/**
 * models.js
 *
 * Datenmodell fuer feed-mill (Futtermuehle): reine JS-Factory-Funktionen mit
 * Validierung. Entitaeten: Supplier, RawMaterial, Recipe, Batch,
 * FinishedGood, Purchase, Sale.
 *
 * Wichtige Regeln:
 * - Geldbetraege (avgPreisProKg, nebenkosten, vkPreisSack, ...) werden IMMER
 *   als Integer in der kleinsten Waehrungseinheit gespeichert (XOF/NGN haben
 *   keine Nachkommastellen). Niemals Float.
 * - Gewichte (bestandKg, zielKg, istKg, sackKg) werden als ganzzahlige kg
 *   gefuehrt.
 * - Rezeptur-Prozente werden als Prozent x100 gespeichert (prozentX100), d.h.
 *   die Summe aller Zutaten muss exakt 10000 (= 100,00 %) ergeben.
 * - Alle Folgeberechnungen sind deterministisch (Math.round auf Integer-Ebene,
 *   keine Float-Drift).
 */
(function (global) {
  'use strict';

  // Unterstuetzte Waehrungen (kleinste Einheit = ganzzahlig, keine Dezimalen).
  var CURRENCIES = ['XOF', 'NGN'];

  // Prozent x100: 100,00 % entspricht dem Integer 10000.
  var PERCENT_TOTAL_X100 = 10000;

  var idCounter = 0;

  /**
   * Erzeugt eine eindeutige ID (Praefix + Zeitstempel + Zaehler).
   */
  function generateId(prefix) {
    idCounter += 1;
    var ts = Date.now().toString(36);
    return (prefix || 'id') + '_' + ts + '_' + idCounter.toString(36);
  }

  function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
  }

  function requireString(value, fieldName) {
    if (!isNonEmptyString(value)) {
      throw new Error('Pflichtfeld fehlt oder ungueltig: ' + fieldName);
    }
    return value;
  }

  /**
   * Prueft, ob ein Wert ein nicht-negativer Integer ist (fuer Gewichte in kg).
   */
  function isNonNegativeInt(value) {
    return Number.isInteger(value) && value >= 0;
  }

  /**
   * Prueft, ob ein Wert ein positiver Integer ist (z.B. zielKg > 0).
   */
  function isPositiveInt(value) {
    return Number.isInteger(value) && value > 0;
  }

  function requireKg(value, fieldName) {
    if (!isNonNegativeInt(value)) {
      throw new Error('Ungueltiges Gewicht (kg) fuer ' + fieldName + ': muss ein nicht-negativer Integer sein.');
    }
    return value;
  }

  function requirePositiveKg(value, fieldName) {
    if (!isPositiveInt(value)) {
      throw new Error('Ungueltiges Gewicht (kg) fuer ' + fieldName + ': muss ein positiver Integer sein.');
    }
    return value;
  }

  /**
   * Prueft, ob ein Betrag als Integer in kleinster Waehrungseinheit vorliegt.
   */
  function isMoneyInteger(value) {
    return Number.isInteger(value) && value >= 0;
  }

  function requireMoneyInteger(value, fieldName) {
    if (!isMoneyInteger(value)) {
      throw new Error(
        'Ungueltiger Geldbetrag fuer ' + fieldName + ': muss ein nicht-negativer Integer (kleinste Waehrungseinheit) sein.'
      );
    }
    return value;
  }

  function isValidCurrency(value) {
    return CURRENCIES.indexOf(value) !== -1;
  }

  function requireCurrency(value) {
    if (!isValidCurrency(value)) {
      throw new Error('Ungueltige Waehrung: erlaubt sind XOF, NGN.');
    }
    return value;
  }

  function requireDateString(value, fieldName) {
    if (!isNonEmptyString(value)) {
      throw new Error('Pflichtfeld fehlt oder ungueltig: ' + fieldName);
    }
    return value;
  }

  // ---------------------------------------------------------------------
  // Supplier: Rohstoff-Lieferant.
  // ---------------------------------------------------------------------
  function createSupplier(data) {
    data = data || {};
    return {
      id: isNonEmptyString(data.id) ? data.id : generateId('supplier'),
      name: requireString(data.name, 'name'),
      phone: typeof data.phone === 'string' ? data.phone : '',
      contact: typeof data.contact === 'string' ? data.contact : ''
    };
  }

  // ---------------------------------------------------------------------
  // RawMaterial: Rohstoff (Mais, Sojaschrot, Fischmehl, ...). bestandKg als
  // ganzzahlige kg, avgPreisProKg als Integer in kleinster Waehrungseinheit
  // (gewichteter Durchschnitts-Einkaufspreis).
  // ---------------------------------------------------------------------
  function createRawMaterial(data) {
    data = data || {};
    return {
      id: isNonEmptyString(data.id) ? data.id : generateId('material'),
      nameFr: requireString(data.nameFr, 'nameFr'),
      nameEn: requireString(data.nameEn, 'nameEn'),
      bestandKg: data.bestandKg === undefined ? 0 : requireKg(data.bestandKg, 'bestandKg'),
      avgPreisProKg: data.avgPreisProKg === undefined ? 0 : requireMoneyInteger(data.avgPreisProKg, 'avgPreisProKg'),
      lieferantId: typeof data.lieferantId === 'string' ? data.lieferantId : ''
    };
  }

  /**
   * Berechnet die Summe der Prozent-x100-Anteile einer Zutatenliste.
   */
  function sumZutatenProzentX100(zutaten) {
    if (!Array.isArray(zutaten)) {
      return 0;
    }
    var sum = 0;
    for (var i = 0; i < zutaten.length; i += 1) {
      var z = zutaten[i];
      if (!z || !Number.isInteger(z.prozentX100) || z.prozentX100 <= 0) {
        throw new Error('Ungueltiger Zutatenanteil (prozentX100): muss ein positiver Integer sein.');
      }
      if (!isNonEmptyString(z.rohstoffId)) {
        throw new Error('Ungueltige Zutat: rohstoffId fehlt.');
      }
      sum += z.prozentX100;
    }
    return sum;
  }

  // ---------------------------------------------------------------------
  // Recipe: Rezeptur (Zutaten in Prozent x100, Summe muss exakt 10000 sein).
  // zielprodukt z.B. "Broiler-Starter", "Legehennen-Futter".
  // AKZEPTANZKRITERIUM 1: Rezeptur mit Summe != 10000 wird abgelehnt.
  // ---------------------------------------------------------------------
  function createRecipe(data) {
    data = data || {};
    var name = requireString(data.name, 'name');
    var zielprodukt = requireString(data.zielprodukt, 'zielprodukt');
    var zutaten = data.zutaten;
    if (!Array.isArray(zutaten) || zutaten.length === 0) {
      throw new Error('Rezeptur benoetigt mindestens eine Zutat.');
    }
    var summe = sumZutatenProzentX100(zutaten);
    if (summe !== PERCENT_TOTAL_X100) {
      throw new Error(
        'Rezeptursumme ungueltig: Summe der Zutaten muss exakt 100,00 % (10000) ergeben, ist aber ' + summe + '.'
      );
    }
    // Normalisierte Kopie der Zutaten (nur die vertraglichen Felder).
    var normZutaten = zutaten.map(function (z) {
      return { rohstoffId: z.rohstoffId, prozentX100: z.prozentX100 };
    });
    return {
      id: isNonEmptyString(data.id) ? data.id : generateId('recipe'),
      name: name,
      zielprodukt: zielprodukt,
      zutaten: normZutaten
    };
  }

  // ---------------------------------------------------------------------
  // Batch: Produktionscharge. zielKg = Soll-Menge, istKg = tatsaechliche
  // Ausbeute (null bis erfasst). rohstoffkosten/nebenkosten/herstellkostenProKg
  // als Integer in kleinster Waehrungseinheit.
  // ---------------------------------------------------------------------
  function createBatch(data) {
    data = data || {};
    var batch = {
      id: isNonEmptyString(data.id) ? data.id : generateId('batch'),
      chargeNr: requireString(data.chargeNr, 'chargeNr'),
      rezeptId: requireString(data.rezeptId, 'rezeptId'),
      zielKg: requirePositiveKg(data.zielKg, 'zielKg'),
      istKg: data.istKg === undefined || data.istKg === null ? null : requireKg(data.istKg, 'istKg'),
      ts: requireDateString(data.ts, 'ts'),
      currency: requireCurrency(data.currency),
      rohstoffkosten: data.rohstoffkosten === undefined ? 0 : requireMoneyInteger(data.rohstoffkosten, 'rohstoffkosten'),
      nebenkosten: data.nebenkosten === undefined ? 0 : requireMoneyInteger(data.nebenkosten, 'nebenkosten'),
      herstellkostenProKg: data.herstellkostenProKg === undefined ? 0 : requireMoneyInteger(data.herstellkostenProKg, 'herstellkostenProKg')
    };
    return batch;
  }

  // ---------------------------------------------------------------------
  // FinishedGood: Fertigwaren-Lager je Produkt (in Saecken). bestandSaecke
  // ganzzahlig, sackKg ganzzahlig (z.B. 25), vkPreisSack Integer.
  // ---------------------------------------------------------------------
  function createFinishedGood(data) {
    data = data || {};
    return {
      id: isNonEmptyString(data.id) ? data.id : generateId('finished'),
      produktName: requireString(data.produktName, 'produktName'),
      sackKg: requirePositiveKg(data.sackKg, 'sackKg'),
      bestandSaecke: data.bestandSaecke === undefined ? 0 : requireKg(data.bestandSaecke, 'bestandSaecke'),
      vkPreisSack: data.vkPreisSack === undefined ? 0 : requireMoneyInteger(data.vkPreisSack, 'vkPreisSack')
    };
  }

  // ---------------------------------------------------------------------
  // Purchase: Rohstoff-Einkauf von einem Lieferanten. mengeKg ganzzahlig,
  // preisProKg Integer. totalAmount deterministisch = mengeKg * preisProKg.
  // ---------------------------------------------------------------------
  function createPurchase(data) {
    data = data || {};
    var rohstoffId = requireString(data.rohstoffId, 'rohstoffId');
    var lieferantId = typeof data.lieferantId === 'string' ? data.lieferantId : '';
    var mengeKg = requirePositiveKg(data.mengeKg, 'mengeKg');
    var preisProKg = requireMoneyInteger(data.preisProKg, 'preisProKg');
    var currency = requireCurrency(data.currency);
    var date = requireDateString(data.date, 'date');
    return {
      id: isNonEmptyString(data.id) ? data.id : generateId('purchase'),
      belegNr: isNonEmptyString(data.belegNr) ? data.belegNr : generateId('BEL-EIN'),
      rohstoffId: rohstoffId,
      lieferantId: lieferantId,
      mengeKg: mengeKg,
      preisProKg: preisProKg,
      currency: currency,
      date: date,
      totalAmount: Math.round(mengeKg * preisProKg)
    };
  }

  // ---------------------------------------------------------------------
  // Sale: Verkauf von Fertigware (Saecke) an einen Kunden. anzahlSaecke
  // ganzzahlig, preisSack Integer. totalAmount = anzahlSaecke * preisSack.
  // ---------------------------------------------------------------------
  function createSale(data) {
    data = data || {};
    var produktId = requireString(data.produktId, 'produktId');
    var kunde = typeof data.kunde === 'string' ? data.kunde : '';
    var anzahlSaecke = requirePositiveKg(data.anzahlSaecke, 'anzahlSaecke');
    var preisSack = requireMoneyInteger(data.preisSack, 'preisSack');
    var currency = requireCurrency(data.currency);
    var date = requireDateString(data.date, 'date');
    return {
      id: isNonEmptyString(data.id) ? data.id : generateId('sale'),
      belegNr: isNonEmptyString(data.belegNr) ? data.belegNr : generateId('BEL-VK'),
      produktId: produktId,
      kunde: kunde,
      anzahlSaecke: anzahlSaecke,
      preisSack: preisSack,
      currency: currency,
      date: date,
      totalAmount: Math.round(anzahlSaecke * preisSack)
    };
  }

  var FeedModels = {
    CURRENCIES: CURRENCIES,
    PERCENT_TOTAL_X100: PERCENT_TOTAL_X100,
    generateId: generateId,
    isMoneyInteger: isMoneyInteger,
    isValidCurrency: isValidCurrency,
    sumZutatenProzentX100: sumZutatenProzentX100,
    createSupplier: createSupplier,
    createRawMaterial: createRawMaterial,
    createRecipe: createRecipe,
    createBatch: createBatch,
    createFinishedGood: createFinishedGood,
    createPurchase: createPurchase,
    createSale: createSale
  };

  global.FeedModels = FeedModels;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedModels;
  }
})(typeof window !== 'undefined' ? window : globalThis);
