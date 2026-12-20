// 오프라인에서도 열리게 하는 서비스워커. 인터넷이 되면 항상 최신 파일을 먼저 받아요(network-first).
const VERSION = "1.0.0";
const CACHE = "eng30-" + VERSION;
const CORE = ["./","index.html","css/app.css","js/config.js","js/store.js","js/sync.js","js/app.js","js/ui.js","data/words.json","manifest.webmanifest","version.json","icons/icon-192.png","icons/icon-512.png"];
self.addEventListener("install", e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).catch(()=>{}).then(()=>self.skipWaiting())); });
self.addEventListener("activate", e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener("fetch", e=>{
  const r = e.request; const u = new URL(r.url);
  if(r.method!=="GET" || u.origin!==location.origin) return;     // 소리 파일 등 외부 주소는 건드리지 않아요
  e.respondWith(
    fetch(r, {cache:"no-cache"}).then(res=>{ if(res.ok){ const c=res.clone(); caches.open(CACHE).then(x=>x.put(r,c)); } return res; })
      .catch(()=> caches.match(r).then(m=> m || (r.mode==="navigate" ? caches.match("index.html") : Response.error())))
  );
});
