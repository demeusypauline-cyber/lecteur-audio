// V change à chaque version, ici et dans index.html (?v=) : une page ne peut plus charger le programme d'une autre version.
const V='167',C='lecteur-v'+V,F=['./','index.html','pause.html','app.js?v='+V,'jeu.js?v='+V,'dj.js?v='+V,'style.css?v='+V,'figtree.woff2','jsmediatags.min.js','manifest.json','manifest-tablette.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('lecteur-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith((async()=>{
  const c=await caches.open(C),page=e.request.mode==='navigate'&&!u.pathname.endsWith('/pause.html'),key=page?'./':e.request,net=()=>fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(key,r.clone());return r});
  // Programme d'une version, police, icônes : ils ne changent jamais, la copie de l'appareil suffit et l'ouverture est immédiate.
  if(u.searchParams.has('v')||/\.(woff2|png)$|jsmediatags|pause\.html$/.test(u.pathname))return await c.match(key)||net();
  // La page : réseau d'abord pour recevoir les mises à jour, mais la copie prend le relais s'il ne répond pas en 3 secondes.
  const copy=await c.match(key);if(!copy)return net();
  return Promise.race([net().catch(()=>copy),new Promise(ok=>setTimeout(ok,3000,copy))]);
 })());
});
