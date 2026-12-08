/*
 * SERVICE: ExchangeRateService
 * Dohvata aktuelne kurseve Evropske centralne banke (ECB) preko javnog
 * Frankfurter API-ja (https://frankfurter.dev), koji objavljuje ECB referentne
 * kurseve i dozvoljava pozive direktno iz preglednika (CORS).
 */
var KK = window.KK || {};
KK.Services = KK.Services || {};

(function (Services) {
    'use strict';

    var ENDPOINTS = [
        'https://api.frankfurter.dev/v1/latest?base=EUR',
        'https://api.frankfurter.app/latest?from=EUR'
    ];

    function fetchWithTimeout(url, ms) {
        var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, ms);
        return fetch(url, ctrl ? { signal: ctrl.signal } : {})
            .then(function (res) {
                clearTimeout(timer);
                if (!res.ok) { throw new Error('HTTP ' + res.status); }
                return res.json();
            }, function (err) { clearTimeout(timer); throw err; });
    }

    function ExchangeRateService() {}

    // Vraća Promise sa { rates, date, source }; odbija se ako nijedan izvor nije dostupan
    ExchangeRateService.prototype.fetchRates = function () {
        var i = 0;
        function attempt() {
            if (i >= ENDPOINTS.length) {
                return Promise.reject(new Error('Online kursna lista nije dostupna.'));
            }
            var url = ENDPOINTS[i++];
            return fetchWithTimeout(url, 6000).then(function (data) {
                if (!data || !data.rates) { throw new Error('Neispravan odgovor API-ja.'); }
                return { rates: data.rates, date: data.date, source: 'ECB referentni kurs (Frankfurter API)' };
            }).catch(function () { return attempt(); });
        }
        return attempt();
    };

    Services.ExchangeRateService = ExchangeRateService;
}(KK.Services));
