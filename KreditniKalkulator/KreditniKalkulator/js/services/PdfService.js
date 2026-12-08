/*
 * SERVICE: PdfService
 * Generiše PDF izvještaj (sažetak, efekti prijevremene otplate, grafikoni i
 * kompletan plan otplate) pomoću biblioteke pdf-lib (lib/pdf-lib.min.js, MIT licenca).
 * Biblioteka je kopirana lokalno pa generisanje radi i bez interneta.
 */
var KK = window.KK || {};
KK.Services = KK.Services || {};

(function (Services) {
    'use strict';

    var A4 = [595.28, 841.89];
    var M = 40;                         // margina
    var W = A4[0] - 2 * M;              // širina sadržaja

    // Standardni PDF fontovi (WinAnsi) nemaju slova č, ć, đ – zamjenjuju se najbližim
    function clean(text) {
        return String(text)
            .replace(/č|ć/g, 'c').replace(/Č|Ć/g, 'C')
            .replace(/đ/g, 'dj').replace(/Đ/g, 'Dj')
            .replace(/[…]/g, '...')
            .replace(/[^\x20-\x7E -ÿŠšŽž€–]/g, '?');
    }

    function PdfService() {}

    PdfService.prototype.isAvailable = function () {
        return typeof window.PDFLib !== 'undefined';
    };

    PdfService.prototype.build = function (report) {
        var L = window.PDFLib;
        var rgb = L.rgb;
        var BLUE = rgb(0.169, 0.341, 0.604), GREY = rgb(0.4, 0.4, 0.4), BLACK = rgb(0.13, 0.13, 0.13);
        var LINE = rgb(0.85, 0.85, 0.85), HEAD_BG = rgb(0.933, 0.949, 0.973), PP_BG = rgb(1, 0.969, 0.878);
        var doc, font, bold, page, y;

        function newPage() {
            page = doc.addPage(A4);
            y = A4[1] - M;
        }
        function ensure(h) { if (y - h < M + 20) { newPage(); } }
        function text(str, x, yy, size, f, color) {
            page.drawText(clean(str), { x: x, y: yy, size: size, font: f || font, color: color || BLACK });
        }
        function width(str, size, f) { return (f || font).widthOfTextAtSize(clean(str), size); }
        function textRight(str, xRight, yy, size, f, color) { text(str, xRight - width(str, size, f), yy, size, f, color); }

        function heading(str) {
            ensure(40);
            y -= 10;
            text(str, M, y - 12, 12, bold, BLUE);
            y -= 18;
            page.drawLine({ start: { x: M, y: y }, end: { x: M + W, y: y }, thickness: 0.8, color: BLUE });
            y -= 8;
        }

        // Tabela ključ-vrijednost u dvije kolone
        function kv(pairs) {
            var colW = W / 2, rowH = 16;
            for (var i = 0; i < pairs.length; i += 2) {
                ensure(rowH);
                [pairs[i], pairs[i + 1]].forEach(function (p, k) {
                    if (!p) { return; }
                    var x = M + k * colW;
                    text(p.label, x, y - 11, 9, font, GREY);
                    textRight(p.value, x + colW - 12, y - 11, 9, bold);
                });
                y -= rowH;
                page.drawLine({ start: { x: M, y: y + 2 }, end: { x: M + W, y: y + 2 }, thickness: 0.5, color: LINE });
            }
        }

        // Obična tabela sa zaglavljem (ponavlja zaglavlje na svakoj novoj strani)
        function table(head, rows, widths, opts) {
            opts = opts || {};
            var size = opts.size || 8, rowH = size + 6;
            var leftAlign = opts.leftAlign || [0];
            function drawRow(cells, isHead, bg) {
                var x = M;
                if (bg) { page.drawRectangle({ x: M, y: y - rowH, width: W, height: rowH, color: bg }); }
                cells.forEach(function (c, i) {
                    var f = isHead ? bold : font;
                    var s = String(c == null ? '' : c);
                    if (isHead || leftAlign.indexOf(i) !== -1) {
                        if (isHead && leftAlign.indexOf(i) === -1) { textRight(s, x + widths[i] - 4, y - rowH + 4, size, f); }
                        else { text(s, x + 4, y - rowH + 4, size, f); }
                    } else {
                        textRight(s, x + widths[i] - 4, y - rowH + 4, size, f);
                    }
                    x += widths[i];
                });
                y -= rowH;
                page.drawLine({ start: { x: M, y: y }, end: { x: M + W, y: y }, thickness: 0.4, color: LINE });
            }
            ensure(rowH * 2);
            drawRow(head, true, HEAD_BG);
            rows.forEach(function (r) {
                if (y - rowH < M + 20) { newPage(); drawRow(head, true, HEAD_BG); }
                drawRow(r.cells || r, false, r.highlight ? PP_BG : null);
            });
            if (opts.foot) {
                if (y - rowH < M + 20) { newPage(); }
                drawRow(opts.foot, true, HEAD_BG);
            }
        }

        function image(pngImg, caption) {
            var scale = W / pngImg.width;
            var h = pngImg.height * scale;
            ensure(h + 26);
            text(caption, M, y - 11, 9, bold, BLACK);
            y -= 16;
            page.drawImage(pngImg, { x: M, y: y - h, width: W, height: h });
            page.drawRectangle({ x: M, y: y - h, width: W, height: h, borderColor: LINE, borderWidth: 0.6 });
            y -= h + 10;
        }

        return L.PDFDocument.create().then(function (d) {
            doc = d;
            doc.setTitle(clean(report.title));
            doc.setCreator('Kreditni kalkulator');
            doc.setProducer('Kreditni kalkulator (pdf-lib)');
            return Promise.all([
                doc.embedFont(L.StandardFonts.Helvetica),
                doc.embedFont(L.StandardFonts.HelveticaBold),
                doc.embedPng(report.charts.balance),
                doc.embedPng(report.charts.split),
                doc.embedPng(report.charts.total)
            ]);
        }).then(function (res) {
            font = res[0]; bold = res[1];
            var imgBalance = res[2], imgSplit = res[3], imgTotal = res[4];

            newPage();
            // Zaglavlje
            page.drawRectangle({ x: 0, y: A4[1] - 70, width: A4[0], height: 70, color: BLUE });
            text(report.title, M, A4[1] - 38, 18, bold, rgb(1, 1, 1));
            text('Generisano: ' + report.generatedAt + '   |   Iznosi prikazani u valuti: ' + report.currency,
                M, A4[1] - 56, 9, font, rgb(0.9, 0.93, 1));
            y = A4[1] - 82;

            heading('1. Parametri kredita');
            kv(report.params);

            heading('2. Sažetak otplate');
            kv(report.summary);

            if (report.note) {
                ensure(16);
                text('Napomena: ' + report.note, M, y - 11, 8, font, GREY);
                y -= 16;
            }

            var sec = 3;
            if (report.effect) {
                heading(sec++ + '. Efekti prijevremene otplate');
                table(['Pokazatelj', 'Bez prijevremene otplate', 'Sa prijevremenom otplatom', 'Razlika'],
                    report.effect, [155, 120, 125, 115], { size: 8.5 });
            }

            ensure(16);
            text('Kursna lista: ' + report.rateInfo, M, y - 12, 7.5, font, GREY);
            y -= 18;

            heading(sec++ + '. Grafički prikaz');
            image(imgBalance, 'Grafikon 1. Preostala glavnica kroz vrijeme');
            image(imgSplit, 'Grafikon 2. Odnos kamate i glavnice po godinama');
            image(imgTotal, 'Grafikon 3. Ukupna otplata');

            newPage();
            heading(sec++ + '. Plan otplate');
            table(report.schedule.head, report.schedule.rows, [34, 48, 68, 64, 68, 74, 55, 104.28],
                { size: 7.5, foot: report.schedule.foot });

            // Podnožje sa brojem strane
            var pages = doc.getPages();
            pages.forEach(function (pg, i) {
                var label = clean('Strana ' + (i + 1) + ' od ' + pages.length);
                pg.drawText(label, { x: A4[0] - M - font.widthOfTextAtSize(label, 8), y: 22, size: 8, font: font, color: GREY });
                pg.drawText(clean('Kreditni kalkulator – informativni izračun'), { x: M, y: 22, size: 8, font: font, color: GREY });
            });
            return doc.save();
        });
    };

    PdfService.prototype.download = function (bytes, fileName) {
        var blob = new Blob([bytes], { type: 'application/pdf' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    };

    Services.PdfService = PdfService;
}(KK.Services));
