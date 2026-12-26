// Une seule bibliothèque : fichiers du téléphone et titres YouTube, avec la même file de lecture.
const $=i=>document.getElementById(i),a=$('a');
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const json=(k,d)=>{try{return JSON.parse(get(k))||d}catch(e){return d}};
const fmt=s=>{s=Math.floor(s||0);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+x:m+':'+x};
// Message en bas de l'écran ; il s'efface seul, sauf pendant une opération en cours (« … »).
let toastEnd;
const say=t=>{const e=$('toast');clearTimeout(toastEnd);e.textContent=t;e.hidden=!t;if(t&&!t.endsWith('…'))toastEnd=setTimeout(()=>{e.hidden=true},5000)};
const icon=(e,n)=>e.querySelector('use').setAttribute('href','#i-'+n);

// Une panne imprévue s'affiche au lieu de rester muette.
addEventListener('error',e=>{if(e.message)say('Erreur : '+e.message)});
addEventListener('unhandledrejection',e=>say('Erreur : '+(e.reason?.message||'inconnue')));

// Écrans superposés : le bouton Retour d'Android ferme celui du dessus.
const layers=[];let closed=null;
const covered=()=>layers.some(l=>l!=='np');
function show(id){if(layers.includes(id))return;if(id!=='np')hold();layers.push(id);$(id).hidden=false;history.pushState(layers.length,'');document.body.classList.add('lock');ui()}
const back=()=>new Promise(ok=>{closed=ok;history.back()});
addEventListener('popstate',()=>{
 const id=layers.pop();if(id)$(id).hidden=true;
 document.body.classList.toggle('lock',layers.length>0);ui();release();
 const ok=closed;closed=null;ok?.();
});

let files=[],yt=json('yt-tracks',[]);
let queue=[],cur=null,db=null,seen=[],sortBy=get('sort')||'recent';
const cmp=(x,y)=>x.localeCompare(y,'fr',{sensitivity:'base'});
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// « Récents » : les derniers fichiers ajoutés, puis les J’aime du plus récent au plus ancien.
function all(){
 const l=files.slice().reverse().concat(yt),by=sortBy;
 if(by==='title')l.sort((x,y)=>cmp(parts(x).title,parts(y).title));
 if(by==='artist')l.sort((x,y)=>cmp(parts(x).artist,parts(y).artist)||cmp(parts(x).title,parts(y).title));
 return l;
}
const found=()=>{const q=plain($('q').value.trim());return q?all().filter(t=>plain(parts(t).title+' '+parts(t).artist).includes(q)):all()};
let upnext=[];

