const C='banjjak-v14';const F=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','art.js','photo.js','live.js','profile.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^banjjak-v\d/.test(x)&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// 항상 서버에 새 버전이 있는지 먼저 확인(브라우저 임시저장 무시), 인터넷이 없을 때만 저장본 사용
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
