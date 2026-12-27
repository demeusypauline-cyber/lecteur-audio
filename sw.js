// Réseau d'abord (pour recevoir les mises à jour), copie locale hors connexion.
// V change à chaque version, ici et dans index.html (?v=) : une page ne peut plus charger le programme d'une autre version.
const V='103',C='lecteur-v'+V,F=['./','index.html','app.js?v='+V,'style.css?v='+V,'figtree.woff2','jsmediatags.min.js','manifest.json','manifest-tablette.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('lecteur-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request)))});
