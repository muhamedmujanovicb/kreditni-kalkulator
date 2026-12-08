/*
 * VIEW: LoanView
 * Jedini pogled aplikacije (index.html). Odgovoran isključivo za:
 *  - čitanje vrijednosti iz forme
 *  - prikaz rezultata, tabela, poruka i grafikona
 *  - prosljeđivanje korisničkih akcija kontroleru (bind* metode)
 * View ne računa ništa – sve podatke dobija od kontrolera.
 */
var KK = window.KK || {};
KK.Views = KK.Views || {};

(function (Views) {
    'use strict';

    var F = KK.Services.FormatService;

    function $(id) { return document.getElementById(id); }

    function num(id) {
        var raw = String($(id).value).trim().replace(',', '.');
        return raw === '' ? NaN : Number(raw);
    }

    function radio(name) {
        var el = document.querySelector('input[name="' + name + '"]:checked');
        return el ? el.value : null;
    }

    function esc(s) {
        return String(s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function LoanView() {
        this.form = $('loanForm');
        this.charts = new Views.ChartView(F.short);
        this.canvasBalance = $('chartBalance');
        this.canvasSplit = $('chartSplit');
        this.canvasTotal = $('chartTotal');
        this.defaults = this.snapshotForm();
        var self = this;
        // Prikaz/skrivanje zavisnih polja
        this.form.addEventListener('change', function () { self.updateVisibility(); });
        this.updateVisibility();
    }

    /* ---------- Povezivanje akcija sa kontrolerom ---------- */

    LoanView.prototype.bindCalculate = function (handler) {
        $('btnCalculate').addEventListener('click', handler);
        this.form.addEventListener('submit', function (e) { e.preventDefault(); handler(); });
        this.form.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); handler(); }
        });
    };
    LoanView.prototype.bindReset = function (handler) { $('btnReset').addEventListener('click', handler); };
    LoanView.prototype.bindPdf = function (handler) { $('btnPdf').addEventListener('click', handler); };
    LoanView.prototype.bindRefreshRates = function (handler) { $('btnRates').addEventListener('click', handler); };
    LoanView.prototype.bindDisplayCurrency = function (handler) {
        $('displayCurrency').addEventListener('change', handler);
    };
    LoanView.prototype.bindFormChange = function (handler) {
        // ponovni izračun pri promjeni izbora (select/radio/checkbox)
        this.form.addEventListener('change', function (e) {
            if (e.target.tagName === 'SELECT' || e.target.type === 'radio' || e.target.type === 'checkbox') { handler(); }
        });
    };
    LoanView.prototype.bindResize = function (handler) {
        var t = null;
        window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(handler, 200); });
    };

    /* ---------- Forma ---------- */

    LoanView.prototype.setCurrencies = function (list, loanCur, displayCur) {
        var html = list.map(function (c) { return '<option value="' + c + '">' + c + '</option>'; }).join('');
        $('currency').innerHTML = html;
        $('displayCurrency').innerHTML = html;
        $('currency').value = loanCur;
        $('displayCurrency').value = displayCur;
        this.defaults = this.snapshotForm();
    };

    LoanView.prototype.readForm = function () {
        var term = num('term');
        var unit = $('termUnit').value;
        var months = (unit === 'years') ? term * 12 : term;
        return {
            principal: num('principal'),
            currency: $('currency').value,
            displayCurrency: $('displayCurrency').value,
            term: term,
            termUnit: unit,
            months: months,
            repaymentType: radio('repaymentType'),
            annualRate: num('annualRate'),
            rateType: radio('rateType'),
            rateChangeMonth: num('rateChangeMonth'),
            newRate: num('newRate'),
            prepayment: {
                enabled: $('ppEnabled').checked,
                type: radio('ppType'),
                month: num('ppMonth'),
                amount: num('ppAmount'),
                strategy: radio('ppStrategy'),
                feePercent: num('ppFee')
            }
        };
    };

    LoanView.prototype.snapshotForm = function () {
        var snap = [];
        Array.prototype.forEach.call(this.form.elements, function (el) {
            if (!el.id && !el.name) { return; }
            snap.push({ el: el, value: el.value, checked: el.checked });
        });
        snap.push({ el: $('displayCurrency'), value: $('displayCurrency').value });
        return snap;
    };

    LoanView.prototype.resetForm = function () {
        this.defaults.forEach(function (s) {
            if (s.el.type === 'radio' || s.el.type === 'checkbox') { s.el.checked = s.checked; } else { s.el.value = s.value; }
        });
        this.updateVisibility();
        this.markInvalid([]);
    };

    LoanView.prototype.updateVisibility = function () {
        $('variableBox').classList.toggle('hidden', radio('rateType') !== 'variable');
        $('ppBox').classList.toggle('hidden', !$('ppEnabled').checked);
        $('ppPartialBox').classList.toggle('hidden', radio('ppType') !== 'partial');
    };

    LoanView.prototype.markInvalid = function (ids) {
        Array.prototype.forEach.call(this.form.querySelectorAll('input'), function (el) {
            el.classList.toggle('invalid', ids.indexOf(el.id) !== -1);
        });
    };

    /* ---------- Poruke i status ---------- */

    LoanView.prototype.showErrors = function (errors) {
        var box = $('errorBox');
        if (!errors || !errors.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
        box.innerHTML = '<strong>Provjerite unesene podatke:</strong><ul>' +
            errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>';
        box.classList.remove('hidden');
    };

    LoanView.prototype.showNote = function (text) {
        var box = $('noteBox');
        box.textContent = text || '';
        box.classList.toggle('hidden', !text);
    };

    LoanView.prototype.setStatus = function (text, right) {
        if (text !== undefined) { $('status').textContent = text; }
        if (right !== undefined) { $('statusRight').textContent = right; }
    };

    LoanView.prototype.setPdfEnabled = function (on) { $('btnPdf').disabled = !on; };

    LoanView.prototype.setRatesBusy = function (busy) {
        $('btnRates').disabled = busy;
        if (busy) { $('rateInfo').textContent = 'Učitavanje kursne liste…'; }
    };

    LoanView.prototype.renderRates = function (info, rows) {
        $('rateInfo').textContent = info;
        $('rateTable').innerHTML = rows.map(function (r) {
            return '<tr><td>' + esc(r.label) + '</td><td>' + esc(r.value) + '</td></tr>';
        }).join('');
    };

    /* ---------- Rezultati ---------- */

    // vm = view-model pripremljen u kontroleru (već konvertovani iznosi i tekstovi)
    LoanView.prototype.renderSummary = function (pairs) {
        var html = '';
        for (var i = 0; i < pairs.length; i += 2) {
            var a = pairs[i], b = pairs[i + 1];
            var cls = (a.total || (b && b.total)) ? ' class="total"' : '';
            html += '<tr' + cls + '><td>' + esc(a.label) + '</td><td>' + esc(a.value) + '</td>' +
                (b ? '<td>' + esc(b.label) + '</td><td>' + esc(b.value) + '</td>' : '<td></td><td></td>') + '</tr>';
        }
        $('summaryTable').innerHTML = html;
    };

    LoanView.prototype.renderEffect = function (rows) {
        var panel = $('effectPanel');
        if (!rows) { panel.classList.add('hidden'); $('effectTable').innerHTML = ''; return; }
        var html = '<thead><tr><th>Pokazatelj</th><th>Bez prijevremene otplate</th><th>Sa prijevremenom otplatom</th><th>Razlika</th></tr></thead><tbody>';
        rows.forEach(function (r) {
            html += '<tr><td>' + esc(r.label) + '</td><td>' + esc(r.before) + '</td><td>' + esc(r.after) +
                '</td><td class="' + (r.good ? 'good' : '') + '">' + esc(r.diff) + '</td></tr>';
        });
        $('effectTable').innerHTML = html + '</tbody>';
        panel.classList.remove('hidden');
    };

    LoanView.prototype.renderSchedule = function (rows, totals, currency) {
        var head = '<thead><tr><th>Mjesec</th><th>Kamatna stopa</th><th>Rata (' + currency + ')</th><th>Kamata</th>' +
            '<th>Glavnica</th><th>Prijevremena otplata</th><th>Naknada</th><th>Preostali dug</th></tr></thead>';
        var body = rows.map(function (r) {
            var cls = r.prepayment ? ' class="pp"' : (r.rateChanged ? ' class="ratechg"' : '');
            return '<tr' + cls + '><td>' + r.month + '</td><td>' + F.percent(r.rate) + '</td><td>' + F.number(r.installment) +
                '</td><td>' + F.number(r.interest) + '</td><td>' + F.number(r.principal) + '</td><td>' +
                (r.prepayment ? F.number(r.prepayment) : '') + '</td><td>' + (r.fee ? F.number(r.fee) : '') +
                '</td><td>' + F.number(r.balance) + '</td></tr>';
        }).join('');
        var foot = '<tfoot><tr><td>Ukupno</td><td></td><td>' + F.number(totals.installments) + '</td><td>' +
            F.number(totals.interest) + '</td><td>' + F.number(totals.principal) + '</td><td>' +
            F.number(totals.prepayment) + '</td><td>' + F.number(totals.fees) + '</td><td></td></tr></tfoot>';
        $('scheduleTable').innerHTML = head + '<tbody>' + body + '</tbody>' + foot;
    };

    LoanView.prototype.clearResults = function () {
        $('summaryTable').innerHTML = '';
        $('scheduleTable').innerHTML = '';
        this.renderEffect(null);
        [this.canvasBalance, this.canvasSplit, this.canvasTotal].forEach(function (c) {
            var ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height);
        });
    };

    LoanView.prototype.renderCharts = function (cd) {
        this.charts.drawLine(this.canvasBalance, { series: cd.balanceSeries, xTitle: 'Mjesec otplate', xStart: 0 });
        this.charts.drawStackedBars(this.canvasSplit, { labels: cd.yearLabels, series: cd.splitSeries, xTitle: 'Godina otplate' });
        this.charts.drawBars(this.canvasTotal, { items: cd.totalItems, valueFormat: cd.totalFormat });
    };

    LoanView.prototype.getChartImages = function () {
        return {
            balance: this.canvasBalance.toDataURL('image/png'),
            split: this.canvasSplit.toDataURL('image/png'),
            total: this.canvasTotal.toDataURL('image/png'),
            sizes: {
                balance: [this.canvasBalance.width, this.canvasBalance.height],
                split: [this.canvasSplit.width, this.canvasSplit.height],
                total: [this.canvasTotal.width, this.canvasTotal.height]
            }
        };
    };

    Views.LoanView = LoanView;
}(KK.Views));
