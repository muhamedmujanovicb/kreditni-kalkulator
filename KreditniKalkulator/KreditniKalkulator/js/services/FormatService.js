/*
 * SERVICE: FormatService
 * Formatiranje brojeva u lokalnom (bosanskom) formatu: 1.234.567,89
 */
var KK = window.KK || {};
KK.Services = KK.Services || {};

(function (Services) {
    'use strict';

    var FormatService = {
        number: function (value, decimals) {
            var d = (decimals === undefined) ? 2 : decimals;
            if (typeof value !== 'number' || !isFinite(value)) { return '-'; }
            var neg = value < 0;
            var fixed = Math.abs(value).toFixed(d);
            var parts = fixed.split('.');
            var intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
            var res = intPart + (d > 0 ? ',' + parts[1] : '');
            return (neg && Number(fixed) !== 0 ? '-' : '') + res;
        },

        money: function (value, currency) {
            return FormatService.number(value, 2) + (currency ? ' ' + currency : '');
        },

        percent: function (value) {
            return FormatService.number(value, 2) + ' %';
        },

        // Kratki zapis za ose grafikona (npr. 12,5 hilj.)
        short: function (value, full) {
            if (full) { return FormatService.number(value, 2); }
            var a = Math.abs(value);
            if (a >= 1e6) { return FormatService.number(value / 1e6, a >= 1e7 ? 0 : 1) + ' mil.'; }
            if (a >= 1e3) { return FormatService.number(value / 1e3, a >= 1e4 ? 0 : 1) + ' hilj.'; }
            return FormatService.number(value, 0);
        },

        months: function (n) {
            var y = Math.floor(n / 12), m = n % 12;
            var parts = [];
            if (y) { parts.push(y + ' god.'); }
            if (m) { parts.push(m + ' mj.'); }
            return n + ' mj.' + (y ? ' (' + parts.join(' ') + ')' : '');
        }
    };

    Services.FormatService = FormatService;
}(KK.Services));
