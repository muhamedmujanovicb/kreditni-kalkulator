/*
 * MODEL: CurrencyModel
 * Čuva tečajnu listu (bazna valuta EUR) i vrši konverziju iznosa.
 * BAM i HRK su vezani fiksnim kursom za EUR:
 *   1 EUR = 1,95583 BAM (valutni odbor CBBiH)
 *   1 EUR = 7,53450 HRK (fiksni kurs konverzije pri uvođenju eura u Hrvatskoj 2023.)
 */
var KK = window.KK || {};
KK.Models = KK.Models || {};

(function (Models) {
    'use strict';

    var FIXED = { EUR: 1, BAM: 1.95583, HRK: 7.53450 };

    // Rezervni (približni) kursevi – koriste se samo ako online API nije dostupan
    var FALLBACK = { EUR: 1, BAM: 1.95583, HRK: 7.53450, USD: 1.16, CHF: 0.93, GBP: 0.87 };

    function CurrencyModel() {
        this.currencies = ['BAM', 'EUR', 'USD', 'CHF', 'GBP', 'HRK'];
        this.rates = Object.assign({}, FALLBACK);
        this.date = null;
        this.source = 'Rezervni (približni) kursevi – online kurs nije učitan';
        this.online = false;
    }

    CurrencyModel.prototype.setRates = function (apiRates, date, source) {
        var r = Object.assign({}, FALLBACK, apiRates || {});
        // Fiksni kursevi uvijek imaju prednost
        r.EUR = FIXED.EUR; r.BAM = FIXED.BAM; r.HRK = FIXED.HRK;
        this.rates = r;
        this.date = date || null;
        this.source = source;
        this.online = true;
    };

    CurrencyModel.prototype.convert = function (amount, from, to) {
        if (from === to) { return amount; }
        var rf = this.rates[from], rt = this.rates[to];
        if (!rf || !rt) { throw new Error('Nepoznata valuta: ' + from + ' / ' + to); }
        return amount / rf * rt;
    };

    // Kurs: koliko jedinica valute "to" vrijedi 1 jedinica valute "from"
    CurrencyModel.prototype.rate = function (from, to) {
        return this.convert(1, from, to);
    };

    Models.CurrencyModel = CurrencyModel;
}(KK.Models));
