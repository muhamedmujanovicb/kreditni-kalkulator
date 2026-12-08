/*
 * CONTROLLER: LoanController
 * Povezuje modele (LoanModel, CurrencyModel), servise (kurs, PDF, formatiranje)
 * i pogled (LoanView). Prima akcije korisnika iz pogleda, poziva model,
 * priprema podatke za prikaz (view-model) i prosljeđuje ih pogledu.
 */
var KK = window.KK || {};
KK.Controllers = KK.Controllers || {};

(function (Controllers) {
    'use strict';

    var F = KK.Services.FormatService;
    var COLORS = { blue: '#2b579a', orange: '#d9822b', grey: '#8a8a8a', green: '#107c10', red: '#c50f1f' };

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function nowText() {
        var d = new Date();
        return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + '. ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    function signed(v, formatter) {
        if (Math.abs(v) < 0.005) { return formatter(0); }
        return (v > 0 ? '+' : '') + formatter(v);
    }

    function LoanController(loanModel, currencyModel, view, services) {
        this.loan = loanModel;
        this.currency = currencyModel;
        this.view = view;
        this.rateService = services.rates;
        this.pdfService = services.pdf;
        this.displayCurrency = 'BAM';
    }

    LoanController.prototype.init = function () {
        var self = this;
        this.view.setCurrencies(this.currency.currencies, 'BAM', 'BAM');

        this.view.bindCalculate(function () { self.calculate(); });
        this.view.bindFormChange(function () { self.calculate(); });
        this.view.bindReset(function () { self.reset(); });
        this.view.bindPdf(function () { self.generatePdf(); });
        this.view.bindRefreshRates(function () { self.loadRates(); });
        this.view.bindDisplayCurrency(function () { self.render(); });
        this.view.bindResize(function () { if (self.loan.result) { self.renderCharts(); } });

        this.renderRates();
        this.calculate();
        this.loadRates();
    };

    /* ---------- Akcije ---------- */

    LoanController.prototype.calculate = function () {
        var params = this.view.readForm();
        var res = this.loan.calculate(params);
        if (!res.ok) {
            this.loan.result = null;
            this.view.showErrors(res.errors.map(function (e) { return e.message; }));
            this.view.markInvalid(res.errors.map(function (e) { return e.field; }));
            this.view.showNote('');
            this.view.clearResults();
            this.view.setPdfEnabled(false);
            this.view.setStatus('Izračun nije moguć – ispravite označena polja.');
            return false;
        }
        this.view.showErrors([]);
        this.view.markInvalid([]);
        this.render();
        this.view.setPdfEnabled(true);
        this.view.setStatus('Izračun završen: ' + this.loan.result.summary.months + ' rata.');
        return true;
    };

    LoanController.prototype.reset = function () {
        this.view.resetForm();
        this.calculate();
        this.view.setStatus('Vrijednosti vraćene na početne.');
    };

    LoanController.prototype.loadRates = function () {
        var self = this;
        this.view.setRatesBusy(true);
        return this.rateService.fetchRates().then(function (data) {
            self.currency.setRates(data.rates, data.date, data.source);
            self.renderRates();
            if (self.loan.result) { self.render(); }
            self.view.setStatus('Kursna lista učitana (' + data.date + ').');
        }).catch(function () {
            self.renderRates();
            self.view.setStatus('Online kursna lista nije dostupna – koriste se rezervni kursevi.');
        }).then(function () {
            self.view.setRatesBusy(false);
        });
    };

    LoanController.prototype.generatePdf = function () {
        var self = this;
        if (!this.calculate()) { return; }
        if (!this.pdfService.isAvailable()) {
            this.view.showErrors(['Biblioteka za PDF (lib/pdf-lib.min.js) nije učitana.']);
            return;
        }
        this.view.setStatus('Generisanje PDF izvještaja…');
        this.view.setPdfEnabled(false);
        var report = this.buildReport();
        this.pdfService.build(report).then(function (bytes) {
            var d = new Date();
            var name = 'Kreditni_izvjestaj_' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.pdf';
            self.pdfService.download(bytes, name);
            self.view.setStatus('PDF izvještaj je generisan: ' + name);
        }).catch(function (err) {
            self.view.showErrors(['Greška pri generisanju PDF-a: ' + (err && err.message ? err.message : err)]);
            self.view.setStatus('Greška pri generisanju PDF-a.');
        }).then(function () {
            self.view.setPdfEnabled(!!self.loan.result);
        });
    };

    /* ---------- Priprema podataka za prikaz (view-model) ---------- */

    LoanController.prototype.factor = function () {
        return this.currency.rate(this.loan.params.currency, this.displayCurrency);
    };

    LoanController.prototype.money = function (v) {
        return F.money(v * this.factor(), this.displayCurrency);
    };

    LoanController.prototype.rateInfoText = function () {
        var c = this.currency;
        return c.online ? (c.source + ', na dan ' + c.date) : c.source;
    };

    LoanController.prototype.renderRates = function () {
        var c = this.currency;
        var rows = c.currencies.filter(function (x) { return x !== 'EUR'; }).map(function (x) {
            var fixed = (x === 'BAM' || x === 'HRK') ? ' (fiksni)' : '';
            return { label: '1 EUR', value: F.number(c.rates[x], x === 'BAM' || x === 'HRK' ? 5 : 4) + ' ' + x + fixed };
        });
        this.view.renderRates(this.rateInfoText() + '. HRK je od 01.01.2023. zamijenjena eurom – prikaz po fiksnom kursu konverzije.', rows);
        this.view.setStatus(undefined, 'Kurs: ' + (c.online ? 'ECB ' + c.date : 'rezervni'));
    };

    LoanController.prototype.paramPairs = function () {
        var p = this.loan.params, self = this;
        var pairs = [
            { label: 'Iznos kredita', value: F.money(p.principal, p.currency) },
            { label: 'Rok otplate', value: F.months(p.months) },
            { label: 'Tip otplate', value: p.repaymentType === 'annuity' ? 'Anuitetni (jednake rate)' : 'Linearni (jednaka glavnica)' },
            { label: 'Kamatna stopa', value: p.rateType === 'fixed' ? F.percent(p.annualRate) + ' (fiksna)' :
                F.percent(p.annualRate) + ' -> ' + F.percent(p.newRate) + ' od ' + p.rateChangeMonth + '. mj.' }
        ];
        if (p.prepayment.enabled) {
            var pp = p.prepayment;
            pairs.push({ label: 'Prijevremena otplata', value: pp.type === 'full' ? 'Potpuna, nakon ' + pp.month + '. rate' :
                'Djelomična, nakon ' + pp.month + '. rate' });
            pairs.push({ label: pp.type === 'full' ? 'Naknada banke' : 'Iznos / naknada',
                value: pp.type === 'full' ? F.percent(pp.feePercent) : F.money(pp.amount, p.currency) + ' / ' + F.percent(pp.feePercent) });
            if (pp.type === 'partial') {
                pairs.push({ label: 'Nakon djelomične otplate', value: pp.strategy === 'reduceTerm' ? 'Ista rata, kraći rok' : 'Isti rok, manja rata' });
            }
        }
        pairs.push({ label: 'Valuta kredita / prikaza', value: p.currency + ' / ' + this.displayCurrency });
        if (p.currency !== this.displayCurrency) {
            pairs.push({ label: 'Kurs konverzije', value: '1 ' + p.currency + ' = ' + F.number(self.factor(), 5) + ' ' + this.displayCurrency });
        }
        return pairs;
    };

    LoanController.prototype.summaryPairs = function () {
        var p = this.loan.params, s = this.loan.result.summary, self = this;
        var m = function (v) { return self.money(v); };
        var pairs = [
            { label: 'Iznos kredita', value: m(p.principal) },
            { label: 'Broj rata', value: F.months(s.months) }
        ];
        if (p.repaymentType === 'annuity' && p.rateType === 'fixed' && !p.prepayment.enabled) {
            pairs.push({ label: 'Mjesečna rata (anuitet)', value: m(s.firstInstallment) });
            pairs.push({ label: 'Posljednja rata', value: m(s.lastInstallment) });
        } else {
            pairs.push({ label: 'Prva rata', value: m(s.firstInstallment) });
            pairs.push({ label: 'Posljednja rata', value: m(s.lastInstallment) });
        }
        pairs.push({ label: 'Ukupno plaćena kamata', value: m(s.totalInterest) });
        pairs.push({ label: 'Kamata u odnosu na glavnicu', value: F.percent(s.totalInterest / p.principal * 100) });
        if (p.prepayment.enabled) {
            pairs.push({ label: 'Prijevremeno uplaćeno', value: m(s.totalPrepayment) });
            pairs.push({ label: 'Naknada za prijevremenu otplatu', value: m(s.totalFees) });
        }
        pairs.push({ label: p.prepayment.enabled ? 'Ukupno vraćeno (uklj. naknadu)' : 'Ukupno vraćeno (glavnica + kamata)', value: m(s.totalPaid), total: true });
        pairs.push({ label: 'Najveća mjesečna rata', value: m(s.maxInstallment), total: true });
        return pairs;
    };

    LoanController.prototype.effectRows = function () {
        var e = this.loan.getPrepaymentEffect();
        if (!e) { return null; }
        var self = this, pp = this.loan.params.prepayment;
        var m = function (v) { return self.money(v); };
        var nextLabel = 'Rata u ' + (pp.month + 1) + '. mjesecu';
        var closed = (e.nextInstallmentWith === 0);
        return [
            { label: 'Ukupna kamata', before: m(e.baselineInterest), after: m(e.newInterest), diff: signed(-e.interestSaved, m), good: e.interestSaved > 0 },
            { label: 'Trajanje kredita (mjeseci)', before: String(e.baselineMonths), after: String(e.newMonths),
                diff: signed(-e.monthsSaved, function (v) { return String(v); }), good: e.monthsSaved > 0 },
            { label: nextLabel, before: m(e.nextInstallmentWithout), after: closed ? 'kredit zatvoren' : m(e.nextInstallmentWith),
                diff: signed(e.nextInstallmentWith - e.nextInstallmentWithout, m), good: e.nextInstallmentWith < e.nextInstallmentWithout },
            { label: 'Naknada banke', before: m(0), after: m(e.fee), diff: signed(e.fee, m), good: false },
            { label: 'Ukupno plaćeno', before: m(e.baselineTotalPaid), after: m(e.newTotalPaid),
                diff: signed(e.newTotalPaid - e.baselineTotalPaid, m), good: e.newTotalPaid < e.baselineTotalPaid },
            { label: 'Neto ušteda (kamata - naknada)', before: '', after: '', diff: m(e.netSaving), good: e.netSaving > 0 }
        ];
    };

    LoanController.prototype.scheduleData = function () {
        var k = this.factor(), rows = this.loan.result.rows, s = this.loan.result.summary;
        var conv = rows.map(function (r) {
            return {
                month: r.month, rate: r.rate, rateChanged: r.rateChanged,
                installment: r.installment * k, interest: r.interest * k, principal: r.principal * k,
                prepayment: r.prepayment * k, fee: r.fee * k, balance: r.balance * k
            };
        });
        var inst = 0;
        conv.forEach(function (r) { inst += r.installment; });
        var totals = {
            installments: inst, interest: s.totalInterest * k, principal: (s.totalPrincipal - s.totalPrepayment) * k,
            prepayment: s.totalPrepayment * k, fees: s.totalFees * k
        };
        return { rows: conv, totals: totals };
    };

    LoanController.prototype.chartData = function () {
        var k = this.factor(), p = this.loan.params, res = this.loan.result, base = this.loan.baseline;
        var cur = this.displayCurrency;
        var bal = [p.principal * k].concat(res.rows.map(function (r) { return r.balance * k; }));
        var series = [{ label: 'Preostala glavnica (' + cur + ')', color: COLORS.blue, data: bal }];
        if (base) {
            series.push({ label: 'Bez prijevremene otplate', color: COLORS.grey, dashed: true,
                data: [p.principal * k].concat(base.rows.map(function (r) { return r.balance * k; })) });
        }
        var years = this.loan.getYearlyBreakdown();
        var s = res.summary;
        var items = [
            { label: 'Glavnica', value: s.totalPrincipal * k, color: COLORS.blue },
            { label: 'Kamata', value: s.totalInterest * k, color: COLORS.orange }
        ];
        if (s.totalFees > 0) { items.push({ label: 'Naknada', value: s.totalFees * k, color: COLORS.red }); }
        items.push({ label: 'Ukupno vraćeno', value: s.totalPaid * k, color: COLORS.green });
        return {
            balanceSeries: series,
            yearLabels: years.map(function (y) { return String(y.year); }),
            splitSeries: [
                { label: 'Glavnica (' + cur + ')', color: COLORS.blue, data: years.map(function (y) { return y.principal * k; }) },
                { label: 'Kamata (' + cur + ')', color: COLORS.orange, data: years.map(function (y) { return y.interest * k; }) }
            ],
            totalItems: items
        };
    };

    LoanController.prototype.renderCharts = function () {
        var cd = this.chartData(), cur = this.displayCurrency;
        // vrijednosti na horizontalnom grafikonu sa oznakom valute
        cd.totalFormat = function (v) { return F.money(v, cur); };
        this.view.renderCharts(cd);
    };

    LoanController.prototype.render = function () {
        if (!this.loan.result) { return; }
        this.displayCurrency = this.view.readForm().displayCurrency;
        var sd = this.scheduleData();
        this.view.renderSummary(this.summaryPairs());
        this.view.renderEffect(this.effectRows());
        this.view.renderSchedule(sd.rows, sd.totals, this.displayCurrency);
        this.view.showNote(this.loan.result.note);
        this.renderCharts();
    };

    LoanController.prototype.buildReport = function () {
        var sd = this.scheduleData();
        var effect = this.effectRows();
        return {
            title: 'Kreditni kalkulator – izvještaj',
            generatedAt: nowText(),
            currency: this.displayCurrency,
            params: this.paramPairs(),
            summary: this.summaryPairs(),
            note: this.loan.result.note,
            effect: effect ? effect.map(function (r) { return [r.label, r.before, r.after, r.diff]; }) : null,
            rateInfo: this.rateInfoText(),
            charts: this.view.getChartImages(),
            schedule: {
                head: ['Mj.', 'Stopa %', 'Rata', 'Kamata', 'Glavnica', 'Prijevr. otpl.', 'Naknada', 'Preostali dug'],
                rows: sd.rows.map(function (r) {
                    return {
                        highlight: r.prepayment > 0,
                        cells: [r.month, F.number(r.rate), F.number(r.installment), F.number(r.interest), F.number(r.principal),
                            r.prepayment ? F.number(r.prepayment) : '', r.fee ? F.number(r.fee) : '', F.number(r.balance)]
                    };
                }),
                foot: ['Uk.', '', F.number(sd.totals.installments), F.number(sd.totals.interest), F.number(sd.totals.principal),
                    F.number(sd.totals.prepayment), F.number(sd.totals.fees), '']
            }
        };
    };

    Controllers.LoanController = LoanController;
}(KK.Controllers));
