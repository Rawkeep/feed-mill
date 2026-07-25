/**
 * storage.js
 *
 * Persistenz-Wrapper fuer feed-mill. Nutzt IndexedDB als primaeren Speicher;
 * steht IndexedDB nicht zur Verfuegung, wird transparent auf localStorage
 * zurueckgefallen. Es werden ausschliesslich Browser-eigene Storage-APIs
 * verwendet -- keine Netzwerk-Requests (kein fetch, kein XHR).
 *
 * Alle Funktionen liefern Promises zurueck, damit Aufrufer unabhaengig vom
 * tatsaechlich genutzten Backend einheitlich arbeiten koennen.
 *
 * Die generische Storage-Engine (IndexedDB/localStorage, CRUD-Generierung)
 * lebt in js/shared/offline-kit.js (geteilt mit den fuenf Schwester-Apps).
 * Diese Datei traegt nur noch die feed-mill-spezifische Konfiguration.
 */
(function (global) {
  'use strict';

  function resolveOfflineKit() {
    if (global.OfflineKit) {
      return global.OfflineKit;
    }
    if (typeof require === 'function') {
      return require('./shared/offline-kit.js');
    }
    throw new Error('OfflineKit (js/shared/offline-kit.js) ist nicht verfuegbar.');
  }

  var OfflineKit = resolveOfflineKit();

  // Store-Namen je Entitaet.
  var STORES = {
    suppliers: 'suppliers',
    rawMaterials: 'rawMaterials',
    recipes: 'recipes',
    batches: 'batches',
    finishedGoods: 'finishedGoods',
    purchases: 'purchases',
    sales: 'sales'
  };

  var FeedStorage = OfflineKit.createOfflineStorage({
    dbName: 'feed_mill_db',
    dbVersion: 1,
    stores: STORES,
    localStoragePrefix: 'feed_mill_store_'
  });

  global.FeedStorage = FeedStorage;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedStorage;
  }
})(typeof window !== 'undefined' ? window : globalThis);
