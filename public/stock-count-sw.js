// Lets the stock-counting page (/stock-count.html) open without internet. It keeps only that page,
// the Firebase files and the barcode reader. The counts themselves are kept by the page (IndexedDB).
const CACHE = 'stock-count-v1';
const FILES = ['/stock-count.html', '/stock-count.webmanifest', '/logo.png'];
const LIBS = /^https:\/\/(www\.gstatic\.com\/firebasejs\/|cdn\.jsdelivr\.net\/npm\/@zxing\/)/;
const keep = (key, res) => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); return res; };

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('stock-count-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (LIBS.test(r.url)) { // fixed versions: the kept copy never goes out of date
    e.respondWith(caches.match(r.url).then(hit => hit || fetch(r).then(res => (res.ok || res.type === 'opaque') ? keep(r.url, res) : res)));
  } else if (u.origin === self.location.origin && FILES.includes(u.pathname)) { // the newest page when there is internet
    e.respondWith(fetch(r).then(res => res.ok ? keep(u.pathname, res) : res).catch(() => caches.match(u.pathname)));
  }
});
