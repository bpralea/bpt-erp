# bpt-pontaj — pontaj atelier și fișe de lucru

Aplicație **separată** de cea de ofertare. Rulează pe tableta din atelier și
funcționează și fără internet după prima încărcare. Stă în acest repo doar ca
folder; se construiește și se deployează independent.

## Deploy pe Vercel

Proiect nou, din același repo, cu **Root Directory = `pontaj-app`**.
Framework: Vite. Restul se detectează singur.

## Depozitul comun şi ceasul

`api/sync.js`, pe Vercel Blob. Organizarea fişierelor e partea care contează:

```
pontaj/v1/d/<dispozitiv>/<AAAA-LL>.json   înregistrările unui telefon, pe o lună
pontaj/v1/l/<dispozitiv>.json             lucrările trimise de pe acel telefon
pontaj/v1/cheie.json                      codul de acces, fixat la prima folosire
```

**Fiecare telefon scrie doar în fişierele lui.** Nu există niciodată două
scrieri pe acelaşi fişier, deci nu se poate pierde o înregistrare pentru că
doi oameni au pontat în aceeaşi secundă. Cu un singur fişier comun, acea
pierdere ar fi apărut rar, nereproductibil, şi s-ar fi văzut la salarii.

Citirea adună toate fişierele. Implicit luna curentă şi cea dinainte; alte
luni, cu `?luni=2026-12,2027-01`.

**Ordinea pe telefon: local întâi, server după.** În hală pică semnalul, iar
un pontaj care aşteaptă reţeaua ca să fie înregistrat e un pontaj pierdut.
Ce n-a apucat să plece pleacă la runda următoare — din trei în trei minute,
şi imediat ce revine semnalul.

La îmbinare, pe acelaşi `id` câştigă înregistrarea **închisă**, nu cea mai
nouă (`imbina` din `src/sinc.js`). Altfel o citire de pe server, luată dinainte
ca cineva să apese Plecare, ar redeschide o prezenţă deja închisă.

**Ceasul.** Serverul îşi trimite ora în fiecare răspuns; telefonul reţine
decalajul şi ştampilează totul prin `acum()` din `pontaj.js`. Aşa un telefon cu
ceasul greşit nu mai strică pontajul, şi rămâne corect şi offline, fiindcă
decalajul e reţinut, nu recalculat. Nicăieri în aplicaţie nu se mai citeşte
`Date.now()` direct pentru o înregistrare.

**Codul de acces** se fixează la prima folosire şi apoi e obligatoriu. Ajunge
pe telefoane prin link, ca şi `#birou`: `…/#cod=XXXXXX`. Se poate înlocui
punând `PONTAJ_COD` în setările proiectului — aia are întâietate.

## Rapoartele Excel

Tabul **Export**, cu alegerea lunii. Două fișiere, fiecare cu două foi:

**`pontaj-AAAA-LL.xlsx`** — pentru salarii.
*Zilnic*: o linie pe om pe zi, cu sosire, plecare, în hală, pe lucrări,
nealocat, suplimentar. *Total pe om*: totalurile lunii.
Zilele fără Plecare rămân în foaia zilnică marcate `DE VERIFICAT`, dar **nu**
intră la totaluri; sunt numărate separat, ca să se vadă că lipsesc.

**`timpi-AAAA-LL.xlsx`** — pentru calibrarea ofertării.
*Pe reper*: client, comandă, reper, operație, bucăți, pregătire, producție,
min/bucată, estimatul din ofertare și raportul **Real/Estimat** — peste 1
înseamnă ofertat prea ieftin. *Pontaje*: toate înregistrările din spate, ca
să se poată verifica orice cifră.

Scriitorul `.xlsx` e în `src/xlsx.js`, scris de mână peste `fflate` — două
tabele simple nu justifică o bibliotecă de Excel de câteva sute de kB.

