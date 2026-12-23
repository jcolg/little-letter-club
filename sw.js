// Static shell only. Never cache Firebase requests, photos, letters or credentials.
const CACHE = 'letter-club-shell-v10';
const SHELL = ['./','./index.html','./styles.css','./app.js','./backend.js','./firebase-config.js','./manifest.webmanifest','./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png','./assets/icon-maskable.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('letter-club-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if(e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const allowed = SHELL.some(p => new URL(p,self.registration.scope).href === url.href);
  if(e.request.mode === 'navigate'){
    e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));
  } else if(allowed){
    // Network first so configuration and code updates are available immediately.
    e.respondWith(fetch(e.request).then(response=>{
      if(response.ok){const copy=response.clone(); caches.open(CACHE).then(c=>c.put(e.request,copy));}
      return response;
    }).catch(()=>caches.match(e.request)));
  }
});
