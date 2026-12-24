/* 두뇌 팡팡 놀이터 — Service Worker (100% 오프라인 PWA)
   install 단계에서 HTML·CSS·JS·폰트·포켓몬 100종 스프라이트·아이콘을 전부 pre-cache */
var CACHE = 'bp-cache-v8';
var PRECACHE = [
  './',
  'index.html',
  'css/style.css',
  'manifest.webmanifest',
  'favicon.ico',
  'fonts/BithumbGothicOriginal.woff2',
  'fonts/Jua-Regular.ttf',
  'fonts/TmoneyRoundWindExtraBold.woff',
  'fonts/TmoneyRoundWindRegular.woff',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'js/poke-sprites.js',
  'js/chess-engine.js',
  'js/rush-levels.js',
  'js/core.js',
  'js/game-maze.js',
  'js/game-sudoku.js',
  'js/game-memory.js',
  'js/game-spot.js',
  'js/game-train.js',
  'js/pair-levels.js',
  'js/game-pair.js',
  'js/game-odd.js',
  'js/game-pattern.js',
  'js/game-tictactoe.js',
  'js/game-omok.js',
  'js/game-chess.js',
  'js/game-rushhour.js',
  'js/game-nonogram.js',
  'js/game-othello.js',
  'js/game-onestroke.js',
  'js/game-wordsearch.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(PRECACHE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () {
      return self.clients.claim();
    }).then(function () {
      return self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
    }).then(function (clients) {
      clients.forEach(function (c) { c.postMessage({ type: 'BP_PRECACHE_DONE', cache: CACHE, count: PRECACHE.length }); });
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('index.html', { ignoreSearch: true }).then(function (r) {
        return r || caches.match('./', { ignoreSearch: true }).then(function (r2) { return r2 || fetch(req); });
      }).catch(function () { return caches.match('index.html'); })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('index.html');
      });
    })
  );
});
