'use strict';

// Tests fuer js/costing.js: Herstellkosten je kg und Sackpreis-Vorschlag mit
// festen Beispielwerten (Integer-Arithmetik, dokumentierte Rundung, AK 4).

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Costing = require(path.join(__dirname, '..', 'js', 'costing.js'));

// Bedarfsliste (600 Mais / 300 Soja / 100 Fischmehl) fuer 1000 kg Ziel.
const bedarfsliste = [
  { rohstoffId: 'mais', bedarfKg: 600 },
  { rohstoffId: 'soja', bedarfKg: 300 },
  { rohstoffId: 'fischmehl', bedarfKg: 100 }
];
const materials = [
  { id: 'mais', avgPreisProKg: 150 },
  { id: 'soja', avgPreisProKg: 300 },
  { id: 'fischmehl', avgPreisProKg: 500 }
];

test('computeRohstoffkosten summiert bedarfKg * avgPreis (Integer)', () => {
  // 600*150 + 300*300 + 100*500 = 90000 + 90000 + 50000 = 230000
  const rk = Costing.computeRohstoffkosten(bedarfsliste, materials);
  assert.strictEqual(rk, 230000);
});

test('computeHerstellkostenProKg = (rohstoff + neben) / istKg gerundet (AK 4)', () => {
  // (230000 + 20000) / 980 = 250000/980 = 255,10... -> 255
  const hk = Costing.computeHerstellkostenProKg(230000, 20000, 980);
  assert.strictEqual(hk, 255);
  assert.ok(Number.isInteger(hk));
});

test('computeSackpreisVorschlag = herstellkosten * sackKg * (1 + marge) (AK 4)', () => {
  // 255 * 25 * 1,20 = 6375 * 1,2 = 7650
  const preis = Costing.computeSackpreisVorschlag(255, 25, 2000);
  assert.strictEqual(preis, 7650);
});

test('computeSackpreisVorschlag ohne Marge = reine Herstellkosten je Sack', () => {
  assert.strictEqual(Costing.computeSackpreisVorschlag(255, 25, 0), 6375);
});

test('computeChargenKalkulation liefert die komplette Kette', () => {
  const k = Costing.computeChargenKalkulation({
    bedarfsliste: bedarfsliste,
    materials: materials,
    nebenkosten: 20000,
    istKg: 980,
    sackKg: 25,
    margeX100: 2000
  });
  assert.strictEqual(k.rohstoffkosten, 230000);
  assert.strictEqual(k.herstellkostenGesamt, 250000);
  assert.strictEqual(k.herstellkostenProKg, 255);
  assert.strictEqual(k.sackpreisVorschlag, 7650);
});

test('computeHerstellkostenProKg verlangt positives istKg (Division)', () => {
  assert.throws(() => Costing.computeHerstellkostenProKg(1000, 0, 0), /istKg/);
});
