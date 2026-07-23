'use strict';

// Tests fuer js/inventory.js: gewichteter Durchschnitts-Einkaufspreis beim
// Rohstoff-Zugang und Fertigwaren-Bestandskonsistenz (AK 6).

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Inventory = require(path.join(__dirname, '..', 'js', 'inventory.js'));

test('updateStockOnPurchase fuehrt den gewichteten Durchschnittspreis (Integer)', () => {
  const mat = { id: 'mais', bestandKg: 100, avgPreisProKg: 150 };
  Inventory.updateStockOnPurchase(mat, 100, 250);
  // (100*150 + 100*250) / 200 = 40000/200 = 200
  assert.strictEqual(mat.bestandKg, 200);
  assert.strictEqual(mat.avgPreisProKg, 200);
});

test('updateStockOnPurchase startet korrekt aus leerem Bestand', () => {
  const mat = { id: 'soja', bestandKg: 0, avgPreisProKg: 0 };
  Inventory.updateStockOnPurchase(mat, 400, 300);
  assert.strictEqual(mat.bestandKg, 400);
  assert.strictEqual(mat.avgPreisProKg, 300);
});

test('addFinishedGoodStock erhoeht den Sackbestand', () => {
  const fg = { produktName: 'Broiler-Starter', sackKg: 25, bestandSaecke: 0 };
  Inventory.addFinishedGoodStock(fg, 40);
  assert.strictEqual(fg.bestandSaecke, 40);
});

test('reduceFinishedGoodStock bucht Verkauf ab und blockt Ueberverkauf', () => {
  const fg = { produktName: 'Broiler-Starter', sackKg: 25, bestandSaecke: 40 };
  Inventory.reduceFinishedGoodStock(fg, 15);
  assert.strictEqual(fg.bestandSaecke, 25);
  assert.throws(() => Inventory.reduceFinishedGoodStock(fg, 26), /uebersteigt Bestand/);
});

test('computeFinishedBestand = produzierte Saecke - verkaufte Saecke (AK 6)', () => {
  assert.strictEqual(Inventory.computeFinishedBestand(40, 15), 25);
  assert.strictEqual(Inventory.computeFinishedBestand(40, 40), 0);
});
