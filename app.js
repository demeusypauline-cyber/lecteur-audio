// Une seule bibliothèque : fichiers du téléphone et titres YouTube, avec la même file de lecture.
const $=i=>document.getElementById(i),a=$('a');
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const json=(k,d)=>{try{return JSON.parse(get(k))||d}catch(e){return d}};
const fmt=s=>{s=Math.floor(s||0);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+x:m+':'+x};
const say=t=>{for(const e of document.querySelectorAll('.say'))e.textContent=t};

let files=[],yt=json('yt-tracks',[]);
let queue=[],cur=null,db=null,seen=[];
const cmp=(x,y)=>x.localeCompare(y,'fr',{sensitivity:'base'});
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// « Récents » : les derniers fichiers ajoutés, puis les J’aime du plus récent au plus ancien.
function all(){
 const l=files.slice().reverse().concat(yt),by=$('sort').value;
 if(by==='title')l.sort((x,y)=>cmp(parts(x).title,parts(y).title));
 if(by==='artist')l.sort((x,y)=>cmp(parts(x).artist,parts(y).artist)||cmp(parts(x).title,parts(y).title));
 return l;
}
const found=()=>{const q=plain($('q').value.trim());return q?all().filter(t=>plain(parts(t).title+' '+parts(t).artist).includes(q)):all()};
let upnext=[];