**Atenție la durate.** Sunt scrise ca fracțiune de zi cu formatul `[h]:mm`,
nu ca text. Doar așa se pot aduna cu `SUM` și trec corect peste 24 de ore.
Scrise ca text („8:16") ar arăta identic, dar orice total ar ieși gol — și
asta s-ar descoperi abia la sfârșit de lună.

Fișierele se scriu pe telefon, în momentul apăsării. Nu există server care să
le genereze singur la sfârșit de lună.

## Două moduri, după cine ține telefonul

Fiecare dispozitiv are un rol, ținut local:

- **atelier** (implicit) — doar Terminalul. Fără bară de navigare. Atât le
  trebuie operatorilor, iar *Golește tot* nu mai e la două apăsări de ei.
- **birou** — tot: Lucrări, Registru, Export.

Deblocarea se face deschizând linkul cu `#birou` la coadă, **o singură dată**.
Dispozitivul ține minte, deci merge și după instalarea pe ecranul principal,
care pornește de la `/` fără hash. Întoarcerea se face din butonul
*→ mod atelier*. Fără parolă, intenționat: ne apărăm de apăsat din greșeală,
nu de rău intenționat.

## Prezență vs. pontaj pe lucrare

Sunt **două lucruri diferite, ținute separat**, și asta contează:

| | ce e | la ce folosește |
|---|---|---|
| **Prezență** (`bptp_prezente`) | Sosire → Plecare | orele plătite |
| **Pontaj pe fișă** (`bptp_pontaje`) | scanare la început/sfârșit de operație | calibrarea ofertării |

Amestecate, o zi de 8 ore ar intra în media unui reper și ar învăța modelul un
timp care nu s-a întâmplat. De aceea prezența **nu** e o fază în plus în
`FAZE`, ci propriul ei depozit.

Diferența dintre ele e informația utilă, coloana **Nealocat** din Registru:
omul e în hală de la 06:00, dar prima fișă pornește la 06:25. Sfertul ăla de
oră e reglaj, scule, curățenie — timp plătit care nu apare pe nicio lucrare.

O prezență deschisă peste noapte (a uitat Plecare) e marcată *DE VERIFICAT* și
**nu intră la ore**. Pragul e 16 ore, nu 11 ca la fișe, fiindcă aici intră și
schimbul prelungit.

Exportul de prezență e CSV cu `;` și virgulă la zecimale — se deschide direct
în Excel-ul românesc, fără import manual.

## Încărcarea dosarului de comandă

Tabul **Lucrări** → *Încarcă dosarul*. Se dă dosarul aşa cum a venit de la
client (sau o arhivă `.zip`) şi ies fişele, de confirmat înainte de creare.

**Reperele vin din numele fişierelor, nu din textul comenzii.** Desenele sunt
acolo, se numesc după numărul lor, şi nu depind de cum îşi formatează fiecare
client comanda. Din PDF se iau doar cantităţile — partea care se poate rata
fără să strice restul; ce nu se găseşte rămâne gol şi se completează de mână.

Regulile sunt în `src/dosar.js`, fără nimic de browser, ca să poată fi
încercate direct. Trei capcane rezolvate acolo:

- `148011-A.step`, `148011-A_grosime_15mm_1bucata.DXF` şi `105309-A[1].pdf`
  sunt acelaşi reper. Contopirea se face pe prefix urmat de `_`, `[` sau `-`,
  **nu** tăind la primul `_`: există repere care chiar se numesc
  `BAC_strung_V36A`.
- Documentul comenzii (`2602953-Dibalex.pdf`) arată ca un reper: cifre,
  liniuţă, litere. Se deosebeşte prin ce urmează după liniuţă — clientul e un
  cuvânt, revizia e una-două litere. Prima versiune a regulii arunca toate
  reperele.
- ISO 2768, Packing instructions, Paint vin în fiecare dosar şi nu sunt repere.

`.rar` nu se poate desface în browser (format proprietar) — mesajul spune
explicit să dezarhiveze sau să facă `.zip`, nu o eroare generică.

pdf.js e adus doar când chiar e de citit o comandă, şi e **scos din precache**:
2,7 MB pe fiecare telefon din hală, pentru ceva ce se face la birou, n-ar avea
niciun rost.

## QR direct pe desen

În cardul de confirmare, butonul **⤓ Desenele cu QR pe ele** întoarce un `.zip`
cu PDF-urile desenelor, fiecare purtând codul reperului în colţ. Originalele
nu se ating.

De ce pe desen şi nu pe o fişă separată: desenul oricum umblă cu piesa şi
oricum se uită omul pe el. Două hârtii înseamnă că una se poate rătăci — şi
exact aia cu codul s-ar rătăci, fiindcă e cea pe care n-o citeşte nimeni.

Codul se desenează ca **dreptunghiuri, nu ca imagine**: rămâne curat la orice
mărire şi pe orice imprimantă. Modulele vecine de pe acelaşi rând se unesc
într-unul singur — altfel un cod de 29 de module ar însemna până la 841 de
operaţii de desen pe pagină.

**Mărimea e proporţională cu foaia** (`laturaPentru`), între 24 şi 60 mm.
Desenele vin pe A2 sau A1 şi se tipăresc des reduse pe A4: un cod fix de
28 mm pe A2 ar ajunge la 14 mm după reducere, prea mic pentru o cameră de
telefon. Proporţional, rămâne pe la 18–25 mm după orice reducere uniformă.

Sub cod stă un fundal alb cu chenar subţire: desenele au linii peste tot, iar
un QR peste linii nu se citeşte.

Trei feluri de a le scoate, fiindcă „unde le dau print" şi „unde se salvează"
sunt întrebări diferite:

- **de tipărit** — toate desenele într-un singur document, deschis într-o filă
  nouă. Se apasă Print acolo. Fiecare pagină îşi păstrează mărimea ei, deci un
  A2 şi un A3 stau în acelaşi teanc fără să se deformeze.
- **în dosarul comenzii** — scrie direct lângă originale, pe calculator, ca
  `<reper>-QR.pdf`. Desenul clientului nu se atinge niciodată. Cere Chrome sau
  Edge pe calculator (`showDirectoryPicker`); butonul nici nu apare altundeva.
- **zip** — fişiere separate.

Verificat cap-coadă pe desenele reale ale comenzii 2602953: ştampilate din
aplicaţie, unite, randate la 200 dpi şi decodate înapoi — pagina 1 (A2) dă
`BPT|2602953|148011-A`, pagina 2 (A3) dă `BPT|2602953|148013-A`.

## Generatorul de fișe

Tabul **Lucrări**. Fișele vin pe două căi, amândouă ajung în aceeași listă:

1. **Din ofertare** — butonul *Încarcă lucrări*, cu `lucrari-*.json`.
2. **De mână** — client, comandă, reper/desen, bucăți, apoi se bifează
   operațiile. Se generează **o fișă cu QR pentru fiecare operație bifată**,
   fiindcă reperul trece prin posturi diferite şi fiecare trecere se ponteaza
   separat.

Lista e grupată **client → comandă**, iar tipărirea se face pe grup: o comandă
sau tot clientul. Așa nu mai scoți 60 de fișe ca să ajungi la 4.

Codul e `BPT|comandă|reper|operație`. Clientul nu intră în cod — e pe fișă ca
text şi în grupare. Codurile se pot repeta doar dacă doi clienți au aceeaşi
comandă **şi** acelaşi număr de desen; adăugarea peste un cod existent îl
actualizează, nu creează duplicat.

## Instalare pe telefon / tabletă (PWA)

Aplicaţia se instalează din browser, fără magazin de aplicaţii.

- **Android (Chrome)** — se deschide linkul, apoi butonul **⤓ Instalează** din
  antet. Dacă nu apare: meniul ⋮ → *Add to Home screen*.
- **iPhone (Safari)** — butonul nu poate apărea, iOS nu oferă evenimentul:
  Share → *Add to Home Screen*.

Instalată, porneşte pe tot ecranul, fără bară de adresă — operatorul nu mai
poate naviga aiurea din greşeală.

### Cum funcţionează offline

`public/sw.js` ţine în cache tot ce trebuie ca aplicaţia să pornească fără
reţea; pontajele stau oricum în `localStorage`, pe telefon.

Lista de fişiere precărcate **nu se scrie de mână**: numele din `assets/` au
hash şi se schimbă la fiecare build. O generează `scripts/sw-precache.mjs`,
rulat automat prin hook-ul `postbuild`. Tot el derivă numele cache-ului din
conţinut, deci fiecare deploy înseamnă cache nou, iar cel vechi se şterge —
niciun telefon nu rămâne blocat pe o versiune veche.

Navigarea merge întâi la reţea şi cade pe cache doar dacă nu e net. Aşa,
prima deschidere cu semnal aduce singură versiunea nouă.

## Legătura cu ofertarea

Două fișiere JSON, dus-întors. Fără server, fără cont comun.

| direcție | fișier | ce conține |
|---|---|---|
| ofertare → atelier | `lucrari-*.json` | lucrările de executat, devin fișele cu QR |
| atelier → ofertare | `timpi-*.json` | timpii măsuraţi, corectează coeficienţii |

În ofertare: tabul **Timpi reali**. În atelier: **Lucrări** şi **Export**.

## De ce fără dependenţe

Singurele pachete sunt React şi Vite. Encoderul QR (`src/qr.js`) e scris de
mână, verificat modul cu modul faţă de o implementaţie de referinţă pe 46 de
cazuri. Scanarea foloseşte `BarcodeDetector`, prezent în Chrome pe Android —
adică exact tableta din hală. Unde lipseşte, codul se poate tasta.
