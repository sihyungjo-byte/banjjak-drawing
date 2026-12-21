const C='banjjak-map-v2';const F=['./','index.html','app.js','manifest.webmanifest','icon-192.png','icon-512.png','vendor/d3-array.min.js','vendor/d3-geo.min.js','vendor/topojson-client.min.js','vendor/maplibre-gl.js','vendor/maplibre-gl.css','data/ko-names.json','data/world-50m.json','data/world-110m.json','data/kr-prov.json','data/seoul-gu.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('banjjak-map')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// 앱 파일만: 새 버전 먼저 확인, 인터넷이 없을 때만 저장본. 지도 타일·장소 찾기(다른 주소)는 건드리지 않음
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
