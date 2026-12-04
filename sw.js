// 点の記くん：オフラインでも起動できるようにするための仕組み
const APP = 'tennoki-app-v11', DATA = 'tennoki-data', TILE = 'tennoki-tiles';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'];
self.addEventListener('install', e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tennoki-app') && k !== APP).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // アプリ本体・更新確認(index.json)：まず通信、だめなら保存分
  if (u.origin === location.origin && (u.pathname.endsWith('/') || u.pathname.endsWith('.html') || u.pathname.endsWith('index.json'))) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(u.pathname.endsWith('index.json') ? DATA : APP).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: u.pathname.endsWith('index.json') })));
    return;
  }
  // 収録データ(pNN.tsv?v=日付)：保存分があればそれを使う（日付が変われば取り直す）
  if (u.origin === location.origin && u.pathname.endsWith('.tsv')) {
    e.respondWith(caches.open(DATA).then(async c => {
      const hit = await c.match(e.request); if (hit) return hit;
      const r = await fetch(e.request); if (r.ok) { const ks = await c.keys(); for (const k of ks) if (new URL(k.url).pathname === u.pathname) c.delete(k); c.put(e.request, r.clone()); } return r;
    }));
    return;
  }
  // 地図タイル・地理院の基準点：通信を優先し、見た所は保存（電波の弱い現場用）
  if (/cyberjapandata\.gsi\.go\.jp|tile\.openstreetmap\.org/.test(u.host)) {
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(TILE).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then(h => h || fetch(e.request)));
});
