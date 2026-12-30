const CACHE="rotator-planner-v0.1.1";
const LIB="https://cdn.jsdelivr.net/npm/satellite.js@6.0.2/dist/satellite.min.js";
const FILES=["./","./index.html","./style.css","./orbit.js","./app.js","./manifest.webmanifest","./icon.svg",LIB];
self.addEventListener("install",e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(FILES);self.skipWaiting()})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("rotator-planner-")&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url),scope=new URL(self.registration.scope);
 if(e.request.method!=="GET"||(!(u.origin===scope.origin&&u.pathname.startsWith(scope.pathname))&&u.href!==LIB))return;
 // Never intercept live orbital-data requests or requests outside this app.
 if(e.request.mode==="navigate"){e.respondWith(fetch(e.request).catch(()=>caches.match("./index.html")));return}
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});