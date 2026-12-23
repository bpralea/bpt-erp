# bpt-pontaj — pontaj atelier și fișe de lucru

Aplicație **separată** de cea de ofertare. Rulează pe tableta din atelier și
funcționează și fără internet după prima încărcare. Stă în acest repo doar ca
folder; se construiește și se deployează independent.

## Deploy pe Vercel

Proiect nou, din același repo, cu **Root Directory = `pontaj-app`**.
Framework: Vite. Restul se detectează singur.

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
