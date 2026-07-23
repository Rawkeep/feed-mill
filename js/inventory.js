/**
 * inventory.js
 *
 * Bestandsfuehrung der Futtermuehle: Rohstoff-Zugaenge beim Einkauf (mit
 * gewichtetem Durchschnitts-Einkaufspreis) sowie Fertigwaren-Lager (Saecke).
 * Alle Berechnungen deterministisch als Integer (Math.round). Keine externen
 * Requests, reine Funktionen bzw. In-place-Mutation der uebergebenen Objekte.
 */
(function (global) {
  'use strict';

  /**
   * Bucht einen Rohstoff-Zugang aus einem Einkauf. Aktualisiert bestandKg und
   * den gewichteten Durchschnitts-Einkaufspreis avgPreisProKg (Integer) des
   * uebergebenen RawMaterial in-place.
   *
   * neuerAvg = Math.round((altBestand * altAvg + mengeKg * preisProKg)
   *                       / (altBestand + mengeKg))
   */
  function updateStockOnPurchase(material, mengeKg, preisProKg) {
    if (!material || typeof material !== 'object') {
      throw new Error('Ungueltiger Rohstoff (material).');
    }
    if (!Number.isInteger(mengeKg) || mengeKg <= 0) {
      throw new Error('mengeKg muss ein positiver Integer sein.');
    }
    if (!Number.isInteger(preisProKg) || preisProKg < 0) {
      throw new Error('preisProKg muss ein nicht-negativer Integer sein.');
    }
    var altBestand = Number.isInteger(material.bestandKg) ? material.bestandKg : 0;
    var altAvg = Number.isInteger(material.avgPreisProKg) ? material.avgPreisProKg : 0;
    var neuBestand = altBestand + mengeKg;
    var gesamtwert = altBestand * altAvg + mengeKg * preisProKg;
    material.bestandKg = neuBestand;
    material.avgPreisProKg = neuBestand > 0 ? Math.round(gesamtwert / neuBestand) : 0;
    return material;
  }

  /**
   * Bucht produzierte Saecke aus einer Charge ins Fertigwaren-Lager (in-place
   * Erhoehung von bestandSaecke).
   */
  function addFinishedGoodStock(finishedGood, anzahlSaecke) {
    if (!finishedGood || typeof finishedGood !== 'object') {
      throw new Error('Ungueltige Fertigware (finishedGood).');
    }
    if (!Number.isInteger(anzahlSaecke) || anzahlSaecke < 0) {
      throw new Error('anzahlSaecke muss ein nicht-negativer Integer sein.');
    }
    var alt = Number.isInteger(finishedGood.bestandSaecke) ? finishedGood.bestandSaecke : 0;
    finishedGood.bestandSaecke = alt + anzahlSaecke;
    return finishedGood;
  }

  /**
   * Bucht verkaufte Saecke aus dem Fertigwaren-Lager ab (in-place). Wirft eine
   * Exception, wenn der verfuegbare Bestand ueberschritten wird.
   */
  function reduceFinishedGoodStock(finishedGood, anzahlSaecke) {
    if (!finishedGood || typeof finishedGood !== 'object') {
      throw new Error('Ungueltige Fertigware (finishedGood).');
    }
    if (!Number.isInteger(anzahlSaecke) || anzahlSaecke <= 0) {
      throw new Error('anzahlSaecke muss ein positiver Integer sein.');
    }
    var alt = Number.isInteger(finishedGood.bestandSaecke) ? finishedGood.bestandSaecke : 0;
    if (anzahlSaecke > alt) {
      throw new Error('Verkaufsmenge (' + anzahlSaecke + ' Saecke) uebersteigt Bestand (' + alt + ' Saecke).');
    }
    finishedGood.bestandSaecke = alt - anzahlSaecke;
    return finishedGood;
  }

  /**
   * Konsistenz-Check des Fertigwaren-Bestands: Soll-Bestand = Summe
   * produzierter Chargen-Saecke - Summe verkaufter Saecke (je Produkt).
   *
   * AKZEPTANZKRITERIUM 6: Fertigwaren-Bestand konsistent
   * (Sum Chargen-Saecke - Sum verkaufte Saecke).
   *
   * produziertSaecke / verkauftSaecke: nicht-negative Integer.
   */
  function computeFinishedBestand(produziertSaecke, verkauftSaecke) {
    var prod = Number.isInteger(produziertSaecke) ? produziertSaecke : 0;
    var verk = Number.isInteger(verkauftSaecke) ? verkauftSaecke : 0;
    return prod - verk;
  }

  var FeedInventory = {
    updateStockOnPurchase: updateStockOnPurchase,
    addFinishedGoodStock: addFinishedGoodStock,
    reduceFinishedGoodStock: reduceFinishedGoodStock,
    computeFinishedBestand: computeFinishedBestand
  };

  global.FeedInventory = FeedInventory;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedInventory;
  }
})(typeof window !== 'undefined' ? window : globalThis);
