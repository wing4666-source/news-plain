/* ============================================================
   やさしいニュース — Service Worker
   ・アプリ本体（HTML/CSS/JS/アイコン）をキャッシュしてオフラインでも動く
   ・通信できるときは常に新しいものを取りに行き、成功したらキャッシュを更新
   ・データを更新したら CACHE_NAME の版数と index.html の ?v= を上げる
   ============================================================ */
const CACHE_NAME = 'yasashii-news-v20261230-3';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './news_data.js',
  './basics_data.js',
  './weekly_data.js',
  './diagrams.js',
  './furigana_dict.js',
  './app.js',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // ?v= などのクエリを除いた URL をキャッシュのキーにする
  const cleanUrl = new URL(url.href);
  cleanUrl.search = '';
  const cacheKey = cleanUrl.href;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(cacheKey).then((hit) => {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('オフラインのため取得できません', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        })
      )
  );
});