function art(t,el=document.createElement('span')){
 el.className='art';el.textContent=''; // sans photo, il reste le carré noir dégradé
 if(t.thumb){const i=new Image();i.loading='lazy';i.src=t.id?'https://i.ytimg.com/vi/'+t.id+'/mqdefault.jpg':t.thumb;i.alt='';i.onerror=()=>i.remove();el.append(i)}
 return el;
}
// Deuxième ligne « Auteur • Durée ». Pour un fichier « Auteur - Titre », le nom est découpé.
const parts=t=>{const m=!t.id&&t.name.match(/^(.+?) - (.+)$/);return m?{title:m[2],artist:m[1]}:{title:t.name,artist:t.artist||''}};
const sub=t=>[parts(t).artist,t.dur?fmt(t.dur):''].filter(Boolean).join(' • ');
function label(t){
 const box=document.createElement('span'),n=document.createElement('span'),s=document.createElement('span');
 box.className='lbl';n.className='n';s.className='s';n.textContent=parts(t).title;s.textContent=sub(t);box.append(n,s);return box;
}
// Durée des fichiers du téléphone, lue un fichier après l'autre.
let measuring=false;
async function measure(){
 if(measuring)return;measuring=true;let t,done=0;
 while((t=files.find(t=>t.dur===undefined))){
  const u=URL.createObjectURL(t.file),m=new Audio();m.preload='metadata';
  t.dur=await new Promise(ok=>{m.onloadedmetadata=()=>ok(isFinite(m.duration)?m.duration:0);m.onerror=()=>ok(0);setTimeout(ok,5000,0);m.src=u});
  URL.revokeObjectURL(u);done++;
  if(db&&files.includes(t))try{store('readwrite').put(t)}catch(e){}
 }
 measuring=false;if(done)draw();
}
function draw(){
 const rows=found(),q=$('q').value.trim(),e=$('empty');
 e.hidden=rows.length>0;
 e.querySelector('.big').textContent=q?'Aucun résultat pour « '+q+' »':'Ajoute tes premiers titres';
 e.querySelector('p+p').textContent=q?'Vérifie l’orthographe, ou essaie un autre titre ou artiste.':'Choisis des fichiers, ou récupère tes J’aime dans les paramètres.';
 e.querySelector('.pill').hidden=!!q;
 $('old').hidden=!yt.some(t=>!t.link&&!t.dur&&!t.artist);
 $('count').textContent=rows.length.toLocaleString('fr')+' titre'+(rows.length>1?'s':'');
 $('list').replaceChildren(...rows.map(t=>{
  const li=document.createElement('li'),b=document.createElement('button');li.dataset.key=t.key;
  b.className='t';b.append(art(t),label(t));b.onclick=()=>{if(t.id&&$('ytm').checked)return openMusic(t);queue=rows;seen=[];load(t,true)};li.append(b);
  if(t.id){const p=document.createElement('button');p.className='x sh';p.innerHTML='<svg aria-hidden="true"><use href="#i-share"/></svg>';p.setAttribute('aria-label','Partager '+t.name);p.onclick=()=>share(t);li.append(p)}
  const m=document.createElement('button');m.className='x';m.innerHTML='<svg aria-hidden="true"><use href="#i-dots"/></svg>';m.setAttribute('aria-label','Options de '+t.name);m.onclick=()=>sheet(t);li.append(m);
  return li}));
 mark();
}
// Met en rose le titre en cours sans refaire toute la liste.
function mark(){
 const old=$('list').querySelector('.on');if(old){old.classList.remove('on');old.querySelector('.eq')?.remove()}
 const li=cur&&[...$('list').children].find(l=>l.dataset.key===cur.key);if(!li)return;
 li.classList.add('on');li.querySelector('.n').insertAdjacentHTML('afterbegin','<svg class="eq" aria-hidden="true"><use href="#i-eq"/></svg>');
}

// ---------- lecteur YouTube officiel (la vidéo reste toujours visible) ----------
let player=null,ready=null,token=null;
{const k=json('yt-token',null);if(k&&k.end>Date.now())token=k.t}
const script=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();ko()};document.head.append(s)});
function getPlayer(){
 return ready||(ready=new Promise((ok,ko)=>{
  window.onYouTubeIframeAPIReady=()=>{player=new YT.Player('yt',{width:'100%',height:'100%',playerVars:{playsinline:1,rel:0,controls:0,iv_load_policy:3},
   events:{onReady:()=>ok(player),
    onStateChange:e=>{if(!cur?.id)return;if(e.data===1){player.unloadModule?.('captions');a.pause();player.setPlaybackRate?.(+$('rate').value)}if(e.data===0)ended();ui()},
    onError:e=>say([101,150].includes(e.data)?'Ce titre refuse la lecture hors de YouTube.':e.data===100?'Ce titre n’existe plus sur YouTube.':'YouTube ne peut pas lire ce titre (erreur '+e.data+').')}})};
  script('https://www.youtube.com/iframe_api').catch(()=>{ready=null;say('Pas de connexion internet : seuls tes fichiers peuvent être lus.');ko()});
 }));
}
const ytOk=()=>cur?.id&&player?.getPlayerState&&player.getVideoData?.().video_id===cur.id;
const playing=()=>cur?.id?ytOk()&&player.getPlayerState()===1:!a.paused;
const time=()=>cur?.id?(ytOk()?player.getCurrentTime():0):a.currentTime;
const length=()=>cur?.id?(ytOk()?player.getDuration():0):(isFinite(a.duration)?a.duration:0);
const seek=s=>{if(!cur)return;const v=Math.max(0,Math.min(length(),s));if(cur.id){if(ytOk())player.seekTo(v,true)}else if(length())a.currentTime=v};

