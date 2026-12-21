// Service worker del Leggio web: il sito resta sull'iPad e si apre anche senza internet.
// (I dati del leggio stanno in IndexedDB; qui solo pagine, codice, suoni e caratteri.)
const CACHE = 'leggio-mxxhlgxi'
const ASSETS = ["./","alphatab/LICENSE","alphatab/LICENSE.header","alphatab/alphaTab.min.js","alphatab/font/Bravura-OFL.txt","alphatab/font/Bravura.woff","alphatab/font/Bravura.woff2","alphatab/soundfont/LICENSE","alphatab/soundfont/README.md","alphatab/soundfont/sonivox.sf2","app-icon.png","app-icon.svg","apple-touch-icon.png","assets/bg-QcnqLGlB.jpg","assets/fraunces-latin-ext-soft-italic-CFDsOWEG.woff2","assets/fraunces-latin-ext-soft-normal-DKHvU-YN.woff2","assets/fraunces-latin-soft-italic-CIOv5diB.woff2","assets/fraunces-latin-soft-normal-C-lS_vzd.woff2","assets/fraunces-vietnamese-soft-italic-CyEZfaGz.woff2","assets/fraunces-vietnamese-soft-normal-DSA2Kggd.woff2","assets/home-CyAErIZU.jpg","assets/leggio-Cej9lVai.css","assets/leggio-RDDKxjEE.js","assets/library-J9fl_8S_.jpg","assets/nunito-cyrillic-ext-wght-normal-D4X5GqEv.woff2","assets/nunito-cyrillic-wght-normal-CY6AOgYE.woff2","assets/nunito-latin-ext-wght-normal-CXYtwYOx.woff2","assets/nunito-latin-wght-normal-BzFMHfZw.woff2","assets/nunito-vietnamese-wght-normal-U01xdrZh.woff2","assets/pdf.worker.min-B5Yc7dP4.mjs","assets/vinyl-CKC_hTSL.jpg","chords/LICENSE-chords-db.txt","chords/guitar.json","chords/ukulele.json","favicon.svg","gear/bass.webp","gear/es335.webp","gear/keyboard.webp","gear/mandolin.webp","gear/mixer.webp","gear/mpc.webp","gear/steeldrum.webp","gear/ukulele.webp","icon-192.png","icon-512.png","index.html","manifest.webmanifest","sfx/click-soft-tap.wav","sfx/confirm-unlock.wav","sfx/delete-soft-swipe.wav","sfx/drawer-close.wav","sfx/drawer-open.wav","sfx/error-soft-thud.wav","sfx/hover-soft.wav","sfx/modal-close-fall.wav","sfx/modal-open-rise.wav","sfx/nav-back.wav","sfx/nav-forward.wav","sfx/pop-bubble.wav","sfx/select-item.wav","sfx/success-subtle-ping.wav","sfx/success-warm-chime.wav","sfx/tab-switch.wav","sfx/toggle-switch-off.wav","sfx/toggle-switch-on.wav","sfx/transition-smooth-whoosh.wav","sfx/whoosh-short.wav"]

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('leggio-') && k !== CACHE && k !== 'leggio-covers' && k !== 'leggio-auth').map((k) => caches.delete(k))))
    .then(() => self.clients.claim()))
})

// copertine dei vinili: stanno nello spazio file privato di Supabase, si scaricano con il login della pagina
let auth = null
const AUTH_KEY = new Request('./__auth__')
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'auth') {
    auth = e.data.auth
    caches.open('leggio-auth').then((c) => auth ? c.put(AUTH_KEY, new Response(JSON.stringify(auth))) : c.delete(AUTH_KEY))
  }
})
async function getAuth() {
  if (auth) return auth
  const r = await (await caches.open('leggio-auth')).match(AUTH_KEY)
  auth = r ? await r.json() : null
  return auth
}
async function cover(req, name) {
  const cache = await caches.open('leggio-covers')
  const hit = await cache.match(req, { ignoreSearch: true })
  const a = await getAuth()
  if (a) {
    try {
      const r = await fetch(`${a.url}/storage/v1/object/authenticated/leggio/${name}`, { headers: { apikey: a.key, Authorization: `Bearer ${a.token}` } })
      if (r.ok) { await cache.put(req, r.clone()); return r }
    } catch { /* offline */ }
  }
  return hit || new Response('', { status: 404 })
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return  // Supabase e il resto: sempre dalla rete
  // copertine dei vinili e foto degli strumenti: dallo spazio file privato
  const cm = url.pathname.match(/\/covers\/([^/]+)$/)
  const gm = url.pathname.match(/\/media\/gear\/(.+)$/)
  const cv = cm ? [null, `covers/${cm[1]}`] : gm ? [null, `gear/${gm[1]}`] : null
  if (cv) {
    // prima quella salvata (subito, anche offline), poi si aggiorna in sottofondo
    e.respondWith(caches.open('leggio-covers').then((c) => c.match(req, { ignoreSearch: true })).then((hit) => {
      const fresh = cover(req, cv[1])
      if (hit) { e.waitUntil(fresh); return hit }
      return fresh
    }))
    return
  }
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
