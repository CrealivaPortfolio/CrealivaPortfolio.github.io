/* Service worker Catatan Harian
   - Halaman utama: ambil dari internet dulu (jadi pembaruan selalu masuk), kalau offline pakai salinan tersimpan.
   - Ikon, logo, dan font: dipakai dari simpanan lalu diperbarui di belakang layar.
   - Data (Apps Script) dan foto Google Drive TIDAK pernah disimpan di sini. */
const CACHE = 'catatan-v1';
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const h = url.hostname;

  // Jangan sentuh data & foto Google
  if (h.endsWith('script.google.com') || h.endsWith('googleusercontent.com') || h.endsWith('drive.google.com')) return;

  // Halaman utama: internet dulu, cadangan dari simpanan
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(self.registration.scope, copy));
          return res;
        })
        .catch(() => caches.match(self.registration.scope).then(r => r || caches.match('./')))
    );
    return;
  }

  // Font Google: simpan setelah pertama kali dipakai
  if (h === 'fonts.googleapis.com' || h === 'fonts.gstatic.com') {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  // Berkas satu situs (ikon, logo, manifest): pakai simpanan, perbarui di belakang layar
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
