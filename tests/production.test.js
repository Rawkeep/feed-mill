'use strict';

// Tests fuer js/production.js: Bedarfsliste, Deckungspruefung (Unterdeckung
// blockiert), Bestandsabbuchung und Ist-Ausbeute (Soll-Ist-Differenz).

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Production = require(path.join(__dirname, '..', 'js', 'production.js'));

const recipe = {
  id: 'r1',
  zutaten: [
    { rohstoffId: 'mais', prozentX100: 6000 },
    { rohstoffId: 'soja', prozentX100: 3000 },
    { rohstoffId: 'fischmehl', prozentX100: 1000 }
  ]
};

test('computeBedarfsliste = zielKg * prozent je Zutat (AK 2)', () => {
  const bedarf = Production.computeBedarfsliste(recipe, 1000);
  assert.deepStrictEqual(bedarf.map((b) => b.bedarfKg), [600, 300, 100]);
});

test('checkDeckung meldet ok bei ausreichendem Bestand', () => {
  const materials = [
    { id: 'mais', bestandKg: 1000 },
    { id: 'soja', bestandKg: 500 },
    { id: 'fischmehl', bestandKg: 200 }
  ];
  const bedarf = Production.computeBedarfsliste(recipe, 1000);
  const deckung = Production.checkDeckung(bedarf, materials);
  assert.strictEqual(deckung.ok, true);
  assert.strictEqual(deckung.fehlbestaende.length, 0);
});

test('checkDeckung blockiert bei Unterdeckung und weist Fehlbestand aus (AK 2)', () => {
  const materials = [
    { id: 'mais', bestandKg: 500 }, // Bedarf 600 -> Fehl 100
    { id: 'soja', bestandKg: 500 },
    { id: 'fischmehl', bestandKg: 50 } // Bedarf 100 -> Fehl 50
  ];
  const bedarf = Production.computeBedarfsliste(recipe, 1000);
  const deckung = Production.checkDeckung(bedarf, materials);
  assert.strictEqual(deckung.ok, false);
  assert.strictEqual(deckung.fehlbestaende.length, 2);
  const maisFehl = deckung.fehlbestaende.find((f) => f.rohstoffId === 'mais');
  assert.strictEqual(maisFehl.fehlKg, 100);
  const fischFehl = deckung.fehlbestaende.find((f) => f.rohstoffId === 'fischmehl');
  assert.strictEqual(fischFehl.fehlKg, 50);
});

test('applyBestandsabbuchung reduziert die Bestaende beim Chargenstart (AK 3)', () => {
  const materials = [
    { id: 'mais', bestandKg: 1000 },
    { id: 'soja', bestandKg: 500 },
    { id: 'fischmehl', bestandKg: 200 }
  ];
  const bedarf = Production.computeBedarfsliste(recipe, 1000);
  Production.applyBestandsabbuchung(bedarf, materials);
  assert.strictEqual(materials[0].bestandKg, 400);
  assert.strictEqual(materials[1].bestandKg, 200);
  assert.strictEqual(materials[2].bestandKg, 100);
});

test('applyBestandsabbuchung wirft bei Unterdeckung und aendert nichts vorab', () => {
  const materials = [
    { id: 'mais', bestandKg: 500 },
    { id: 'soja', bestandKg: 500 },
    { id: 'fischmehl', bestandKg: 200 }
  ];
  const bedarf = Production.computeBedarfsliste(recipe, 1000);
  assert.throws(() => Production.applyBestandsabbuchung(bedarf, materials), /blockiert/);
});

test('computeAusbeute liefert Soll-Ist-Differenz in kg und % (Mahlverlust, AK 3)', () => {
  const a = Production.computeAusbeute(1000, 980);
  assert.strictEqual(a.sollKg, 1000);
  assert.strictEqual(a.istKg, 980);
  assert.strictEqual(a.verlustKg, 20);
  assert.strictEqual(a.verlustProzentX100, 200); // 2,00 %
});

test('computeAusbeute erkennt Mehrausbeute als negativen Verlust', () => {
  const a = Production.computeAusbeute(1000, 1010);
  assert.strictEqual(a.verlustKg, -10);
  assert.strictEqual(a.verlustProzentX100, -100);
});