function art(t,el=document.createElement('span')){
 el.className='art';el.textContent=''; // sans photo, il reste le carré noir dégradé
 if(t.thumb){const i=new Image();i.loading='lazy';i.src=t.id?'https://i.ytimg.com/vi/'+t.id+'/mqdefault.jpg':t.thumb;i.alt='';i.className='art';i.onerror=()=>i.remove();el.append(i)}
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
 const rows=found();
  const q=$('q').value.trim();$('empty').hidden=rows.length>0;
 $('empty').querySelector('.big').textContent=q?'Aucun résultat':'Ta musique apparaîtra ici';
 $('empty').querySelector('p+p').textContent=q?'Essaie un autre titre ou auteur.':'Ajoute des fichiers, ou tes titres aimés depuis les réglages.';
 $('empty').querySelector('.pill').hidden=!!q;
 $('old').hidden=!yt.some(t=>!t.link&&!t.dur&&!t.artist);
 $('count').textContent=rows.length+' titre'+(rows.length>1?'s':'');
 $('list').replaceChildren(...rows.map(t=>{
  const li=document.createElement('li'),b=document.createElement('button');li.dataset.key=t.key;
  if(cur&&t.key===cur.key)li.className='on';
  b.className='t';b.append(art(t),label(t));b.onclick=()=>{if(t.id&&$('ytm').checked)return openMusic(t);queue=rows;seen=[];load(t,true)};li.append(b);
  const m=document.createElement('button');m.className='x';m.innerHTML='<svg aria-hidden="true"><use href="#i-dots"/></svg>';m.setAttribute('aria-label','Options de '+t.name);m.onclick=()=>sheet(t);li.append(m);
  return li}));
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
    onError:()=>say('Ce titre refuse la lecture hors de YouTube.')}})};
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
  a.removeAttribute('src');a.load();ui();draw();
  try{const p=await getPlayer();if(cur!==t)return;go?p.loadVideoById(t.id):p.cueVideoById(t.id);rating()}catch(e){}
 }else{
  if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(t.file);a.src=url;a.playbackRate=+$('rate').value;
  if(go)a.play().catch(()=>say('Appuie sur Lecture.'));
  ui();draw();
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
 const v=$('video'),yt=!!cur?.id,open=!$('np').hidden;
 const show=yt&&$('sheet').hidden&&$('settings').hidden;
 v.classList.toggle('show',show);$('mini').classList.toggle('vid',yt);document.body.classList.toggle('vid',yt);
 $('slot').hidden=!yt;document.querySelector('.cover').classList.toggle('gone',yt);
 if(!show)return;
 const r=$(open?'slot':'mslot').getBoundingClientRect();
 Object.assign(v.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px',right:'auto',bottom:'auto',margin:'0'});
}
// Un panneau qui recouvre la vidéo la met en pause ; elle reprend quand il se ferme.
let held=false;
const hold=()=>{if(cur?.id&&playing()){held=true;player.pauseVideo()}};
const release=()=>{if(held&&cur?.id&&$('sheet').hidden&&$('settings').hidden){held=false;player.playVideo()}};
function ui(){
 $('mini').hidden=!cur;$('like').hidden=$('share').hidden=!cur?.id;
 const p=!!cur&&playing();
 $('play').classList.toggle('on',p);$('play').setAttribute('aria-label',p?'Pause':'Lecture');
 $('mplay').querySelector('use').setAttribute('href',p?'#i-pause':'#i-play');
 const t=cur?time():0,n=cur?length():0,v=n?t/n*1000:0;
 $('cur').textContent=fmt(t);$('dur').textContent=fmt(n);$('seek').value=v;$('seek').style.setProperty('--p',v/10+'%');$('bar').style.width=v*.097+'%';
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
$('back').onclick=()=>seek(time()-10);$('fwd').onclick=()=>seek(time()+10);
$('seek').oninput=e=>{seek(e.target.value/1000*length());e.target.style.setProperty('--p',e.target.value/10+'%')};
$('rate').value=get('rate')||'1';
$('rate').onchange=e=>{set('rate',e.target.value);a.playbackRate=+e.target.value;player?.setPlaybackRate?.(+e.target.value)};
const flag=(id,v)=>{for(const e of id==='shuf'?['shuf','lshuf']:[id])$(e).setAttribute('aria-pressed',v);set(id,v?'1':'0')};
for(const id of ['shuf','rep']){flag(id,get(id)==='1');$(id).onclick=()=>flag(id,!on(id))}
$('lshuf').onclick=()=>flag('shuf',!on('shuf'));
function openNp(){if($('np').hidden){$('np').hidden=false;history.pushState(1,'')}}
$('open').onclick=()=>{openNp();ui()};
$('close').onclick=()=>history.back();
addEventListener('popstate',()=>{$('np').hidden=true;ui()});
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
 if(cur===t){a.pause();a.removeAttribute('src');a.load();cur=null;$('np').hidden=true;ui()}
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
async function sync(){
 try{say('Récupération de tes titres aimés…');
  // Google propose trois listes des J’aime, pas forcément complètes : on les réunit.
  const likes=(await api('channels',{part:'contentDetails',mine:true})).items?.[0]?.contentDetails.relatedPlaylists.likes;
  const sources=[
   ['YouTube Music','playlistItems',{part:'snippet',playlistId:'LM'}],
   ['Vidéos aimées','playlistItems',{part:'snippet',playlistId:likes||'LL'}],
   ['Mes notes « J’aime »','videos',{part:'snippet',myRating:'like'}],
  ];
  const found=new Map(),gone=new Set(),report=[];
  for(const [nom,path,params] of sources){
   try{
    let total=0,recus=0,page='';
    do{
     const r=await api(path,{maxResults:50,...params,...(page&&{pageToken:page})});
     total=r.pageInfo?.totalResults??total;page=r.nextPageToken;
     for(const x of r.items||[]){
      recus++;
      const id=x.snippet.resourceId?.videoId||x.id;
      if(!x.snippet.thumbnails?.default){gone.add(id);continue} // privée ou supprimée
      const sn=x.snippet.videoOwnerChannelTitle?x.snippet:{...x.snippet,videoOwnerChannelTitle:x.snippet.channelTitle};
      if(!found.has(id))found.set(id,track(id,sn));
     }
    }while(page&&recus<10000);
    report.push(nom+' : '+recus+' reçus sur '+total+' annoncés');
   }catch(e){if(!token)throw e;report.push(nom+' : refusée ('+e.message+')')}
  }
  report.push('Indisponibles : '+gone.size,'Titres uniques : '+found.size);
  set('yt-report',report.join('\n'));$('report').textContent=report.join('\n');
  if(!found.size)return say('Aucun titre reçu : voir le détail dans les réglages.');
  const n=found.size,ids=[...found.keys()];
  say('Lecture des durées…');
  for(let k=0;k<ids.length;k+=50){
   const j=await api('videos',{part:'contentDetails',id:ids.slice(k,k+50).join()});
   for(const v of j.items||[])if(found.has(v.id))found.get(v.id).dur=seconds(v.contentDetails?.duration);
  }
  for(const t of yt)if(t.link&&!found.has(t.id))found.set(t.id,t); // les titres ajoutés par lien restent
  yt=[...found.values()];set('yt-tracks',JSON.stringify(yt));
  draw();say(n+' titre(s) YouTube récupéré(s). Détail dans les réglages.');
 }catch(e){say(token?'YouTube a refusé : '+e.message:'Session Google terminée : touche « Actualiser » à nouveau.')}
}
// Préchargé pour que la fenêtre Google s'ouvre directement au toucher.
let gis=null;const loadGis=()=>gis||(gis=script('https://accounts.google.com/gsi/client').catch(()=>{gis=null}));
$('report').textContent=get('yt-report')||'';
$('cid').value=get('cid')||'';$('cid').onchange=e=>{set('cid',e.target.value.trim());loadGis()};
if($('cid').value)loadGis();
$('sync').onclick=()=>{
 if(token)return sync();
 const id=$('cid').value.trim();
 if(!id)return say('Il manque la clé Google : colle-la dans « Réglages ».');
 if(!window.google){loadGis();return say('Connexion à Google… touche à nouveau le bouton.')}
 google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/youtube.force-ssl',
  callback:r=>{if(!r.access_token)return say('Connexion refusée : '+(r.error||'inconnue'));
   token=r.access_token;set('yt-token',JSON.stringify({t:token,end:Date.now()+((+r.expires_in||3600)-60)*1000}));sync()},
  error_callback:e=>say('Fenêtre Google : '+(e?.type||'erreur'))}).requestAccessToken();
};

