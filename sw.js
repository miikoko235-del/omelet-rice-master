(function(){
'use strict';

var CACHE = 'orm-v3';
var OFFLINE_PAGE = '/index.html';

var PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png'
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return c.addAll(PRECACHE);
    }).then(function(){
      return self.skipWaiting();
    }).catch(function(err){
      console.warn('[SW] precache failed:', err);
    })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(
        keys.filter(function(k){ return k !== CACHE; })
            .map(function(k){ return caches.delete(k); })
      );
    }).then(function(){
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;

  if(req.method !== 'GET') return;

  var url = req.url;

  if(url.indexOf('chrome-extension') !== -1) return;
  if(url.indexOf('analytics') !== -1) return;

  var isSameOrigin = url.indexOf(self.location.origin) === 0;

  if(!isSameOrigin){
    e.respondWith(
      fetch(req).catch(function(){
        return new Response('', {status: 408});
      })
    );
    return;
  }

  var isNavigation = req.mode === 'navigate';
  var isAsset = /\.(png|jpg|jpeg|webp|svg|ico|woff2|woff|css|js)(\?.*)?$/.test(url);

  if(isAsset){
    e.respondWith(
      caches.match(req).then(function(cached){
        if(cached) return cached;
        return fetch(req).then(function(res){
          if(!res || res.status !== 200) return res;
          var clone = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, clone); });
          return res;
        }).catch(function(){
          return new Response('', {status: 404});
        });
      })
    );
    return;
  }

  if(isNavigation){
    e.respondWith(
      fetch(req).then(function(res){
        if(!res || res.status !== 200) return res;
        var clone = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, clone); });
        return res;
      }).catch(function(){
        return caches.match(OFFLINE_PAGE).then(function(cached){
          return cached || new Response('<h1>オフラインです</h1>', {
            headers: {'Content-Type': 'text/html; charset=utf-8'}
          });
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function(cached){
      var fetchPromise = fetch(req).then(function(res){
        if(res && res.status === 200){
          var clone = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, clone); });
        }
        return res;
      });
      return cached || fetchPromise;
    })
  );
});

self.addEventListener('message', function(e){
  if(e.data === 'SKIP_WAITING') self.skipWaiting();
});

})();