// ---------- lecture commune ----------
let url=null,resume=false;
function savePos(){if(cur?.file&&a.currentTime>0)set('pos:'+cur.key,a.ended?0:a.currentTime)}
async function load(t,go){
 savePos();cur=t;held=false;say('');set('last',t.key);
 a.pause();if(player?.pauseVideo)player.pauseVideo();
 $('now').textContent=$('mt').textContent=parts(t).title;$('by').textContent=$('ms').textContent=parts(t).artist;art(t,$('mart'));
 if('mediaSession'in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:t.name});
 showLike(false);
 if(t.id){
  a.removeAttribute('src');a.load();ui();mark();
  try{const p=await getPlayer();if(cur!==t)return;go?p.loadVideoById(t.id):p.cueVideoById(t.id);rating()}catch(e){}
 }else{
  if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(t.file);a.src=url;a.playbackRate=+$('rate').value;
  if(go)a.play().catch(()=>say('Appuie sur Lecture.'));
  ui();mark();
 }
}
function toggle(){
 if(!cur){const r=found();if(!r.length)return say('Ajoute d’abord un titre.');queue=r;return load(r[0],true)}
 if(cur.id){if(!ytOk())return load(cur,true);playing()?player.pauseVideo():player.playVideo()}
 else a.paused?a.play().catch(()=>say('Ce fichier ne peut pas être lu.')):a.pause();
}
const on=id=>$(id).getAttribute('aria-pressed')==='true';
function step(d){
 const n=queue.length;if(!cur)return;
 if(d>0&&upnext.length)return load(upnext.shift(),true);
 if(!n)return;
 const i=queue.findIndex(t=>t.key===cur.key);
 if(on('shuf')&&d>0){
  seen.push(cur.key);
  let left=queue.filter(t=>t.key!==cur.key&&!seen.includes(t.key));
  if(!left.length){if(!on('rep'))return;seen=[];left=queue.filter(t=>t.key!==cur.key)}
  return load(left.length?left[Math.floor(Math.random()*left.length)]:cur,true);
 }
 let k=i+d;if(on('rep'))k=(k+n)%n;
 if(queue[k])load(queue[k],true);
}
function ended(){if(cur?.file)set('pos:'+cur.key,0);step(1)}

