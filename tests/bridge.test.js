'use strict';

/*
 * Tests fuer die Datenbruecke (js/bridge.js): Produktionschargen und
 * Einkaeufe als Hofkette-v1-Belege (VERARBEITUNG_IN/OUT, ANKAUF).
 */

const test = require('node:test');
const assert = require('node:assert');
const B = require('../js/bridge.js');
const H = require('../js/hofkette.js');

const materials = [
  { id: 'rm-mais', name: 'mais' },
  { id: 'rm-soja', name: 'soja' }
];

const recipe = {
  id: 'rz-ponte', name: 'aliment_ponte',
  zutaten: [
    { rohstoffId: 'rm-mais', prozentX100: 7000 },
    { rohstoffId: 'rm-soja', prozentX100: 3000 }
  ]
};

const batch = {
  id: 'b1', chargeNr: 'CH-2026-31', rezeptId: 'rz-ponte',
  zielKg: 900, istKg: 880, ts: '2026-08-01T11:00:00Z', currency: 'XOF'
};

test('buildBatchEvents: IN-Zeilen aus der Bedarfsliste, OUT mit istKg', () => {
  const evs = B.buildBatchEvents(batch, recipe, materials);
  assert.strictEqual(evs.length, 3);
  const mais = evs.find((e) => e.event_id === 'fm-in-b1-rm-mais');
  assert.strictEqual(mais.qty_x10, 6300); // 70 % von 900 kg
  assert.strictEqual(mais.ref_event_id, 'fm-out-b1');
  const out = evs.find((e) => e.event_id === 'fm-out-b1');
  assert.strictEqual(out.lot_id, 'FEED-CH-2026-31');
  assert.strictEqual(out.parent_lot_ids, 'RM-rm-mais|RM-rm-soja');
  assert.strictEqual(out.qty_x10, 8800);
  assert.ok(/Mahlverlust 20 kg/.test(out.note));
});

test('buildBatchEvents: ohne istKg wird kein Verlust erfunden (Out = Input-Summe)', () => {
  const open = Object.assign({}, batch, { istKg: null });
  const out = B.buildBatchEvents(open, recipe, materials).find(
    (e) => e.event_type === 'VERARBEITUNG_OUT');
  assert.strictEqual(out.qty_x10, 9000);
  assert.ok(/noch nicht erfasst/.test(out.note));
});

test('buildBatchEvents: istKg > Input-Summe wirft (Massenbilanz)', () => {
  const bad = Object.assign({}, batch, { istKg: 950 });
  assert.throws(() => B.buildBatchEvents(bad, recipe, materials), /Massenbilanz/);
});

test('buildBatchEvents: Belege bestehen die Hofkette-Massenbilanz', () => {
  const evs = B.buildBatchEvents(batch, recipe, materials);
  const balance = H.checkMassBalance(evs, 'fm-out-b1');
  assert.deepStrictEqual(balance,
    { ok: true, inputX10: 9000, outputX10: 8800, lossX10: 200 });
});

test('buildPurchaseEvents: ANKAUF mit Lieferanten-Herkunft und Betrag', () => {
  const purchases = [{
    id: 'p1', belegNr: 'BEL-7', rohstoffId: 'rm-mais', lieferantId: 'coop9',
    mengeKg: 500, preisProKg: 150, currency: 'XOF',
    date: '2026-07-28', totalAmount: 75000
  }];
  const evs = B.buildPurchaseEvents(purchases, materials);
  assert.strictEqual(evs.length, 1);
  assert.strictEqual(evs[0].event_type, 'ANKAUF');
  assert.strictEqual(evs[0].origin, 'partner:coop9');
  assert.strictEqual(evs[0].amount_minor, 75000);
});

test('buildAllEvents: unbekannte Rezeptur wirft statt still auszulassen', () => {
  const state = { batches: [batch], recipes: [], materials: materials };
  assert.throws(() => B.buildAllEvents(state), /Rezeptur nicht gefunden/);
});

test('exportCsv: Round-Trip ueber Hofkette.parseCsv', () => {
  const state = { batches: [batch], recipes: [recipe], materials: materials };
  const back = H.parseCsv(B.exportCsv(state));
  assert.strictEqual(back.length, 3);
  assert.deepStrictEqual(back, B.buildAllEvents(state));
});
