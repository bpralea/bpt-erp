/* Service worker pentru Pontaj atelier.
 *
 * Scopul: în hală wi-fi-ul pică. Aplicația trebuie să pornească și offline,
 * iar pontajele rămân oricum în localStorage pe telefon.
 *
 * Strategie:
 *  - navigare (deschiderea aplicației): întâi rețea, dacă nu merge -> din cache.
 *    Așa, când urc o versiune nouă, telefonul o ia singur la prima deschidere cu net.
 *  - restul fișierelor (JS/CSS cu hash în nume, iconițe): întâi cache, apoi rețea.
 *    Numele au hash, deci fișierul vechi nu se poate schimba — e sigur de ținut în cache.
 *
 * ATENȚIE la modificări: nu cachea niciodată răspunsuri care nu sunt 200/basic,
 * altfel rămâi cu o eroare salvată permanent pe telefoanele din atelier.
 */
// Cele două linii de mai jos sunt rescrise automat după build, de scripts/sw-precache.mjs.
// Nu le completa de mână: numele fișierelor din /assets au hash și se schimbă la fiecare build.
// Versiunea cache-ului se schimbă odată cu fișierele, deci la fiecare urcare telefoanele
// primesc versiunea nouă și o șterg pe cea veche.
const CACHE = "pontaj-dev";
const SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .catch(() => {})            // o iconiță lipsă nu trebuie să pice instalarea
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

function cacheable(res) {
  return res && res.status === 200 && res.type === "basic";
}

// ATENȚIE, aici s-a rupt offline-ul o dată: serverul trimite `Vary: Origin`, iar
// bundle-ul e cerut cu `crossorigin`. Implicit, cache-ul compară antetele din Vary
// și refuză potrivirea — fișierul e în cache, dar nu e găsit niciodată, și aplicația
// rămâne cu ecran alb offline. Tot ce ținem aici e static și de pe același domeniu,
// deci nu variază cu adevărat după niciun antet: ignoreVary e corect, nu un truc.
const gaseste = (req) => caches.match(req, { ignoreVary: true });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (cacheable(res)) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("/", copy));
          }
          return res;
        })
        .catch(() => gaseste("/").then((hit) => hit || Response.error()))
    );
    return;
  }

  e.respondWith(
    gaseste(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (cacheable(res)) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
