// All in One Calculator offline cache. Written by the build: the version changes whenever a file does.
const CACHE='glowcalc-ff7495a205';
const FILES=["./","./smart-add/","./standard-calculator/","./scientific-calculator/","./graphing-calculator/","./programmer-calculator/","./8085-8086-z80-flag-calculator/","./date-calculator/","./currency-converter/","./volume-converter/","./length-converter/","./weight-converter/","./temperature-converter/","./energy-converter/","./area-converter/","./speed-converter/","./time-converter/","./power-converter/","./data-converter/","./pressure-converter/","./angle-converter/","./assets/app.css?v=7ff49ef6e5","./assets/engine.js?v=fa67d07112","./assets/app.js?v=f80d7d0661","./tab-icon.svg","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
// only our own old caches: other projects on the same github.io address share this storage
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('glowcalc-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url),page=e.request.mode==='navigate';
  if(e.request.method!=='GET')return;
  if(u.origin===location.origin){
    // answer from the cache and refresh it in the background; a page never seen before opens the home page when offline
    e.respondWith(caches.open(CACHE).then(async c=>{
      const hit=await c.match(e.request,{ignoreSearch:page});
      const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>hit||(page?Response.redirect(registration.scope):Response.error()));
      return hit||net}));
  }else if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}));
  }
});