// ---------- affichage ----------
function place(){
 const v=$('video'),yt=!!cur?.id,open=!$('np').hidden,seen=yt&&!covered();
 v.classList.toggle('show',seen);$('mini').classList.toggle('vid',yt);document.body.classList.toggle('vid',yt);
 $('slot').hidden=!yt;document.querySelector('.cover').classList.toggle('gone',yt);
 if(!seen)return;
 const r=$(open?'slot':'mslot').getBoundingClientRect();
 Object.assign(v.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px',right:'auto',bottom:'auto',margin:'0'});
}
// Un panneau qui recouvre la vidéo la met en pause ; elle reprend quand il se ferme.
let held=false;
const hold=()=>{if(cur?.id&&playing()){held=true;player.pauseVideo()}};
const release=()=>{if(held&&cur?.id&&!covered()){held=false;player.playVideo()}};
function ui(){
 $('mini').hidden=!cur;$('like').hidden=$('mlike').hidden=$('share').hidden=!cur?.id;
 const p=!!cur&&playing();
 $('play').classList.toggle('on',p);$('play').setAttribute('aria-label',p?'Pause':'Lecture');
 for(const id of ['mplay','mix','mix2'])icon($(id),p?'pause':'play');
 const t=cur?time():0,n=cur?length():0,v=n?t/n*1000:0;
 $('cur').textContent=fmt(t);$('dur').textContent=fmt(n);$('seek').value=v;$('seek').style.setProperty('--p',v/10+'%');$('bar').style.width=v/10+'%';
 place();
}
setInterval(()=>{if(cur?.id)ui()},500);
let last=0;
a.ontimeupdate=()=>{if(cur?.file){ui();if(Date.now()-last>3000){last=Date.now();savePos()}}};
a.onloadedmetadata=()=>{const p=+get('pos:'+cur.key);if(resume&&p<a.duration-2)a.currentTime=p;resume=false;ui()};
a.onplay=ui;a.onpause=()=>{savePos();ui()};a.onended=ended;
a.onerror=()=>{if(cur?.file&&a.getAttribute('src'))say('Ce fichier ne peut pas être lu.')};
$('play').onclick=$('mplay').onclick=toggle;
$('prev').onclick=()=>step(-1);$('next').onclick=$('mnext').onclick=()=>step(1);
$('seek').oninput=e=>{seek(e.target.value/1000*length());e.target.style.setProperty('--p',e.target.value/10+'%')};
$('rate').value=get('rate')||'1';
$('rate').onchange=e=>{set('rate',e.target.value);a.playbackRate=+e.target.value;player?.setPlaybackRate?.(+e.target.value)};
const flag=(id,v)=>{for(const e of id==='shuf'?['shuf','lshuf']:[id])$(e).setAttribute('aria-pressed',v);set(id,v?'1':'0')};
for(const id of ['shuf','rep']){flag(id,get(id)==='1');$(id).onclick=()=>flag(id,!on(id))}
$('lshuf').onclick=()=>flag('shuf',!on('shuf'));
$('open').onclick=()=>show('np');
$('close').onclick=back;
// Glisser à gauche ou à droite change de titre ; glisser vers le bas réduit l'écran du morceau.
function swipe(el,down){
 let x,y;
 el.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
 el.addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
  if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))step(dx<0?1:-1);
  else if(down&&dy>90&&dy>2*Math.abs(dx)&&$('np').scrollTop<=0)back();
 },{passive:true});
}
swipe($('mini'));swipe($('stage'),true);
addEventListener('scroll',()=>$('stick').classList.toggle('show',scrollY>170),{passive:true});
$('np').onscroll=place;addEventListener('resize',place);addEventListener('pagehide',savePos);
if('mediaSession'in navigator)for(const [k,f] of Object.entries({play:toggle,pause:toggle,previoustrack:()=>step(-1),nexttrack:()=>step(1),seekbackward:()=>seek(time()-10),seekforward:()=>seek(time()+10)}))try{navigator.mediaSession.setActionHandler(k,f)}catch(e){}

