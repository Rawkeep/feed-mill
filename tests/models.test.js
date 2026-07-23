'use strict';

// Tests fuer js/models.js: Rezeptur-Summenvalidierung (Sigma = 10000) und
// Beleg-Erzeugung (Integer-Arithmetik).

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const Models = require(path.join(__dirname, '..', 'js', 'models.js'));

test('createRecipe akzeptiert eine Rezeptur mit Summe genau 100,00 % (10000)', () => {
  const recipe = Models.createRecipe({
    name: 'Broiler-Starter',
    zielprodukt: 'Broiler-Starter',
    zutaten: [
      { rohstoffId: 'mais', prozentX100: 6000 },
      { rohstoffId: 'soja', prozentX100: 3000 },
      { rohstoffId: 'fischmehl', prozentX100: 1000 }
    ]
  });
  assert.strictEqual(Models.sumZutatenProzentX100(recipe.zutaten), 10000);
  assert.strictEqual(recipe.zutaten.length, 3);
});

test('createRecipe lehnt eine Rezeptur mit Summe != 100 % ab (AK 1)', () => {
  assert.throws(() => {
    Models.createRecipe({
      name: 'Falsch',
      zielprodukt: 'X',
      zutaten: [
        { rohstoffId: 'mais', prozentX100: 6000 },
        { rohstoffId: 'soja', prozentX100: 3000 }
      ] // Summe = 9000 != 10000
    });
  }, /Rezeptursumme ungueltig/);
});

test('createRecipe lehnt Summe > 100 % ab', () => {
  assert.throws(() => {
    Models.createRecipe({
      name: 'Falsch',
      zielprodukt: 'X',
      zutaten: [
        { rohstoffId: 'mais', prozentX100: 6000 },
        { rohstoffId: 'soja', prozentX100: 5000 }
      ] // Summe = 11000
    });
  }, /Rezeptursumme ungueltig/);
});

test('createPurchase berechnet totalAmount deterministisch als Integer', () => {
  const p = Models.createPurchase({
    rohstoffId: 'mais',
    mengeKg: 500,
    preisProKg: 150,
    currency: 'XOF',
    date: '2026-07-20'
  });
  assert.strictEqual(p.totalAmount, 75000);
  assert.ok(Number.isInteger(p.totalAmount));
});

test('createSale berechnet totalAmount aus Saecken * Preis', () => {
  const s = Models.createSale({
    produktId: 'broiler',
    anzahlSaecke: 8,
    preisSack: 7650,
    currency: 'XOF',
    date: '2026-07-20'
  });
  assert.strictEqual(s.totalAmount, 61200);
});

test('createRawMaterial verlangt Integer-Gewicht und -Preis', () => {
  assert.throws(() => {
    Models.createRawMaterial({ nameFr: 'Mais', nameEn: 'Maize', bestandKg: 10.5 });
  }, /Gewicht/);
  assert.throws(() => {
    Models.createRawMaterial({ nameFr: 'Mais', nameEn: 'Maize', avgPreisProKg: 12.7 });
  }, /Geldbetrag/);
});
