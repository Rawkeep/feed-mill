/**
 * bridge.js — feed-mill als Hofkette-SENDER (Datenbruecke, hofkette-v1).
 *
 * Exportiert Produktionschargen als Verarbeitungs-Belege:
 *   - je Rezeptur-Zutat eine VERARBEITUNG_IN-Zeile (Rohstoff-Charge
 *     RM-<rohstoffId>, Menge aus der Bedarfsliste der Zielmenge),
 *   - eine VERARBEITUNG_OUT-Zeile fuer die Futter-Charge FEED-<chargeNr>
 *     (Menge = istKg, sonst Summe der Inputs — ohne erfasste Ausbeute wird
 *     kein Verlust erfunden).
 *   - optional ANKAUF-Belege aus Rohstoff-Einkaeufen.
 *
 * event_ids deterministisch aus Charge/Rohstoff -> idempotenter Re-Import
 * in agri-trace. Spezifikation: agri-aggregator/docs/DATENBRUECKE.md.
 */
(function (global) {
  'use strict';

  var STATION = 'feed-mill';

  function hk() {
    return global.Hofkette || require('./hofkette.js');
  }

  function production() {
    return global.FeedProduction || require('./production.js');
  }

  function materialName(materials, rohstoffId) {
    var list = Array.isArray(materials) ? materials : [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === rohstoffId) { return list[i].name; }
    }
    return rohstoffId;
  }

  /**
   * Hofkette-Belege einer Produktionscharge (IN-Zeilen + OUT-Zeile).
   * Wirft, wenn istKg groesser als die Input-Summe waere (Massenbilanz).
   */
  function buildBatchEvents(batch, recipe, materials) {
    var H = hk();
    var bedarf = production().computeBedarfsliste(recipe, batch.zielKg);
    var outEventId = 'fm-out-' + batch.id;
    var inputSumKg = 0;

    var events = bedarf.map(function (z) {
      inputSumKg += z.bedarfKg;
      return H.createChainEvent({
        event_id: 'fm-in-' + batch.id + '-' + z.rohstoffId,
        ts: batch.ts,
        station: STATION,
        event_type: 'VERARBEITUNG_IN',
        lot_id: 'RM-' + z.rohstoffId,
        ref_event_id: outEventId,
        product: materialName(materials, z.rohstoffId),
        qty_x10: z.bedarfKg * 10,
        unit: 'kg',
        origin: 'farm',
        note: 'Charge ' + batch.chargeNr
      });
    });

    var outKg = batch.istKg === null || batch.istKg === undefined
      ? inputSumKg
      : batch.istKg;
    if (outKg > inputSumKg) {
      throw new Error('Massenbilanz verletzt: istKg (' + outKg +
        ') > Input-Summe (' + inputSumKg + ') fuer Charge ' + batch.chargeNr + '.');
    }

    events.push(H.createChainEvent({
      event_id: outEventId,
      ts: batch.ts,
      station: STATION,
      event_type: 'VERARBEITUNG_OUT',
      lot_id: 'FEED-' + batch.chargeNr,
      parent_lot_ids: bedarf.map(function (z) { return 'RM-' + z.rohstoffId; }),
      product: recipe.name || recipe.id,
      qty_x10: outKg * 10,
      unit: 'kg',
      origin: 'farm',
      note: batch.istKg === null || batch.istKg === undefined
        ? 'Ausbeute noch nicht erfasst'
        : 'Mahlverlust ' + (inputSumKg - outKg) + ' kg'
    }));

    return events;
  }

  /**
   * ANKAUF-Belege aus Rohstoff-Einkaeufen (Herkunft = Lieferant).
   */
  function buildPurchaseEvents(purchases, materials) {
    var H = hk();
    return (Array.isArray(purchases) ? purchases : []).map(function (p) {
      return H.createChainEvent({
        event_id: 'fm-ank-' + p.id,
        ts: p.date,
        station: STATION,
        event_type: 'ANKAUF',
        lot_id: 'RM-' + p.rohstoffId,
        product: materialName(materials, p.rohstoffId),
        qty_x10: p.mengeKg * 10,
        unit: 'kg',
        origin: p.lieferantId ? 'partner:' + p.lieferantId : '',
        amount_minor: p.totalAmount,
        currency: p.currency,
        note: p.belegNr
      });
    });
  }

  /**
   * Gesamter Export: alle Chargen (deren Rezeptur bekannt ist) + Einkaeufe,
   * chronologisch sortiert. state: { batches, recipes, materials, purchases }.
   * Chargen ohne auffindbare Rezeptur werfen — stiller Auslass waere Luecke.
   */
  function buildAllEvents(state) {
    var s = state || {};
    var recipesById = {};
    (s.recipes || []).forEach(function (r) { recipesById[r.id] = r; });
    var events = [];
    (s.batches || []).forEach(function (batch) {
      var recipe = recipesById[batch.rezeptId];
      if (!recipe) {
        throw new Error('Rezeptur nicht gefunden fuer Charge ' + batch.chargeNr +
          ' (' + batch.rezeptId + ').');
      }
      events = events.concat(buildBatchEvents(batch, recipe, s.materials));
    });
    events = events.concat(buildPurchaseEvents(s.purchases, s.materials));
    events.sort(function (a, b) {
      if (a.ts !== b.ts) { return a.ts < b.ts ? -1 : 1; }
      return a.event_id < b.event_id ? -1 : (a.event_id > b.event_id ? 1 : 0);
    });
    return events;
  }

  function exportCsv(state) {
    return hk().toCsv(buildAllEvents(state));
  }

  var FMBridge = {
    STATION: STATION,
    buildBatchEvents: buildBatchEvents,
    buildPurchaseEvents: buildPurchaseEvents,
    buildAllEvents: buildAllEvents,
    exportCsv: exportCsv
  };

  global.FMBridge = FMBridge;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FMBridge;
  }
})(typeof window !== 'undefined' ? window : globalThis);
