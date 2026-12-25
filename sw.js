/* 手势圣诞树 Service Worker v57
   策略：页面（导航/index）网络优先，更新不卡旧版；
   assets/ 下图片、库、模型文件缓存优先，第二次打开秒开；
   模型缓存与页面预下载共用 christmas-model-v57（镜像竞速写入的
   文件以本地路径为键，这里拦截本地路径请求直接命中）。 */
var CACHE = 'christmas-assets-v57';
var MODEL_CACHE = 'christmas-model-v57';

self.addEventListener('install', function (e) {
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE && k !== MODEL_CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== location.origin) return; /* 镜像等跨源请求不拦截 */

  var isNav = req.mode === 'navigate' || /\/$/.test(url.pathname) || /index\.html$/.test(url.pathname);
  if (isNav) {
    e.respondWith(
      fetch(req).then(function (resp) {
        var copy = resp.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return resp;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || caches.match('index.html'); });
      })
    );
    return;
  }

  if (url.pathname.indexOf('/assets/') !== -1) {
    var isModel = url.pathname.indexOf('/assets/lib/mediapipe/') !== -1;
    e.respondWith(
      caches.open(isModel ? MODEL_CACHE : CACHE).then(function (cache) {
        return cache.match(req, { ignoreSearch: true }).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (resp) {
            if (resp && resp.ok) cache.put(req, resp.clone());
            return resp;
          });
        });
      })
    );
  }
});
