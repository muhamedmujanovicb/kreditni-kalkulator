# Kreditni kalkulator

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES5-F7DF1E?logo=javascript&logoColor=black)
![Arhitektura](https://img.shields.io/badge/arhitektura-MVC-2B579A)
![Bez instalacije](https://img.shields.io/badge/instalacija-nije%20potrebna-success)

Web aplikacija za izračun kredita: plan otplate po mjesecima, grafikoni, prijevremena
otplata, rad u više valuta i PDF izvještaj. Napisana u čistom HTML/CSS/JavaScript-u po
**MVC** obrascu. Nema zavisnosti, build koraka ni servera: dovoljno je otvoriti `index.html`.

> Projekat je izrađen kao **Zadatak 2** iz predmeta *Elektronsko bankarstvo i platni promet*.

![Glavni prikaz aplikacije](KreditniKalkulator/KreditniKalkulator/docs/screenshots/01_osnovni_prikaz.png)

## Sadržaj

- [Funkcionalnosti](#funkcionalnosti)
- [Snimci ekrana](#snimci-ekrana)
- [Pokretanje](#pokretanje)
- [Kako radi obračun](#kako-radi-obračun)
- [Kursna lista i konverzija](#kursna-lista-i-konverzija)
- [Arhitektura (MVC)](#arhitektura-mvc)
- [Struktura projekta](#struktura-projekta)
- [Validacija unosa](#validacija-unosa)
- [Napomena](#napomena)
- [Licence trećih strana](#licence-trećih-strana)

## Funkcionalnosti

**Osnovni obračun**

- Unos iznosa kredita, valute, roka (u mjesecima ili godinama) i godišnje nominalne kamatne stope
- Dva tipa otplate: **anuitetni** (jednake rate) i **linearni** (jednaka otplata glavnice)
- **Fiksna** ili **varijabilna** kamatna stopa (nova stopa važi od zadanog mjeseca)
- Plan otplate po mjesecima: kamatna stopa, rata, kamata, glavnica, preostali dug
- Sažetak: ukupna kamata, ukupno vraćeno, prva, posljednja i najveća rata, odnos kamate i glavnice
- Tri grafikona: preostala glavnica kroz vrijeme, odnos kamate i glavnice po godinama, struktura ukupne otplate

**Napredno 1 – prijevremena otplata**

- Djelomična ili potpuna (zatvaranje kredita) otplata nakon zadane rate
- Kod djelomične otplate izbor između *„zadrži ratu, skrati rok"* i *„zadrži rok, smanji ratu"*
- Naknada banke za prijevremenu otplatu u %
- Uporedna tabela efekata: ušteda na kamati, skraćenje roka, rata nakon otplate, naknada, neto ušteda
- Na grafikonu se prikazuje i kriva otplate *bez* prijevremene otplate, radi poređenja

**Napredno 2 – valute i konverzija**

- Valute: BAM, EUR, USD, CHF, GBP, HRK
- Aktuelni ECB referentni kurs preko [Frankfurter API-ja](https://frankfurter.dev)
- Prikaz svih rezultata u izabranoj valuti, nezavisno od valute kredita

**Izvještaj**

- Dugme **Generiši PDF** pravi izvještaj sa parametrima, sažetkom, efektima prijevremene
  otplate, grafikonima i kompletnim planom otplate ([primjer izvještaja](KreditniKalkulator/KreditniKalkulator/primjer/Kreditni_izvjestaj_2026-11-12.pdf))

## Snimci ekrana

### Linearni model i varijabilna kamatna stopa

Kredit od 50.000 BAM na 10 godina, sa stopom 5,5 % koja od 25. mjeseca raste na 6,5 %.
Rata opada iz mjeseca u mjesec jer je dio glavnice u svakoj rati isti.

![Linearni model sa varijabilnom stopom](KreditniKalkulator/KreditniKalkulator/docs/screenshots/02_linearni_varijabilna.png)

### Djelomična prijevremena otplata, prikaz u EUR

Isti kredit (vođen u BAM, prikazan u EUR), uz uplatu 10.000 BAM nakon 24. rate i
naknadu od 1 %. Uz zadržanu ratu, kredit se zatvara 26 mjeseci ranije.

![Djelomična prijevremena otplata](KreditniKalkulator/KreditniKalkulator/docs/screenshots/03_prijevremena_eur.png)

| Efekti i grafikon preostale glavnice | Plan otplate (mjesec uplate je istaknut) |
| :---: | :---: |
| ![Efekti prijevremene otplate](KreditniKalkulator/KreditniKalkulator/docs/screenshots/04_efekti_grafikon.png) | ![Plan otplate](KreditniKalkulator/KreditniKalkulator/docs/screenshots/05_plan_otplate.png) |

### Potpuna prijevremena otplata

Zatvaranje kredita nakon 24. rate: tabela efekata prikazuje uštedu na kamati umanjenu za naknadu banke.

![Potpuna prijevremena otplata](KreditniKalkulator/KreditniKalkulator/docs/screenshots/06_potpuna_otplata.png)

### Validacija unosa

Neispravna polja se označe crveno, a greške se izlistaju iznad rezultata. Dok je unos
neispravan, dugme za PDF je onemogućeno.

![Validacija unosa](KreditniKalkulator/KreditniKalkulator/docs/screenshots/07_validacija.png)

### PDF izvještaj

<img src="KreditniKalkulator/KreditniKalkulator/docs/screenshots/08_pdf_izvjestaj_str1.png" alt="Prva strana PDF izvještaja" width="600">

## Pokretanje

### Lokalno

1. Klonirajte repozitorij ili preuzmite ZIP (**Code → Download ZIP**) i raspakujte ga.
2. Otvorite `KreditniKalkulator/KreditniKalkulator/index.html` dvoklikom (Chrome, Edge ili Firefox).

```bash
git clone <url-repozitorija>
cd <naziv-repozitorija>/KreditniKalkulator/KreditniKalkulator
# zatim otvorite index.html u pregledniku
```

Instalacija, server ni kompajler nisu potrebni. Skripte se učitavaju kao klasične
`<script>` datoteke, a ne kao ES moduli, jer preglednici blokiraju module pri otvaranju
stranice preko `file://`.

### GitHub Pages

Aplikacija je potpuno statična, pa se može objaviti bez ikakvih izmjena:
**Settings → Pages → Deploy from a branch**, izaberite granu i folder `/ (root)`.
Aplikacija je zatim dostupna na adresi
`https://<korisnik>.github.io/<naziv-repozitorija>/KreditniKalkulator/KreditniKalkulator/`.

### Internet konekcija

Internet je potreban samo za dohvat aktuelnog ECB kursa. Bez konekcije aplikacija radi
normalno, sa rezervnim (približnim) kursevima, što je jasno naznačeno u statusnoj traci
i u PDF izvještaju.

## Kako radi obračun

Mjesečna kamatna stopa je `r = godišnja stopa / 12 / 100`.

**Anuitetni model** – rata je ista u svakom mjesecu:

$$A = P \cdot \frac{r}{1 - (1 + r)^{-n}}$$

gdje je `P` preostala glavnica, a `n` broj preostalih rata. Kamata za mjesec je
`dug × r`, a ostatak rate otplaćuje glavnicu.

**Linearni model** – dio glavnice u svakoj rati je isti (`P / n`), a kamata se računa na
preostali dug, pa rata vremenom opada.

**Varijabilna stopa** – od zadanog mjeseca rata (anuitet ili dio glavnice) se ponovo
izračunava za preostali dug i preostali broj rata, po novoj stopi.

**Prijevremena otplata** se knjiži nakon redovne rate u zadanom mjesecu:

- *zadrži ratu, skrati rok* – broj preostalih rata se izračuna iz postojeće rate
  (`n = −ln(1 − P·r / A) / ln(1 + r)`, zaokruženo naviše);
- *zadrži rok, smanji ratu* – rata se ponovo izračuna za isti broj preostalih rata;
- naknada banke = uplaćeni iznos × naknada (%);
- neto ušteda = ušteda na kamati − naknada.

Svi iznosi se zaokružuju na dvije decimale u svakom mjesecu, a posljednja rata se
koriguje tako da dug bude tačno nula.

## Kursna lista i konverzija

| Valuta | Izvor kursa |
| --- | --- |
| EUR | bazna valuta |
| BAM | fiksni kurs: 1 EUR = 1,95583 BAM (valutni odbor CBBiH) |
| HRK | fiksni kurs konverzije: 1 EUR = 7,53450 HRK (HRK je od 01.01.2023. zamijenjena eurom) |
| USD, CHF, GBP | ECB referentni kurs preko Frankfurter API-ja; bez interneta rezervni približni kurs |

Kurs se može ručno osvježiti dugmetom **Osvježi kurs**. Fiksni kursevi uvijek imaju
prednost nad vrijednostima iz API-ja.

## Arhitektura (MVC)

```mermaid
flowchart LR
    U([Korisnik]) -->|unos, klik| V[View<br/>LoanView, ChartView]
    V -->|događaji| C[Controller<br/>LoanController]
    C -->|parametri| M[Model<br/>LoanModel, CurrencyModel]
    M -->|plan otplate, sažetak| C
    C -->|podaci za prikaz| V
    C --> S[Servisi<br/>ExchangeRate, Pdf, Format]
    S -->|ECB kurs| API[(Frankfurter API)]
```

- **Model** sadrži svu poslovnu logiku (obračun, validacija, konverzija) i ne pristupa DOM-u.
- **View** čita formu i prikazuje rezultate, tabele i grafikone (crtani na `<canvas>`, bez biblioteka).
- **Controller** povezuje model, view i servise i reaguje na akcije korisnika.

## Struktura projekta

```
KreditniKalkulator/
├── index.html                      VIEW – jedina stranica aplikacije
├── css/styles.css                  izgled (office stil, bez animacija)
├── js/
│   ├── models/
│   │   ├── LoanModel.js            MODEL – obračun kredita, validacija
│   │   └── CurrencyModel.js        MODEL – kursna lista i konverzija
│   ├── views/
│   │   ├── LoanView.js             VIEW – čitanje forme, prikaz rezultata
│   │   └── ChartView.js            VIEW – crtanje grafikona (canvas)
│   ├── controllers/
│   │   └── LoanController.js       CONTROLLER – povezuje model, view i servise
│   ├── services/
│   │   ├── ExchangeRateService.js  dohvat ECB kursa (Frankfurter API)
│   │   ├── PdfService.js           generisanje PDF izvještaja
│   │   └── FormatService.js        formatiranje brojeva (1.234,56)
│   └── app.js                      pokretanje i povezivanje komponenti
├── lib/
│   ├── pdf-lib.min.js              biblioteka za PDF (lokalna kopija)
│   └── pdf-lib-LICENSE.md          MIT licenca biblioteke pdf-lib
├── primjer/                        primjer generisanog PDF izvještaja
└── docs/screenshots/               snimci ekrana za ovaj README
```

## Validacija unosa

| Polje | Pravilo |
| --- | --- |
| Iznos kredita | pozitivan broj, najviše 10.000.000 |
| Rok otplate | cijeli broj veći od 0, najviše 40 godina (480 mjeseci) |
| Kamatna stopa (i nova varijabilna stopa) | od 0 do 50 % |
| Iznos djelomične otplate | pozitivan i manji od iznosa kredita |
| Naknada za prijevremenu otplatu | od 0 do 10 % |

Prijevremena otplata nije moguća za kredit sa rokom od jednog mjeseca. Ako je iznos
djelomične otplate veći od preostalog duga, kredit se zatvara u cijelosti i korisnik
dobija napomenu.

## Napomena

Izračun je informativan. Banke mogu koristiti drugačiji način zaokruživanja i obračuna
kamate, te dodatne troškove (obrada kredita, osiguranje, interkalarna kamata), pa se
stvarna rata može malo razlikovati. Aplikacija ne računa efektivnu kamatnu stopu (EKS).

## Licence trećih strana

- [pdf-lib](https://github.com/Hopding/pdf-lib) – MIT licenca, © 2019 Andrew Dillon
  (vidi [`lib/pdf-lib-LICENSE.md`](KreditniKalkulator/KreditniKalkulator/lib/pdf-lib-LICENSE.md))
- Kursevi: [Frankfurter](https://frankfurter.dev), na osnovu ECB referentnih kurseva
