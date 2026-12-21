// Service worker del Leggio web: il sito resta sull'iPad e si apre anche senza internet.
// (I dati del leggio stanno in IndexedDB; qui solo pagine, codice, suoni e caratteri.)
const CACHE = 'leggio-mxxf387t'
const ASSETS = ["./","alphatab/LICENSE","alphatab/LICENSE.header","alphatab/alphaTab.min.js","alphatab/font/Bravura-OFL.txt","alphatab/font/Bravura.woff","alphatab/font/Bravura.woff2","alphatab/soundfont/LICENSE","alphatab/soundfont/README.md","alphatab/soundfont/sonivox.sf2","app-icon.png","app-icon.svg","apple-touch-icon.png","assets/bg-QcnqLGlB.jpg","assets/fraunces-latin-ext-soft-italic-CFDsOWEG.woff2","assets/fraunces-latin-ext-soft-normal-DKHvU-YN.woff2","assets/fraunces-latin-soft-italic-CIOv5diB.woff2","assets/fraunces-latin-soft-normal-C-lS_vzd.woff2","assets/fraunces-vietnamese-soft-italic-CyEZfaGz.woff2","assets/fraunces-vietnamese-soft-normal-DSA2Kggd.woff2","assets/leggio-BX5hRY6y.css","assets/leggio-C3vNYwkv.js","assets/nunito-cyrillic-ext-wght-normal-D4X5GqEv.woff2","assets/nunito-cyrillic-wght-normal-CY6AOgYE.woff2","assets/nunito-latin-ext-wght-normal-CXYtwYOx.woff2","assets/nunito-latin-wght-normal-BzFMHfZw.woff2","assets/nunito-vietnamese-wght-normal-U01xdrZh.woff2","assets/pdf.worker.min-B5Yc7dP4.mjs","chords/LICENSE-chords-db.txt","chords/guitar.json","chords/ukulele.json","favicon.svg","icon-192.png","icon-512.png","index.html","manifest.webmanifest","sfx/click-soft-tap.wav","sfx/confirm-unlock.wav","sfx/delete-soft-swipe.wav","sfx/drawer-close.wav","sfx/drawer-open.wav","sfx/error-soft-thud.wav","sfx/hover-soft.wav","sfx/modal-close-fall.wav","sfx/modal-open-rise.wav","sfx/nav-back.wav","sfx/nav-forward.wav","sfx/pop-bubble.wav","sfx/select-item.wav","sfx/success-subtle-ping.wav","sfx/success-warm-chime.wav","sfx/tab-switch.wav","sfx/toggle-switch-off.wav","sfx/toggle-switch-on.wav","sfx/transition-smooth-whoosh.wav","sfx/whoosh-short.wav"]

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('leggio-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return  // Supabase e il resto: sempre dalla rete
  if (url.pathname.endsWith('/config.json')) {  // il collegamento a Supabase: sempre il più recente
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)) }
      return r
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || new Response('{}', { status: 404 }))))
    return
  }
  if (req.mode === 'navigate') {
    // la pagina: prima la rete (così arrivano gli aggiornamenti), senza rete quella salvata
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put('./', c)) }
      return r
    }).catch(() => caches.match('./').then((r) => r || caches.match('index.html'))))
    return
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)) }
    return r
  })))
})