// ---------- fichiers du téléphone ----------
const store=m=>db.transaction('t',m).objectStore('t');
$('files').onchange=e=>{
 for(const f of e.target.files){
  const t={key:f.name+'|'+f.size,name:f.name.replace(/\.[^.]+$/,''),file:f};
  if(files.some(x=>x.key===t.key))continue;
  files.push(t);
  if(db)try{const r=store('readwrite').put(t);r.transaction.onabort=()=>say('Pas assez de place : ce fichier ne sera pas gardé après fermeture.')}catch(x){say('Fichier non gardé après fermeture.')}
 }
 e.target.value='';draw();measure();
};
function remove(t){
 if(db)try{store('readwrite').delete(t.key)}catch(e){}
 files=files.filter(x=>x!==t);queue=queue.filter(x=>x!==t);
 if(cur===t){a.pause();a.removeAttribute('src');a.load();cur=null;ui();if(layers.includes('np'))back()}
 draw();
}
const restore=()=>{const t=all().find(t=>t.key===get('last'));if(!cur&&t){queue=all();resume=true;load(t,false)}};
try{
 const r=indexedDB.open('lecteur',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('t',{keyPath:'key'});
 r.onsuccess=()=>{db=r.result;const q=store('readonly').getAll();q.onsuccess=()=>{
  files=q.result.concat(files.filter(t=>!q.result.some(x=>x.key===t.key)));draw();restore();measure()}};
}catch(e){say('Ce navigateur ne garde pas les fichiers.')}

// ---------- compte YouTube ----------
async function api(path,params,method='GET'){
 const r=await fetch('https://www.googleapis.com/youtube/v3/'+path+'?'+new URLSearchParams(params),{method,headers:{Authorization:'Bearer '+token}});
 if(r.status===401){token=null;set('yt-token','')}
 if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(r.status+' '+(j.error?.errors?.[0]?.reason||''))}
 return r.status===204?{}:r.json();
}
const author=n=>(n||'').replace(/ - Topic$|\s*VEVO$/i,'');
const track=(id,sn)=>({key:'yt:'+id,id,name:sn.title,artist:author(sn.videoOwnerChannelTitle),thumb:sn.thumbnails?.default?.url});
const seconds=d=>{const m=/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d||'')||[];return(+m[1]||0)*86400+(+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0)};
// ---------- script Google personnel : même chose, sans reconnexion ----------
const script_=()=>get('gs-url')&&get('gs-code');
const linked=()=>!!(script_()||token);
async function ask(action,data){
 // Sans en-tête particulier : Apps Script n'accepte que les requêtes simples.
 const r=await fetch(get('gs-url'),{method:'POST',body:JSON.stringify({...data,action,code:get('gs-code')})});
 let j;try{j=await r.json()}catch(e){throw new Error('le script ne répond pas comme prévu (vérifie son adresse et son déploiement)')}
 if(j.erreur)throw new Error(j.erreur);return j;
}
// Une source des J'aime : [titres {id, name, artist, thumb}, indisponibles, reçus, annoncés]
async function likesOf(source,path,params){
 const ok=[],gone=[];let total=0,n=0;
 if(script_()){
  const r=await ask('likes',{source});total=r.total;n=r.titres.length;
  for(const [id,title,ch,there] of r.titres)there?ok.push(track(id,{title,videoOwnerChannelTitle:ch,thumbnails:{default:{url:'https://i.ytimg.com/vi/'+id+'/default.jpg'}}})):gone.push(id);
  return {ok,gone,n,total};
 }
 let page='';
 do{
  const r=await api(path,{maxResults:50,...params,...(page&&{pageToken:page})});
  total=r.pageInfo?.totalResults??total;page=r.nextPageToken;
  for(const x of r.items||[]){
   n++;const id=x.snippet.resourceId?.videoId||x.id;
   if(!x.snippet.thumbnails?.default){gone.push(id);continue} // privée ou supprimée
   ok.push(track(id,x.snippet.videoOwnerChannelTitle?x.snippet:{...x.snippet,videoOwnerChannelTitle:x.snippet.channelTitle}));
  }
 }while(page&&n<10000);
 return {ok,gone,n,total};
}
async function durations(ids){
 if(!ids.length)return {};
 if(script_())return (await ask('durees',{ids})).durees;
 const d={};
 for(let k=0;k<ids.length;k+=50)for(const v of (await api('videos',{part:'contentDetails',id:ids.slice(k,k+50).join()})).items||[])d[v.id]=v.contentDetails?.duration;
 return d;
}
// J'aime changés ici il y a moins de 10 minutes : YouTube met un moment à les répercuter dans ses listes.
const touched=new Map();
let syncing=false;
async function sync(quiet){
 if(syncing)return;syncing=true;
 const tell=t=>{if(!quiet)say(t)};
 try{tell('Récupération de tes titres likés…');
  // Google propose trois listes des J’aime, pas forcément complètes : on les réunit.
  const likes=script_()?'':(await api('channels',{part:'contentDetails',mine:true})).items?.[0]?.contentDetails.relatedPlaylists.likes;
  const sources=[
   ['YouTube Music','ytm','playlistItems',{part:'snippet',playlistId:'LM'}],
   ['Vidéos aimées','videos','playlistItems',{part:'snippet',playlistId:likes||'LL'}],
   ['Mes notes « J’aime »','notes','videos',{part:'snippet',myRating:'like'}],
  ];
  const got=await Promise.all(sources.map(([,s,path,params])=>likesOf(s,path,params).catch(e=>({error:e.message}))));
  if(!script_()&&!token)throw new Error('session');
  if(got.every(r=>r.error))throw new Error(got[0].error);
  const found=new Map(),gone=new Set(),report=[];
  got.forEach((r,k)=>{
   if(r.error)return report.push(sources[k][0]+' : refusée ('+r.error+')');
   report.push(sources[k][0]+' : '+r.n+' reçus sur '+r.total+' annoncés');
   for(const t of r.ok)if(!found.has(t.id))found.set(t.id,t);
   for(const id of r.gone)gone.add(id);
  });
  report.push('Indisponibles : '+gone.size,'Titres uniques : '+found.size,'Actualisé le '+new Date().toLocaleString('fr',{dateStyle:'short',timeStyle:'short'}));
  if(!found.size){$('report').textContent=report.join('\n');return tell('Aucun titre reçu : voir le détail dans les paramètres.')}
  const before=new Map(yt.map(t=>[t.id,t])),n=found.size;
  for(const t of found.values())if(before.get(t.id)?.dur)t.dur=before.get(t.id).dur;
  const missing=[...found.values()].filter(t=>t.dur===undefined).map(t=>t.id);
  if(missing.length){tell('Lecture des durées…');const d=await durations(missing);for(const id of missing)found.get(id).dur=seconds(d[id])}
  // Liste nettement plus courte lors d'une actualisation automatique : réponse sans doute incomplète, on ne retire rien.
  const partial=quiet&&n<.9*yt.filter(t=>!t.link).length;
  for(const t of yt)if((t.link||partial)&&!found.has(t.id))found.set(t.id,t);
  const fresh=[];
  for(const [id,c] of touched){
   if(Date.now()-c.at>6e5){touched.delete(id);continue}
   if(!c.liked)found.delete(id);else if(!found.has(id))fresh.push(c.t);
  }
  const next=[...fresh,...found.values()],sig=l=>l.map(t=>[t.id,t.name,t.artist,t.dur,!!t.link].join()).join('|'),same=sig(next)===sig(yt);
  if(!same){yt=next;set('yt-tracks',JSON.stringify(yt));draw()}
  set('yt-at',Date.now());set('yt-report',report.join('\n'));$('report').textContent=report.join('\n');
  tell(n+' titres likés récupérés');
 }catch(e){
  const m=script_()?'Actualisation impossible : '+e.message:token?'YouTube a refusé : '+e.message:'Session Google terminée : touche « Actualiser » à nouveau.';
  tell(m);if(quiet)$('report').textContent=(get('yt-report')||'')+'\n'+m;
 }finally{syncing=false}
}
// À l'ouverture et au retour dans l'appli, au plus toutes les 5 minutes.
const auto=()=>{if(linked()&&navigator.onLine&&document.visibilityState==='visible'&&Date.now()-(+get('yt-at')||0)>3e5)sync(true)};
document.addEventListener('visibilitychange',auto);
const showLinked=()=>{const y=!!script_();$('oldkey').hidden=y;$('gsoff').hidden=!y;$('gsf').hidden=y;$('gsok').hidden=!y};
$('gsf').onsubmit=e=>{
 e.preventDefault();const u=$('gsurl').value.trim(),c=$('gscode').value.trim();
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u))return say('L’adresse doit commencer par https://script.google.com/macros/s/ et finir par /exec');
 if(!c)return say('Colle aussi le code secret.');
 say('Connexion au script…');set('gs-url',u);set('gs-code',c);
 ask('durees',{ids:[]}).then(()=>{$('gsurl').value=$('gscode').value='';showLinked();sync()},
  x=>{set('gs-url','');set('gs-code','');say('Connexion impossible : '+x.message)});
};
$('gsoff').onclick=()=>{set('gs-url','');set('gs-code','');showLinked();say('Script déconnecté')};
showLinked();
// Préchargé pour que la fenêtre Google s'ouvre directement au toucher.
let gis=null;const loadGis=()=>gis||(gis=script('https://accounts.google.com/gsi/client').catch(()=>{gis=null}));
$('report').textContent=get('yt-report')||'';
$('cid').value=get('cid')||'';$('cid').onchange=e=>{set('cid',e.target.value.trim());loadGis()};
if($('cid').value)loadGis();
$('sync').onclick=()=>{
 if(linked())return sync();
 const id=$('cid').value.trim();
 if(!id)return say('Il manque la clé Google : colle-la dans les paramètres.');
 if(!window.google){loadGis();return say('Connexion à Google… touche à nouveau le bouton.')}
 google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/youtube.force-ssl',
  callback:r=>{if(!r.access_token)return say('Connexion refusée : '+(r.error||'inconnue'));
   token=r.access_token;set('yt-token',JSON.stringify({t:token,end:Date.now()+((+r.expires_in||3600)-60)*1000}));sync()},
  error_callback:e=>say('Fenêtre Google : '+(e?.type||'erreur'))}).requestAccessToken();
};

