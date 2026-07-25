/**
 * receipt.js
 *
 * Erzeugt einen druck-/PDF-faehigen Verkaufsbeleg fuer einen Verkauf (Sale)
 * von Fertigware. Keine externen PDF-Bibliotheken oder CDN-Ressourcen: der
 * Beleg wird als druckoptimiertes HTML/CSS-Fragment in den DOM eingehaengt,
 * der Nutzer erzeugt die PDF-Datei ueber den Browser-Druckdialog via
 * window.print(). Beschriftungen FR/EN ueber js/i18n.js (FeedI18n).
 *
 * HTML-Escaping, Geldformatierung und der window.print()-Mechanismus sind
 * generisch und leben in js/shared/offline-kit.js (geteilt mit den fuenf
 * Schwester-Apps). Diese Datei traegt nur noch das feed-mill-eigene
 * Beleg-Layout (HTML/CSS).
 */
(function (global) {
  'use strict';

  var RECEIPT_ROOT_ID = 'feed-sales-receipt-root';

  function resolveFeedI18n() {
    if (global.FeedI18n) {
      return global.FeedI18n;
    }
    if (typeof require === 'function') {
      return require('./i18n.js');
    }
    throw new Error('FeedI18n (js/i18n.js) ist nicht verfuegbar.');
  }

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
  var escapeHtml = OfflineKit.receipt.escapeHtml;
  var formatMoney = OfflineKit.receipt.formatMoney;

  /**
   * Baut das druckoptimierte HTML-Fragment des Verkaufsbelegs. Reine
   * String-Funktion ohne DOM-Zugriff -- dadurch unabhaengig von einer
   * Browser-Umgebung testbar.
   *
   * sale: Sale-Datensatz (belegNr, produktId, kunde, anzahlSaecke, preisSack,
   *   currency, date, totalAmount).
   * produktName: Anzeigename des Produkts (optional).
   * lang: 'fr' | 'en' (optional).
   */
  function buildSalesReceiptHtml(sale, produktName, lang) {
    var FeedI18n = resolveFeedI18n();
    var s = sale || {};
    var targetLang = lang || FeedI18n.getLanguage();

    var titleLabel = FeedI18n.t('salesReceipt', targetLang);
    var receiptNoLabel = FeedI18n.t('receiptNo', targetLang);
    var customerLabel = FeedI18n.t('customer', targetLang);
    var productLabel = FeedI18n.t('product', targetLang);
    var bagsLabel = FeedI18n.t('bags', targetLang);
    var priceLabel = FeedI18n.t('salePrice', targetLang);
    var dateLabel = FeedI18n.t('date', targetLang);
    var totalLabel = FeedI18n.t('total', targetLang);

    var prodText = produktName || s.produktId || '';
    var priceText = formatMoney(s.preisSack, s.currency) + ' / ' + bagsLabel;
    var totalText = formatMoney(s.totalAmount, s.currency);

    return (
      '<div class="feed-receipt" id="' + RECEIPT_ROOT_ID + '-content">' +
      '<style>' +
      '.feed-receipt{font-family:Arial,sans-serif;color:#111;max-width:480px;margin:0 auto;padding:16px;}' +
      '.feed-receipt table{width:100%;border-collapse:collapse;margin-top:12px;}' +
      '.feed-receipt th{text-align:left;padding:4px 8px;font-weight:bold;width:45%;}' +
      '.feed-receipt td{padding:4px 8px;}' +
      '.feed-receipt .feed-receipt-total td{font-weight:bold;border-top:1px solid #111;}' +
      '</style>' +
      '<h1>' + escapeHtml(titleLabel) + '</h1>' +
      '<table>' +
      '<tr><th>' + escapeHtml(receiptNoLabel) + '</th><td>' + escapeHtml(s.belegNr) + '</td></tr>' +
      '<tr><th>' + escapeHtml(dateLabel) + '</th><td>' + escapeHtml(s.date) + '</td></tr>' +
      '<tr><th>' + escapeHtml(customerLabel) + '</th><td>' + escapeHtml(s.kunde) + '</td></tr>' +
      '<tr><th>' + escapeHtml(productLabel) + '</th><td>' + escapeHtml(prodText) + '</td></tr>' +
      '<tr><th>' + escapeHtml(bagsLabel) + '</th><td>' + escapeHtml(s.anzahlSaecke) + '</td></tr>' +
      '<tr><th>' + escapeHtml(priceLabel) + '</th><td>' + escapeHtml(priceText) + '</td></tr>' +
      '<tr class="feed-receipt-total"><th>' + escapeHtml(totalLabel) + '</th><td>' + escapeHtml(totalText) + '</td></tr>' +
      '</table>' +
      '</div>'
    );
  }

  /**
   * Haengt den Verkaufsbeleg in den DOM ein und startet window.print().
   */
  function printSalesReceipt(sale, produktName, lang) {
    var html = buildSalesReceiptHtml(sale, produktName, lang);
    return OfflineKit.receipt.printReceipt(RECEIPT_ROOT_ID, html);
  }

  var FeedReceipt = {
    RECEIPT_ROOT_ID: RECEIPT_ROOT_ID,
    formatMoney: formatMoney,
    buildSalesReceiptHtml: buildSalesReceiptHtml,
    printSalesReceipt: printSalesReceipt
  };

  global.FeedReceipt = FeedReceipt;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FeedReceipt;
  }
})(typeof window !== 'undefined' ? window : globalThis);
