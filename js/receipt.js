/**
 * receipt.js
 *
 * Erzeugt einen druck-/PDF-faehigen Verkaufsbeleg fuer einen Verkauf (Sale)
 * von Fertigware. Keine externen PDF-Bibliotheken oder CDN-Ressourcen: der
 * Beleg wird als druckoptimiertes HTML/CSS-Fragment in den DOM eingehaengt,
 * der Nutzer erzeugt die PDF-Datei ueber den Browser-Druckdialog via
 * window.print(). Beschriftungen FR/EN ueber js/i18n.js (FeedI18n).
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

  function escapeHtml(value) {
    var str = value === undefined || value === null ? '' : String(value);
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Formatiert einen Geldbetrag (Integer, kleinste Waehrungseinheit). Reine
   * Integer-/String-Operationen, kein parseFloat, kein toFixed.
   */
  function formatMoney(amount, currency) {
    var safeAmount = Number.isInteger(amount) ? amount : 0;
    return String(safeAmount) + ' ' + String(currency || '');
  }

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
    if (typeof global.document === 'undefined') {
      throw new Error('printSalesReceipt benoetigt eine Browser-Umgebung mit document.');
    }
    var doc = global.document;
    var root = doc.getElementById(RECEIPT_ROOT_ID);
    if (!root) {
      root = doc.createElement('div');
      root.id = RECEIPT_ROOT_ID;
      doc.body.appendChild(root);
    }
    root.innerHTML = buildSalesReceiptHtml(sale, produktName, lang);

    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    return root;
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