// ---------- J’aime, partage, ajout par lien ----------
const showLike=v=>{for(const id of ['like','mlike'])$(id).setAttribute('aria-pressed',v)};
const known=id=>yt.some(t=>t.id===id&&!t.link);
async function rating(){
 const id=cur?.id;if(!id)return;showLike(known(id));
 if(!linked())return;
 try{const v=script_()?(await ask('note',{id})).note:(await api('videos/getRating',{id})).items?.[0]?.rating;if(id===cur?.id&&!touched.has(id))showLike(v==='like')}catch(e){}
}
const NOLINK='Connecte d’abord ton compte (Paramètres).';
// Met ou retire le J'aime sur YouTube, puis met la liste à jour. La file de lecture ne bouge pas.
async function rate(t,liked){
 const note=liked?'like':'none';
 script_()?await ask('noter',{id:t.id,note}):await api('videos/rate',{id:t.id,rating:note},'POST');
 touched.set(t.id,{liked,t,at:Date.now()});
 const i=yt.findIndex(x=>x.id===t.id);
 if(liked&&i<0)yt.unshift(t);
 if(!liked&&i>=0&&!yt[i].link)yt.splice(i,1);
 set('yt-tracks',JSON.stringify(yt));draw();
}
$('like').onclick=$('mlike').onclick=async()=>{
 const t=cur;if(!t?.id)return;
 if(!linked())return say(NOLINK);
 const liked=!on('like');showLike(liked);
 try{await rate(t,liked);say(liked?'Ajouté aux Titres likés':'Retiré des Titres likés')}
 catch(e){if(t===cur)showLike(!liked);say('YouTube a refusé : '+e.message)}
};
$('share').onclick=()=>share(cur);
async function share(t){
 if(!t?.id)return;
 const url='https://music.youtube.com/watch?v='+t.id;
 if(navigator.share){try{await navigator.share({url})}catch(e){if(e.name!=='AbortError')say('Partage impossible : '+url)}}
 else{try{await navigator.clipboard.writeText(url);say('Lien copié.')}catch(e){say(url)}}
}

