'use strict';

// Tests fuer js/i18n.js (FR- und EN-Eintrag je Begriff) und js/receipt.js
// (druckbarer Verkaufsbeleg als reine String-Funktion, ohne DOM).

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const I18n = require(path.join(__dirname, '..', 'js', 'i18n.js'));
const Receipt = require(path.join(__dirname, '..', 'js', 'receipt.js'));

test('jeder i18n-Begriff hat sowohl einen fr- als auch einen en-Eintrag', () => {
  const keys = Object.keys(I18n.TRANSLATIONS);
  assert.ok(keys.length > 0);
  for (const key of keys) {
    const entry = I18n.TRANSLATIONS[key];
    assert.ok(typeof entry.fr === 'string' && entry.fr.length > 0, 'fr fehlt: ' + key);
    assert.ok(typeof entry.en === 'string' && entry.en.length > 0, 'en fehlt: ' + key);
  }
});

test('t() liefert die richtige Sprache und faellt bei fehlendem Key auf den Key zurueck', () => {
  assert.strictEqual(I18n.t('navProduction', 'fr'), 'Production');
  assert.strictEqual(I18n.t('navFinished', 'en'), 'Finished Goods');
  assert.strictEqual(I18n.t('__gibtes_nicht__', 'fr'), '__gibtes_nicht__');
});

test('buildSalesReceiptHtml erzeugt einen Beleg mit den Verkaufsdaten', () => {
  const sale = {
    belegNr: 'BEL-VK-1',
    produktId: 'p1',
    kunde: 'Ferme Kofi',
    anzahlSaecke: 8,
    preisSack: 7650,
    currency: 'XOF',
    date: '2026-07-20',
    totalAmount: 61200
  };
  const html = Receipt.buildSalesReceiptHtml(sale, 'Broiler-Starter', 'fr');
  assert.match(html, /BEL-VK-1/);
  assert.match(html, /Broiler-Starter/);
  assert.match(html, /61200 XOF/);
  assert.match(html, /Ferme Kofi/);
});

test('formatMoney bleibt Integer/String-basiert (kein toFixed)', () => {
  assert.strictEqual(Receipt.formatMoney(7650, 'XOF'), '7650 XOF');
  assert.strictEqual(Receipt.formatMoney(1.5, 'XOF'), '0 XOF');
});
