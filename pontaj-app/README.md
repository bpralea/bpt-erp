# bpt-pontaj — pontaj atelier și fișe de lucru

Aplicație **separată** de cea de ofertare. Rulează pe tableta din atelier și
funcționează și fără internet după prima încărcare. Stă în acest repo doar ca
folder; se construiește și se deployează independent.

## Deploy pe Vercel

Proiect nou, din același repo, cu **Root Directory = `pontaj-app`**.
Framework: Vite. Restul se detectează singur.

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