// ---------- J’aime, partage, ajout par lien ----------
const showLike=v=>$('like').setAttribute('aria-pressed',v);
async function rating(){
 const id=cur?.id;if(!token||!id)return;
 try{const j=await api('videos/getRating',{id});if(id===cur?.id)showLike(j.items?.[0]?.rating==='like')}catch(e){}
}
$('like').onclick=async()=>{
 const id=cur?.id;if(!id)return;
 if(!token)return say('Actualise d’abord tes titres (Réglages) pour te reconnecter.');
 const liked=on('like');
 try{await api('videos/rate',{id,rating:liked?'none':'like'},'POST');if(id===cur?.id)showLike(!liked);say('')}
 catch(e){say('YouTube a refusé. Reconnecte-toi.')}
};
$('share').onclick=()=>share(cur);
async function share(t){
 if(!t?.id)return;
 const url='https://music.youtube.com/watch?v='+t.id;
 if(navigator.share){try{await navigator.share({title:t.name,url})}catch(e){if(e.name!=='AbortError')say('Partage impossible : '+url)}}
 else{try{await navigator.clipboard.writeText(url);say('Lien copié.')}catch(e){say(url)}}
}

// ---------- recherche, tri, réglages, menu d’un titre ----------
$('q').oninput=draw;
$('sort').value=get('sort')||'recent';$('sort').onchange=e=>{set('sort',e.target.value);draw()};
$('old').onclick=()=>$('sync').click();
$('gear').onclick=()=>{hold();$('settings').hidden=false;history.pushState(3,'');place()};
$('sclose').onclick=()=>history.back();
addEventListener('popstate',()=>{$('settings').hidden=true;place();release()});
$('nmore').onclick=()=>cur&&sheet(cur);
$('mix').onclick=()=>{const r=found();if(!r.length)return;queue=r;seen=[];load(r[on('shuf')?Math.floor(Math.random()*r.length):0],true)};
let picked=null;
function sheet(t){
 picked=t;$('stitle').textContent=parts(t).title;$('sby').textContent=sub(t);art(t,$('sart'));
 $('sshare').hidden=$('smusic').hidden=!t.id;$('sunlike').hidden=!t.id||!!t.link;$('sdel').hidden=!(t.file||t.link);
 $('sheet').hidden=false;hold();place();
}
$('sheet').hidden=true;
const closeSheet=()=>{$('sheet').hidden=true;place();release()};
$('scancel').onclick=closeSheet;$('sheet').onclick=e=>{if(e.target===$('sheet'))closeSheet()};
$('snext').onclick=()=>{closeSheet();if(!cur){queue=found();return load(picked,true)}upnext.push(picked);say('Sera lu après le titre en cours.')};
$('sshare').onclick=()=>{closeSheet();share(picked)};
// Ouvre l'appli YouTube Music (ou son site), seule autorisée à jouer en arrière-plan.
// Un titre aimé est ouvert dans la liste « J'aime » (LM) pour que la suite s'enchaîne.
function openMusic(t){
 held=false;a.pause();if(player?.pauseVideo)player.pauseVideo();
 const path='music.youtube.com/watch?v='+t.id+(t.link?'':'&list=LM'),web='https://'+path;
 location.href=/Android/.test(navigator.userAgent)?'intent://'+path+'#Intent;scheme=https;package=com.google.android.apps.youtube.music;S.browser_fallback_url='+encodeURIComponent(web)+';end':web;
}
$('smusic').onclick=()=>{held=false;closeSheet();openMusic(picked)};
$('ytm').checked=get('ytm')==='1';$('ytm').onchange=e=>set('ytm',e.target.checked?'1':'0');
function dropYt(t){yt=yt.filter(x=>x!==t);queue=queue.filter(x=>x!==t);upnext=upnext.filter(x=>x!==t);set('yt-tracks',JSON.stringify(yt));draw()}
$('sdel').onclick=()=>{closeSheet();picked.file?remove(picked):dropYt(picked)};
$('sunlike').onclick=async()=>{
 closeSheet();const t=picked;
 if(!token)return say('Actualise d’abord tes titres (Réglages) pour te reconnecter.');
 try{await api('videos/rate',{id:t.id,rating:'none'},'POST');dropYt(t);say('Retiré de tes J’aime.')}
 catch(e){say('YouTube a refusé. Reconnecte-toi.')}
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
draw();restore();
if(yt.length)getPlayer().catch(()=>{}); // prêt avant le premier toucher, pour démarrer tout de suite
