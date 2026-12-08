/*
 * Ulazna tačka aplikacije: kreira modele, servise, pogled i kontroler i povezuje ih.
 * Skripte se učitavaju klasično (bez ES modula) kako bi aplikacija radila
 * direktnim otvaranjem index.html datoteke (file://) bez servera i instalacija.
 */
(function () {
    'use strict';
    var KK = window.KK;

    var controller = new KK.Controllers.LoanController(
        new KK.Models.LoanModel(),
        new KK.Models.CurrencyModel(),
        new KK.Views.LoanView(),
        {
            rates: new KK.Services.ExchangeRateService(),
            pdf: new KK.Services.PdfService()
        }
    );
    controller.init();
    window.KK.app = controller; // dostupno u konzoli za testiranje
}());
