/*
 * MODEL: LoanModel
 * Sadrži svu poslovnu logiku obračuna kredita:
 *  - validacija parametara
 *  - anuitetni i linearni model otplate
 *  - fiksna ili varijabilna kamatna stopa
 *  - prijevremena (djelomična ili potpuna) otplata i poređenje sa planom bez nje
 * Model ne zna ništa o HTML-u (nema pristupa DOM-u).
 */
var KK = window.KK || {};
KK.Models = KK.Models || {};

(function (Models) {
    'use strict';

    var EPS = 0.005;          // tolerancija (pola centa)
    var MAX_MONTHS = 480;     // 40 godina

    function round2(x) {
        return Math.round((x + Number.EPSILON) * 100) / 100;
    }

    function isInt(x) {
        return typeof x === 'number' && isFinite(x) && Math.floor(x) === x;
    }

    function isNum(x) {
        return typeof x === 'number' && isFinite(x);
    }

    function LoanModel() {
        this.params = null;     // posljednji validni ulazni parametri
        this.result = null;     // plan otplate (sa prijevremenom otplatom ako je uključena)
        this.baseline = null;   // plan otplate bez prijevremene otplate (za poređenje)
    }

    /* ---------- Statičke formule ---------- */

    // Anuitet: A = P * r / (1 - (1 + r)^-n)
    LoanModel.annuityPayment = function (balance, monthlyRate, n) {
        if (n <= 0) { return balance; }
        if (monthlyRate === 0) { return balance / n; }
        return balance * monthlyRate / (1 - Math.pow(1 + monthlyRate, -n));
    };

    // Broj mjeseci potreban da se dug otplati uz zadani anuitet
    LoanModel.monthsToRepay = function (balance, monthlyRate, payment) {
        if (balance <= EPS) { return 0; }
        if (monthlyRate === 0) { return Math.ceil(balance / payment - 1e-9); }
        var x = 1 - balance * monthlyRate / payment;
        if (x <= 0) { return Infinity; }
        return Math.ceil(-Math.log(x) / Math.log(1 + monthlyRate) - 1e-9);
    };

    /* ---------- Validacija ---------- */

    // Vraća listu grešaka: [{ field: 'idPolja', message: 'tekst' }]
    LoanModel.prototype.validate = function (p) {
        var e = [];
        function add(field, message) { e.push({ field: field, message: message }); }

        if (!isNum(p.principal) || p.principal <= 0) {
            add('principal', 'Iznos kredita mora biti pozitivan broj.');
        } else if (p.principal > 10000000) {
            add('principal', 'Iznos kredita ne može biti veći od 10.000.000.');
        }
        if (!isNum(p.annualRate) || p.annualRate < 0 || p.annualRate > 50) {
            add('annualRate', 'Godišnja kamatna stopa mora biti između 0 i 50 %.');
        }
        var termOk = isInt(p.term) && p.term >= 1 && p.months <= MAX_MONTHS;
        if (!isInt(p.term) || p.term < 1) {
            add('term', 'Rok otplate mora biti cijeli broj veći od 0.');
        } else if (p.months > MAX_MONTHS) {
            add('term', 'Rok otplate ne može biti duži od 40 godina (480 mjeseci).');
        }
        if (p.repaymentType !== 'annuity' && p.repaymentType !== 'linear') {
            add('', 'Nepoznat tip otplate.');
        }
        if (p.rateType === 'variable') {
            if (!isNum(p.newRate) || p.newRate < 0 || p.newRate > 50) {
                add('newRate', 'Nova kamatna stopa (varijabilna) mora biti između 0 i 50 %.');
            }
            if (!isInt(p.rateChangeMonth) || p.rateChangeMonth < 2 || (termOk && p.rateChangeMonth > p.months)) {
                add('rateChangeMonth', 'Mjesec promjene kamatne stope mora biti cijeli broj od 2 do ' +
                    (termOk ? p.months : 'kraja roka otplate') + '.');
            }
        }
        var pp = p.prepayment;
        if (pp && pp.enabled) {
            if (termOk && p.months < 2) {
                add('ppMonth', 'Prijevremena otplata nije moguća za kredit sa rokom od 1 mjeseca.');
            } else if (!isInt(pp.month) || pp.month < 1 || (termOk && pp.month >= p.months)) {
                add('ppMonth', 'Mjesec prijevremene otplate mora biti cijeli broj od 1 do ' +
                    (termOk ? p.months - 1 : 'pretposljednjeg mjeseca') + '.');
            }
            if (pp.type === 'partial') {
                if (!isNum(pp.amount) || pp.amount <= 0) {
                    add('ppAmount', 'Iznos djelomične prijevremene otplate mora biti pozitivan broj.');
                } else if (isNum(p.principal) && pp.amount >= p.principal) {
                    add('ppAmount', 'Iznos djelomične otplate mora biti manji od iznosa kredita (za cijeli iznos odaberite potpunu otplatu).');
                }
            }
            if (!isNum(pp.feePercent) || pp.feePercent < 0 || pp.feePercent > 10) {
                add('ppFee', 'Naknada za prijevremenu otplatu mora biti između 0 i 10 %.');
            }
        }
        return e;
    };

    /* ---------- Izračun plana otplate ---------- */

    LoanModel.buildSchedule = function (p, withPrepayment) {
        var balance = p.principal;
        var remaining = p.months;
        var rows = [];
        var payment = 0;          // anuitet (rata) – za anuitetni model
        var principalPart = 0;    // fiksni dio glavnice – za linearni model
        var currentRate = null;
        var recalc = true;
        var note = '';

        function rateFor(m) {
            return (p.rateType === 'variable' && m >= p.rateChangeMonth) ? p.newRate : p.annualRate;
        }

        for (var m = 1; balance > EPS && m <= MAX_MONTHS * 2; m++) {
            var annual = rateFor(m);
            var r = annual / 1200;
            if (annual !== currentRate) { currentRate = annual; recalc = true; }

            if (recalc) {
                if (p.repaymentType === 'annuity') {
                    payment = round2(LoanModel.annuityPayment(balance, r, remaining));
                } else {
                    principalPart = round2(balance / remaining);
                }
                recalc = false;
            }

            var interest = round2(balance * r);
            var principal = (p.repaymentType === 'annuity') ? round2(payment - interest) : principalPart;
            if (remaining <= 1 || principal >= balance - EPS) { principal = balance; }
            if (principal < 0) { principal = 0; }

            balance = round2(balance - principal);
            remaining--;

            var row = {
                month: m,
                rate: annual,
                rateChanged: (p.rateType === 'variable' && m === p.rateChangeMonth),
                installment: round2(principal + interest),
                interest: interest,
                principal: principal,
                prepayment: 0,
                fee: 0,
                balance: balance
            };

            // Prijevremena otplata se izvršava nakon redovne rate u zadanom mjesecu
            var pp = p.prepayment;
            if (withPrepayment && pp && pp.enabled && m === pp.month && balance > EPS) {
                var amt = (pp.type === 'full') ? balance : Math.min(round2(pp.amount), balance);
                if (pp.type !== 'full' && amt >= balance) {
                    note = 'Iznos djelomične otplate je veći ili jednak preostalom dugu – kredit je otplaćen u cijelosti.';
                }
                row.prepayment = amt;
                row.fee = round2(amt * pp.feePercent / 100);
                balance = round2(balance - amt);
                row.balance = balance;

                if (balance > EPS) {
                    if (pp.strategy === 'reduceTerm') {
                        // ista rata (ili isti dio glavnice), kraći rok
                        if (p.repaymentType === 'annuity') {
                            remaining = LoanModel.monthsToRepay(balance, r, payment);
                        } else {
                            remaining = Math.ceil(balance / principalPart - 1e-9);
                        }
                    } else {
                        // isti rok, manja rata
                        recalc = true;
                    }
                }
            }
            rows.push(row);
        }

        var s = {
            months: rows.length,
            totalInterest: 0,
            totalPrincipal: 0,
            totalPrepayment: 0,
            totalFees: 0,
            totalPaid: 0,
            firstInstallment: rows.length ? rows[0].installment : 0,
            lastInstallment: rows.length ? rows[rows.length - 1].installment : 0,
            maxInstallment: 0
        };
        rows.forEach(function (rw) {
            s.totalInterest += rw.interest;
            s.totalPrincipal += rw.principal + rw.prepayment;
            s.totalPrepayment += rw.prepayment;
            s.totalFees += rw.fee;
            if (rw.installment > s.maxInstallment) { s.maxInstallment = rw.installment; }
        });
        s.totalInterest = round2(s.totalInterest);
        s.totalPrincipal = round2(s.totalPrincipal);
        s.totalPrepayment = round2(s.totalPrepayment);
        s.totalFees = round2(s.totalFees);
        s.totalPaid = round2(s.totalPrincipal + s.totalInterest + s.totalFees);

        return { rows: rows, summary: s, note: note };
    };

    LoanModel.prototype.calculate = function (p) {
        var errors = this.validate(p);
        if (errors.length) { return { ok: false, errors: errors }; }
        this.params = p;
        this.result = LoanModel.buildSchedule(p, true);
        this.baseline = (p.prepayment && p.prepayment.enabled) ? LoanModel.buildSchedule(p, false) : null;
        return { ok: true, errors: [] };
    };

    // Efekti prijevremene otplate (ušteda na kamati, skraćenje roka)
    LoanModel.prototype.getPrepaymentEffect = function () {
        if (!this.baseline || !this.result) { return null; }
        var b = this.baseline.summary, r = this.result.summary;
        var interestSaved = round2(b.totalInterest - r.totalInterest);
        return {
            baselineInterest: b.totalInterest,
            newInterest: r.totalInterest,
            interestSaved: interestSaved,
            fee: r.totalFees,
            netSaving: round2(interestSaved - r.totalFees),
            baselineMonths: b.months,
            newMonths: r.months,
            monthsSaved: b.months - r.months,
            baselineTotalPaid: b.totalPaid,
            newTotalPaid: r.totalPaid,
            // rata u mjesecu nakon prijevremene otplate (indeks = mjesec, jer su redovi 0-indeksirani)
            nextInstallmentWithout: this.baseline.rows[this.params.prepayment.month] ?
                this.baseline.rows[this.params.prepayment.month].installment : 0,
            nextInstallmentWith: this.result.rows[this.params.prepayment.month] ?
                this.result.rows[this.params.prepayment.month].installment : 0
        };
    };

    // Agregacija kamate i glavnice po godinama (za grafikon)
    LoanModel.prototype.getYearlyBreakdown = function () {
        var years = [];
        if (!this.result) { return years; }
        this.result.rows.forEach(function (rw) {
            var y = Math.ceil(rw.month / 12) - 1;
            if (!years[y]) { years[y] = { year: y + 1, interest: 0, principal: 0 }; }
            years[y].interest += rw.interest;
            years[y].principal += rw.principal + rw.prepayment;
        });
        return years;
    };

    Models.LoanModel = LoanModel;
    Models.round2 = round2;
}(KK.Models));
