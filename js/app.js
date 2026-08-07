/**
 * app.js
 *
 * Orchestrierungs-Layer fuer feed-mill: verdrahtet die UI-Views aus index.html
 * mit den Fachmodulen (models, storage, i18n, production, costing, inventory,
 * dashboard, receipt). Enthaelt selbst KEINE fachliche Rechenlogik -- diese
 * lebt in den Fachmodulen und wird hier nur aufgerufen. Keine externen
 * Requests, keine externen Bibliotheken.
 */
(function (global) {
  'use strict';

  function resolveModule(name, path) {
    if (global[name]) {
      return global[name];
    }
    if (typeof require === 'function') {
      return require(path);
    }
    throw new Error(name + ' (' + path + ') ist nicht verfuegbar.');
  }

  function Models() { return resolveModule('FeedModels', './models.js'); }
  function Storage() { return resolveModule('FeedStorage', './storage.js'); }
  function I18n() { return resolveModule('FeedI18n', './i18n.js'); }
  function Production() { return resolveModule('FeedProduction', './production.js'); }
  function Costing() { return resolveModule('FeedCosting', './costing.js'); }
  function Inventory() { return resolveModule('FeedInventory', './inventory.js'); }
  function Dashboard() { return resolveModule('FeedDashboard', './dashboard.js'); }
  function Receipt() { return resolveModule('FeedReceipt', './receipt.js'); }

  // In-Memory-Caches (Quelle der Wahrheit bleibt FeedStorage).
  var materials = [];
  var recipes = [];
  var batches = [];
  var finishedGoods = [];
  var sales = [];
  var lastSale = null;

  // Aktuell im Produktions-Formular geplante Charge (nach "Bedarf pruefen").
  var pendingBatch = null;

  function qs(id) {
    return global.document.getElementById(id);
  }

  function todayIso() {
    var d = new Date();
    return d.getUTCFullYear() + '-' +
      String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(d.getUTCDate()).padStart(2, '0');
  }

  function materialName(mat) {
    if (!mat) { return ''; }
    return I18n().getLanguage() === 'en' ? mat.nameEn : mat.nameFr;
  }

  function findMaterial(id) {
    for (var i = 0; i < materials.length; i += 1) {
      if (materials[i].id === id) { return materials[i]; }
    }
    return null;
  }

  function findRecipe(id) {
    for (var i = 0; i < recipes.length; i += 1) {
      if (recipes[i].id === id) { return recipes[i]; }
    }
    return null;
  }

  function findFinishedByProdukt(name) {
    for (var i = 0; i < finishedGoods.length; i += 1) {
      if (finishedGoods[i].produktName === name) { return finishedGoods[i]; }
    }
    return null;
  }

  // -----------------------------------------------------------------------
  // Sprachumschaltung.
  // -----------------------------------------------------------------------
  function applyTranslations(lang) {
    var i18n = I18n();
    var doc = global.document;
    doc.documentElement.setAttribute('lang', lang);
    var nodes = doc.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i += 1) {
      var key = nodes[i].getAttribute('data-i18n');
      nodes[i].textContent = i18n.t(key, lang);
    }
    var langButtons = doc.querySelectorAll('#language-switcher button');
    for (var b = 0; b < langButtons.length; b += 1) {
      var isActive = langButtons[b].getAttribute('data-lang') === lang;
      langButtons[b].classList.toggle('active-lang', isActive);
    }
    renderAll();
  }

  function setupLanguageSwitcher() {
    var doc = global.document;
    var buttons = doc.querySelectorAll('#language-switcher button');
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener('click', function (ev) {
        var lang = ev.currentTarget.getAttribute('data-lang');
        I18n().setLanguage(lang);
        applyTranslations(lang);
      });
    }
  }

  // -----------------------------------------------------------------------
  // View-Navigation.
  // -----------------------------------------------------------------------
  function setupNavigation() {
    var doc = global.document;
    var navButtons = doc.querySelectorAll('#main-nav .nav-btn');
    for (var i = 0; i < navButtons.length; i += 1) {
      navButtons[i].addEventListener('click', function (ev) {
        var viewId = ev.currentTarget.getAttribute('data-view');
        var views = doc.querySelectorAll('.view');
        for (var v = 0; v < views.length; v += 1) {
          views[v].classList.toggle('active', views[v].id === viewId);
        }
      });
    }
  }

  // -----------------------------------------------------------------------
  // Dropdown-Befuellung.
  // -----------------------------------------------------------------------
  function fillSelect(select, items, valueFn, labelFn) {
    if (!select) { return; }
    select.innerHTML = '';
    for (var i = 0; i < items.length; i += 1) {
      var opt = global.document.createElement('option');
      opt.value = valueFn(items[i]);
      opt.textContent = labelFn(items[i]);
      select.appendChild(opt);
    }
  }

  // -----------------------------------------------------------------------
  // Rohstoffe.
  // -----------------------------------------------------------------------
  function setupMaterialForm() {
    var form = qs('material-form');
    if (!form) { return; }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      try {
        var mat = Models().createRawMaterial({
          nameFr: qs('material-name-fr').value,
          nameEn: qs('material-name-en').value,
          bestandKg: parseInt(qs('material-stock-kg').value, 10) || 0,
          avgPreisProKg: parseInt(qs('material-price').value, 10) || 0
        });
        Storage().saveRawMaterial(mat).then(function () {
          materials.push(mat);
          renderAll();
          form.reset();
        });
      } catch (err) {
        global.alert(err.message);
      }
    });
  }

  function renderMaterials() {
    var body = qs('materials-table-body');
    if (!body) { return; }
    body.innerHTML = '';
    for (var i = 0; i < materials.length; i += 1) {
      var m = materials[i];
      var tr = global.document.createElement('tr');
      tr.innerHTML = '<td>' + materialName(m) + '</td><td>' + m.bestandKg +
        '</td><td>' + m.avgPreisProKg + '</td>';
      body.appendChild(tr);
    }
  }

  // -----------------------------------------------------------------------
  // Rezepturen: dynamische Zutatenzeilen + Summenanzeige.
  // -----------------------------------------------------------------------
  function addIngredientRow() {
    var container = qs('recipe-ingredients');
    if (!container) { return; }
    var row = global.document.createElement('div');
    row.className = 'ingredient-row form-row';
    var select = global.document.createElement('select');
    select.className = 'ingredient-material';
    fillSelect(select, materials, function (m) { return m.id; }, materialName);
    var input = global.document.createElement('input');
    input.type = 'number';
    input.className = 'ingredient-percent';
    input.min = '0';
    input.step = '0.01';
    input.placeholder = '%';
    input.addEventListener('input', updateRecipeSum);
    row.appendChild(select);
    row.appendChild(input);
    container.appendChild(row);
  }

  function collectIngredients() {
    var rows = global.document.querySelectorAll('#recipe-ingredients .ingredient-row');
    var zutaten = [];
    for (var i = 0; i < rows.length; i += 1) {
      var matId = rows[i].querySelector('.ingredient-material').value;
      var pctFloat = parseFloat(rows[i].querySelector('.ingredient-percent').value);
      if (!matId || isNaN(pctFloat)) { continue; }
      // Prozent x100: 12,5 % -> 1250 (deterministische Integer-Umrechnung).
      zutaten.push({ rohstoffId: matId, prozentX100: Math.round(pctFloat * 100) });
    }
    return zutaten;
  }

  function updateRecipeSum() {
    var zutaten = collectIngredients();
    var sum = 0;
    for (var i = 0; i < zutaten.length; i += 1) { sum += zutaten[i].prozentX100; }
    var el = qs('recipe-sum');
    if (el) {
      el.textContent = (sum / 100).toFixed(2) + ' %';
      el.classList.toggle('sum-ok', sum === 10000);
      el.classList.toggle('sum-bad', sum !== 10000);
    }
  }

  function setupRecipeForm() {
    var addBtn = qs('btn-add-ingredient');
    if (addBtn) { addBtn.addEventListener('click', addIngredientRow); }
    var form = qs('recipe-form');
    if (!form) { return; }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      try {
        var recipe = Models().createRecipe({
          name: qs('recipe-name').value,
          zielprodukt: qs('recipe-target-product').value,
          zutaten: collectIngredients()
        });
        Storage().saveRecipe(recipe).then(function () {
          recipes.push(recipe);
          renderAll();
          form.reset();
          var container = qs('recipe-ingredients');
          if (container) { container.innerHTML = ''; }
        });
      } catch (err) {
        global.alert(err.message);
      }
    });
  }

  function renderRecipes() {
    var body = qs('recipes-table-body');
    if (body) {
      body.innerHTML = '';
      for (var i = 0; i < recipes.length; i += 1) {
        var r = recipes[i];
        var tr = global.document.createElement('tr');
        tr.innerHTML = '<td>' + r.name + '</td><td>' + r.zielprodukt +
          '</td><td>' + r.zutaten.length + '</td>';
        body.appendChild(tr);
      }
    }
    fillSelect(qs('production-recipe'), recipes, function (r) { return r.id; }, function (r) { return r.name; });
  }

  // -----------------------------------------------------------------------
  // Produktion: Bedarf pruefen -> Charge starten -> Ausbeute erfassen.
  // -----------------------------------------------------------------------
  function setupProductionForm() {
    var checkBtn = qs('btn-check-demand');
    if (checkBtn) {
      checkBtn.addEventListener('click', function () {
        var recipe = findRecipe(qs('production-recipe').value);
        var zielKg = parseInt(qs('production-target-kg').value, 10);
        if (!recipe || !zielKg) { return; }
        var bedarf = Production().computeBedarfsliste(recipe, zielKg);
        var deckung = Production().checkDeckung(bedarf, materials);
        renderBedarfsliste(bedarf, deckung);
        pendingBatch = { recipe: recipe, zielKg: zielKg, bedarf: bedarf, deckung: deckung };
        var startBtn = qs('btn-start-batch');
        if (startBtn) { startBtn.disabled = !deckung.ok; }
      });
    }

    var startBtn = qs('btn-start-batch');
    if (startBtn) {
      startBtn.addEventListener('click', function () {
        if (!pendingBatch || !pendingBatch.deckung.ok) { return; }
        try {
          Production().applyBestandsabbuchung(pendingBatch.bedarf, materials);
          var rohstoffkosten = Costing().computeRohstoffkosten(pendingBatch.bedarf, materials);
          var batch = Models().createBatch({
            chargeNr: qs('production-batch-no').value || Models().generateId('LOT'),
            rezeptId: pendingBatch.recipe.id,
            zielKg: pendingBatch.zielKg,
            ts: todayIso(),
            currency: 'XOF',
            rohstoffkosten: rohstoffkosten,
            nebenkosten: parseInt(qs('production-other-costs').value, 10) || 0
          });
          // Verbrauch fuer die Reichweiten-Berechnung mitschreiben.
          batch.verbrauch = pendingBatch.bedarf.map(function (p) {
            return { rohstoffId: p.rohstoffId, mengeKg: p.bedarfKg };
          });
          batches.push(batch);
          Storage().saveBatch(batch);
          materials.forEach(function (m) { Storage().saveRawMaterial(m); });
          renderAll();
          global.alert(I18n().t('startBatch') + ' OK: ' + batch.chargeNr);
        } catch (err) {
          global.alert(err.message);
        }
      });
    }

    var yieldBtn = qs('btn-record-yield');
    if (yieldBtn) {
      yieldBtn.addEventListener('click', function () {
        var batch = batches.length ? batches[batches.length - 1] : null;
        var istKg = parseInt(qs('production-actual-kg').value, 10);
        if (!batch || !istKg) { return; }
        var ausbeute = Production().computeAusbeute(batch.zielKg, istKg);
        batch.istKg = istKg;
        var kalk = Costing().computeChargenKalkulation({
          bedarfsliste: batch.verbrauch.map(function (v) { return { rohstoffId: v.rohstoffId, bedarfKg: v.mengeKg }; }),
          materials: materials,
          nebenkosten: batch.nebenkosten,
          istKg: istKg,
          sackKg: parseInt(qs('production-bag-kg').value, 10) || 25,
          margeX100: Math.round((parseFloat(qs('production-margin').value) || 0) * 100)
        });
        batch.herstellkostenProKg = kalk.herstellkostenProKg;
        Storage().saveBatch(batch);
        renderYieldResult(ausbeute, kalk, batch);
        upsertFinishedFromBatch(batch, kalk);
      });
    }
  }

  function renderBedarfsliste(bedarf, deckung) {
    var body = qs('demand-table-body');
    if (!body) { return; }
    body.innerHTML = '';
    var fehlById = {};
    deckung.fehlbestaende.forEach(function (f) { fehlById[f.rohstoffId] = f; });
    for (var i = 0; i < bedarf.length; i += 1) {
      var pos = bedarf[i];
      var mat = findMaterial(pos.rohstoffId);
      var fehl = fehlById[pos.rohstoffId];
      var tr = global.document.createElement('tr');
      if (fehl) { tr.className = 'shortage-row'; }
      tr.innerHTML = '<td>' + materialName(mat) + '</td><td>' + pos.bedarfKg +
        '</td><td>' + (mat ? mat.bestandKg : 0) + '</td><td>' + (fehl ? fehl.fehlKg : 0) + '</td>';
      body.appendChild(tr);
    }
    var msg = qs('demand-status');
    if (msg) {
      msg.textContent = deckung.ok ? 'OK' : I18n().t('blockedShortage');
      msg.classList.toggle('sum-bad', !deckung.ok);
      msg.classList.toggle('sum-ok', deckung.ok);
    }
  }

  function renderYieldResult(ausbeute, kalk, batch) {
    var el = qs('yield-result');
    if (!el) { return; }
    el.innerHTML =
      '<div>' + I18n().t('millingLoss') + ': ' + ausbeute.verlustKg + ' kg (' +
      (ausbeute.verlustProzentX100 / 100).toFixed(2) + ' %)</div>' +
      '<div>' + I18n().t('unitCost') + ': ' + kalk.herstellkostenProKg + '</div>' +
      '<div>' + I18n().t('suggestedBagPrice') + ': ' + (kalk.sackpreisVorschlag || 0) + '</div>';
  }

  function upsertFinishedFromBatch(batch, kalk) {
    var recipe = findRecipe(batch.rezeptId);
    if (!recipe) { return; }
    var sackKg = kalk.sackKg || 25;
    var saecke = Math.floor((batch.istKg || 0) / sackKg);
    var fg = findFinishedByProdukt(recipe.zielprodukt);
    if (!fg) {
      fg = Models().createFinishedGood({
        produktName: recipe.zielprodukt,
        sackKg: sackKg,
        bestandSaecke: 0,
        vkPreisSack: kalk.sackpreisVorschlag || 0
      });
      finishedGoods.push(fg);
    } else {
      fg.vkPreisSack = kalk.sackpreisVorschlag || fg.vkPreisSack;
    }
    Inventory().addFinishedGoodStock(fg, saecke);
    fg.herstellkostenProKg = kalk.herstellkostenProKg;
    Storage().saveFinishedGood(fg);
    renderAll();
  }

  // -----------------------------------------------------------------------
  // Fertigwaren.
  // -----------------------------------------------------------------------
  function renderFinished() {
    var body = qs('finished-table-body');
    if (body) {
      body.innerHTML = '';
      for (var i = 0; i < finishedGoods.length; i += 1) {
        var fg = finishedGoods[i];
        var marge = Dashboard().computeProduktMargeProSack(fg.vkPreisSack, fg.herstellkostenProKg || 0, fg.sackKg);
        var tr = global.document.createElement('tr');
        tr.innerHTML = '<td>' + fg.produktName + '</td><td>' + fg.bestandSaecke +
          '</td><td>' + fg.vkPreisSack + '</td><td>' + marge + '</td>';
        body.appendChild(tr);
      }
    }
    fillSelect(qs('sale-product'), finishedGoods, function (f) { return f.id; }, function (f) { return f.produktName; });
  }

  // -----------------------------------------------------------------------
  // Verkauf + Beleg.
  // -----------------------------------------------------------------------
  function setupSaleForm() {
    var form = qs('sale-form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        try {
          var fg = null;
          var prodId = qs('sale-product').value;
          for (var i = 0; i < finishedGoods.length; i += 1) {
            if (finishedGoods[i].id === prodId) { fg = finishedGoods[i]; }
          }
          if (!fg) { return; }
          var anzahl = parseInt(qs('sale-bags').value, 10);
          Inventory().reduceFinishedGoodStock(fg, anzahl);
          var sale = Models().createSale({
            produktId: fg.id,
            kunde: qs('sale-customer').value,
            anzahlSaecke: anzahl,
            preisSack: parseInt(qs('sale-price').value, 10) || fg.vkPreisSack,
            currency: 'XOF',
            date: todayIso()
          });
          sales.push(sale);
          lastSale = sale;
          Storage().saveSale(sale);
          Storage().saveFinishedGood(fg);
          renderAll();
          form.reset();
        } catch (err) {
          global.alert(err.message);
        }
      });
    }
    var printBtn = qs('btn-print-sale-receipt');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        if (!lastSale) { return; }
        var fg = null;
        for (var i = 0; i < finishedGoods.length; i += 1) {
          if (finishedGoods[i].id === lastSale.produktId) { fg = finishedGoods[i]; }
        }
        Receipt().printSalesReceipt(lastSale, fg ? fg.produktName : '', I18n().getLanguage());
      });
    }
  }

  // -----------------------------------------------------------------------
  // Rohstoff-Einkauf.
  // -----------------------------------------------------------------------
  function setupPurchaseForm() {
    var form = qs('purchase-form');
    if (!form) { return; }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      try {
        var mat = findMaterial(qs('purchase-material').value);
        if (!mat) { return; }
        var mengeKg = parseInt(qs('purchase-qty-kg').value, 10);
        var preisProKg = parseInt(qs('purchase-price').value, 10);
        var purchase = Models().createPurchase({
          rohstoffId: mat.id,
          mengeKg: mengeKg,
          preisProKg: preisProKg,
          currency: 'XOF',
          date: todayIso()
        });
        Inventory().updateStockOnPurchase(mat, mengeKg, preisProKg);
        Storage().savePurchase(purchase);
        Storage().saveRawMaterial(mat);
        renderAll();
        form.reset();
      } catch (err) {
        global.alert(err.message);
      }
    });
  }

  // -----------------------------------------------------------------------
  // Dashboard: Reichweite-Warnungen.
  // -----------------------------------------------------------------------
  function collectVerbrauchEvents() {
    var events = [];
    for (var i = 0; i < batches.length; i += 1) {
      var b = batches[i];
      if (Array.isArray(b.verbrauch)) {
        for (var j = 0; j < b.verbrauch.length; j += 1) {
          events.push({ rohstoffId: b.verbrauch[j].rohstoffId, mengeKg: b.verbrauch[j].mengeKg, date: b.ts });
        }
      }
    }
    return events;
  }

  function renderDashboard() {
    var body = qs('reach-table-body');
    if (!body) { return; }
    var schwelle = parseInt(qs('reach-threshold') ? qs('reach-threshold').value : '7', 10) || 7;
    var events = collectVerbrauchEvents();
    var rows = Dashboard().computeReichweiteAlle(materials, events, { schwelleTage: schwelle, refDate: todayIso() });
    body.innerHTML = '';
    for (var i = 0; i < rows.length; i += 1) {
      var r = rows[i];
      var mat = findMaterial(r.rohstoffId);
      var reach = r.reichweiteTage === null ? '-' : r.reichweiteTage.toFixed(1);
      var tr = global.document.createElement('tr');
      if (r.warnung) { tr.className = 'shortage-row'; }
      tr.innerHTML = '<td>' + materialName(mat) + '</td><td>' + r.bestandKg +
        '</td><td>' + reach + '</td><td>' + (r.warnung ? '!' : '') + '</td>';
      body.appendChild(tr);
    }
  }

  // -----------------------------------------------------------------------
  // Gesamt-Rendering + Bootstrap.
  // -----------------------------------------------------------------------
  function renderAll() {
    fillSelect(qs('purchase-material'), materials, function (m) { return m.id; }, materialName);
    renderMaterials();
    renderRecipes();
    renderFinished();
    renderDashboard();
  }

  function loadFromStorage() {
    var s = Storage();
    return Promise.all([
      s.listRawMaterials(),
      s.listRecipes(),
      s.listBatches(),
      s.listFinishedGoods(),
      s.listSales()
    ]).then(function (res) {
      materials = res[0] || [];
      recipes = res[1] || [];
      batches = res[2] || [];
      finishedGoods = res[3] || [];
      sales = res[4] || [];
    });
  }

  function init() {
    setupLanguageSwitcher();
    setupNavigation();
    setupMaterialForm();
    setupRecipeForm();
    setupProductionForm();
    setupSaleForm();
    setupPurchaseForm();
    var reachInput = qs('reach-threshold');
    if (reachInput) { reachInput.addEventListener('input', renderDashboard); }
    var hofketteBtn = qs('btn-hofkette-export');
    if (hofketteBtn) {
      hofketteBtn.addEventListener('click', function () {
        var Bridge = resolveModule('FMBridge', './bridge.js');
        var csv = Bridge.exportCsv({
          batches: batches,
          recipes: recipes,
          materials: materials
        });
        var blob = new global.Blob([csv], { type: 'text/csv;charset=utf-8' });
        var url = global.URL.createObjectURL(blob);
        var a = global.document.createElement('a');
        a.href = url;
        a.download = 'hofkette_feed-mill.csv';
        global.document.body.appendChild(a);
        a.click();
        global.document.body.removeChild(a);
        global.URL.revokeObjectURL(url);
      });
    }
    loadFromStorage().then(function () {
      applyTranslations(I18n().getLanguage());
    });
  }

  if (typeof global.document !== 'undefined') {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  var FeedApp = { init: init };
  global.FeedApp = FeedApp;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedApp;
  }
})(typeof window !== 'undefined' ? window : globalThis);
