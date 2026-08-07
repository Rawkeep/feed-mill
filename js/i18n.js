/**
 * i18n.js
 *
 * Minimale i18n-Basis fuer feed-mill: Woerterbuch mit Franzoesisch (fr) und
 * Englisch (en) fuer alle UI-Kernbegriffe, plus Uebersetzungsfunktion
 * t(key, lang) und Sprachumschaltung setLanguage/getLanguage mit Persistenz in
 * localStorage. Keine externen Requests, keine externen i18n-Bibliotheken.
 */
(function (global) {
  'use strict';

  var LANGUAGE_STORAGE_KEY = 'feed_mill_lang';
  var SUPPORTED_LANGUAGES = ['fr', 'en'];
  var DEFAULT_LANGUAGE = 'fr';

  // Jeder Begriff besitzt sowohl einen fr- als auch einen en-Eintrag.
  var TRANSLATIONS = {
    appTitle: { fr: 'Provenderie', en: 'Feed Mill' },
    // Navigation.
    navDashboard: { fr: 'Tableau de bord', en: 'Dashboard' },
    navMaterials: { fr: 'Matieres premieres', en: 'Raw Materials' },
    navRecipes: { fr: 'Recettes', en: 'Recipes' },
    navProduction: { fr: 'Production', en: 'Production' },
    navFinished: { fr: 'Produits finis', en: 'Finished Goods' },
    navSales: { fr: 'Ventes', en: 'Sales' },
    navPurchases: { fr: 'Achats', en: 'Purchases' },
    // Allgemeine Felder.
    name: { fr: 'Nom', en: 'Name' },
    supplier: { fr: 'Fournisseur', en: 'Supplier' },
    customer: { fr: 'Client', en: 'Customer' },
    stockKg: { fr: 'Stock (kg)', en: 'Stock (kg)' },
    avgPrice: { fr: "Prix d'achat moyen / kg", en: 'Avg. purchase price / kg' },
    price: { fr: 'Prix', en: 'Price' },
    quantity: { fr: 'Quantite', en: 'Quantity' },
    currency: { fr: 'Devise', en: 'Currency' },
    date: { fr: 'Date', en: 'Date' },
    total: { fr: 'Total', en: 'Total' },
    save: { fr: 'Enregistrer', en: 'Save' },
    receiptNo: { fr: 'No de recu', en: 'Receipt No.' },
    // Rohstoffe.
    materialsTitle: { fr: 'Matieres premieres', en: 'Raw Materials' },
    material: { fr: 'Matiere premiere', en: 'Raw Material' },
    addMaterial: { fr: 'Ajouter la matiere', en: 'Add Material' },
    // Rezepturen.
    recipesTitle: { fr: 'Recettes', en: 'Recipes' },
    recipe: { fr: 'Recette', en: 'Recipe' },
    targetProduct: { fr: 'Produit cible', en: 'Target Product' },
    ingredients: { fr: 'Ingredients', en: 'Ingredients' },
    percent: { fr: 'Pourcentage', en: 'Percent' },
    sumMustBe100: { fr: 'La somme doit etre exactement 100,00 %', en: 'Sum must be exactly 100.00%' },
    addRecipe: { fr: 'Enregistrer la recette', en: 'Save Recipe' },
    addIngredient: { fr: 'Ajouter un ingredient', en: 'Add Ingredient' },
    // Produktion.
    productionTitle: { fr: 'Lancer une production', en: 'Run Production' },
    targetKg: { fr: 'Quantite cible (kg)', en: 'Target Quantity (kg)' },
    actualKg: { fr: 'Rendement reel (kg)', en: 'Actual Yield (kg)' },
    batchNo: { fr: 'No de lot', en: 'Batch No.' },
    requirementList: { fr: 'Liste des besoins', en: 'Requirement List' },
    startBatch: { fr: 'Lancer le lot', en: 'Start Batch' },
    recordYield: { fr: 'Saisir le rendement', en: 'Record Yield' },
    shortage: { fr: 'Manque', en: 'Shortage' },
    blockedShortage: { fr: 'Lot bloque : stock insuffisant', en: 'Batch blocked: insufficient stock' },
    millingLoss: { fr: 'Perte de mouture', en: 'Milling Loss' },
    otherCosts: { fr: 'Frais annexes (mouture/energie/sac)', en: 'Other costs (milling/energy/bag)' },
    materialCost: { fr: 'Cout matieres', en: 'Material Cost' },
    unitCost: { fr: 'Cout de revient / kg', en: 'Unit Cost / kg' },
    targetMargin: { fr: 'Marge cible (%)', en: 'Target Margin (%)' },
    bagKg: { fr: 'Poids du sac (kg)', en: 'Bag Weight (kg)' },
    suggestedBagPrice: { fr: 'Prix conseille / sac', en: 'Suggested Price / Bag' },
    // Fertigwaren.
    finishedTitle: { fr: 'Stock de produits finis', en: 'Finished Goods Stock' },
    product: { fr: 'Produit', en: 'Product' },
    bagsInStock: { fr: 'Sacs en stock', en: 'Bags in Stock' },
    salePrice: { fr: 'Prix de vente / sac', en: 'Sale Price / Bag' },
    marginPerBag: { fr: 'Marge / sac', en: 'Margin / Bag' },
    // Verkauf.
    salesTitle: { fr: 'Enregistrer une vente', en: 'Record Sale' },
    bags: { fr: 'Sacs', en: 'Bags' },
    recordSale: { fr: 'Enregistrer la vente', en: 'Record Sale' },
    printReceipt: { fr: 'Imprimer le recu', en: 'Print Receipt' },
    salesReceipt: { fr: 'Recu de vente', en: 'Sales Receipt' },
    // Einkauf.
    purchasesTitle: { fr: 'Achat de matieres premieres', en: 'Raw Material Purchase' },
    recordPurchase: { fr: "Enregistrer l'achat", en: 'Record Purchase' },
    // Dashboard.
    dashboardTitle: { fr: 'Tableau de bord', en: 'Dashboard' },
    bridgeTitle: { fr: 'Pont de donnees (Hofkette)', en: 'Data bridge (Hofkette)' },
    bridgeHint: {
      fr: 'Exporte les lots de production comme justificatifs hofkette-v1 — a importer dans agri-trace.',
      en: 'Exports production batches as hofkette-v1 records — to be imported into agri-trace.'
    },
    exportHofkette: { fr: 'Exporter Hofkette', en: 'Export Hofkette' },
    reach: { fr: 'Autonomie (jours de production)', en: 'Reach (production days)' },
    reachWarnings: { fr: 'Alertes de stock', en: 'Stock Alerts' },
    reachThreshold: { fr: 'Seuil (jours)', en: 'Threshold (days)' },
    noWarnings: { fr: 'Aucune alerte', en: 'No alerts' },
    daysUnit: { fr: 'jours', en: 'days' }
  };

  function isSupportedLanguage(lang) {
    return SUPPORTED_LANGUAGES.indexOf(lang) !== -1;
  }

  function hasLocalStorage() {
    return typeof global.localStorage !== 'undefined' && global.localStorage !== null;
  }

  /**
   * Uebersetzt einen Schluessel in die angegebene Sprache. Fehlt der Schluessel,
   * wird der Schluessel selbst zurueckgegeben.
   */
  function t(key, lang) {
    var targetLang = isSupportedLanguage(lang) ? lang : getLanguage();
    var entry = TRANSLATIONS[key];
    if (!entry) {
      return key;
    }
    return entry[targetLang] || entry[DEFAULT_LANGUAGE] || key;
  }

  function setLanguage(lang) {
    if (!isSupportedLanguage(lang)) {
      throw new Error('Nicht unterstuetzte Sprache: ' + lang + ' (erlaubt: fr, en).');
    }
    if (hasLocalStorage()) {
      global.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    }
    return lang;
  }

  function getLanguage() {
    if (hasLocalStorage()) {
      var stored = global.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isSupportedLanguage(stored)) {
        return stored;
      }
    }
    return DEFAULT_LANGUAGE;
  }

  var FeedI18n = {
    SUPPORTED_LANGUAGES: SUPPORTED_LANGUAGES,
    DEFAULT_LANGUAGE: DEFAULT_LANGUAGE,
    TRANSLATIONS: TRANSLATIONS,
    t: t,
    setLanguage: setLanguage,
    getLanguage: getLanguage
  };

  global.FeedI18n = FeedI18n;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedI18n;
  }
})(typeof window !== 'undefined' ? window : globalThis);