// ---------- recherche, tri, réglages, menu d’un titre ----------
$('q').oninput=draw;
const showSort=()=>{for(const b of $('sortsheet').querySelectorAll('button'))b.setAttribute('aria-checked',b.dataset.sort===sortBy)};
for(const b of $('sortsheet').querySelectorAll('button'))b.onclick=()=>{sortBy=b.dataset.sort;set('sort',sortBy);showSort();draw();back()};
showSort();$('sortb').onclick=()=>show('sortsheet');
$('old').onclick=()=>$('sync').click();
$('gear').onclick=()=>show('settings');
$('sclose').onclick=back;
$('nmore').onclick=()=>cur&&sheet(cur);
// Grand bouton : pause ou reprise s'il y a un titre en cours, sinon lecture de la liste.
$('mix').onclick=$('mix2').onclick=()=>{
 if(cur&&queue.length)return toggle();
 const r=found();if(!r.length)return;queue=r;seen=[];load(r[on('shuf')?Math.floor(Math.random()*r.length):0],true);
};
let picked=null;
function sheet(t){
 picked=t;$('stitle').textContent=parts(t).title;$('sby').textContent=sub(t);art(t,$('sart'));
 $('sshare').hidden=$('smusic').hidden=!t.id;$('sunlike').hidden=!t.id||!!t.link;$('sdel').hidden=!(t.file||t.link);
 show('sheet');
}
for(const id of ['sheet','sortsheet'])$(id).onclick=e=>{if(e.target===$(id))back()};
$('snext').onclick=async()=>{await back();if(!cur){queue=found();return load(picked,true)}upnext.push(picked);say('Ajouté à la file d’attente')};
$('sshare').onclick=async()=>{await back();share(picked)};
// Ouvre l'appli YouTube Music (ou son site), seule autorisée à jouer en arrière-plan.
// Un titre aimé est ouvert dans la liste « J'aime » (LM) pour que la suite s'enchaîne.
function openMusic(t){
 held=false;a.pause();if(player?.pauseVideo)player.pauseVideo();
 const path='music.youtube.com/watch?v='+t.id+(t.link?'':'&list=LM'),web='https://'+path;
 location.href=/Android/.test(navigator.userAgent)?'intent://'+path+'#Intent;scheme=https;package=com.google.android.apps.youtube.music;S.browser_fallback_url='+encodeURIComponent(web)+';end':web;
}
$('smusic').onclick=async()=>{held=false;await back();openMusic(picked)};
$('ytm').checked=get('ytm')==='1';$('ytm').onchange=e=>set('ytm',e.target.checked?'1':'0');
function dropYt(t){yt=yt.filter(x=>x!==t);queue=queue.filter(x=>x!==t);upnext=upnext.filter(x=>x!==t);set('yt-tracks',JSON.stringify(yt));draw()}
$('sdel').onclick=async()=>{await back();picked.file?remove(picked):dropYt(picked)};
$('sunlike').onclick=async()=>{
 await back();const t=picked;
 if(!linked())return say(NOLINK);
 try{await rate(t,false);if(t.id===cur?.id)showLike(false);say('Retiré des Titres likés')}
 catch(e){say('YouTube a refusé : '+e.message)}
};
function videoId(text){
 let u;try{u=new URL(text.trim())}catch(e){return null}
 const h=u.hostname.replace(/^(www|m|music)\./,''),m=u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
 if(h==='youtu.be')return u.pathname.slice(1,12);
 return h==='youtube.com'?u.searchParams.get('v')||(m&&m[1]):null;
}
$('linkf').onsubmit=async e=>{
 e.preventDefault();const id=videoId($('link').value);
 if(!id)return say('Colle le lien d’un titre YouTube.');
 let t=yt.find(t=>t.id===id);
 if(!t){
  let name='Titre YouTube',artist='';
  try{const j=await (await fetch('https://www.youtube.com/oembed?format=json&url=https://youtu.be/'+id)).json();name=j.title||name;artist=author(j.author_name)}catch(x){}
  t={key:'yt:'+id,id,name,artist,thumb:'https://i.ytimg.com/vi/'+id+'/default.jpg',link:true};yt.push(t);set('yt-tracks',JSON.stringify(yt));
 }
 $('link').value='';draw();say('Ajouté à ta musique.');
};
draw();restore();auto();
if(yt.length)getPlayer().catch(()=>{}); // prêt avant le premier toucher, pour démarrer tout de suite
