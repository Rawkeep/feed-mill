'use strict';

// Tests fuer js/dashboard.js: Rohstoff-Reichweite (Bestand / Oe-Tagesverbrauch
// der letzten 30 Tage) und Warnung unter Schwelle (AK 5).

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Dashboard = require(path.join(__dirname, '..', 'js', 'dashboard.js'));

const REF = '2026-07-20';

// Verbrauch von 600 kg Mais innerhalb des 30-Tage-Fensters.
const events = [
  { rohstoffId: 'mais', mengeKg: 600, date: '2026-07-10' },
  { rohstoffId: 'mais', mengeKg: 300, date: '2026-01-01' } // ausserhalb 30 Tage -> ignoriert
];

test('sumVerbrauch beruecksichtigt nur das 30-Tage-Fenster', () => {
  const v = Dashboard.sumVerbrauch(events, 'mais', REF, 30);
  assert.strictEqual(v, 600);
});

test('computeReichweite = Bestand / Oe-Tagesverbrauch, keine Warnung ueber Schwelle (AK 5)', () => {
  const mat = { id: 'mais', bestandKg: 600 };
  const r = Dashboard.computeReichweite(mat, events, { refDate: REF, windowDays: 30, schwelleTage: 7 });
  // tagesverbrauch = 600/30 = 20; reichweite = 600/20 = 30 Tage
  assert.strictEqual(r.tagesverbrauch, 20);
  assert.strictEqual(r.reichweiteTage, 30);
  assert.strictEqual(r.warnung, false);
});

test('computeReichweite warnt unter der Schwelle (AK 5)', () => {
  const mat = { id: 'mais', bestandKg: 100 };
  const r = Dashboard.computeReichweite(mat, events, { refDate: REF, windowDays: 30, schwelleTage: 7 });
  // reichweite = 100/20 = 5 Tage < 7 -> Warnung
  assert.strictEqual(r.reichweiteTage, 5);
  assert.strictEqual(r.warnung, true);
});

test('computeReichweite ohne Verbrauch => keine Warnung (unbegrenzte Reichweite)', () => {
  const mat = { id: 'soja', bestandKg: 500 };
  const r = Dashboard.computeReichweite(mat, events, { refDate: REF, windowDays: 30, schwelleTage: 7 });
  assert.strictEqual(r.reichweiteTage, null);
  assert.strictEqual(r.warnung, false);
});

test('subtractDays rechnet ISO-Datum ohne Zeitzonen-Drift', () => {
  assert.strictEqual(Dashboard.subtractDays('2026-07-20', 30), '2026-06-20');
});

test('computeProduktMargeProSack = vkPreisSack - herstellkosten * sackKg', () => {
  // 7650 - 255*25 = 7650 - 6375 = 1275
  assert.strictEqual(Dashboard.computeProduktMargeProSack(7650, 255, 25), 1275);
});
