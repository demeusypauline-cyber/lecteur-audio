// Une seule bibliothèque : fichiers du téléphone et titres YouTube, avec la même file de lecture.
const $=i=>document.getElementById(i),a=$('a');
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{if(gone)return;try{localStorage.setItem(k,v)}catch(e){if(!fullTold&&/quota/i.test(e.name)){fullTold=true;say('La mémoire du lecteur est pleine : tes dernières écoutes risquent de ne pas être gardées.')}}};let fullTold=false;
let gone=false;const came=location.href; // gone : une autre fenêtre a pris le relais, celle-ci n'écrit plus rien
const json=(k,d)=>{try{return JSON.parse(get(k))||d}catch(e){return d}};
const fmt=s=>{s=Math.floor(s||0);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+x:m+':'+x};
// Message en bas de l'écran ; il s'efface seul, sauf pendant une opération en cours (« … »).
let toastEnd;
// undo : bouton « Annuler » dans le message.
const say=(t,undo,label='Annuler')=>{
 const e=$('toast');clearTimeout(toastEnd);e.textContent=t;e.hidden=!t;e.classList.toggle('act',!!undo);e.style.transform=e.style.opacity='';
 if(undo){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{say('');undo()};e.append(b)}
 if(t&&!t.endsWith('…'))toastEnd=setTimeout(()=>{e.hidden=true},undo?5000:Math.min(4500,Math.max(2500,1000+t.length*45)));
};
{ // le message se balaie du doigt (gauche, droite, haut ou bas), ou se touche, pour disparaître
 const e=$('toast');let from=null,dx=0,dy=0;const off=()=>{clearTimeout(toastEnd);e.hidden=true;e.style.transform=e.style.opacity=''},again=()=>{e.style.transform=e.style.opacity='';clearTimeout(toastEnd);if(!e.textContent.endsWith('…'))toastEnd=setTimeout(off,2500)};
 for(const n of ['touchstart','touchmove','touchend'])e.addEventListener(n,x=>x.stopPropagation(),{passive:true});
 e.onpointerdown=x=>{if(x.target.closest('button'))return;from=[x.clientX,x.clientY];dx=dy=0;clearTimeout(toastEnd);e.setPointerCapture(x.pointerId)};
 e.onpointermove=x=>{if(!from)return;dx=x.clientX-from[0];dy=x.clientY-from[1];if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0;e.style.transform='translate('+dx+'px,'+dy+'px)';e.style.opacity=Math.max(.2,1-Math.max(Math.abs(dx)/260,Math.abs(dy)/120))};
 e.onpointerup=()=>{if(!from)return;from=null;if(Math.abs(dx)>50||Math.abs(dy)>25||!dx&&!dy&&!e.classList.contains('act'))off();else again()};
 e.onpointercancel=()=>{if(from){from=null;again()}};
}
const icon=(e,n)=>e.querySelector('use').setAttribute('href','#i-'+n);

// Une panne imprévue s'affiche au lieu de rester muette.
addEventListener('error',e=>{if(e.message&&!/^Script error|ResizeObserver/.test(e.message))say('Erreur : '+e.message)});
addEventListener('unhandledrejection',e=>{if(e.reason?.message&&e.reason.name!=='AbortError')say('Erreur : '+e.reason.message)});

// Écrans superposés : le bouton Retour d'Android ferme celui du dessus.
const layers=[],TABS=['lib','recap'],PAGES=['artist','album','plist'];let closed=null;
const menuOpen=()=>['sheet','gsheet','rsheet','sortsheet','fileq','pairsheet','fusesheet','joinsheet','editsheet','sleepsheet','addsheet','namesheet','fillsheet','artsheet','dirsheet'].includes(layers.at(-1)); // la vidéo passe alors en haut, au-dessus du menu
function show(id){
 if(layers.includes(id))return;if(id==='np')$(id).from=document.activeElement;layers.push(id);$(id).hidden=false;history.pushState(layers.length,'');lock();ui();
 const box=$(id).querySelector('[role=dialog]');if(box){box.from=document.activeElement;box.tabIndex=-1;box.scrollTop=0;box.focus({preventScroll:true})} // clavier et lecteur d'écran : on entre dans le menu
}
function lock(){
 {const over=layers.findLast(x=>x==='np'||x==='settings'||x==='jeu'||x==='djset'||x==='jplay'||TABS.includes(x)||PAGES.includes(x)),full=over==='np'||over==='jplay';for(const e of [document.querySelector('main'),$('mini'),$('nav'),...[...TABS,...PAGES,'settings','jeu','djset'].map($)])e.inert=full} // cachés derrière l'écran du morceau : le clavier n'y passe pas
 document.body.classList.toggle('lock',layers.length>0);document.body.classList.toggle('over',menuOpen()||layers.includes('np')||layers.includes('jplay'));document.body.classList.toggle('menu',menuOpen());
 const tab=TABS.includes(layers[0])?layers[0]:'';
 for(const [id,k] of [['tlikes',''],['tlib','lib'],['trecap','recap']])tab===k?$(id).setAttribute('aria-current','page'):$(id).removeAttribute('aria-current');
}
// Un seul retour à la fois : deux touchers rapprochés ne ferment qu'un écran, et ne quittent jamais l'appli.
let closing=null;
const back=()=>closing||=layers.length?new Promise(ok=>{const end=()=>{closing=closed=null;ok()};closed=end;history.back();setTimeout(()=>{if(closed===end)end()},1500)}):Promise.resolve().then(()=>{closing=null});
addEventListener('popstate',e=>{
 const depth=+e.state||0;if(depth>layers.length)return history.go(layers.length-depth); // écran d'avant un rechargement, ou bouton « Avancer » : rien à montrer
 let back_;while(layers.length>depth){const id=layers.pop(),from=$(id).from||$(id).querySelector('[role=dialog]')?.from;$(id).hidden=true;back_=from;if(id==='jplay')jStop()}
 lock();if(back_?.isConnected)back_.focus({preventScroll:true});ui();closed?.();
});
if(+history.state)history.go(-history.state); // page rechargée avec un écran ouvert

let files=[],yt=json('yt-tracks',[]);
let queue=[],cur=null,db=null,sortBy=get('sort')||'recent';
const cmp=new Intl.Collator('fr',{sensitivity:'base',numeric:true}).compare;
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// « Récents » : les derniers fichiers ajoutés, puis les J’aime du plus récent au plus ancien.
// t.no : titre que YouTube refuse de lire ici ('embed' : annoncé par YouTube, 'err' : constaté à la lecture). Rangé à part, jamais dans une liste de lecture.
const live=()=>yt.filter(t=>!t.no);
// Titres YouTube renommés par Pauline : { id de la vidéo : {title, artist, album, at} }. Seulement dans le lecteur, rien ne change sur YouTube. Partagé entre ses appareils, le plus récent gagne.
const renamed=json('renoms',{});
// ---------- titres réunis à la main ----------
// links : {clé du titre : {to: clé du titre principal ('' = séparé), at: date}}. Rien n'est déplacé : chaque titre garde ses écoutes
// et sa note, on les additionne seulement à l'affichage. Séparer rend donc toujours à chacun les siennes.
let links=json('liens',{}),lead=new Map(),under=new Map();
const byKey=()=>{const m=new Map();for(const t of yt)m.set(t.key,t);for(const t of files){m.set(t.key,t);if(t.orig){const o=m.get(t.orig.key);if(!o?.file||t.key<o.key)m.set(t.orig.key,t)}}return m}; // deux fichiers pour la même vidéo : le même partout, quel que soit l'ordre de réception
// Version à lire choisie par Pauline dans un groupe (« lu » : date du choix, le dernier l'emporte).
const luOf=t=>Math.max(links[t.key]?.lu||0,links[t.orig&&!t.orig.hors?t.orig.key:t.key]?.lu||0);
const chosen=g=>g.filter(t=>!t.no&&luOf(t)).sort((x,y)=>luOf(y)-luOf(x))[0];
function regroup(){
 lead=new Map();under=new Map();const l=Object.entries(links).filter(([,x])=>x.to).sort(([x],[y])=>x<y?-1:1);
 // Plusieurs fichiers fusionnés avec la même vidéo : un seul titre partout (choix de Pauline), sauf ceux qu'elle a séparés (« seul »).
 const same=new Map();for(const t of files)if(t.orig&&!t.orig.hors&&!links[t.key]?.seul){const f=same.get(t.orig.key);f?f.push(t.key):same.set(t.orig.key,[t.key])}
 for(const f of same.values())if(f.length>1){f.sort();for(const k of f.slice(1))l.push([k,{to:f[0]}])}
 if(!l.length)return; // toujours le même ordre : chaque appareil choisit le même titre principal
 const by=byKey(),up=new Map(),id=k=>by.get(k)?.key||k,root=k=>{while(up.has(k))k=up.get(k);return k},sets=new Map();
 for(const [k,x] of l){const p=root(id(k)),q=root(id(x.to));if(p!==q)up.set(p,q)}
 for(const k of new Set(l.flatMap(([k,x])=>[id(k),id(x.to)]))){const t=by.get(k);if(!t)continue;const q=root(k);(sets.get(q)||sets.set(q,[]).get(q)).push(t)}
 for(const [q,g] of sets){
  if(g.length<2)continue;g.sort((x,y)=>x.key<y.key?-1:1);const main=chosen(g)||g.find(t=>t.key===q&&t.file)||g.find(t=>t.file)||g.find(t=>t.key===q&&!t.no)||g.find(t=>!t.no)||g[0]; // un fichier d'abord : il joue écran éteint
  under.set(main.key,g.filter(t=>t!==main));for(const t of g)if(t!==main)lead.set(t.key,main.key);
 }
}
const leadKey=k=>lead.get(k)||k;
const shown=()=>{regroup();return files.slice().reverse().concat(live()).filter(t=>!lead.has(t.key))};
const newest=l=>l.sort((x,y)=>(y.at||0)-(x.at||0)||!!y.file-!!x.file||(x.file?x.key<y.key?-1:1:0)); // même date : même ordre sur tous les appareils
// fichiers et YouTube mélangés, le plus récent en haut ; sans date connue : à la fin, dans l'ordre de YouTube
function all(){
 const l=shown(),by=sortBy;
 if(by==='recent')newest(l);
 if(by==='title')l.sort((x,y)=>cmp(parts(x).title,parts(y).title));
 if(by==='artist')l.sort((x,y)=>cmp(parts(x).artist,parts(y).artist)||cmp(parts(x).title,parts(y).title));
 return l;
}
// Recherche : tous les mots, dans n'importe quel ordre, dans le titre, l'artiste ou l'album. Sans accents ni apostrophes.
const words=x=>plain(x).replace(/[’'‘`´.\-–—_]+/g,' ').replace(/\s+/g,' ').trim();
const easyMemo=new Map(),easy=x=>{let h=easyMemo.get(x);if(h===undefined){if(easyMemo.size>2e4)easyMemo.clear();easyMemo.set(x,h=' '+words(x))}return h}; // gardé d'une lettre tapée à l'autre
const matcher=q=>{const l=words(q).split(' ').filter(Boolean),tight=l.join('');return x=>{const h=easy(x);return l.every(w=>h.includes(w))||tight.length>2&&h.replace(/ /g,'').includes(tight)}};
const hay=t=>{const p=parts(t);return p.hay??=p.title+' '+p.artist+' '+albumOf(t)};
const found=()=>{const q=$('q').value.trim();if(!q)return all();const is=matcher(q);return all().filter(t=>is(hay(t)))};
// upnext : titres ajoutés à la main, lus en premier. atKey : où l'on en est dans la liste lancée.
// mixed : la suite aléatoire, tirée au sort d'avance pour pouvoir l'afficher ; mixAt : où l'on en est dedans ; mixFor : la liste d'où elle vient.
let oddsSig='',oddsFor=null,upnext=[],atKey='',mixed=[],mixAt=-1,mixFor=null,keptQueue=null;
// Un titre au hasard : sa chance est proportionnelle à sa note (200 sort deux fois plus que 100).
function pick(rows){let x=Math.random()*rows.reduce((n,t)=>n+noteOf(t),0);for(const t of rows)if((x-=noteOf(t))<0)return t;return rows.at(-1)}
// La suite ne finit jamais : chaque titre est tiré parmi toute la liste, sans écart imposé, pour que seule la note compte.
function fill(){
 if(!queue.length||queue.length<2&&!on('rep'))return;
 if(mixAt>300){mixed=mixed.slice(mixAt-200);mixAt=200}
 let n=0;const sums=queue.map(t=>n+=noteOf(t)); // comme pick(), en ne lisant les notes qu'une fois
 while(mixed.length<mixAt+51){const x=Math.random()*n;let a=0,b=sums.length-1;while(a<b){const m=(a+b)>>1;sums[m]>x?b=m:a=m+1}mixed.push(queue[a])}
}
// Une note vient de changer : les 10 prochains titres restent, la suite est retirée au sort.
function remix(){
 oddsSig=''; // la proba affichée se recalcule, même si c'est la note d'un autre titre qui a changé
 if(!on('shuf')||mixFor!==queue)return;
 mixed=mixed.slice(0,mixAt+11);if(layers.includes('fileq'))drawQueue();
}
function order(){
 if(!on('shuf'))return queue;
 if(mixFor!==queue){mixed=queue.filter(t=>t.key===atKey).slice(0,1);mixAt=mixed.length-1;mixFor=queue}
 fill();return mixed;
}
const here=o=>on('shuf')?mixAt:o.findIndex(t=>t.key===atKey);
function purge(bad){ // clés à retirer des listes en cours
 const same=mixFor===queue,not=t=>!bad.has(t.key);mixAt-=mixed.slice(0,mixAt+1).filter(t=>!not(t)).length;
 queue=queue.filter(not);mixed=mixed.filter(not);upnext=upnext.filter(not);if(same)mixFor=queue;
}
function unqueue(t){
 const same=mixFor===queue,not=x=>x!==t;mixAt-=mixed.slice(0,mixAt+1).filter(x=>x===t).length;
 queue=queue.filter(not);mixed=mixed.filter(not);upnext=upnext.filter(not);if(same)mixFor=queue;
}
// « Titres likés » en cours de lecture : la liste suit la vraie. Un titre arrivé après (synchronisation, nouveau like, fichiers lus après l'ouverture) entre tout de suite dans le tirage.
// Une recherche, un album ou une playlist gardent leur liste : ils ont un queueId ou un autre nom.
function widen(l=all()){
 oddsSig='';
 if(!queue.length||queueId||$('from').textContent!=='Titres likés')return;
 if(cur&&lead.has(cur.key)&&queue.includes(cur)){const m=lead.get(cur.key);l=l.map(t=>t.key===m?cur:t)} // titre en cours fusionné sous un autre : il garde sa place
 if(l.length===queue.length){const s=new Set(queue);if(l.every(t=>s.has(t)))return}
 const same=mixFor===queue,first=queue===keptQueue;queue=l;if(first)keptQueue=l;
 if(same){mixFor=l;mixed=mixed.slice(0,mixAt+11);if(layers.includes('fileq'))drawQueue()} // les 10 prochains restent, la suite est retirée au sort
}
// Titres qui suivent dans la liste, dans l'ordre où ils seront lus.
function coming(){const o=order(),i=here(o);return on('rep')&&!on('shuf')?o.slice(i+1).concat(o.slice(0,Math.max(i,0))):o.slice(i+1)}
function playNext(i){if(!upnext[i])return;if(!netOk()&&!bgPlays(upnext[i]))return load(upnext[i],true);const k=atKey,[t]=upnext.splice(0,i+1).slice(-1);load(t,true);atKey=k}

// Pochette contenue dans un fichier du téléphone.
const pics=new WeakMap();
const ownPic=t=>{if(!t.tag?.pic)return '';if(!pics.has(t.tag))pics.set(t.tag,URL.createObjectURL(t.tag.pic));return pics.get(t.tag)};
// Fichier fusionné : la photo YouTube s'affiche à la place de la sienne (qui reste dans le fichier, et sert de secours hors connexion).
const picOf=t=>t.orig&&!t.engraved?'':ownPic(t);
const orOwn=(i,t)=>()=>{const p=t.orig&&ownPic(t);if(p&&i.src!==p)i.src=p;else i.remove()};
function art(t,el=document.createElement('span')){
 el.className='art';el.textContent=''; // sans photo, il reste le carré noir dégradé
 const mine=picOf(t);if(t.thumb||t.orig||mine){const i=new Image();i.loading='lazy';i.src=mine||'https://i.ytimg.com/vi/'+(t.id||t.orig?.id)+'/mqdefault.jpg';i.alt='';i.onerror=orOwn(i,t);el.append(i)}
 return el;
}
// Deuxième ligne « Auteur • Durée ». Pour un fichier « Auteur - Titre », le nom est découpé.
// Certains MP3 ont « Auteur - Titre (Audio Officiel) » écrit dans la case artiste : seul l'auteur est gardé.
const mixedUp=(artist,title,names)=>{
 const m=artist&&artist.match(/^(.+?)\s+[-–—]\s+(.+)$/);if(!m)return null;
 const k=x=>x.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),a=k(artist),b=k(title||''),x=k(m[1]),y=k(m[2]);
 const whole=!b||a===b||b===x; // la case titre ne donne pas le vrai titre
 if(names?.has(slug(m[1]))&&!names.has(slug(artist)))return {artist:m[1],title:b&&(y.includes(b)||b.includes(y))&&!whole?title:m[2]}; // artiste déjà connu dans la liste
 return whole||y.includes(b)||b.includes(y)||/\b(audio|clip|video|officiel|official|lyrics?|feat|ft)\b/.test(y)?{artist:m[1],title:whole?m[2]:title}:null;
};
// Le résultat est gardé tant que le titre et la liste ne changent pas.
const partsMemo=new WeakMap();
function parts(t){
 const k=whoIs(),c=partsMemo.get(t);if(c&&c.k===k&&c.tag===t.tag&&c.name===t.name&&c.edit===t.edit&&c.orig===t.orig&&c.artist===t.artist)return c.p;
 const p=tidyParts(t,{...parts_of(t)});partsMemo.set(t,{k,p,tag:t.tag,name:t.name,edit:t.edit,orig:t.orig,artist:t.artist});return p;
}
// « BillieEilishVEVO » s'affiche « Billie Eilish », un artiste fusionné prend le nom gardé, et « Billie Eilish - bury a friend » ne répète plus l'artiste. Ce que Pauline a écrit à la main ne change pas.
const noVevo=n=>n.replace(/\s*VEVO$/i,'')||n;
function tidyParts(t,p){
 if(!p.artist)return p;if(t.edit||t.id&&renamed[t.id]){p.artist=sameSpelling(p.artist);return p}
 const a=noVevo(p.artist);if(a!==p.artist)p.artist=spaced(a);
 if(merged[slug(p.artist)]?.to){const m=/^(.*?)([\s([]+(?:feat|ft|featuring)\b.*)?$/i.exec(p.artist);p.artist=spaced(sameAs(m[1]))+(m[2]||'')}
 p.title=noArtist(p.title,p.artist);guestOut(p);p.artist=sameSpelling(p.artist);return p;
}
// Les invités s'écrivent sur la ligne de l'artiste, pas dans le titre (demande de Pauline) : « lovely (feat. Khalid) » devient « lovely », de « Billie Eilish feat. Khalid ».
function guestOut(p){
 const F='(?:feat|ft|featuring)(?![\\p{L}\\p{N}])\\.?\\s*',re=x=>new RegExp(x.replaceAll('F',F),'iu');let t=p.title,who='';
 for(const [r,to] of [[re('\\s*[(\\[（]\\s*F([^()\\[\\]（）]*(?:\\([^()]*\\)[^()\\[\\]（）]*)?)[)\\]）]'),''],[re('([(\\[][^()\\[\\]]*[^()\\[\\]\\s])\\s+F([^()\\[\\]]+)(?=[)\\]])'),'$1'],[re('(?<!\\d)\\s+F(\\S.*?)(?=\\s*[(\\[|｜]|\\s+[-–—]\\s|\\s+prod(?![\\p{L}])|$)'),'']]){
  const m=r.exec(t);if(!m)continue;who=(to?m[2]:m[1]).trim();t=(t.slice(0,m.index)+(to?m[1]:'')+t.slice(m.index+m[0].length)).trim();break}
 if(!who||!/[\p{L}\p{N}]/u.test(who)||!/[\p{L}\p{N}]/u.test(t))return p;
 const m=/^.+?\s+[-–—]\s+(.+)$/.exec(t);if(m&&!/\b(remix|live|version|edit|mix|acoustic|acoustique|remaster(ed)?|sped up|slowed)\b/i.test(m[1]))return p; // « Rihanna - Umbrella ft. JAY-Z » d'une autre chaîne : l'invité n'est pas celui de cette chaîne
 const id=n=>slug(sameAs(noVevo(n))),have=new Set([id(p.artist),...splitNames(p.artist).map(id)]),l=splitNames(who),more=l.filter(n=>!have.has(id(n)));
 p.title=t;if(more.length)p.artist+=(/[\s([](feat|ft|featuring)\b/i.test(p.artist)?', ':' feat. ')+(more.length===l.length?who:more.join(', '));
 return p;
}
// Pauline ne veut pas voir l'artiste dans le titre : il est déjà en dessous. Seulement si c'est bien le même nom, et s'il reste un vrai titre. Un invité écrit devant passe derrière : « (feat. Khalid) ».
const ONLY=/^\W*(live|en live|remix|acoustic|acoustique|audio|lyrics?|paroles|clip|video|vidéo|vevo|official|officiel|music|hd|hq|4k|\s|[^\p{L}\p{N}])+$/iu;
function noArtist(title,artist){
 const cut=x=>x.split(/\s*[,;&+\/]\s*|\s+(?:x|et|and|feat\.?|ft\.?|featuring)\s+/i).filter(Boolean),id=n=>slug(sameAs(noVevo(n))),me=id(artist),mine=new Set([me,...cut(artist).map(id)]),is=n=>id(n)===me;
 const s=title.replace(/^\d{1,3}\s*[-._)]+\s*(?=\S.*\s[-–—]\s)/,''),good=x=>x&&/[\p{L}\p{N}]/u.test(x)&&!ONLY.test(x);
 let m=/^(.+?)(?:\s+[-–—|｜]\s*|\s*[-–—|｜:]\s+)(.+)$/.exec(s);
 if(m&&good(m[2])){
  if(is(m[1]))return m[2];
  const l=cut(m[1].replace(/[()]/g,' ').trim());if(l.length>1&&l.some(n=>mine.has(id(n)))){const more=l.filter(n=>!mine.has(id(n)));return m[2]+(more.length&&!/\b(feat|ft|featuring)\b/i.test(m[2])?' (feat. '+more.join(', ')+')':'')}
 }
 m=/^(.+)\s+[-–—|｜]\s+(.+?)(\s*[([].*)?$/.exec(s);if(m&&good(m[1])&&is(m[2]))return m[1]+(m[3]||'');
 m=/^(.+?)\s*['‘"“«]\s*(.+?)\s*['’"”»](?=\s|$)(.*)$/.exec(s);if(m&&good(m[2])&&is(m[1]))return m[2]+m[3];
 return title;
}
const parts_of=t=>{const p=rawParts(t);return p.artist.includes(' ')&&!t.id&&!t.edit&&mixedUp(p.artist,t.tag?t.tag.title:p.title,whoIs().names)||p};
// Nom de fichier « Auteur - Titre » ou « Titre - Auteur » : le bon côté est celui d'un artiste connu ailleurs dans la liste, ou qui revient dans
// plusieurs fichiers ; sinon, le sens de la plupart des autres fichiers. Gardé en mémoire jusqu'au prochain affichage de la liste.
const nameSides=n=>{const x=n.replace(/^\d{1,2}(\s*[.)_]\s+|\s+-\s+(?=.+\s-\s))/,'').match(/^(.+?)\s+[-–—]\s+(.+)$/);return x&&[x[1],x[2]]};
let know=null;
function whoIs(){
 if(know)return know;
 const chan=new Set(),names=new Set(),count=new Map(),pairs=[],k={chan,names,count,sides:new Map(),splits:new Map(),flip:false};
 for(const y of [...yt,...files.map(t=>t.orig).filter(Boolean)])if(y.artist)chan.add(slug(y.artist));
 for(const x of chan)names.add(x);
 for(const t of files){
  if(t.orig)continue;const a=t.tag?.artist,p=nameSides(t.name);
  if(a&&slug(a)!==slug(t.tag.title||'')){if(!/\s[-–—]\s/.test(a))for(const n of a.split(/[;,\/&]/))names.add(slug(n))}
  else if(p){pairs.push(p);for(const x of new Set(p.map(slug)))count.set(x,(count.get(x)||0)+1)}
 }
 let same=0,other=0;for(const p of pairs){const x=turned(p,k);if(x===true)other++;if(x===false)same++}
 k.flip=other>=3&&other>2*same;return know=k;
}
function turned([a,b],k){ // true : « Titre - Auteur »
 const is=x=>k.names.has(slug(x))||x.split(/\s*(?:,|;|&|\bfeat\b|\bft\b|\bet\b|\sx\s)\s*/i).some(n=>n&&k.names.has(slug(n))),A=is(a),B=is(b);
 if(A!==B)return B;const x=k.count.get(slug(a))||0,y=k.count.get(slug(b))||0;
 if(!A&&x!==y&&Math.max(x,y)>1)return y>x;
 const dress=/[(\[「].*(audio|clip|video|vidéo|offici|lyrics?|remix|live|feat|ft\b)/i;if(dress.test(a)!==dress.test(b))return dress.test(a);
 return null;
}
function fromName(n){ // [auteur, titre], ou null
 const k=whoIs();if(k.sides.has(n))return k.sides.get(n);
 const p=nameSides(n),x=p&&(turned(p,k)??k.flip?[p[1],p[0]]:p);k.sides.set(n,x);return x;
}
// Chaîne de paroles (7clouds…) : « Céline Dion - My Heart Will Go On (Lyrics) » est de Céline Dion, même si elle n'est pas encore dans la liste.
const SUNG=/\b(lyrics?|lyrical|paroles|letra|sub espa[nñ]ol|karaok[eé])(?![\p{L}\p{N}])/iu,NOONE=/^\W*(nightcore|sped up|slowed|karaoke|tiktok|lyrics?|paroles|cover|remix|mix|playlist|best of|top \d+)\b/i;
// « céline dion | d'amour ou d'amitié | lyrics | paroles » : mêmes règles, avec des barres.
const videoSides=n=>nameSides(n)||(()=>{if(!SUNG.test(n)||!/[|｜•]/.test(n))return null;const l=n.split(/\s*[|｜•]\s*/).filter(x=>x&&x.replace(SUNG,'').replace(/[^\p{L}\p{N}]/gu,''));return l.length>1?[l[0],l[1]]:null})();
const neat=n=>n===n.toLowerCase()?n.replace(/(^|[\s-])\p{L}/gu,x=>x.toUpperCase()):n; // tout en minuscules : on remet les majuscules
const tidy=n=>{const x=n.replace(/\s*[([]([^)\]]*)[)\]]/g,(m,i)=>SUNG.test(i)?'':m).split(/\s*[|｜]\s*/)[0].replace(/\s+(official\s+)?(lyrics?|paroles)(\s+(video|vidéo))?\s*$/i,'').trim();return x===x.toLowerCase()?x.replace(/\p{L}/u,y=>y.toUpperCase()):x};
function sungBy(name,p,own,chan){
 if(!SUNG.test(name)&&!/lyrics|paroles|^7clouds$/i.test(chan)||/\b(official|officiel)/i.test(name)||p.some(x=>slug(x)===own))return ''; // vidéo officielle, ou chaîne de l'artiste : rien à corriger
 const who=(SUNG.test(p[0])&&!SUNG.test(p[1])?p[1]:p[0]).replace(/\s*[(\[][^)\]]*[)\]]/g,'').trim();return NOONE.test(who)?'':who;
}
const rawParts=t=>{
 if(t.id&&renamed[t.id])return {title:renamed[t.id].title,artist:renamed[t.id].artist||''};
 if(t.id){ // vidéo « 50 Cent - P.I.M.P (Lyrics) » publiée par une autre chaîne : rangée chez l'artiste s'il est connu dans la liste
  const x={title:t.tag?.title||t.name,artist:t.tag?.artist||t.artist||''};const p=videoSides(t.name);if(!p)return x;
  const k=whoIs(),id='y\n'+t.name+'\n'+x.artist;let who=k.sides.get(id);
  if(who===undefined){const own=slug(x.artist),A=p&&k.names.has(slug(p[0])),B=p&&k.names.has(slug(p[1]));who=p&&A!==B&&own!==slug(A?p[0]:p[1])?(A?p[0]:p[1]):p&&A===B?sungBy(t.name,p,own,x.artist):'';k.sides.set(id,who)}
  if(!who)return x;const rest=slug(who)===slug(p[1])?p[0]:p[1]; // vidéo de paroles : le titre ne garde que la chanson
  return {title:!t.tag?.title&&SUNG.test(t.name)&&tidy(rest)||x.title,artist:neat(who)};
 }
 const g=t.tag||{};if(g.title&&g.artist&&slug(g.artist)!==slug(g.title))return {title:g.title,artist:g.artist};
 const m=fromName(t.name),twin=g.artist&&g.title; // le titre recopié dans la case artiste ne compte pas, sauf si c'est un artiste connu
 const both=twin&&!m&&fromName(g.title);if(both)return {title:both[1],artist:both[0]};
 if(twin&&!m)return {title:g.title,artist:whoIs().chan.has(slug(g.artist))?g.artist:''};
 if(twin&&slug(m[0])===slug(g.title)&&slug(m[1])!==slug(g.title)&&!whoIs().chan.has(slug(g.title)))return {title:m[0],artist:m[1]};
 return m?{title:twin?m[1]:g.title||m[1],artist:twin?m[0]:g.artist||m[0]}:{title:g.title||t.name,artist:g.artist||t.artist||''};
};
const albumOf=t=>(t.id&&renamed[t.id]?renamed[t.id].album:t.tag?.album||t.album)||'';
const sub=t=>[parts(t).artist,t.dur?fmt(t.dur):''].filter(Boolean).join(' • ');
// Arrivé dans la liste depuis moins de 10 jours : marque « Nouveau » (écrite par le style, devant l'auteur).
const isNew=t=>!!t.at&&Date.now()-t.at<10*864e5;
function label(t){const l=label_(t);l.classList.toggle('new',isNew(t));return l}
function label_(t){
 const box=document.createElement('span'),n=document.createElement('span'),s=document.createElement('span');
 box.className='lbl';n.className='n';s.className='s';n.textContent=parts(t).title;s.textContent=sub(t);box.append(n,s);return box;
}
// Titre, artiste, album et pochette écrits dans le fichier (jsmediatags, licence BSD).
let tagLib=null;
async function readTag(file){
 try{
  await (tagLib||=script('jsmediatags.min.js'));
  const g=await new Promise((ok,ko)=>{setTimeout(ko,8000);jsmediatags.read(file,{onSuccess:x=>ok(x.tags),onError:ko})}),c=v=>typeof v==='string'?v.replace(/\0/g,'').trim():'';
  const tag={title:c(g.title),artist:c(g.artist),album:c(g.album)};
  if(g.picture?.data?.length)tag.pic=new Blob([new Uint8Array(g.picture.data)],{type:g.picture.format?.includes('/')?g.picture.format:'image/jpeg'});
  return tag;
 }catch(e){return {}}
}
// Numéro de piste écrit dans le fichier (disque × 1000 + piste, 0 sans numéro) : lu à l'ouverture de l'album, puis retenu.
const discs=json('pistes',{}),fileIn=t=>t.file?t:(under.get(t.key)||[]).find(x=>x.file);
async function readDiscs(list){
 const l=list.map(fileIn).filter(t=>t&&discs[tiny(t.key)]===undefined);if(!l.length)return false;
 await (tagLib||=script('jsmediatags.min.js'));
 for(const t of l){
  const g=await new Promise(ok=>{setTimeout(ok,8000);try{jsmediatags.read(t.file,{onSuccess:x=>ok(x.tags),onError:()=>ok()})}catch(e){ok()}}),n=v=>parseInt(v?.data?.track??v?.data?.disk??v?.data??v,10)||0;
  discs[tiny(t.key)]=n(g?.track)&&(n(g?.TPOS||g?.disk)||1)*1000+n(g?.track);
 }
 set('pistes',JSON.stringify(discs));return true;
}
function inOrder(list){ // comme sur le disque ; sans numéro : à la suite
 const n=t=>{const f=fileIn(t);return f&&discs[tiny(f.key)]||1e9};
 return list.filter(t=>n(t)<1e9).length<2?list:list.slice().sort((x,y)=>n(x)-n(y));
}
// Durée et étiquettes des fichiers du téléphone, lues un fichier après l'autre.
let measuring=false;
async function measure(){
 if(measuring)return;measuring=true;let t,done=0;
 while((t=files.find(t=>t.dur===undefined||!t.tag))){
  t.tag||=await readTag(t.file);
  const u=URL.createObjectURL(t.file),m=new Audio();m.preload='metadata';
  t.dur=await new Promise(ok=>{m.onloadedmetadata=()=>ok(isFinite(m.duration)?m.duration:0);m.onerror=()=>ok(0);setTimeout(ok,5000,0);m.src=u});
  URL.revokeObjectURL(u);done++;
  if(db&&files.includes(t))try{store('readwrite').put(t)}catch(e){}
 }
 measuring=false;if(done)draw();pairUp();
}
// Photo d'un artiste : celle de sa chaîne YouTube, relue une fois par jour ; si elle change là-bas, elle change ici. Sans chaîne à son nom, ou hors connexion, la pochette d'un de ses titres.
const portraits=json('portraits',{});
function portrait(el,key,big){
 const u=portraits[key];if(!u)return el;const was=[...el.childNodes],i=new Image();
 i.alt='';i.loading='lazy';i.referrerPolicy='no-referrer';i.onerror=()=>el.replaceChildren(...was);i.src=u.replace(/=s\d+/,'=s'+(big?480:176));el.replaceChildren(i);return el;
}
// Pour chaque artiste, un titre publié par sa propre chaîne : d'abord un morceau officiel (avec album), dont la chaîne porte la photo de YouTube Music.
function portraitIds(){
 const m=new Map(),own=(n,key)=>{const k=slug(sameAs(n));return k===key||k.replace(/(officiel|official|music|musique|channel|tv)$/,'')===key};
 for(const g of groups('artist')){
  let best=null;for(const t of g.list){for(const y of [t,t.orig,...(under.get(t.key)||[]).flatMap(x=>[x,x.orig])])if(y?.id&&!y.no&&y.artist&&own(y.artist,g.key)){if(y.album){best=y;break}best||=y}if(best?.album)break}
  if(best)m.set(g.key,best.id);
 }
 return m;
}
let portraitBusy=false,portraitTry=0;
async function freshPortraits(){
 if(portraitBusy||!script_()||!netOk()||document.hidden||Date.now()-portraitTry<36e5)return;
 const m=portraitIds();if(!m.size||Date.now()-(+get('portraits-le')||0)<864e5&&(+get('portraits-n')||0)>=m.size)return;
 portraitBusy=true;portraitTry=Date.now();
 try{
  const r=(await ask('artistes',{ids:[...new Set(m.values())]})).photos;let n=0;
  for(const [k,id] of m){const u=r[id];if(typeof u==='string'&&/^https:\/\/[\w.-]+\.(ggpht|googleusercontent)\.com\//.test(u)&&portraits[k]!==u){portraits[k]=u;n++}}
  for(const k in portraits)if(!m.has(k)){delete portraits[k];n++}
  set('portraits-le',Date.now());set('portraits-n',m.size);
  if(n){set('portraits',JSON.stringify(portraits));drawPages();if(layers.includes('lib')&&libKind==='artist'){drawLib();mark()}if(layers.includes('recap'))drawRecap()}
 }catch(e){} // ancien script, réseau ou limite de Google : les pochettes restent, nouvel essai plus tard
 finally{portraitBusy=false}
}
setTimeout(freshPortraits,15000);setInterval(freshPortraits,6e5);
// Recherche : les artistes, albums et playlists du même nom, au-dessus des titres.
// Photo d'un artiste, d'un album ou d'une playlist : quatre photos en mosaïque dès qu'une playlist a quatre titres.
function cover(g,el){
 const l=g.kind==='plist'?[...new Map(g.list.filter(t=>t.thumb||t.orig||t.tag?.pic).map(t=>[albumKey(t)||t.key,t])).values()].slice(0,4):[],e=art(l.length===4?{key:'',name:''}:face(g)||{key:'',name:''},el);
 if(l.length===4){e.classList.add('four');for(const t of l)e.append(...art(t).childNodes)}
 if(g.kind==='artist'){e.classList.add('round');portrait(e,g.key,!!el)}return e;
}
function drawGroups(q){
 const box=$('qgroups'),is=matcher(q),l=q.length<2?[]:[['artist',4],['plist',3],['album',6]].flatMap(([k,n])=>groups(k).filter(g=>is(g.name)).sort((x,y)=>y.list.length-x.list.length).slice(0,n));
 box.hidden=!l.length;document.querySelector('.addrow').hidden=!!q;
 box.firstElementChild.replaceChildren(...l.map(g=>{const b=document.createElement('button'),a=cover(g),n=label_({key:'',name:g.name});
  n.children[0].textContent=g.name;n.children[1].textContent=g.kind==='album'?'Album • '+g.artist:g.kind==='plist'?'Playlist':'Artiste';b.append(a,n);b.onclick=()=>openPage(g.kind,g.key);return b}));
}
function draw(typing){
 if(typing!==true)know=null; // en tapant une recherche, la liste ne change pas
 const rows=found(),q=$('q').value.trim(),e=$('empty');if(typing!==true)widen(q?undefined:rows);
 e.hidden=rows.length>0;
 e.querySelector('.big').textContent=q?'Aucun résultat pour « '+q+' »':'Ajoute tes premiers titres';
 e.querySelector('p+p').textContent=q?'Vérifie l’orthographe, ou essaie un autre titre ou artiste.':'Choisis des fichiers, ou récupère tes J’aime dans les paramètres.';
 e.querySelector('.pill').hidden=!!q;
 $('old').hidden=!yt.some(t=>!t.link&&!t.dur&&!t.artist);
 {const sec=rows.reduce((x,t)=>x+(t.dur||0),0);$('count').textContent=many(rows.length,'titre')+(sec?' • '+(rows.some(t=>!t.dur)?'plus de ':'')+spent(sec):'')} // durée totale ; « plus de » tant que certaines durées manquent
 drawGroups(q);
 const list=q?all():rows;paint($('list'),rows,t=>row(t,list,'Titres likés')); // titre trouvé par la recherche : le reste de la liste suit, la musique ne s'arrête pas
 mark();drawPages();
}
// Longue liste : découpée en blocs de 40 lignes, et seuls ceux proches de l'écran existent vraiment. Un bloc vide garde sa hauteur (style.css).
let NEAR=1400;const BLOCK=40,eyes=new WeakMap();
function paint(box,rows,make){
 box.rows_=rows;eyes.get(box)?.disconnect();const page=box.closest('.page'),blocks=[];
 for(let i=0;i<rows.length;i+=BLOCK){const u=document.createElement('ul'),n=Math.min(BLOCK,rows.length-i);u.className='rows';u.first=i;u.style.setProperty('--n',n);u.style.setProperty('--n2',Math.ceil(n/2));blocks.push(u)}
 const fill=u=>{if(!u.firstChild){u.append(...rows.slice(u.first,u.first+BLOCK).map(make));for(const li of u.children)tint(li)}};
 box.replaceChildren(...blocks);
 if(box.getClientRects().length){const h=page?page.clientHeight:innerHeight,near=blocks.map(u=>u.getBoundingClientRect());blocks.forEach((u,k)=>{if(near[k].top<h+NEAR&&near[k].bottom>-NEAR)fill(u)})}
 if(blocks[0])fill(blocks[0]);
 const eye=new IntersectionObserver(l=>{for(const e of l){const u=e.target;if(e.isIntersecting)fill(u);else if(box.getClientRects().length&&!u.contains(document.activeElement))u.replaceChildren()}},{root:page,rootMargin:NEAR+'px 0px'});
 for(const u of blocks)eye.observe(u);eyes.set(box,eye);
}
// Longue liste parcourue vite : un curseur apparaît à droite. On le tire pour aller n'importe où, avec la lettre ou le mois affiché à côté.
{const f=$('fast');let gone=0,from=0,at=0,held=false;
 const view=()=>layers.length?['lib','artist','plist'].includes(layers.at(-1))?$(layers.at(-1)):null:document.scrollingElement;
 const zone=()=>{const bar=$('mini').hidden?$('nav'):$('mini');return [72,bar.getBoundingClientRect().top-64]};
 const place_=v=>{const [a_,b]=zone(),max=v.scrollHeight-v.clientHeight;f.style.top=a_+(b-a_)*Math.min(1,Math.max(0,v.scrollTop/max))+'px'};
 const hide=()=>{clearTimeout(gone);gone=setTimeout(()=>{if(!held)f.hidden=true},1500)};
 const name=v=>{ // lettre ou mois de la ligne affichée en haut
  const box=v===document.scrollingElement?$('list'):layers.at(-1)==='lib'?$('llist'):null,by=box===$('list')?sortBy:sortNow();if(!box?.rows_||box===$('llist')&&(!/^(title|year)$/.test(by)||libKind==='rank'||libKind==='no'))return '';
  const r=box.getBoundingClientRect(),x=box.rows_[Math.min(box.rows_.length-1,Math.max(0,Math.floor((100-r.top)/r.height*box.rows_.length)))];if(!x)return '';
  if(by==='year')return yearOf(x.key);if(by==='recent')return x.at?new Date(x.at).toLocaleDateString('fr',{month:'short',year:'numeric'}):'';
  const s=plain(box===$('llist')?x.name:by==='artist'?parts(x).artist:parts(x).title).match(/[\p{L}\p{N}]/u)?.[0]||'#';return /\d/.test(s)?'#':s.toUpperCase()};
 const move=()=>{const v=view();if(!v)return void(f.hidden=true);if(held)return;
  const y=v.scrollTop,now=Date.now();if(now-at>500)from=y;at=now;if(v.scrollHeight<8*v.clientHeight){f.hidden=true;return}
  if(f.hidden&&Math.abs(y-from)<1.2*v.clientHeight)return;f.hidden=false;place_(v);hide()};
 document.addEventListener('scroll',move,{passive:true,capture:true});
 f.onpointerdown=e=>{e.preventDefault();held=true;f.setPointerCapture(e.pointerId);f.classList.add('held');f.dy=e.clientY-f.getBoundingClientRect().top;f.onpointermove(e)};
 f.onpointermove=e=>{const v=view();if(!held||!v)return;const [a_,b]=zone(),p=Math.min(1,Math.max(0,(e.clientY-f.dy-a_)/(b-a_)));v.scrollTop=p*(v.scrollHeight-v.clientHeight);f.style.top=a_+(b-a_)*p+'px';const n=name(v);$('fastb').textContent=n;$('fastb').hidden=!n};
 f.onpointerup=f.onpointercancel=()=>{held=false;f.classList.remove('held');hide()};
}
function btn(cls,name,ic,go){const b=document.createElement('button');b.className=cls;b.innerHTML='<svg aria-hidden="true"><use href="#i-'+ic+'"/></svg>';b.setAttribute('aria-label',name);b.onclick=go;return b}
// Nouvelle file de lecture ; son nom s'affiche en haut de l'écran du morceau.
// id : la page d'où vient la liste, pour que son bouton montre « pause ».
let queueId='';
const searchId=()=>$('q').value.trim()?'recherche':''; // lancée depuis une recherche : la liste reste celle des résultats
function setQueue(rows,from,id=''){queue=rows;queueId=id;mixFor=null;$('from').textContent=from}
function row(t,rows,from,id){
 const li=document.createElement('li'),b=document.createElement('button');li.dataset.key=t.key;li.track=t;li.classList.toggle('hasfile',!!t.id&&(under.get(t.key)||[]).some(x=>x.file));
 b.className='t';b.append(art(t),label(t));b.onclick=()=>{setQueue(rows,from,id);load(t,true)};li.append(b);
 if(t.id)li.append(btn('x sh','Partager '+t.name,'share',()=>share(t)));
 if(undoable(t))li.append(btn('x sh','Titres fusionnés : '+parts(t).title,'merge',()=>openFused(t)));
 li.append(btn('x','Options de '+t.name,'dots',()=>sheet(t)));
 return li;
}
// Met en rose le titre en cours sans refaire les listes.
function tint(li){
 const is=!!cur&&(li.dataset.key===cur.key||li.dataset.key===leadKey(cur.key));if(is===li.classList.contains('on'))return;
 li.classList.toggle('on',is);if(is)li.querySelector('.n').insertAdjacentHTML('afterbegin','<svg class="eq" aria-hidden="true"><use href="#i-eq"/></svg>');else li.querySelector('.eq')?.remove();
}
function mark(){for(const li of document.querySelectorAll('li[data-key]'))tint(li)}

// ---------- bibliothèque : artistes et albums, tirés des titres de la liste ----------
// « Lounès », « LounesVEVO » et « Lounès feat. X » sont le même artiste.
// « ATEEZ (에이티즈) » est ATEEZ : ce qui suit entre parenthèses est une autre écriture du nom.
const noAlias=n=>n.replace(/\s+[(\[（「【][^)\]）」】]*[)\]）」】]/g,'').trim()||n;
const slug=n=>slug_(noAlias(n)),slug_=n=>{const p=plain(n.replace(/[\s([]+(feat|ft|featuring)\b.*$/i,''));return p.replace(/[^\p{L}\p{N}]/gu,'')||p};
// Un morceau à plusieurs est rangé chez chacun de ses artistes. Un vrai nom de groupe n'est pas coupé : c'est le nom d'une chaîne YouTube connue
// (une chaîne = un artiste), un groupe célèbre de cette liste, ou « X & les Y ».
const bandKey=n=>slug(n.replace(/\s(?:et|and)\s/gi,' & ')),BANDS=new Set('AC/DC|Earth, Wind & Fire|Simon & Garfunkel|Bigflo & Oli|Hall & Oates|Daryl Hall & John Oates|Emerson, Lake & Palmer|Crosby, Stills & Nash|Crosby, Stills, Nash & Young|Peter, Paul & Mary|Blood, Sweat & Tears|Mumford & Sons|Macklemore & Ryan Lewis|Angus & Julia Stone|Ike & Tina Turner|Sonny & Cher|Eric B. & Rakim|Pete Rock & CL Smooth|Dimitri Vegas & Like Mike|Above & Beyond|Belle & Sebastian|Brooks & Dunn|Chase & Status|Tyler, The Creator|Stone & Charden|Amadou & Mariam|David & Jonathan|Coheed & Cambria|Iron & Wine|Rodrigo y Gabriela|Sam & Dave|Tegan & Sara|She & Him|Salt-N-Pepa|Tom & Joy|Kool & The Gang|Nick Cave & The Bad Seeds|Seals & Crofts|Zager & Evans|Peaches & Herb|Ashford & Simpson|Years & Years|Matt & Kim|Mike + The Mechanics'.split('|').map(bandKey));
const channels=()=>whoIs().chan;
function splitNames(x,all){
 const band=n=>!all&&!/(?<!\p{L})(feat|ft|featuring)(?!\p{L})/iu.test(n)&&(BANDS.has(bandKey(n))||channels().has(slug(n))),cut=(l,re)=>l.flatMap(n=>band(n)?[n]:n.split(re));
 let l=[x];
 for(const re of [/\s*(?:;|\/|(?<![\p{L}\p{N}])(?:feat|ft|featuring|vs)(?![\p{L}\p{N}])\.?)\s*/iu,/\s*,\s*(?!(?:the|le|la|les)\s)/i,/\s+(?:&|\+|et|and|x|avec|with)\s+(?!(?:the|le|la|les|his|her|sa|son|ses)\s)/i])l=cut(l,re);
 return l.map(n=>noAlias(n).trim().replace(/^[([](?=[^)\]]*$)|(?<=^[^([]*)[)\]]$/g,'').trim()).filter(n=>/[\p{L}\p{N}]/u.test(n));
}
// Artistes principaux d'au moins un titre : les seuls qui peuvent recevoir les morceaux où ils sont invités (règle de Pauline : ne pas en inventer).
function mains(){
 const k=whoIs();if(k.mains)return k.mains;k.mains=new Set();
 for(const t of files.concat(yt)){const n=splitNames(parts(t).artist||'')[0];if(n)k.mains.add(slug(sameAs(n)))}
 return k.mains;
}
// Une seule écriture par artiste (demande de Pauline) : « IZAID » et « Izaid » s'affichent pareil. D'abord celle que Pauline a choisie (en renommant, ou en fusionnant) ;
// sinon « Elvis Presley » plutôt que « ElvisPresley », les accents, puis l'écriture la plus fréquente de la liste.
function spellings(){
 const k=whoIs();if(k.nice)return k.nice;const seen=new Map(),add=(x,n)=>{for(const y of splitNames(noVevo(noAlias(x)))){const s=slug(y),m=seen.get(s)||seen.set(s,new Map()).get(s);m.set(y,(m.get(y)||0)+n)}};
 for(const t of files.concat(yt)){const x=t.id&&renamed[t.id]?.artist||t.edit?.artist||t.tag?.artist||t.artist;if(x)add(x,1);for(const y of nameSides(t.name)||[])add(y,.01)}
 k.nice=new Map();const rank=(x,n)=>[/[^\p{L}\p{N}]/u.test(x)?1:0,(x.normalize('NFD').match(/\p{M}/gu)||[]).length,n,x!==x.toUpperCase()&&x!==x.toLowerCase()?1:0];
 for(const [s,m] of seen)if(m.size>1)k.nice.set(s,[...m].map(([x,n])=>[x,rank(x,n)]).sort(([a,x],[b,y])=>{for(let i=0;i<4;i++)if(x[i]!==y[i])return y[i]-x[i];return a<b?-1:1})[0][0]);
 const mine=[];for(const [s,x] of Object.entries(merged)){if(x.to)mine.push([slug(x.to),noVevo(x.to),x.at||0]);if(x.ecrit)mine.push([s,x.ecrit,x.ecritAt||0])}
 for(const [s,n] of mine.sort((x,y)=>x[2]-y[2]||(x[1]<y[1]?-1:1)))k.nice.set(s,n);
 return k.nice;
}
const spaced=n=>spellings().get(slug(n))||n;
// La ligne « Izaid, Ninho feat. X » avec la bonne écriture de chacun ; un artiste fusionné y prend le nom gardé.
function sameSpelling(x){for(const n of splitNames(x)){const y=spaced(sameAs(n));if(y!==n)x=x.replace(new RegExp('(?<![\\p{L}\\p{N}])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','u'),()=>y)}return x}
// Pauline change seulement l'écriture d'un nom en renommant un titre : elle vaut partout.
function chooseSpelling(before,after){
 const old=new Map(splitNames(before).map(n=>[slug(n),n])),at=Date.now();let n_=0;
 for(const n of splitNames(after)){const s=slug(n);if(old.has(s)&&old.get(s)!==n){merged[s]={...(merged[s]||{to:'',name:n}),ecrit:n,ecritAt:at,at};n_++}}
 if(n_)keepMerged();
}
// Titre retiré de la discographie d'un artiste par Pauline : il reste dans sa liste, mais n'est plus rangé ni compté chez cet artiste. { « artiste|titre » : date }, date négative = remis. Partagé entre ses appareils, le geste le plus récent gagne.
const pulled=json('retraits',{});
const pulledSet=()=>{const k=whoIs();return k.pulled||=new Set(Object.entries(pulled).filter(x=>x[1]>0).map(([x])=>{const i=x.indexOf('|');return slug(sameAs(x.slice(0,i)))+x.slice(i)}))};
const titleKeys=t=>[...new Set([t.key,t.orig?.key].filter(Boolean))],isPulled=(t,key)=>{const s=pulledSet();return s.size>0&&titleKeys(t).some(k=>s.has(key+'|'+k))};
function pull(t,keys,yes=true){const at=Date.now(),all_=[...new Set(groupOf(t).concat(t).flatMap(titleKeys))];
 for(const key of keys)for(const k of all_){pulled[key+'|'+k]=yes?at:-at;if(!yes)for(const x in pulled)if(x.endsWith('|'+k)&&slug(sameAs(x.slice(0,x.indexOf('|'))))===key)pulled[x]=-at}
 set('retraits',JSON.stringify(pulled));know=null;draw();drawPages();syncSoon()}
function pullJoin(x){let n=0;for(const [k,at] of Object.entries(x||{}))if(Number.isFinite(at)&&Math.abs(at)>Math.abs(pulled[k]||0)){pulled[k]=at;n++}if(n){set('retraits',JSON.stringify(pulled));know=null;draw();drawPages()}}
const artistsOf=t=>{const l=artistsAll(t);return pulledSet().size?l.filter(n=>!isPulled(t,slug(n))):l};
function artistsAll(t){
 const splits=whoIs().splits,p=parts(t),id=p.artist+'\n'+p.title;let l=splits.get(id);if(l)return l;
 const guest=/(?:^|[\s([])(?:feat|ft|featuring)\.?\s+(.+)$/i.exec(p.title)?.[1].split(/[()[\]|]|\s[-–—]\s|\bprod\b/i)[0]||'',seen=new Set();
 l=[...splitNames(p.artist||''),...splitNames(guest)].map(n=>spaced(sameAs(n))).filter((n,i)=>{const k=slug(n);return k&&!seen.has(k)&&(!i||mains().has(k))&&seen.add(k)}); // un second artiste n'est gardé que s'il existe ailleurs dans la liste
 splits.set(id,l);return l;
}
// Artistes réunis à la main : {nom écrit: {to: nom gardé, name, at}}. « to » vide : séparé de nouveau.
let merged=json('artistes',{});
function sameAs(n){for(let k=0,x;k<9&&(x=merged[slug(n)])?.to&&slug(x.to)!==slug(n);k++)n=x.to;return noVevo(n)}
function keepMerged(){set('artistes',JSON.stringify(merged));know=null;draw();syncSoon();askAgain()}
const mainArtist=t=>artistsAll(t)[0]||'';
const artistKeys=t=>artistsOf(t).map(slug),artistKey=t=>slug(mainArtist(t)),albumKey=t=>albumOf(t)&&slug_(albumOf(t))+'|'+artistKey(t);
function groups(kind){
 if(kind==='plist')return lists().concat(autos());
 const m=new Map();
 for(const t of newest(shown())){
  for(const [key,name] of kind==='album'?[[albumKey(t),albumOf(t)]]:artistsOf(t).map(n=>[slug(n),n])){
   if(!key)continue;
   if(!m.has(key))m.set(key,{key,kind,name,artist:mainArtist(t),list:[]});
   m.get(key).list.push(t);
  }
 }
 // Chez un artiste, on voit aussi ses morceaux en groupe : « Amadou & Mariam » chez Amadou, s'il a sa propre ligne.
 if(kind==='artist'){const own=[...m.values()].map(g=>[g,[...g.list]]);
  for(const [g,list] of own)if(/&|,|\+|\s(et|and|x)\s/i.test(g.name))for(const n of splitNames(g.name,true)){const me=m.get(slug(n));if(me&&me!==g)me.list=[...new Set([...me.list,...list.filter(t=>!isPulled(t,me.key))])]}}
 return [...m.values()];
}
const many=(n,w)=>n.toLocaleString('fr')+' '+w+(n>1?'s':'');
const face=g=>g.list.find(t=>t.thumb||t.tag?.pic)||g.list[0];
let libKind=(get('lib')||'artist').replace('swap','rank'),libSort=get('lsort')||'recent',albSort=get('asort')||'year';
const sortNow=()=>libKind==='album'?albSort:libSort==='year'?'recent':libSort; // les albums ont leur propre tri : par année, le plus récent d'abord
const pageKey={artist:'',album:'',plist:''};
function drawLib(){
 $('cart').setAttribute('aria-pressed',libKind==='artist');$('calb').setAttribute('aria-pressed',libKind==='album');$('cplay').setAttribute('aria-pressed',libKind==='plist');$('crank').setAttribute('aria-pressed',libKind==='rank');$('cno').setAttribute('aria-pressed',libKind==='no');
 $('lsort').hidden=libKind==='rank'||libKind==='no';$('lplay').hidden=$('lspan').hidden=libKind!=='rank';$('llist').classList.toggle('rank',libKind==='rank');
 $('lclean').hidden=true;
 if(libKind==='rank')return drawRank();
 if(libKind==='no')return drawNo();
 const q=$('lq').value.trim(),is=matcher(q),every=groups(libKind),l=every.filter(g=>!q||is(g.name+' '+g.artist));
 if(libKind==='album'){findYears();if(albSort==='year')l.sort(byYear)}
 if(sortNow()==='title')l.sort((x,y)=>cmp(x.name,y.name));
 if(sortNow()==='count')l.sort((x,y)=>y.list.length-x.list.length);
 $('lcount').textContent=!l.length&&libKind==='plist'?'':many(l.length,{album:'album',plist:'playlist'}[libKind]||'artiste');
 if(libKind==='plist'&&!q)l.unshift(null);
 paint($('llist'),l,g=>{
  if(!g)return newRow();
  const li=document.createElement('li'),b=document.createElement('button'),a=cover(g),x=label_(g.list[0]||{key:'',name:g.name});li.group=g;
  x.children[0].textContent=g.name;x.children[1].textContent=(g.kind==='album'?['Album',yearOf(g.key),g.artist].filter(Boolean).join(' • '):g.auto?'Playlist automatique':g.kind==='plist'?'Playlist':'Artiste')+' • '+many(g.list.length,'titre');
  b.className='t';b.append(a,x);b.onclick=()=>openPage(g.kind,g.key);li.append(b);return li});
 const old=libKind==='album'&&!every.length&&yt.length>0;
 $('lempty').hidden=l.length>0;$('lsync').hidden=!old||!!q;
 $('lempty').children[0].textContent=q?'Aucun résultat':libKind==='plist'?'':old?'Pas encore d’albums':libKind==='album'?'Aucun album':'Aucun artiste';
 $('lempty').children[1].textContent=q?'Vérifie l’orthographe.':old?'Actualise tes titres likés une fois pour récupérer leurs albums.':'Ils apparaîtront avec tes titres.';
}
// Titres supprimés ou privés, enlevés de « Indisponibles » par Pauline : { id : date }, date négative = remis avec « Annuler ». Partagé entre ses appareils, le geste le plus récent gagne.
const masked=json('masques',{}),goneLeft=()=>json('yt-gone',[]).filter(t=>!(masked[t.id]>0));
function mask(ids,yes=true){const at=Date.now();for(const id of ids)masked[id]=yes?at:-at;set('masques',JSON.stringify(masked));if(layers.includes('lib')&&libKind==='no')drawLib();syncSoon()}
function maskJoin(x){let n=0;for(const [id,at] of Object.entries(x||{}))if(Number.isFinite(at)&&Math.abs(at)>Math.abs(masked[id]||0)){masked[id]=at;n++}if(n){set('masques',JSON.stringify(masked));if(layers.includes('lib')&&libKind==='no')drawLib()}}
function clean(ids){if(!ids.length)return;mask(ids);say(ids.length>1?many(ids.length,'titre')+' enlevés de la liste.':'Titre enlevé de la liste.',()=>mask(ids,false))}
$('lclean').onclick=()=>clean(goneLeft().filter(t=>!t.name).map(t=>t.id));
function drawNo(){
 const q=$('lq').value.trim(),is=matcher(q),l=[...(regroup(),yt).filter(t=>t.no&&!lead.has(t.key)).map(t=>[t,'Seulement sur YouTube Music']),...goneLeft().map(t=>[{...t,key:'yt:'+t.id,name:t.name||'Titre inconnu',lost:1},'Supprimé ou privé'])];
 {const n=goneLeft().filter(t=>!t.name).length;$('lclean').hidden=n<2||!!q;$('lclean').textContent='Enlever les '+n.toLocaleString('fr')+' titres inconnus'}
 const shown=l.filter(([t])=>!q||is(hay(t)));
 $('lcount').textContent=many(l.length,'titre')+' • touche un titre pour l’ouvrir dans YouTube Music';
 paint($('llist'),shown,([t,why])=>{
  const li=document.createElement('li'),b=document.createElement('button'),x=label_(t);x.children[1].textContent=[parts(t).artist,why].filter(Boolean).join(' • ');
  b.className='t';b.append(art(t),x);b.onclick=()=>openMusic(t);li.append(b);if(t.no)li.append(btn('x','Options de '+t.name,'dots',()=>sheet(t)));else if(t.lost)li.append(btn('x','Enlever '+t.name,'x',()=>clean([t.id])));return li});
 $('lempty').hidden=shown.length>0;$('lsync').hidden=true;
 $('lempty').children[0].textContent=q?'Aucun résultat':'Aucun titre indisponible';
 $('lempty').children[1].textContent=q?'Vérifie l’orthographe.':'Les titres que YouTube refuse de lire ici seront rangés dans cette page.';
}
// Même note, sur deux périodes : « moyen » = réactions datées des 3 derniers mois (départ à 100), « long » = la note de toujours.
const MONTHS3=91;let rankSpan=get('rank-span')||'long';
// Les réactions ne sont toutes datées que depuis ce jour. Tant que les 3 mois remontent plus loin, ils couvrent toute la vie de l'appli
// (née le 26 décembre 2026) : les deux classements sont donc le même.
let datedFrom='2026-12-29';
function midNote(){
 const n=dayNo(dayOf(new Date())),m={};
 if(n-MONTHS3<dayNo(datedFrom))return noteOf;
 for(const [d,D] of turns(MONTHS3))if(n-d>=0&&n-d<MONTHS3)for(const [k,[f,,s]] of Object.entries(D))m[k]=(m[k]??1)*1.2**f*.8**s;
 return t=>(under.get(t.key)||[]).reduce((x,u)=>x*(m[u.key]??1),100*(m[t.key]??1));
}
const NUM0=new Intl.NumberFormat('fr',{maximumFractionDigits:0}),NUM1=new Intl.NumberFormat('fr',{maximumFractionDigits:1}); // préparés une fois : bien plus rapide sur des milliers de titres
function drawRank(){
 const long=rankSpan!=='mid',note_=long?noteOf:midNote(),text=n=>'Note '+(n<10?NUM1:NUM0).format(n);
 for(const b of $('lspan').children)b.setAttribute('aria-pressed',(b.dataset.s==='long')===long);
 const q=$('lq').value.trim(),is=matcher(q),round=n=>n<10?Math.round(n*10)/10:Math.round(n);
 // Un numéro par titre. Même note affichée : le plus récemment ajouté passe devant (choix de Pauline).
 const l=newest(shown()).map(t=>[t,note_(t)]).sort((x,y)=>round(y[1])-round(x[1])),order=l.map(x=>x[0]);
 const seen_=l.map((x,i)=>[...x,i+1]).filter(([t])=>!q||is(hay(t)));
 $('lcount').textContent=many(l.length,'titre')+' • en aléatoire : +20 % si tu écoutes 80 %, −20 % si tu passes avant 30 %';
 paint($('llist'),seen_,([t,n,place])=>{const li=row(t,order,'Classement');li.style.counterSet='r '+place;li.querySelector('.s').textContent=[text(n),parts(t).artist].filter(Boolean).join(' • ');return li});
 $('lplay').hidden=!l.length;$('lplay').onclick=()=>start(order,'Classement');
 $('lempty').hidden=seen_.length>0;$('lsync').hidden=true;
 $('lempty').children[0].textContent=q?'Aucun résultat':'Pas encore de classement';
 $('lempty').children[1].textContent=q?'Vérifie l’orthographe.':'Il se remplit tout seul quand tu écoutes ou passes des titres.';
}
function drawPage(kind){
 const p=$(kind),g=oneGroup(kind,pageKey[kind])||{list:[],name:p.querySelector('h1').textContent,artist:''},say_=p.querySelector('.hint'),by=p.querySelector('.byart'),cards=p.querySelector('section:not(#afav)');
 p.querySelector('h1').textContent=g.name;
 if(kind==='album'){readDiscs(g.list).then(y=>{if(y&&layers.includes('album'))drawPages()}).catch(()=>{});g.list=inOrder(g.list)}
 if(g.list.length||kind==='plist')cover({...g,kind},p.querySelector('.hart')).classList.add('hart');p.querySelector('.pdots').hidden=!g.list.length;p.querySelector('.pdots').onclick=()=>groupSheet({kind,key:g.key});
 const long_=g.list.reduce((n,t)=>n+(t.dur||0),0);say_.textContent=({album:'Album • '+(yearOf(g.key)?yearOf(g.key)+' • ':''),plist:'Playlist • '}[kind]||'')+many(g.list.length,'titre')+(long_?' • '+spent(long_):'');
 by.hidden=kind!=='album';by.textContent=g.artist;by.onclick=()=>openPage('artist',artistKey(g.list[0]));
 const id=kind+':'+g.key;p.pageId=id;
 if(kind==='artist'){ // les mieux notés d'abord, quand il y a de quoi choisir
  const f=g.list.length<8?[]:g.list.filter(t=>!t.no&&noteOf(t)>100.5).sort((x,y)=>noteOf(y)-noteOf(x)).slice(0,5),ok=f.length>2;$('afav').hidden=!ok;$('afavs').replaceChildren(...(ok?f.map(t=>row(t,g.list,g.name,id)):[]))}
 paint(p.querySelector(kind==='artist'?'.arows':'.rows'),g.list,t=>row(t,g.list,g.name,id));
 p.querySelector('.pgo').onclick=()=>{if(cur&&queueId===id)return toggle();if(g.list.length)start(g.list,g.name,id)};
 if(kind==='plist'){$('pedit').hidden=$('pfill').hidden=!playlists[g.key];$('pvoid').hidden=g.list.length>0||!playlists[g.key];p.querySelector('.pgo').hidden=p.querySelector('.pshuf').hidden=!g.list.length;return}
 if(kind==='artist')drawGenrePick(g.key);
 if(kind==='artist'){p.querySelector('.pmerge').onclick=()=>openArt(g.name);$('agive').onclick=()=>openGive(g.name)}
 p.querySelector('.pyt').onclick=()=>goMusic('music.youtube.com/search?q='+encodeURIComponent(kind==='album'?g.name+' '+g.artist:g.name));
 const al=kind==='artist'?groups('album').filter(x=>x.list.some(t=>artistKeys(t).includes(g.key))).sort(byYear):[];if(kind!=='plist')findYears();
 cards.hidden=!al.length;
 cards.querySelector('.cards').replaceChildren(...al.map(x=>{
  const b=document.createElement('button'),n=label_(x.list[0]);n.children[0].textContent=x.name;n.children[1].textContent=[yearOf(x.key),many(x.list.length,'titre')].filter(Boolean).join(' • ');
  b.append(art(face(x)),n);b.onclick=()=>openPage('album',x.key);return b}));
}
function drawPages(){steady(drawPages_)}
function drawPages_(){if(layers.includes('lib'))drawLib();if(layers.includes('recap'))drawRecap();for(const k of PAGES)if(layers.includes(k))drawPage(k);mark()}
// Ferme les menus et l'écran du morceau, garde les pages ouvertes dessous : « Retour » y revient. La même sorte de page n'est ouverte qu'une fois.
async function openPage(kind,key){
 while(layers.length&&(layers.includes(kind)||!TABS.concat(PAGES).includes(layers.at(-1))))await back();
 $('nav').before($(kind));pageKey[kind]=key;show(kind);$(kind).scrollTop=0;drawPages();ui();
}
const start=(rows,from,id)=>{setQueue(rows,from,id);load(on('shuf')?pick(rows):rows[0],true)};
// ---------- playlists ----------
// {id : {name, gone: supprimée, at: date du nom, songs:{titre, sous son nom YouTube s'il en a un : [place, date du changement, 1 dedans / 0 retiré]}}}.
// Chaque titre a sa date : deux appareils peuvent changer la même playlist en même temps sans rien perdre.
let playlists=json('playlists',{});
for(const p of Object.values(playlists))if(p.keys){p.songs=Object.fromEntries(p.keys.map((k,i)=>[k,[p.at+i/1e3,p.at,1]]));delete p.keys}
// Deux gestes à la même milliseconde sur deux appareils : tous gardent le même, sinon ils resteraient différents pour toujours.
const later_=(x,y)=>(x?.at||0)>(y?.at||0)||!!x?.at&&x.at===y?.at&&JSON.stringify(x)>JSON.stringify(y);
const inside=p=>Object.entries(p.songs).filter(([,x])=>x[2]).sort(([j,x],[k,y])=>x[0]-y[0]||(j<k?-1:1)).map(([k])=>k),lastOf=p=>Object.values(p.songs).reduce((n,x)=>Math.max(n,x[1]),p.at);
function joinLists(from){ // playlists d'un autre appareil ; vrai si quelque chose a changé
 let new_=false;
 for(const [id,x] of Object.entries(from||{})){
  if(!x?.songs)continue;const p=playlists[id]||={name:x.name,at:0,songs:{}};
  if(x.at>p.at||x.at===p.at&&(x.gone?'':' ')+x.name>(p.gone?'':' ')+p.name){p.name=x.name;p.at=x.at;x.gone?p.gone=true:delete p.gone;new_=true}
  for(const [k,s] of Object.entries(x.songs))if(!p.songs[k]||s[1]>p.songs[k][1]||s[1]===p.songs[k][1]&&String(s)>String(p.songs[k])){p.songs[k]=s;new_=true}
 }
 return new_;
}
function keepLists(p){if(p)p.at=Date.now();set('playlists',JSON.stringify(playlists));drawPages();syncSoon()}
function lists(){
 regroup();const by=byKey(),local=toLocal(),ok=k=>{const x=local(k),t=by.get(leadKey(by.get(x)?.key||x));return t&&!t.no?t:null};
 return Object.entries(playlists).filter(([,p])=>!p.gone).sort(([j,x],[k,y])=>lastOf(y)-lastOf(x)||(j<k?-1:1)).map(([key,p])=>({key,kind:'plist',name:p.name,artist:'',list:[...new Set(inside(p).map(ok).filter(Boolean))]}));
}
// Playlists automatiques : elles se remplissent seules, et ne s'affichent que si elles ont des titres.
function autos(){return steady(autos_)}
function autos_(){
 const l=newest(shown()),sec={},last={},today=dayNo(dayOf(new Date()));
 for(const M of Object.values(allPlays()))for(const [k,[,v]] of Object.entries(M.t))sec[k]=(sec[k]||0)+v;
 for(const M of Object.values(allPlays()))for(const [d,D] of Object.entries(M.j||{})){const n=dayNo(d);for(const k in D)if(D[k]>=30&&!(last[k]>n))last[k]=n}
 return [
  ['auto:appareil','Sur cet appareil',l.filter(t=>t.file||(under.get(t.key)||[]).some(x=>x.file))],
  ['auto:jamais','Jamais écoutés',l.filter(t=>(sec[t.key]||0)<30)],
  ['auto:retrouver','À redécouvrir',l.filter(t=>last[t.key]&&today-last[t.key]>=30&&noteOf(t)>=100)],
 ].filter(x=>x[2].length).map(([key,name,list])=>({key,kind:'plist',auto:true,name,artist:'',list}));
}
const listHas=(id,t)=>{const g=lists().find(g=>g.key===id),k=leadKey(t.key);return !!g&&g.list.some(x=>x.key===k)};
function inList(id,t,yes,quiet){ // ajoute ou retire un titre
 const p=playlists[id],n=Date.now();if(!p)return;const all_=new Set(groupOf(t).flatMap(x=>[x.key,keyOf(x)]));
 if(yes){if(!listHas(id,t))p.songs[keyOf(t)]=[Object.values(p.songs).reduce((m,x)=>Math.max(m,x[0]+1),n),n,1]}else for(const k of all_)if(p.songs[k]?.[2])p.songs[k]=[p.songs[k][0],n,0];if(!quiet)keepLists();
}
const freeName=()=>{const l=new Set(lists().map(g=>g.name));let n=l.size+1;while(l.has('Ma playlist n° '+n))n++;return 'Ma playlist n° '+n};
function newList(name){const id=device+'-'+Date.now().toString(36);playlists[id]={name:name.trim().slice(0,60)||freeName(),songs:{},at:0};keepLists(playlists[id]);return id}
function newRow(){
 const li=document.createElement('li'),b=document.createElement('button'),s=document.createElement('span'),n=document.createElement('span');
 b.className='t';b.id='lnew';s.className='sq';s.innerHTML='<svg aria-hidden="true"><use href="#i-plus"/></svg>';n.className='n';n.textContent='Créer une playlist';b.append(s,n);b.onclick=()=>nameList('');li.append(b);return li;
}
// Donner un nom, le changer, supprimer.
let naming='';
function nameList(id){naming=id;$('ntitle').textContent=id?'Modifier la playlist':'Nouvelle playlist';$('nname').value=id?playlists[id].name:'';$('nname').placeholder=id?'':freeName();$('ndel').hidden=!id;drawOrder();show('namesheet');$('nlist').scrollTop=0;if(!id)$('nname').focus()}
// Ordre des titres d'une playlist : seul le titre déplacé change de place, à sa propre date.
function drawOrder(){
 const id=naming,l=(id&&lists().find(g=>g.key===id)?.list||[]).slice();$('nlist').hidden=$('nhint').hidden=l.length<2;
 $('nlist').replaceChildren(...l.map(t=>{const li=document.createElement('li'),d=document.createElement('div');d.className='t';d.append(art(t),label_(t));li.append(d,grip(li,t,l,x=>placeSong(id,l,x)));return li}));
}
function placeSong(id,l,t){
 const p=playlists[id],songs=p?.songs;if(!songs)return;const name=x=>groupOf(x).flatMap(y=>[y.key,keyOf(y)]).find(k=>songs[k]?.[2]),i=l.indexOf(t),k=name(t),n=Date.now(),at=j=>songs[name(l[j])]?.[0];if(!k)return;
 const a=i>0?at(i-1):at(i+1)-2,b=i<l.length-1?at(i+1):at(i-1)+2,m=(a+b)/2;
 if(m>a&&m<b)songs[k]=[m,n,1];else l.forEach((x,j)=>{songs[name(x)]=[n+j,n,1]});keepLists();
}
$('nform').onsubmit=async e=>{
 e.preventDefault();const n=$('nname').value.trim(),id=naming;$('nname').blur();await back();
 if(!id)return openPage('plist',newList(n));if(n&&playlists[id]&&n!==playlists[id].name){playlists[id].name=n;keepLists(playlists[id])}
};
$('ndel').onclick=async()=>{const p=playlists[naming];await back();if(layers.at(-1)==='plist')await back();p.gone=true;keepLists(p);say('Playlist « '+p.name+' » supprimée.',()=>{delete p.gone;keepLists(p)})};
$('pedit').onclick=()=>playlists[pageKey.plist]&&nameList(pageKey.plist);
// « Ajouter à une playlist » depuis un titre : une case par playlist.
let adding=[],added={}; // titres à ranger ; added : ceux que ce menu vient de mettre dans chaque playlist
const putAll=(id,l,yes)=>{for(const t of l)inList(id,t,yes,true);keepLists()};
function addTo(l,name){adding=l;added={};$('xtitle').textContent='Ajouter « '+name+' » à…';drawAdd();show('addsheet')}
function drawAdd(){
 $('xlist').replaceChildren(...lists().map(g=>{
  const li=document.createElement('li'),b=document.createElement('label'),i=document.createElement('input'),x=label_({key:'',name:g.name});x.children[1].textContent=many(g.list.length,'titre');
  b.className='t set';i.type='checkbox';{const in_=new Set(g.list.map(t=>t.key)),out=adding.filter(t=>!in_.has(leadKey(t.key)));i.checked=!out.length;i.disabled=!out.length&&adding.length>1&&!added[g.key];} // album déjà rangé en entier : rien à faire
  i.onchange=()=>{if(i.checked){const l=adding.filter(t=>!listHas(g.key,t));added[g.key]=l;putAll(g.key,l,true)}else putAll(g.key,added[g.key]||adding,false);x.children[1].textContent=many(lists().find(y=>y.key===g.key).list.length,'titre');say(i.checked?'Ajouté à « '+g.name+' »':'Retiré de « '+g.name+' »')};
  b.append(cover(g),x,i);li.append(b);return li}));
}
$('xnew').onsubmit=e=>{e.preventDefault();const id=newList($('xname').value);$('xname').value='';$('xname').blur();added[id]=adding;putAll(id,adding,true);drawAdd();say('Ajouté à « '+playlists[id].name+' »')};
// « Ajouter des titres » depuis une playlist : la recherche, ou les plus récents.
// Ajouter des titres à un artiste (demande de Pauline) : ils prennent son nom et quittent l'ancien ; les invités restent.
let giveTo='',giveSet=new Set();
const givenArtist=(t,name)=>{const m=/[\s([]+(?:feat|ft|featuring)\b\.?\s*(.+?)[)\]]?$/i.exec(parts(t).artist),l=m?splitNames(m[1]).filter(n=>slug(sameAs(n))!==slug(name)):[];return name+(l.length?' feat. '+l.join(', '):'')};
function openGive(name){giveTo=name;giveSet=new Set();$('fq').value='';drawFill();show('fillsheet');$('fpick').scrollTop=0}
const giveCount=()=>{const n=giveSet.size;$('fok').disabled=!n;$('fok').textContent=n?'Ajouter '+many(n,'titre'):'Choisis un ou plusieurs titres'};
function drawGive(){
 const me=slug(giveTo),q=$('fq').value.trim(),is=matcher(q),here=new Set(oneGroup('artist',me)?.list),l=newest(shown()).filter(t=>!here.has(t)),word=plain(giveTo),near=t=>plain(t.name+' '+parts(t).artist).includes(word);
 const rows=q?l.filter(t=>is(hay(t))):[...l.filter(near),...l.filter(t=>!near(t))]; // d'abord ceux qui parlent de lui
 $('fpick').replaceChildren(...[...giveSet,...rows.filter(t=>!giveSet.has(t)).slice(0,60)].map(t=>{const li=document.createElement('li'),b=document.createElement('label'),i=document.createElement('input');b.className='t set';i.type='checkbox';i.checked=giveSet.has(t);i.onchange=()=>{i.checked?giveSet.add(t):giveSet.delete(t);giveCount()};b.append(art(t),label_(t),i);li.append(b);return li}));
 $('fnone').hidden=rows.length+giveSet.size>0;giveCount();
}
async function rename(t,e){return t.file?saveEdit(t,e):renameYt(t,e)}
async function give(){
 const name=giveTo,me=slug(name),l=[...giveSet],done=[];let bad=0;$('fok').disabled=true;await back();if(l.length>3)say('Ajout de '+many(l.length,'titre')+'…');
 for(const t of l){if(isPulled(t,me)&&artistsAll(t).some(n=>slug(n)===me)){pull(t,[me],false);done.push([t]);continue} // retiré avant : il revient comme il était, un invité reste invité
  const old={title:parts(t).title,artist:parts(t).artist,album:albumOf(t)};try{await rename(t,{...old,artist:givenArtist(t,name)});if(isPulled(t,me))pull(t,[me],false);done.push([t,old])}catch(e){bad++}}
 drawPages();say((done.length?many(done.length,'titre')+' ajouté'+(done.length>1?'s':'')+' à '+name+'.':'')+(bad?' '+many(bad,'fichier')+' pas modifié'+(bad>1?'s':'')+' : réessaie.':''),done.length?async()=>{for(const [t,old] of done)try{old?await rename(t,old):pull(t,[me])}catch(e){}drawPages()}:undefined);
}
function drawFill(){
 $('fillsheet').querySelector('h2').textContent=giveTo?'Ajouter des titres à '+giveTo:'Ajouter des titres';if(giveTo)return drawGive();$('fok').disabled=false;$('fok').textContent='Terminé';
 const id=pageKey.plist,q=$('fq').value.trim(),is=matcher(q),l=newest(shown().filter(t=>!q||is(hay(t)))).slice(0,60),mine=new Set(lists().find(g=>g.key===id)?.list.map(t=>t.key));
 $('fpick').replaceChildren(...l.map(t=>{const li=document.createElement('li'),b=document.createElement('label'),i=document.createElement('input');b.className='t set';i.type='checkbox';i.checked=mine.has(t.key);i.onchange=()=>inList(id,t,i.checked);b.append(art(t),label_(t),i);li.append(b);return li}));
 $('fnone').hidden=l.length>0;
}
$('fq').oninput=drawFill;$('fok').onclick=()=>giveTo?give():back();

// ---------- récap : écoutes faites dans cette appli, gardées sur cet appareil ----------
// plays : { 'AAAA-MM': { t:{clé:[écoutes, secondes]}, h:[secondes par heure], d:{jour:secondes} } }
// Le détail jour par jour est rangé en plus court (z) : les noms des titres une seule fois par mois, puis leurs numéros. Quatre fois moins de place.
function pack(all_){
 const out={};
 for(const [m,M] of Object.entries(all_)){
  const {j,f,s,p,n,...rest}=M,k=[],at=new Map(),z={k},num=x=>{let i=at.get(x);if(i===undefined){at.set(x,i=k.length);k.push(x)}return i};
  for(const L of ['j','f','s','p','n'])if(M[L]){z[L]={};for(const [d,D] of Object.entries(M[L]))z[L][d]=Object.entries(D).flatMap(([x,v])=>[num(x),Math.round(v)])}
  out[m]={...rest,z};
 }
 return out;
}
function unpack(all_){
 for(const M of Object.values(all_||{})){
  if(!M.z)continue;const {k,...z}=M.z;delete M.z;
  for(const L in z){const o=M[L]={};for(const d in z[L]){const l=z[L][d],D=o[d]={};for(let i=0;i<l.length;i+=2)D[k[l[i]]]=l[i+1]}}
 }
 return all_;
}
const plays=unpack(json('plays',{})),playNames=json('plays-noms',{});
const recents=json('recents',[]); // derniers titres écoutés : [titre, date], le plus récent d'abord
let heard=0,counted=false,tickAt=0,wasOn=false,dirty=false,span=get('span')||'month';
const frDay=(d,o)=>d.toLocaleDateString('fr',o).replace(/(^| )1 (?=\p{L})/u,'$11er '); // « 1er janvier »
const two=n=>String(n).padStart(2,'0'),monthOf=d=>d.getFullYear()+'-'+two(d.getMonth()+1),dayOf=d=>monthOf(d)+'-'+two(d.getDate());
// Note : 100 au départ, +20 % quand 80 % du titre a été écouté, −20 % quand on le passe avant 30 %. Une fois par lecture, sans limite.
const notes=json('notes',{});let won=false;
const change=(n,d)=>+(n*(d>0?1.2:.8)).toPrecision(12);
if(get('notes')===null){ // anciens points, convertis une seule fois
 const old=json('points',{});for(const k in old){notes[k]=100;for(let i=Math.abs(old[k]);i>0;i--)notes[k]=change(notes[k],old[k])}
 set('notes',JSON.stringify(notes));
}
// « unrated » : note des titres jamais notés, quand elle n'est plus 100 à cause du recentrage.
let unrated=json('unrated',{});
// « mult » : ce que cet appareil a changé à chaque note (produit de ses ×1,2 et ×0,8). C'est cela qu'on envoie aux autres.
const mult=json('mult',null)||(()=>{const ref=Object.values(unrated)[0]||100,m={};for(const k in notes)m[k]=+(notes[k]/ref).toPrecision(12);return m})();
const ownNote=t=>notes[t.key]??unrated[t.key]??100;
// Titres réunis : leurs votes se cumulent. Chaque note contient déjà le recentrage : on divise par la note de départ pour ne le compter qu'une fois. Un titre jamais noté ne change rien.
const noteOf=t=>{const u=under.get(t.key),l=u?.length?[t,...u].filter(x=>x.key in notes):[];return l.length?l.slice(1).reduce((n,x)=>n*ownNote(x)/zero(),ownNote(l[0])):ownNote(t)};
// La note médiane de la liste reste à 100 : tout est divisé par le même nombre, donc les chances ne changent pas,
// et un nouveau titre, qui arrive à 100, commence toujours au milieu.
function recenter(){
 const l=all(),v=l.map(noteOf).sort((x,y)=>x-y),n=v.length;if(!n)return;
 const m=(v[(n-1)>>1]+v[n>>1])/2;if(Math.abs(m-100)<1e-6)return;
 const to=x=>+(x*100/m).toPrecision(12),next={};
 for(const t of files.concat(yt))if(!(t.key in notes))next[t.key]=to(ownNote(t));
 for(const k in unrated)if(!(k in next)&&!(k in notes))next[k]=to(unrated[k]);
 for(const k in notes)notes[k]=to(notes[k]);
 unrated=next;set('unrated',JSON.stringify(unrated));
}
// Durée connue du titre d'abord : pendant une pub, le lecteur peut donner celle de la pub.
const realLength=()=>cur?.dur||length()||0;
const inAd=()=>!!cur?.id&&!!cur.dur&&length()>0&&Math.abs(length()-cur.dur)>3;
let content=0,posAt=0;
const heardPart=()=>{const n=realLength();return n?content/n:0};
function score(t,d){
 const p=parts(t);notes[t.key]=change(ownNote(t),d);mult[t.key]=change(mult[t.key]??1,d);set('mult',JSON.stringify(mult));recenter();playNames[t.key]=[p.title,p.artist,albumOf(t),t.id||''];
 set('notes',JSON.stringify(notes));dirty=true;remix();if(layers.includes('lib')&&libKind==='rank'){drawLib();mark()}
}
const noteText=t=>'Note '+noteOf(t).toLocaleString('fr',{maximumFractionDigits:noteOf(t)<10?1:0});
// « Suivant » demandé par Pauline (bouton, glissement, casque) ; la fin normale d'un titre ne passe pas par ici.
// Tout est daté, jour par jour : j = secondes, f = écoutes entières (80 % ou plus, même si la fin est passée), s = passées avant 30 %, p = écoutées en partie.
// n = titre lancé hors tirage au sort complet (sans aléatoire, ou en arrière-plan avec seulement les fichiers) : ni +20 % ni −20 % (choix de Pauline).
const DAILY=['j','f','s','p','n'];
let votes=false; // le titre en cours a-t-il le droit de changer sa note ? Décidé au moment où il est lancé.
let deadNet=false;const netOk=()=>navigator.onLine&&!deadNet; // deadNet : le téléphone se croit connecté, mais plus rien ne passe
// Hors écran, YouTube enchaîne seulement s'il y a déjà continué (yt-fond), et s'il n'a pas raté un démarrage depuis une semaine (yt-suite) : un essai raté laisse un silence, et Android peut endormir l'appli.
const ytNext=()=>get('yt-fond')==='oui'&&Date.now()-(+get('yt-suite')||0)>6048e5,filesOnly=()=>!netOk()||document.hidden&&!ytNext(); // ou hors connexion
const fairPlay=()=>on('shuf')&&!filesOnly();
function vote(t,L,d,may=votes){if(may){mark_(L,t.key);score(t,d)}else mark_('n',t.key)}
function mark_(L,k){const d=new Date(),M=plays[monthOf(d)]||={t:{},h:Array(24).fill(0),d:{}},D=(M[L]||={})[dayOf(d)]||={};D[k]=(D[k]||0)+1;dirty=true}
const quick=()=>{const n=realLength();return !!cur&&!won&&heard>0&&!!n&&heardPart()<.3&&time()/n<.3}; // passé avant 30 %
function skip(){
 const t=cur,may=votes,early=quick();
 if(step(1)&&early)vote(t,'s',-1,may);
}
// Certaines pubs avancent sous la durée du morceau : on les reconnaît quand l'horloge retombe à zéro toute seule. Leur temps est retiré des écoutes.
function wasAd(){
 const d=new Date(),M=plays[monthOf(d)],k=cur.key,cut=(o,key,v)=>{if(o?.[key])o[key]=Math.max(0,o[key]-v)};
 if(M&&heard>0){cut(M.t[k],1,heard);cut(M.h,d.getHours(),heard);cut(M.d,dayOf(d),heard);cut(M.j?.[dayOf(d)],k,heard);if(counted)cut(M.t[k],0,1);dirty=true}
 heard=content=0;counted=false;
}
function listen(){
 if(cur?.id&&playing()&&!inAd()&&!won&&posAt>=4&&posAt<=180&&time()<3&&content>0&&Math.abs(content-posAt)<4&&Date.now()-soughtAt>4000)wasAd();
 const now=Date.now(),wall=(now-tickAt)/1000,isOn=!!cur&&playing()&&!inAd();tickAt=now;
 // On compte l'avancée du morceau, pas l'horloge : elle est figée pendant une pub ou un chargement.
 const pos=isOn?time():posAt,moved=pos-posAt,dt=Math.min(wall,moved);posAt=pos;
 if(isOn&&wasOn&&dt>0&&wall<90){ // au-delà, l'appareil dormait
  content+=Math.min(moved,wall*2.2); // vitesse ×2 possible, mais pas un saut dans la barre
  const d=new Date(),M=plays[monthOf(d)]||={t:{},h:Array(24).fill(0),d:{}},x=M.t[cur.key]||=[0,0],p=parts(cur);
  x[1]+=dt;M.h[d.getHours()]+=dt;M.d[dayOf(d)]=(M.d[dayOf(d)]||0)+dt;
  {const D=(M.j||={})[dayOf(d)]||={};D[cur.key]=+((D[cur.key]||0)+dt).toFixed(2)} // secondes de chaque titre, jour par jour
 heard+=dt;dirty=true;
  if(!won&&heardPart()>=.8){won=true;vote(cur,'f',1)}
  if(!counted&&heard>=Math.min(30,(realLength()||60)/2)){counted=true;recents.unshift([keyOf(cur),Date.now()]);recents.length=Math.min(recents.length,150);set('recents',JSON.stringify(recents));x[0]++;playNames[cur.key]=[p.title,p.artist,albumOf(cur),cur.id||'']}
 }
 if(wasOn&&!isOn)saveplays();wasOn=isOn;
}
function saveplays(){if(!dirty)return;dirty=false;set('plays',JSON.stringify(pack(plays),(k,v)=>typeof v==='number'?Math.round(v):v));set('plays-noms',JSON.stringify(playNames))}
setInterval(listen,1000);setInterval(saveplays,15000);addEventListener('pagehide',saveplays);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveplays()});
// Écoutes de cet appareil et des autres, additionnées. Un titre remplacé par un fichier garde partout son nom YouTube.
let others=json('sync-autres',{});for(const x of Object.values(others))unpack(x.plays);
const keepOthers=()=>set('sync-autres',JSON.stringify(Object.fromEntries(Object.entries(others).map(([id,x])=>[id,{...x,plays:pack(x.plays||{})}]))));
const toShared=()=>{const m=new Map(files.filter(t=>t.orig&&!t.orig.hors).map(t=>[t.key,t.orig.key]));return k=>m.get(k)||k};
const sameVideo=(t,id)=>files.filter(x=>x!==t&&x.orig&&!x.orig.hors&&x.orig.id===id).sort((x,y)=>x.key<y.key?-1:1)[0]; // deux fichiers pour une vidéo : tous les appareils prennent le même
const toLocal=()=>{const m=new Map();for(const t of files)if(t.orig&&!t.orig.hors&&!(m.get(t.orig.key)<t.key))m.set(t.orig.key,t.key);return k=>m.get(k)||k};
function addPlays(into,from,key){
 for(const [m,M] of Object.entries(from)){
  const I=into[m]||={t:{},h:Array(24).fill(0),d:{},j:{}};I.j||={};
  for(const [k,[n,sec]] of Object.entries(M.t)){const x=I.t[key(k)]||=[0,0];x[0]+=n;x[1]+=sec}
  M.h.forEach((v,i)=>I.h[i]+=v);
  for(const [d,v] of Object.entries(M.d))I.d[d]=(I.d[d]||0)+v;
  for(const L of DAILY)for(const [d,D] of Object.entries(M[L]||{})){const J=(I[L]||={})[d]||={};for(const [k,v] of Object.entries(D))J[key(k)]=(J[key(k)]||0)+v}
 }
 return into;
}
// Pendant un même affichage, les écoutes de tous les appareils ne sont additionnées qu'une fois.
let steadyOn=0,steadyIs=null;
function steady(f){steadyOn++;try{return f()}finally{if(!--steadyOn)steadyIs=null}}
function allPlays(){if(steadyIs)return steadyIs;const r=sumPlays();if(steadyOn)steadyIs=r;return r}
function sumPlays(){regroup();const o=Object.values(others);if(!o.length&&!lead.size&&!files.some(t=>t.orig))return plays;const local=toLocal(),key=k=>leadKey(local(k)),shared=toShared(),into=addPlays({},plays,k=>key(shared(k))); // deux fichiers pour une vidéo : comptés sur le même que chez les autres appareils ; les siennes aussi : un titre YouTube tenu par un fichier compte avec lui
 for(const x of o)addPlays(into,x.plays||{},key);return into}
function streak(){
 const days=new Set(Object.values(allPlays()).flatMap(M=>Object.keys(M.d).filter(d=>M.d[d]>=30))),d=new Date();let n=0;
 if(!days.has(dayOf(d)))d.setDate(d.getDate()-1); // la journée n'est pas finie
 while(days.has(dayOf(d))){n++;d.setDate(d.getDate()-1)}
 return n;
}
const spent=s=>s<3600?many(Math.max(1,Math.round(s/60)),'minute'):Math.floor(s/3600).toLocaleString('fr')+' h '+two(Math.floor(s/60)%60);
// ---------- évolution du classement (cumul depuis le début de la période choisie) ----------
const INKS=['#ff4f8b','#ffc4d7','#b03a64','#ffffff','#ee8fb0'],inkOf=new Map(); // que du rose (choix de Pauline) : la photo et le nom au bout de la courbe disent qui est qui ; un titre garde sa couleur
let chartPick='';
function history_(sum,keep){
 const days={},base={};for(const k in sum)base[k]=sum[k][1];
 for(const [m,M] of Object.entries(allPlays()))if(keep(m))for(const [d,D] of Object.entries(M.j||{})){days[d]=D;for(const k in D)if(k in base)base[k]-=D[k]}
 const first=Object.keys(days).sort()[0];if(!first)return [];
 // base : écoutes d'avant l'enregistrement par jour, placées au premier jour
 const all_=[];for(let d=new Date(first+'T12:00'),end=dayOf(new Date());dayOf(d)<=end;d.setDate(d.getDate()+1))all_.push(dayOf(d));
 const step_=Math.ceil(all_.length/30),last=all_.length-1,back=Math.max(0,last-7),cum={...base},out=[];
 all_.forEach((day,i)=>{
  for(const [k,v] of Object.entries(days[day]||{}))cum[k]=(cum[k]||0)+v;
  if((last-i)%step_&&i!==back)return;
  const rank={};Object.entries(cum).filter(([,v])=>v>=30).sort((x,y)=>y[1]-x[1]).forEach(([k],r)=>rank[k]=r+1);
  out.push({day,rank,sec:{...cum},week:i===back&&i!==last});
 });
 return out;
}
// Musiques du moment : temps d'écoute des 7 derniers jours (choix de Pauline).
// Le graphique suit les 5 premières : un point par jour sur 30 jours (journées terminées), et un dernier point en direct.
const FADE=7,EVERY=1,POINTS=31,noon=n=>new Date(n*864e5).toISOString().slice(0,10),dayNo=d=>Math.floor(Date.parse(d+'T12:00Z')/864e5);
// Écoutes entières de chaque jour. Avant la version 95 elles n'étaient pas notées : on les déduit du temps écouté (80 % de la durée = 1).
// Les secondes ne servent qu'à départager.
function turns(back=1e9){ // back : nombre de jours utiles
 const from=dayNo(dayOf(new Date()))-back;
 const dur=new Map(files.concat(yt).map(t=>[t.key,t.dur])),out=new Map();
 for(const M of Object.values(allPlays()))for(const d of new Set([...Object.keys(M.j||{}),...Object.keys(M.s||{})])){if(dayNo(d)<from)continue;const D=M.j?.[d]||{};
  const x={};for(const [k,v] of Object.entries(D)){const n=dur.get(k)>20?dur.get(k):210,noted=['f','s','p','n'].some(L=>M[L]?.[d]?.[k]);x[k]=[noted?M.f?.[d]?.[k]||0:Math.floor(v/n+.2),v,0]}
  for(const [k,v] of Object.entries(M.s?.[d]||{}))(x[k]||=[0,0,0])[2]=v;
  out.set(dayNo(d),x)}
 return out;
}
let chart0=dayNo('2027-01-01'); // premier classement (choix de Pauline), calculé avec toutes les écoutes d'avant, même au-delà d'une semaine
const nextChart=()=>{const n=dayNo(dayOf(new Date()));return noon(n<chart0?chart0:n-(n-chart0)%EVERY+EVERY)};
function lately(){
 const days=turns(80);
 const n=dayNo(dayOf(new Date())),out=[];if(!days.size)return out;const first=Math.min(...days.keys());
 for(let i=POINTS-1;i>=0;i--){
  const at=n-(n-chart0)%EVERY-i*EVERY,score={},sec={},rank={};if(at<=first||at<chart0||at>=n)continue;
  const all=at===chart0,add=(k,v)=>{score[k]=(score[k]||0)+v;sec[k]=(sec[k]||0)+v},month=noon(at).slice(0,7);
  if(all)for(const [m,M] of Object.entries(allPlays()))if(m<month)for(const [k,[,v]] of Object.entries(M.t))add(k,v); // mois entiers d'avant
  for(const [d,D] of days)if(d<at&&(all?noon(d).slice(0,7)===month:d>=at-FADE))for(const [k,[,v]] of Object.entries(D))add(k,v);
  Object.keys(score).filter(k=>sec[k]>=30).sort((x,y)=>score[y]-score[x]).forEach((k,r)=>rank[k]=r+1);out.push({day:noon(at),rank,score,all});
 }
 const now=moment_();if(now.length)out.push({day:noon(n),rank:Object.fromEntries(now.map(([k],i)=>[k,i+1])),score:Object.fromEntries(now)});
 return out;
}
// Classement en direct : même calcul que le graphique, avec aujourd'hui, refait pendant l'écoute.
function liveRank(){
 const score={},sec={},n=dayNo(dayOf(new Date()));
 for(const [d,D] of turns(FADE)){const age=n-d;if(age<0||age>=FADE)continue;for(const [k,[,v]] of Object.entries(D)){score[k]=(score[k]||0)+v;sec[k]=(sec[k]||0)+v}}
 return Object.keys(score).filter(k=>sec[k]>=30).sort((x,y)=>score[y]-score[x]).map(k=>[k,score[k]]);
}
let liveSig='';
const moment_=()=>{const by=new Set(files.concat(yt).map(t=>t.key));return liveRank().filter(([k])=>by.has(k))};
let chartFive=null,chartW=0,chartH=0; // taille pour laquelle le graphique est dessiné
const chartRoom=()=>Math.round(Math.min(430,Math.max(250,$('rlive').offsetHeight-330))); // il profite de la hauteur de la liste voisine, en gardant la place du détail affiché quand on le touche
function drawLive(){steady(drawLive_)}
function drawLive_(){
 if(past){$('rlive').hidden=$('rchart').hidden=true;return}
 const by=new Map(files.concat(yt).map(t=>[t.key,t])),heard_=moment_(),full=heard_.length>0;
 const l=heard_.filter(([,v],i)=>i<10||spent(v)===spent(heard_[9][1])); // 10 titres, et tous les ex æquo de la dernière place
 const all_=l.map(([k])=>by.get(k)),five=heard_.slice(0,5).map(x=>x[0]).join();if(five!==chartFive)drawChart();
 const sig=l.map(([k,v])=>k+spent(v)).join();
 $('rlive').hidden=!full;if(sig===liveSig&&$('rlives').children.length===l.length)return;liveSig=sig;
 const nums=[]; // même nombre affiché : même numéro
 $('rlives').replaceChildren(...l.map(([k,v],i)=>{const t=by.get(k),li=document.createElement('li'),b=document.createElement('button'),x=label_(t);x.children[1].textContent=[parts(t).artist,spent(v)+' cette semaine'].filter(Boolean).join(' • ');nums.push(i&&spent(v)===spent(l[i-1][1])?nums[i-1]:i+1);li.style.counterSet='r '+nums[i];
  b.className='t';b.append(art(t),x);b.onclick=()=>{setQueue(all_,'Mes musiques du moment');load(t,true)};li.dataset.key=k;li.track=t;li.append(b);return li}));halves();mark();
}
setInterval(()=>{if(!document.hidden&&layers.at(-1)==='recap')drawLive()},5000);
function drawChart(){
 const lib=new Map(files.concat(yt).map(t=>[t.key,t])),now5=moment_().slice(0,5).map(x=>x[0]),hist=now5.length?lately():[],end=hist.at(-1),top5=now5.map(k=>lib.get(k)),box=$('cbox');$('rchart').hidden=$('duo2').hidden=false;$('cread').replaceChildren();box.replaceChildren();chartFive=now5.join();
 const day=(d,o={day:'numeric',month:'short'})=>frDay(new Date(d+'T12:00'),o),soon=day(nextChart(),{weekday:'long',day:'numeric',month:'long'});
 if(dayNo(dayOf(new Date()))<chart0){$('chint').textContent='Commence le '+soon+'.';return} // rien n'est dessiné avant (choix de Pauline)
 if(!top5.length){$('chint').textContent='Aucune écoute cette semaine.';return}
 $('chint').textContent='Tes 5 premières musiques du moment. Plus c’est haut, plus tu les as écoutées sur 7 jours. Mis à jour tous les jours.';
 const keys=top5.map(t=>t.key),names=top5.map(t=>parts(t).title);
 for(const k of [...inkOf.keys()])if(!keys.includes(k))inkOf.delete(k);
 for(const k of keys)if(!inkOf.has(k))inkOf.set(k,INKS.find(c=>![...inkOf.values()].includes(c)));
 if(!keys.includes(chartPick))chartPick='';
 // Hauteur = temps écouté sur 7 jours. Repères ronds : 3 à 5 lignes selon le plus grand temps.
 const val=(h,k)=>(h.score[k]||0)/60,most=Math.max(1,...hist.flatMap(h=>keys.map(k=>val(h,k)))),step=[1,2,5,10,15,30,60,120,180,300,600,1200,3000,6000].find(m=>most/m<=4)||most,top_=Math.ceil(most/step)*step;
 const PIC=36,GAP=42,Y0=20,Y1=chartH=chartRoom(),W=box.clientWidth,lab=Math.min(200,Math.round(W*.3)),x0=52,xp=W-lab-PIC/2-8,x1=xp-PIC/2-14,H=Y1+38;
 const x=i=>hist.length>1?x0+6+(x1-x0-6)*i/(hist.length-1):x1,y=m=>Y1-(Y1-Y0)*m/top_,clock=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+String(m%60).padStart(2,'0'):'');
 // Photos à la hauteur de leur point ; trop proches, elles s'écartent juste assez pour rester lisibles.
 const at_=keys.map(k=>y(val(end,k)));for(let i=1;i<at_.length;i++)at_[i]=Math.max(at_[i],at_[i-1]+GAP);
 for(let i=at_.length-1,low=Y1;i>=0;i--,low-=GAP)at_[i]=Math.min(at_[i],low);
 const el=(n,a,p)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',n);for(const k in a)e.setAttribute(k,a[k]);p?.append(e);return e};
 const svg=el('svg',{width:W,height:H,role:'img','aria-label':'Classement de '+names.map((n,i)=>n+', '+(i+1)).join(' ; ')});

 for(let m=0;m<=top_;m+=step){el('line',{class:'grid',x1:x0,x2:x1,y1:y(m),y2:y(m)},svg);el('text',{x:x0-8,y:y(m)+4,'text-anchor':'end'},svg).textContent=clock(m)}
 if(hist.length>1)el('text',{x:x0,y:H-2},svg).textContent=day(hist[0].day);el('text',{x:x1,y:H-2,'text-anchor':'end'},svg).textContent=day(hist.at(-1).day);
 const cross=el('line',{class:'cross',y1:0,y2:Y1,visibility:'hidden'},svg);
 const lines=keys.map((k,i)=>{
  const g_=el('g',{},svg);let d='';
  let py=0;hist.forEach((h,n)=>{const X=x(n),Y=y(val(h,k)).toFixed(1),m=n&&(x(n-1)+X)/2;d+=n?'C'+m.toFixed(1)+' '+py+' '+m.toFixed(1)+' '+Y+' '+X.toFixed(1)+' '+Y:'M'+X.toFixed(1)+' '+Y;py=Y}); // courbe douce qui passe exactement par chaque temps
  
  const xm=(x1+xp-PIC/2)/2;d+='C'+xm+' '+py+' '+xm+' '+at_[i]+' '+(xp-PIC/2)+' '+at_[i]; // la même ligne continue jusqu'à la photo
  el('path',{d,stroke:inkOf.get(k)},g_);
  const b=document.createElement('button'),n=document.createElement('span');n.textContent=names[i];b.append(art(top5[i]),n);b.style.cssText='top:'+(at_[i]-PIC/2)+'px;left:'+(xp-PIC/2)+'px;--ink:'+inkOf.get(k);b.onclick=()=>{chartPick=chartPick===k?'':k;light()};box.append(b);
  return [k,g_,b];
 });
 const light=()=>{for(const [k,g_,b] of lines){const off=!!chartPick&&chartPick!==k;g_.classList.toggle('dim',off);b.classList.toggle('dim',off);b.setAttribute('aria-pressed',chartPick===k)}};
 const read=n=>{
  const h=hist[n];cross.setAttribute('x1',x(n));cross.setAttribute('x2',x(n));cross.setAttribute('visibility','visible');
  const head=document.createElement('p'),b=document.createElement('b');b.textContent=day(h.day,{weekday:'long',day:'numeric',month:'long'});head.append(b);
  $('cread').replaceChildren(head,...keys.map((k,i)=>[k,names[i],h.rank[k]]).sort((p,q)=>(p[2]||1e9)-(q[2]||1e9)).map(([k,name,r])=>{
   const p=document.createElement('p'),i=document.createElement('i'),v=document.createElement('b'),s=document.createElement('span');i.style.background=inkOf.get(k);
   v.textContent=r?'n° '+r:'—';s.textContent=name+(r?' • '+spent(h.score[k])+(h.all?' depuis le début':' en 7 jours'):' • pas écouté');p.append(i,v,s);return p}));
 };
 const at=e=>{const px=e.clientX-box.getBoundingClientRect().left;if(px<=x1+12)read(hist.reduce((b,_,n)=>Math.abs(x(n)-px)<Math.abs(x(b)-px)?n:b,0))};
 chartW=W;svg.onpointerdown=at;svg.onpointermove=at;svg.style.cssText='width:'+W+'px;height:'+H+'px';box.prepend(svg);light();
}
// Place gagnée ou perdue depuis 7 jours (ou depuis le premier jour enregistré).
function moved_(hist,k,r){
 const old=hist.find(h=>h.week);if(!old)return null;
 const was=old.rank[k],e=document.createElement('span'),n=was?was-r:0;e.className='mv';
 if(!was)return null; // nouveau dans le classement : rien d'affiché (choix de Pauline)
 if(!n){e.textContent='=';e.setAttribute('aria-label','même place');return e}
 e.classList.toggle('up',n>0);e.innerHTML='<svg aria-hidden="true"><use href="#i-'+(n>0?'up':'fall')+'"/></svg>';e.append(Math.abs(n));e.setAttribute('aria-label',(n>0?'monte de ':'descend de ')+Math.abs(n));return e;
}
// Pages côte à côte (titres, artistes, albums ; moment, évolution) : on glisse de l'une à l'autre. La place prise est toujours celle de la plus grande : rien ne bouge en hauteur (choix de Pauline).
for(const id of ['duo1','duo2']){
 const box=$(id),dots=document.createElement('div'),pages=[...box.children];dots.className='dots';dots.id='dots'+id.at(-1);box.after(dots);
 for(const p of pages){const b=document.createElement('button');b.setAttribute('aria-label',p.querySelector('h2').textContent);b.onclick=()=>box.scrollTo({left:p.offsetLeft-box.offsetLeft,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});dots.append(b)}
 const fit=()=>{
  const l=pages.filter(p=>!p.hidden),w=box.clientWidth;if(box.hidden!==!l.length)box.hidden=!l.length;dots.hidden=l.length<2;if(!l.length||!w)return;
  const at=Math.min(l.length-1,Math.max(0,box.scrollLeft/w));[...dots.children].forEach((b,k)=>{b.hidden=pages[k].hidden;b.setAttribute('aria-pressed',pages[k]===l[Math.round(at)])});
 };
 // Un glissement lent compte aussi : un cinquième de l'écran suffit (Chrome en demande la moitié).
 {let from=0;box.addEventListener('touchstart',()=>{from=Math.round(box.scrollLeft/(box.clientWidth||1))*box.clientWidth},{passive:true});
  box.addEventListener('touchend',()=>{const w=box.clientWidth,d=box.scrollLeft-from;if(w&&Math.abs(d)>w/5&&Math.abs(d)<w*.95)box.scrollTo({left:from+Math.sign(d)*w,behavior:'smooth'})},{passive:true})}
 box.addEventListener('scroll',fit,{passive:true});const o=new ResizeObserver(fit);for(const p of pages)o.observe(p);
 if(id==='duo2'){const o=new ResizeObserver(()=>{const W=$('cbox').clientWidth;if(W&&(W!==chartW||chartH!==chartRoom())&&$('cbox').firstChild)drawChart()});o.observe($('cbox'));o.observe($('rlive'))} // dessiné sans place, écran tourné ou liste voisine changée
 new MutationObserver(fit).observe(box,{subtree:true,attributes:true,attributeFilter:['hidden']});
}
// Tablette : listes en deux colonnes, la première moitié à gauche.
function halves(){for(const id of ['rsongs','rartists','rgenres','ralbums','rlives']){$(id).style.setProperty('--n',Math.max(1,Math.ceil($(id).children.length/2)))}}
// ---------- genres préférés ----------
// Le genre d'un titre est celui de son artiste dans MusicBrainz (base libre, sans compte). Sinon, celui écrit dans le MP3. Jamais deviné.
// genres : {artiste: [genre, jour de la réponse (0 : choisi à la main), moment du dernier choix à la main]} ; genre vide : pas trouvé, redemandé un mois après.
let genres=json('genres',{}),genreBusy=false,genreWait=0;
const FAMILIES=[['K-pop et J-pop',/\b[kjc]-?pop|\bj-?rock/],['Musique de film',/soundtrack|\bscore|film|cinema|bande originale|\bbof?\b|video game|jeu video|anime|musical/],['Latino',/reggaeton|latin|salsa|bachata|cumbia|samba|bossa|urbano|\bmpb\b|merengue|flamenco|tango/],
 ['Classique',/classi(cal|que)|orchest|baroque|opera|symphon|chamber/],['Métal',/metal|deathcore|djent/],['Rap',/hip.?hop|\brap|\btrap\b|\bdrill|grime|boom bap|frapcore/],['Chanson et variété',/chanson|variete/],['Reggae et dancehall',/reggae|dancehall|\bska\b|\bdub\b|ragga/],
 ['Afro et zouk',/afro|amapiano|coupe.decale|highlife|kuduro|zouk|kompa|ndombolo|soukous|zouglou|mbalax/],['R&B et soul',/r ?(&|n|and) ?b\b|rhythm and blues|soul|motown|gospel/],['Rock',/rock|punk|grunge|new wave|shoegaze|\bemo\b/],['Pop',/pop/],['Rock',/^(indie|alternative|alternatif)$/],['Funk et disco',/funk|disco/],
 ['Électro',/electro|house|techno|trance|\bedm\b|dubstep|drum (and|n|&) bass|jungle|ambient|synthwave|hardstyle|garage|trip.?hop|eurodance|dance|future bass|\bidm\b|breakbeat|lo-?fi/],['Jazz et blues',/jazz|blues|swing|bebop/],['Country et folk',/country|folk|bluegrass|americana|celtic/],['Musiques du monde',/\brai\b|arab|orient|world|monde|bollywood|gnawa|chaabi/],['Humour',/comedy|humou?r|parod/]];
const familyOf=x=>FAMILIES.find(([,r])=>r.test(plain(x)))?.[0]||'';
function mainGenre(tags){ // le genre qui a reçu le plus de votes ; un vote nul ne compte que s'il n'y a rien d'autre
 const m={};for(const {name,count} of tags||[]){const f=familyOf(name);if(f)m[f]=(m[f]||0)+Math.max(count,.01)*(f==='Chanson et variété'?3:1)} // « chanson française » est rare et précis : il compte triple
 return Object.entries(m).sort((x,y)=>y[1]-x[1])[0]?.[0]||'';
}
const firstOf=n=>n.split(/\s*(?:,|&|\+|\/)\s*|\s+(?:x|et|and)\s+/i)[0].trim(); // « A & B » inconnu : on demande A
const fileGenre=t=>{const f=fileIn(t);return f?'f:'+tiny(f.key):''};
function genreOf(t){for(const n of artistsAll(t)){const g=genres[slug(n)]?.[0];if(g)return g}return genres[fileGenre(t)]?.[0]||''}
const oneGroup=(kind,key)=>kind==='plist'&&key.startsWith('genre:')?genreGroup(key):groups(kind).find(g=>g.key===key);
const genreGroup=key=>({key,kind:'plist',auto:true,name:key.slice(6),artist:'',list:newest(shown()).filter(t=>genreOf(t)===key.slice(6))});
const newerGenre=(x,m)=>!m||(x[2]||0)>(m[2]||0)||(x[2]||0)===(m[2]||0)&&(!!x[0]>!!m[0]||!!x[0]===!!m[0]&&(x[1]>m[1]||x[1]===m[1]&&x[0]>m[0])); // le dernier choix à la main l'emporte
$('asel').append(...['',...new Set(FAMILIES.map(x=>x[0]))].sort((x,y)=>x.localeCompare(y,'fr')).map(g=>new Option(g||'Automatique',g)));
function drawGenrePick(key){const x=genres[key],auto=!x?.[0]||!!x[1];$('asel').value=auto?'':x[0];$('asel').options[0].text=!auto?'Automatique':x?.[0]?x[0]+' (automatique)':'Non trouvé';
 $('asel').onchange=e=>{genres[key]=[e.target.value,0,Date.now()];set('genres',JSON.stringify(genres));genreWait=0;findGenres();drawPages();syncSoon()}}
let genreAgain=null,genreSig=''; // pendant la recherche, seule cette partie est redessinée, et seulement si elle change : un geste en cours n'est pas coupé
function drawGenres(songs){
 genreAgain=()=>drawGenres(songs);
 const m=new Map();let all_=0,known=0;
 for(const s of songs){all_+=s.sec;const g=genreOf(s.t);if(!g)continue;known+=s.sec;const x=m.get(g)||m.set(g,{g,sec:0,who:new Map()}).get(g),n=mainArtist(s.t);x.sec+=s.sec;const w=x.who.get(n)||x.who.set(n,{sec:0,t:s.t}).get(n);w.sec+=s.sec}
 const l=[...m.values()].sort((x,y)=>y.sec-x.sec),part=x=>{const n=Math.round(x*100);return n<1?'moins de 1 %':n+' %'};
 $('rgenh').textContent=!known?!navigator.onLine?'Les genres seront cherchés au retour d’internet.':genreBusy||!genreWait?'Recherche du genre de tes artistes…':'Aucun genre trouvé pour le moment. Nouvel essai tout seul plus tard.':(genreBusy?'Recherche en cours… ':'')+(known/all_>.995?'':'Genre connu pour '+Math.min(99,Math.round(known/all_*100))+' % de ton écoute. ')+'Touche un genre pour voir ses titres. Source : MusicBrainz.';
 const sig=l.map(x=>x.g+x.sec+[...x.who.keys()]).join()+known;if(sig===genreSig&&$('rgenres').children.length===l.length)return;genreSig=sig;
 // Comme les récaps des grandes applis : le premier en très grand, puis des bandes d'autant plus hautes que le genre est écouté ; les suivants en petites étiquettes.
 $('rgenres').replaceChildren(...l.map((x,i)=>{
  const who=[...x.who].filter(([n])=>n).sort((a,b)=>b[1].sec-a[1].sec),li=document.createElement('li'),b=document.createElement('button'),add=(cl,text)=>{const e=document.createElement('span');e.className=cl;e.textContent=text;b.append(e);return e},share=x.sec/known;
  li.style.setProperty('--h',share.toFixed(3));li.style.setProperty('--i',i);b.onclick=()=>openPage('plist','genre:'+x.g);
  if(!i)add('gtop','Ton genre n° 1');add('n',x.g);add('gpart',part(share));
  if(i<5){add('s',[spent(x.sec),who.slice(0,i?2:3).map(([n])=>n).join(', ')].filter(Boolean).join(' • '));const f=add('gfaces','');f.setAttribute('aria-hidden','true');f.append(...who.slice(0,i?2:3).map(([,w])=>art(w.t)))}
  li.append(b);return li}));
}
if('IntersectionObserver'in window){const o=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)&&$('rgenres').children.length){$('rgenres').classList.add('unfold');o.disconnect()}},{threshold:.15});o.observe($('rgenres'))} // les bandes se déplient une fois, quand on arrive dessus
// Demande les genres manquants, dix artistes à la fois, les plus écoutés d'abord. MusicBrainz souvent occupé : on attend, puis on réessaie plus tard.
async function findGenres(){
 if(genreBusy||!navigator.onLine||Date.now()<genreWait)return;
 const today=dayNo(dayOf(new Date())),old=k=>!genres[k]||!genres[k][0]&&today-genres[k][1]>30,sec={};
 for(const M of Object.values(allPlays()))for(const k in M.t)sec[k]=(sec[k]||0)+M.t[k][1];
 const want=new Map(),lib=shown().sort((x,y)=>(sec[y.key]||0)-(sec[x.key]||0));for(const t of lib)for(const n of artistsOf(t))if(old(slug(n))&&!/^(unknown|inconnu|artiste inconnu|unknown artist|various artists|divers)$/i.test(n))want.set(slug(n),n);
 let changed=false,touched=want.size>0,miss=0;genreBusy=true;const wait=n=>new Promise(r=>setTimeout(r,n)),left=[...want],alone=[];
 const redraw=()=>{set('genres',JSON.stringify(genres));if(layers.includes('recap')&&!document.hidden){genreAgain?.();halves()}};
 try{
  while(left.length||alone.length){
   const some=left.length?left.splice(0,10):[alone.shift()],names=[...new Set(some.flatMap(([,n])=>[n,firstOf(n)]).filter(Boolean))].map(n=>'"'+n.replace(/["\\]/g,' ')+'"').join(' OR ');let d;
   try{const r=await fetch('https://musicbrainz.org/ws/2/artist?fmt=json&limit=100&query='+encodeURIComponent('artist:('+names+') OR alias:('+names+')'),{signal:AbortSignal.timeout(20000)});if(!r.ok)throw 0;d=await r.json();miss=0}
   catch(e){if(++miss>7||!navigator.onLine){genreWait=Date.now()+6e5;break}left.length||some.length>1?left.unshift(...some):alone.unshift(...some);await wait(1500*miss);continue}
   const by=n=>{const k=slug_(n),l=d.artists||[],same=l.filter(a=>slug_(a.name)===k),other=l.filter(a=>a.aliases?.some(x=>slug_(x.name)===k));for(const a of [...same,...other]){const g=mainGenre(a.tags);if(g)return g}return same.length?'':null};
   for(const [k,n] of some){const r=[by(n),by(firstOf(n))],g=r[0]||r[1];if(!g&&r.includes(null)&&some.length>1&&d.count>100){alone.push([k,n]);continue}genres[k]=[g||'',today,...(genres[k]?.[2]?[genres[k][2]]:[])];if(g)changed=true}
   redraw();await wait(1500);
  }
  // Artiste inconnu : le genre écrit dans le MP3, s'il y en a un.
  for(const t of lib){const k=fileGenre(t);if(!k||genres[k]||!(sec[t.key]>=30)||artistsOf(t).some(n=>genres[slug(n)]?.[0])||artistsOf(t).some(n=>want.has(slug(n))&&!genres[slug(n)]))continue;touched=true;
   await (tagLib||=script('jsmediatags.min.js'));const g=await new Promise(ok=>{setTimeout(ok,8000);try{jsmediatags.read(fileIn(t).file,{onSuccess:x=>ok(x.tags.genre),onError:()=>ok()})}catch(e){ok()}});
   genres[k]=[typeof g==='string'?familyOf(g):'',today];if(genres[k][0])changed=true}
 }catch(e){genreWait=Date.now()+6e5}
 genreBusy=false;genreWait=Math.max(genreWait,Date.now()+6e4);if(touched){redraw();if(layers.at(-1)!=='recap')drawPages()}else if(layers.includes('recap'))genreAgain?.();if(changed)syncSoon();
}
setTimeout(()=>findGenres(),20000);
// ---------- année des albums (demande de Pauline) ----------
// Première sortie de l'album dans MusicBrainz ; sinon, l'année écrite dans le MP3. Jamais devinée.
// years : {album: [date « 2021-07-30 » ou « 2021 », jour de la réponse, 1 si MusicBrainz]} ; sans réponse de MusicBrainz : redemandé un mois après.
let years=json('annees',{}),yearBusy=false,yearWait=0;
const yearOf=k=>(years[k]?.[0]||'').slice(0,4),byYear=(x,y)=>{const a=years[x.key]?.[0]||'',b=years[y.key]?.[0]||'';return a===b?0:a>b?-1:1}; // le plus récent d'abord, sans année à la fin
const EDITION=/\s*(?:[(\[][^)\]]*\b(?:deluxe|edition|édition|réédition|remaster(?:ed|isé)?|expanded|extended|anniversary|anniversaire|version|bonus|explicit|clean|soundtrack|bande originale)\b[^)\]]*[)\]]|[-–—:]\s*(?:single|ep|deluxe(?: edition)?))\s*$/i;
const bareAlbum=n=>{let x=n;while(EDITION.test(x)&&x.replace(EDITION,'').trim())x=x.replace(EDITION,'').trim();return x};
function dateIn(found,name,who){ // la date du bon album, '' si connu sans date, null si absent de la réponse
 const w=slug(who),mine=found.filter(g=>(g['artist-credit']||[]).some(a=>[a.name,a.artist?.name].some(n=>n&&slug(sameAs(n))===w)));
 for(const n of [...new Set([slug_(name),slug_(bareAlbum(name))])]){
  const l=mine.filter(g=>slug_(g.title||'')===n||slug_(bareAlbum(g.title||''))===n),rank=g=>((g['secondary-types']||[]).some(x=>/compil|live|remix|demo|interview|spoken|audio/i.test(x))?10:0)+(slug_(g.title)===n?0:4)+({Album:0,EP:1,Single:2}[g['primary-type']]??3);
  const d=l.filter(g=>/^\d{4}/.test(g['first-release-date']||'')).sort((x,y)=>rank(x)-rank(y)||(x['first-release-date']<y['first-release-date']?-1:1))[0];
  if(d)return d['first-release-date'];if(l.length)return ''}
 return null;
}
async function fileYear(g){
 for(const t of g.list.map(fileIn).filter(Boolean).slice(0,3)){
  await (tagLib||=script('jsmediatags.min.js'));const x=await new Promise(ok=>{setTimeout(ok,8000);try{jsmediatags.read(t.file,{onSuccess:x=>ok(x.tags),onError:()=>ok()})}catch(e){ok()}});
  for(const v of [x?.TDOR,x?.TORY,x?.year,x?.TDRC,x?.TDRL,x?.['©day']]){const s=/(?:19|20)\d\d/.exec(typeof v==='string'?v:typeof v?.data==='string'?v.data:'')?.[0];if(s&&+s<=new Date().getFullYear()+1)return s}}
 return '';
}
async function findYears(){
 if(yearBusy||Date.now()<yearWait)return;yearBusy=true;
 const today=dayNo(dayOf(new Date())),wait=n=>new Promise(r=>setTimeout(r,n)),want=groups('album').filter(g=>{const y=years[g.key];return !y||!y[2]&&today-y[1]>30}),left=want.slice(),alone=[];
 const keep=(l,end)=>{set('annees',JSON.stringify(years));if(document.hidden)return;const top=layers.at(-1); // la liste ne bouge pas sous le doigt : redessinée seulement tout en haut, ou à la fin
  if(top==='lib'?libKind==='album'&&(end||$('lib').scrollTop<5):top==='artist'?l.some(g=>g.list.some(t=>artistKeys(t).includes(pageKey.artist))):top==='album'&&l.some(g=>g.key===pageKey.album))drawPages()};
 let miss=0;
 try{
  for(const g of want){if(years[g.key])continue;const y=await fileYear(g);if(y)years[g.key]=[y,0,0]} // tout de suite, même sans internet
  if(want.length)keep(want);
  while((left.length||alone.length)&&navigator.onLine){
   while(genreBusy)await wait(3000);
   const here=layers.includes('artist')?pageKey.artist:'';if(here)left.sort((x,y)=>(artistKey(y.list[0])===here)-(artistKey(x.list[0])===here)); // l'artiste affiché passe d'abord
   const some=left.length?left.splice(0,8):[alone.shift()],q=x=>'"'+x.replace(/["\\]/g,' ')+'"';let d;
   try{const r=await fetch('https://musicbrainz.org/ws/2/release-group?fmt=json&limit=100&query='+encodeURIComponent(some.map(g=>'(releasegroup:('+[...new Set([g.name,bareAlbum(g.name)])].map(q).join(' OR ')+') AND artist:'+q(g.artist)+')').join(' OR ')),{signal:AbortSignal.timeout(20000)});if(!r.ok)throw 0;d=await r.json();miss=0}
   catch(e){left.length||some.length>1?left.unshift(...some):alone.unshift(...some);if(++miss>7||!navigator.onLine)break;await wait(1500*miss);continue}
   for(const g of some){const x=dateIn(d['release-groups']||[],g.name,g.artist);if(x===null&&some.length>1&&d.count>100){alone.push(g);continue}years[g.key]=x?[x,today,1]:[years[g.key]?.[0]||'',today,0]}
   keep(some);await wait(1500);
  }
 }catch(e){}
 yearBusy=false;yearWait=Date.now()+(left.length||alone.length?6e5:6e4);if(want.length)keep(want,true);
}
setTimeout(findYears,40000);
// ---------- récap en image (format des stories), à partager ou à enregistrer ----------
let recapNow=null,recapFile=null;
async function recapImage(r){
 await Promise.all([400,600,800,900].map(w=>document.fonts.load(w+' 40px Figtree')));
 const W=1080,H=1920,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),font=(w,n)=>x.font=w+' '+n+'px Figtree, sans-serif';
 const text=(s,at,y,max)=>{let v=s;while(v&&x.measureText(v+(v===s?'':'…')).width>max)v=v.slice(0,-1);x.fillText(v===s?s:v.trimEnd()+'…',at,y)},box=(l,t,w,h,k)=>{x.beginPath();x.roundRect(l,t,w,h,k)};
 const slow=new Promise(ok=>setTimeout(ok,netOk()?12000:2000,null)); // réseau lent : l'image se fait sans la photo qui manque
 const pics=await Promise.all(r.songs.map(({t})=>Promise.race([slow,(async()=>{try{const own=t.tag?.pic&&(!t.orig||t.engraved)?await square(t.tag.pic).catch(()=>null):null,p=own||(t.id||t.orig?.id?await coverOf(t.id||t.orig.id):t.tag?.pic&&await square(t.tag.pic));return p&&await createImageBitmap(p.blob)}catch(e){return null}})()])));
 let g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#742743');g.addColorStop(.45,'#481829');g.addColorStop(1,'#121212');x.fillStyle=g;x.fillRect(0,0,W,H);
 x.fillStyle='#ee8fb0';font(800,44);x.fillText('Mon récap musique',80,170);x.fillStyle='#fff';font(900,96);text(r.when,80,275,W-160);
 g=x.createLinearGradient(80,340,1000,640);g.addColorStop(0,'#ee8fb0');g.addColorStop(1,'#d0507f');x.fillStyle=g;box(80,340,920,300,36);x.fill();
 x.fillStyle='#000';font(600,42);x.fillText('J’ai écouté',130,420);font(900,128);text(r.time,130,545,820);font(600,38);text(many(r.n[0],'titre')+' • '+many(r.n[1],'artiste'),130,605,820);
 x.fillStyle='#fff';font(800,50);x.fillText('Mes titres',80,740);
 r.songs.forEach(({t},i)=>{const y=780+i*136;x.fillStyle='#ee8fb0';font(800,46);x.fillText(i+1,80,y+76);
  x.save();box(150,y,116,116,12);x.clip();if(pics[i])x.drawImage(pics[i],150,y,116,116);else{x.fillStyle='#8f3556';x.fillRect(150,y,116,116)}x.restore();
  const p=parts(t);x.fillStyle='#fff';font(700,42);text(p.title,300,y+54,700);x.fillStyle='#b3b3b3';font(400,34);text(p.artist,300,y+100,700)});
 const y=780+r.songs.length*136+80;x.fillStyle='#fff';font(800,50);x.fillText('Mes artistes',80,y);
 r.artists.forEach((n,i)=>{const at=y+66+i*58;x.fillStyle='#ee8fb0';font(800,40);x.fillText(i+1,80,at);x.fillStyle='#fff';font(600,40);text(n,150,at,850)});
 return new File([await new Promise(ok=>c.toBlob(ok,'image/png'))],'recap-'+slug(r.when).replace(/[^a-z0-9]+/g,'-')+'.png',{type:'image/png'});
}
$('rshare').onclick=async()=>{
 const r=recapNow;if(!r)return;recapFile=null;$('rimg').hidden=true;$('rwait').hidden=false;$('rwait').textContent='Préparation de l’image…';$('rsend').hidden=$('rsave').hidden=true;show('rsheet');
 try{const f=await recapImage(r);if(r!==recapNow&&layers.at(-1)!=='rsheet')return;recapFile=f;if($('rimg').src)URL.revokeObjectURL($('rimg').src);$('rimg').src=URL.createObjectURL(f);$('rimg').hidden=false;$('rwait').hidden=true;$('rsave').hidden=false;$('rsend').hidden=!navigator.canShare?.({files:[f]})}
 catch(e){$('rwait').textContent='L’image n’a pas pu être créée.'}
};
$('rsend').onclick=async()=>{try{await navigator.share({files:[recapFile]})}catch(e){if(e.name!=='AbortError')say('Partage impossible. Enregistre l’image, puis envoie-la.')}};
$('rsave').onclick=()=>{const l=document.createElement('a');l.href=$('rimg').src;l.download=recapFile.name;document.body.append(l);l.click();l.remove();say('Image enregistrée dans tes téléchargements.')};
let past=''; // mois (2026-12) ou année (2026) passés, choisis avec les flèches ; vide : maintenant
const periods=()=>{const n=span==='year'?4:7,l=new Set([monthOf(new Date()).slice(0,n)]);for(const [m,M] of Object.entries(allPlays()))if(Object.values(M.t).some(x=>x[1]>=30))l.add(m.slice(0,n));return [...l].sort()};
const periodName=x=>x.length===4?x:(m=>m[0].toUpperCase()+m.slice(1))(new Date(x+'-15T12:00').toLocaleDateString('fr',{month:'long',year:'numeric'}));
for(const [id,d] of [['rold',-1],['rnew',1]])$(id).onclick=()=>{const l=periods(),i=l.indexOf(past||l.at(-1))+d;if(!l[i])return;past=i===l.length-1?'':l[i];drawRecap();mark()};
function drawRecap(){steady(drawRecap_);findGenres()}
function drawRecap_(){
 for(const b of $('recap').querySelectorAll('.chips button'))b.setAttribute('aria-pressed',b.dataset.span===span);
 const now=span==='all'?'':past||monthOf(new Date()).slice(0,span==='year'?4:7),sum={},hours=Array(24).fill(0),inSpan=m=>m.startsWith(now),days=new Set(),plist_=now?periods():[];
 $('rwhen').hidden=plist_.length<2;$('rname').textContent=now&&periodName(now);$('rold').disabled=plist_[0]===now;$('rnew').disabled=!past;
 for(const [m,M] of Object.entries(allPlays())){
  if(!inSpan(m))continue;
  for(const [k,[n,sec]] of Object.entries(M.t)){const x=sum[k]||=[0,0];x[0]+=n;x[1]+=sec}
  M.h.forEach((v,i)=>hours[i]+=v);for(const d in M.d)if(M.d[d]>=30)days.add(d);
 }
 const lib=new Map(files.concat(yt).map(t=>[t.key,t]));
 const songOf=k=>{const s=playNames[k]||['Titre retiré','','',''];return lib.get(k)||{key:k,id:s[3]||undefined,name:s[0],artist:s[1],album:s[2],thumb:s[3]?'x':'',gone:!s[3]}};
 const songs=Object.entries(sum).filter(([,x])=>x[1]>=30).map(([k,[n,sec]])=>({t:songOf(k),n,sec})).sort((x,y)=>y.sec-x.sec);
 const top=key=>{const m=new Map();for(const s of songs)for(const [k,name] of key(s.t)){if(!k)continue;const g=m.get(k)||m.set(k,{k,name,t:s.t,sec:0}).get(k);g.sec+=s.sec}return [...m.values()].sort((x,y)=>y.sec-x.sec)};
 const artists=top(t=>artistsOf(t).map(n=>[slug(n),n])),albums=top(t=>[[albumKey(t),albumOf(t)]]),total=hours.reduce((x,y)=>x+y,0);
 const item=(t,name,under,go,round)=>{
  const li=document.createElement('li'),b=document.createElement('button'),a=art(t),x=label_(t);
  if(round){a.classList.add('round');portrait(a,round)}x.children[0].textContent=name;x.children[1].textContent=under;
  b.className='t';b.append(a,x);b.disabled=!go;b.onclick=go;li.append(b);return li};
 const before=!songs.length&&plist_.length>1; // début de mois ou d'année : le moment et le graphique restent affichés
 $('rnone').hidden=songs.length>0;$('rfull').hidden=!songs.length&&!before;$('rfull').classList.toggle('none_',!songs.length);
 $('rnone').children[0].textContent=before?'Rien encore en '+periodName(now).toLowerCase():'Ton récap se prépare';$('rnone').children[1].textContent=before?'Il se remplit dès que tu écoutes un titre ici pendant 30 secondes. Touche la flèche pour revoir '+periodName(plist_.at(-2)).toLowerCase()+'.':'Il se remplit à partir de maintenant, dès que tu écoutes un titre ici pendant 30 secondes.';
 liveSig='';chartFive=null;drawLive();
 if(songs.length){
  $('rmin').textContent=spent(total);
  const part=(f,to)=>hours.slice(f,to).reduce((x,y)=>x+y,0),mood=[['le matin',part(5,12)],['l’après-midi',part(12,18)],['le soir',part(18,23)],['la nuit',part(23,24)+part(0,5)]].sort((x,y)=>y[1]-x[1])[0][0];
  $('rmood').textContent='Surtout '+mood;
  $('rt1').textContent=songs.length.toLocaleString('fr');$('rt2').textContent=artists.length.toLocaleString('fr');{const n=past?days.size:streak();$('rt3').textContent=n;$('rt3').nextElementSibling.textContent=(n>1?'jours ':'jour ')+(past?'de musique':'d’affilée')}
  for(const [id,n,w] of [['rt1',songs.length,'titre'],['rt2',artists.length,'artiste']])$(id).nextElementSibling.textContent=w+(n>1?'s différents':'');
  const best=songs.filter(s=>!s.t.gone).slice(0,50).map(s=>s.t),name='Mes titres les plus écoutés';
  $('rplay').onclick=()=>{if(best.length)start(best,name)};
  recapNow={when:now?periodName(now):'Depuis le début',time:spent(total),songs:songs.slice(0,5),artists:artists.slice(0,5).map(g=>g.name),n:[songs.length,artists.length]};
  const hist=past?[]:history_(sum,inSpan);
  $('rsongs').replaceChildren(...songs.slice(0,10).map((s,i)=>{const li=item(s.t,parts(s.t).title,[parts(s.t).artist,spent(s.sec)].filter(Boolean).join(' • '),s.t.gone?null:()=>{setQueue(best,name);load(s.t,true)});li.dataset.key=s.t.key;if(!s.t.gone)li.track=s.t;const m=moved_(hist,s.t.key,i+1);if(m)li.append(m);return li}));
  $('rartists').replaceChildren(...artists.slice(0,10).map(g=>item(g.t,g.name,spent(g.sec),()=>openPage('artist',g.k),g.k)));
  drawGenres(songs);
  $('ralb').hidden=!albums.length;
  $('ralbums').replaceChildren(...albums.slice(0,10).map(g=>item(g.t,albumOf(g.t),parts(g.t).artist+' • '+spent(g.sec),()=>openPage('album',g.k))));
 }
 halves();
}
for(const b of $('recap').querySelectorAll('.chips button'))b.onclick=()=>{span=b.dataset.span;past='';set('span',span);drawRecap();mark()};

// ---------- lecteur YouTube officiel (la vidéo reste toujours visible) ----------
let player=null,ready=null,token=null;
{const k=json('yt-token',null);if(k&&k.end>Date.now())token=k.t}
const script=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();ko()};document.head.append(s)});
function getPlayer(){
 return ready||(ready=new Promise((ok,ko)=>{
  window.onYouTubeIframeAPIReady=()=>{player=new YT.Player('yt',{width:'100%',height:'100%',playerVars:{playsinline:1,rel:0,controls:0,iv_load_policy:3},
   events:{onReady:()=>ok(player),onAutoplayBlocked:()=>{asked=0;say('Appuie sur Lecture pour reprendre.')},
    onStateChange:e=>{if(!cur?.id)return;if(e.data===1){refusals=0;retry=false;player.unloadModule?.('captions');a.pause();player.setPlaybackRate?.(+$('rate').value)}if(e.data===2)ytPaused();if(e.data===0)ended();ui()},
    onError:e=>refused(e.data)}})};
  setTimeout(()=>{if(!player?.getPlayerState&&cur?.id&&ready)say('YouTube met du temps à répondre : vérifie ta connexion.')},15000);
  script('https://www.youtube.com/iframe_api').catch(()=>{ready=null;if(cur?.id)say('Pas de connexion internet : seuls tes fichiers peuvent être lus.');ko()});
 }));
}
// ---------- étiquettes écrites dans le fichier audio lui-même (MP3, M4A, FLAC), lisibles par tous les lecteurs ----------
const utf8=x=>new TextEncoder().encode(x),glue=(...l)=>{const o=new Uint8Array(l.reduce((n,x)=>n+x.length,0));let i=0;for(const x of l){o.set(x,i);i+=x.length}return o};
const be=(n,size=4)=>Uint8Array.from({length:size},(_,i)=>Math.floor(n/2**(8*(size-1-i)))%256),rd=(b,i,size=4)=>{let n=0;for(let k=0;k<size;k++)n=n*256+b[i+k];return n};
const latin=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
// Anciennes étiquettes d'un MP3 : [version la plus haute, blocs gardés [nom, contenu, réglages], début du son].
const OLD3={TRK:'TRCK',TPA:'TPOS',TYE:'TYER',TCO:'TCON',TP2:'TPE2',TP3:'TPE3',TCM:'TCOM',TBP:'TBPM',TLA:'TLAN',TPB:'TPUB',TCR:'TCOP',TEN:'TENC',TXT:'TEXT',TT1:'TIT1',TT3:'TIT3',TKE:'TKEY',TXX:'TXXX',ULT:'USLT',COM:'COMM'}; // noms de la version 2.2
function oldTags(b){
 const soft=i=>(b[i]&127)<<21|(b[i+1]&127)<<14|(b[i+2]&127)<<7|b[i+3]&127,out=[];let from=0,top=3;
 const thin=x=>{const o=[];for(let i=0;i<x.length;i++){o.push(x[i]);if(x[i]===255&&x[i+1]===0)i++}return Uint8Array.from(o)}; // « désynchronisation » défaite
 while(latin(b,from,3)==='ID3'){
  const v=b[from+3],flags=b[from+5],end=Math.min(b.length,from+10+soft(from+6));let x=b.subarray(from+10,end),i=0;
  if(v<4&&flags&128)x=thin(x);
  if(v>2&&flags&64)i=v===4?(x[0]&127)<<21|(x[1]&127)<<14|(x[2]&127)<<7|x[3]&127:rd(x,0)+4;
  if(v>=2&&v<=4){
   if(v===4)top=4;const h=v===2?6:10,is=k=>k>=x.length||!x[k]||(v===2?/^[A-Z0-9]{3}$/:/^[A-Z0-9]{4}$/).test(latin(x,k,v===2?3:4));
   // Certains logiciels écrivent les tailles de la 2.4 comme en 2.3 : on garde la lecture qui va jusqu'au bout sans se perdre.
   const sizes=k=>[(x[k+4]&127)<<21|(x[k+5]&127)<<14|(x[k+6]&127)<<7|x[k+7]&127,rd(x,k+4)],whole=w=>{let k=i;while(k+h<x.length&&x[k]){if(!/^[A-Z0-9]{4}$/.test(latin(x,k,4)))return false;k+=h+sizes(k)[w]}return k<=x.length&&x.subarray(k).every(c=>!c)},plain=v===4&&!whole(0)&&whole(1);
   while(i+h<x.length&&x[i]&&is(i)){
    let id=latin(x,i,v===2?3:4),n=v===2?rd(x,i+3,3):rd(x,i+4);
    if(v===4&&!plain){const m=sizes(i)[0];if(!((x[i+4]|x[i+5]|x[i+6]|x[i+7])&128)&&(is(i+h+m)||!is(i+h+n)))n=m} // certains logiciels écrivent la taille comme en 2.3
    if(n<1||i+h+n>x.length)break;
    let set=v===2?[0,0]:[x[i+8],x[i+9]],body=x.slice(i+h,i+h+n);i+=h+n;
    if(v===2){if(!(id=OLD3[id]))continue}
    if(v===4&&flags&128&&!(set[1]&2)&&body.some((c,k)=>c===255&&body[k+1]===0))body=thin(body);
    out.push([id,body,set,v]);
   }
  }
  from+=10+soft(from+6)+(v===4&&flags&16?10:0);
 }
 return [top,out,from];
}
function tagMp3(b,g){
 const [ver,old,from]=oldTags(b),safe=n=>[n>>21&127,n>>14&127,n>>7&127,n&127],frames=[],frame=(id,body,set=[0,0])=>frames.push(utf8(id),ver===4?safe(body.length):be(body.length),set,body);
 const text=(id,v)=>{if(!v)return;const u=new Uint8Array(3+v.length*2);u.set([1,255,254]);for(let i=0;i<v.length;i++){const c=v.charCodeAt(i);u[3+i*2]=c&255;u[4+i*2]=c>>8}frame(id,u)};
 text('TIT2',g.title);text('TPE1',g.artist);text('TALB',g.album);
 if(g.pic)frame('APIC',glue([0],utf8('image/jpeg'),[0,3,0],g.pic));
 // le reste est gardé : numéro de piste, année, genre, paroles…
 for(const [id,body,set,v] of old)if(!['TIT2','TPE1','TALB',...(g.pic?['APIC']:[])].includes(id)){if(v===ver)frame(id,body,set);else if(!set[1])frame(id,body)}
 const to=latin(b,b.length-128,3)==='TAG'?b.length-128:b.length,body=glue(...frames),n=body.length;
 if(from>=to)throw new Error('fichier abîmé');
 return glue(utf8('ID3'),[ver,0,0,...safe(n)],body,b.subarray(from,to));
}
function tagFlac(b,g){
 const blocks=[];let i=4,last=false,comments=[],vendor=utf8('lecteur');
 while(!last){
  last=!!(b[i]&128);const type=b[i]&127,n=rd(b,i+1,3),body=b.slice(i+4,i+4+n);i+=4+n;
  if(type===4){const v=new DataView(body.buffer);let k=4+v.getUint32(0,true);vendor=body.slice(4,k);let c=v.getUint32(k,true);k+=4;for(;c--;){const l=v.getUint32(k,true);comments.push(body.slice(k+4,k+4+l));k+=4+l}}
  else if(type!==1&&!(type===6&&g.pic))blocks.push([type,body]);
 }
 const own=[['TITLE',g.title],['ARTIST',g.artist],['ALBUM',g.album]].filter(x=>x[1]),le=n=>be(n).reverse();
 comments=comments.filter(c=>!own.some(([k])=>new TextDecoder().decode(c).toUpperCase().startsWith(k+'='))).concat(own.map(([k,v])=>utf8(k+'='+v)));
 blocks.push([4,glue(le(vendor.length),vendor,le(comments.length),...comments.flatMap(c=>[le(c.length),c]))]);
 if(g.pic)blocks.push([6,glue(be(3),be(10),utf8('image/jpeg'),be(0),be(g.side),be(g.side),be(24),be(0),be(g.pic.length),g.pic)]);
 return glue(utf8('fLaC'),...blocks.flatMap(([t,x],k)=>[[t|(k===blocks.length-1?128:0)],be(x.length,3),x]),b.subarray(i));
}
function tagMp4(b,g){
 const boxes=(x,i=0)=>{const l=[];while(i+8<=x.length){let n=rd(x,i),h=8;if(n===1){n=rd(x,i+8,8);h=16}if(n===0)n=x.length-i;if(n<h||i+n>x.length)throw new Error('fichier abîmé');l.push({t:latin(x,i+4,4),at:i,all:x.subarray(i,i+n),in:x.subarray(i+h,i+n)});i+=n}return l};
 const name=t=>Uint8Array.from(t,c=>c.charCodeAt(0)),box=(t,...p)=>{const c=glue(...p);return glue(be(c.length+8),name(t),c)};
 const top=boxes(b),moov=top.find(x=>x.t==='moov');if(!moov)throw new Error('fichier abîmé');
 const inside=boxes(moov.in),udta=inside.find(x=>x.t==='udta'),u=udta?boxes(udta.in):[],meta=u.find(x=>x.t==='meta'),m=meta?boxes(meta.in,4):[],ilst=m.find(x=>x.t==='ilst');
 const mine={'\xa9nam':g.title&&[1,utf8(g.title)],'\xa9ART':g.artist&&[1,utf8(g.artist)],'\xa9alb':g.album&&[1,utf8(g.album)],covr:g.pic&&[13,g.pic]};
 const items=[...(ilst?boxes(ilst.in):[]).filter(x=>!mine[x.t]).map(x=>x.all),...Object.entries(mine).filter(x=>x[1]).map(([k,[type,v]])=>box(k,box('data',be(type),be(0),v)))];
 const hdlr=box('hdlr',be(0),be(0),name('mdirappl'),be(0,9));
 const newMeta=box('meta',be(0),...(m.some(x=>x.t==='hdlr')?[]:[hdlr]),...m.filter(x=>x.t!=='ilst'&&x.t!=='free').map(x=>x.all),box('ilst',...items));
 const newMoov=box('moov',...inside.filter(x=>x!==udta).map(x=>x.all),box('udta',...u.filter(x=>x!==meta).map(x=>x.all),newMeta));
 // les adresses du son avancent si l'étiquette est écrite avant lui
 const delta=newMoov.length-moov.all.length,shift=(x,base)=>{for(const c of boxes(x)){const o=base+c.at+(c.all.length-c.in.length);
  if(['trak','mdia','minf','stbl'].includes(c.t))shift(c.in,o);
  else if(c.t==='stco'||c.t==='co64'){const w=c.t==='stco'?4:8;for(let k=0,n=rd(c.in,4);k<n;k++){const p=o+8+k*w,v=rd(newMoov,p,w);if(v>moov.at)newMoov.set(be(v+delta,w),p)}}}};
 shift(newMoov.subarray(8),8);
 // fichier en fragments (vidéos YouTube) : chaque fragment dit où est son début dans le fichier ; l'index facultatif de la fin (mfra) est retiré
 const moved=x=>{const o=x.all.slice(),dig=(l,base)=>{for(const c of boxes(l)){const at=base+c.at+(c.all.length-c.in.length);if(c.t==='traf')dig(c.in,at);else if(c.t==='tfhd'&&c.in[3]&1){const v=rd(o,at+8,8);if(v>moov.at)o.set(be(v+delta,8),at+8)}}};dig(x.in,x.all.length-x.in.length);return o};
 return glue(...top.filter(x=>x.t!=='mfra').map(x=>x===moov?newMoov:x.t==='moof'?moved(x):x.all));
}
// Avant la version 135, écrire le titre dans un M4A en fragments décalait ces adresses. Le son est intact : on les remet en face. null : rien à réparer.
function healMp4(b){
 const box=(i,end)=>{let n=rd(b,i),h=8;if(n===1){n=rd(b,i+8,8);h=16}if(n===0)n=end-i;return i+8<=end&&n>=h&&i+n<=end?[latin(b,i+4,4),i+h,i+n]:null},spots=[];
 for(let i=0,x;x=box(i,b.length);i=x[2])if(x[0]==='moof')for(let j=x[1],y;y=box(j,x[2]);j=y[2])if(y[0]==='traf')for(let k=y[1],z;z=box(k,y[2]);k=z[2])if(z[0]==='tfhd'&&b[z[1]+3]&1)spots.push([i,z[1]+8]);
 if(!spots.length)return null;const gap=spots[0][0]-rd(b,spots[0][1],8);
 if(!gap||spots.some(([at,p])=>at-rd(b,p,8)!==gap))return null; // seulement si tout est décalé du même nombre
 const o=b.slice();for(const [at,p] of spots)o.set(be(at,8),p);return o;
}
async function healAll(){
 if(get('m4a-ok')||!db)return;let bad=0;
 for(const t of files.filter(t=>t.rev))try{
  const old=t.file;if(latin(new Uint8Array(await old.slice(0,12).arrayBuffer()),4,4)!=='ftyp')continue;
  const x=healMp4(new Uint8Array(await old.arrayBuffer()));if(!x)continue;
  if(cur===t||!files.includes(t)||t.file!==old){bad++;continue}
  const rev=t.rev;t.file=new File([x],old.name,{type:old.type,lastModified:Date.now()});t.rev=Date.now();
  try{await saveFile(t)}catch(e){t.file=old;t.rev=rev;throw e}syncSoon();
 }catch(e){bad++}
 if(!bad)set('m4a-ok','1');
}
// Pochette YouTube, recadrée en carré comme dans l'appli. Si YouTube refuse la lecture directe, le script Google la lit.
const square=async blob=>{const i=await createImageBitmap(blob),n=Math.min(i.width,i.height),side=Math.min(n,800),c=document.createElement('canvas');c.width=c.height=side;c.getContext('2d').drawImage(i,(i.width-n)/2,(i.height-n)/2,n,n,0,0,side,side);
 return {blob:await new Promise(ok=>c.toBlob(ok,'image/jpeg',.92)),side}};
async function coverOf(id){
 for(const k of ['maxresdefault','hq720','mqdefault'])try{const x=await fetch('https://i.ytimg.com/vi/'+id+'/'+k+'.jpg',{referrerPolicy:'no-referrer',signal:patience(30)});if(x.ok)return await square(await x.blob())}catch(e){break}
 if(script_())try{return await square(new Blob([from64((await ask('pochette',{id})).image)]))}catch(e){}
 return null;
}
const kindOf=b=>latin(b,0,4)==='fLaC'?tagFlac:latin(b,4,4)==='ftyp'?tagMp4:latin(b,0,3)==='ID3'||b[0]===255&&(b[1]&224)===224?tagMp3:null;
const lengthOf=file=>new Promise(ok=>{const u=URL.createObjectURL(file),m=new Audio(),end=x=>{URL.revokeObjectURL(u);ok(x)};m.preload='metadata';m.onloadedmetadata=()=>end(m.duration);m.onerror=()=>end(0);setTimeout(end,8000,0);m.src=u});
// Le fichier réécrit est relu avant de remplacer l'ancien : même durée, et le son se décode au milieu et vers la fin.
const readable=file=>new Promise(ok=>{const u=URL.createObjectURL(file),m=new Audio(),end=x=>{URL.revokeObjectURL(u);m.onerror=m.onseeked=null;m.removeAttribute('src');ok(x)},at=[.5,.9];m.preload='auto';m.muted=true;m.onerror=()=>end(false);setTimeout(end,8000,false);
 const next=()=>{if(!at.length)return end(!m.error&&m.readyState>1);m.currentTime=m.duration*at.shift()};m.onloadedmetadata=()=>isFinite(m.duration)?next():end(false);m.onseeked=next;m.src=u});
async function sameSound(old,file){
 const was=await lengthOf(old),now=await lengthOf(file);if(!now||isFinite(was)&&Math.abs(was-now)>1)throw new Error('durée changée'); // au moindre doute, on garde l'original
 if(!await readable(file)&&await readable(old))throw new Error('son illisible');
}
// t.rev : date de l'écriture dans le fichier. La version la plus récente gagne sur tous les appareils.
// Les infos YouTube ne sont écrites dans le fichier que lorsque la fusion est définitive (60 jours). Avant, le fichier reste intact.
// source(t) : [titre YouTube dont le fichier prend les infos, date de la fusion]
function source(t){
 if(t.orig)return [t.orig,t.le||firstDay];
 const main=lead.get(t.key);if(!main)return null;
 const m=byKey().get(main),y=m?.orig||(under.get(main)||[]).find(x=>x.id);return y?[y,Math.max(tiedAt(t),m?.orig?m.le||firstDay:0)]:null;
}
// L'appareil qui a fait la fusion écrit le premier ; les autres reçoivent son fichier, et n'écrivent eux-mêmes que 3 jours après.
const due=t=>{if(t.engraved||t.kind==='autre')return false;const x=source(t);return !!x&&!daysLeft(x[1]+(t.here?0:3*864e5))};
// Infos corrigées à la main par Pauline : elles passent avant celles de YouTube, partout.
const byHand=t=>t.edit?{title:t.edit.title,artist:t.edit.artist,album:t.edit.album}:{};
let editing=null;
function openEdit(t){editing=t;const p=parts(t);$('etitle').value=p.title;$('eartist').value=p.artist;$('ealbum').value=albumOf(t);$('esave').disabled=false;show('editsheet')}
function showNames(){ // le nom a changé : partout à l'écran, et sur l'écran verrouillé
 if(cur){const p=parts(cur);$('now').textContent=$('mt').textContent=p.title;$('by').textContent=$('ms').textContent=p.artist;document.title=p.title+(p.artist?' • '+p.artist:'');syncMediaSession(true)}
}
function renameYt(t,e){
 renamed[t.id]={...e,at:Date.now()};set('renoms',JSON.stringify(renamed));if(playNames[t.key]){playNames[t.key]=[e.title,e.artist,e.album,t.id];dirty=true;saveplays()}
 know=null;showNames();draw();if(layers.includes('lib')){drawLib();mark()}if(layers.includes('fileq'))drawQueue();if(layers.includes('fusesheet'))drawFused();syncSoon();askAgain();
}
function renameJoin(x){let n=0;for(const [id,r] of Object.entries(x||{}))if(r?.title&&later_(r,renamed[id])){renamed[id]=r;n++}if(n){set('renoms',JSON.stringify(renamed));know=null;showNames();draw()}}
async function saveEdit(t,e){
 const before={edit:t.edit,tag:t.tag,was:t.was,file:t.file,rev:t.rev,dirty:t.dirty};
 try{
  const old=t.file,write=kindOf(new Uint8Array(await old.slice(0,12).arrayBuffer()));
  if(write){
   const file=new File([write(new Uint8Array(await old.arrayBuffer()),{...e,pic:null})],old.name,{type:old.type,lastModified:Date.now()});await sameSound(old,file);
   if(!files.includes(t)||t.file!==old)throw new Error('occupé');
   t.file=file;t.rev=Date.now();
  }
  t.edit={...e,at:Date.now()};t.tag={...t.tag,...e};if(t.was)t.was={...t.was,...e};t.dirty=true;await saveFile(t);
  know=null;showNames();draw();if(layers.includes('fusesheet'))drawFused();syncSoon();askAgain();return !!write;
 }catch(x){Object.assign(t,before);throw x}
}
async function engrave(t){
 const from=source(t);if(!from)return 'plus tard';const y=from[0],mine_=parts(t),yp=parts(y),g=t.orig?{title:mine_.title,artist:mine_.artist,album:albumOf(t)}:{title:yp.title,artist:yp.artist||mine_.artist,album:albumOf(y)||albumOf(t)};
 Object.assign(g,byHand(t));const old=t.file,write=kindOf(new Uint8Array(await old.slice(0,12).arrayBuffer()));if(!write)return 'format';
 const c=await coverOf(y.id);if(!c&&t.rev)return 'photo';
 const pic=c&&new Uint8Array(await c.blob.arrayBuffer()),file=new File([write(new Uint8Array(await old.arrayBuffer()),{...g,pic,side:c?.side})],old.name,{type:old.type,lastModified:Date.now()});
 await sameSound(old,file);
 if(!files.includes(t)||t.file!==old)return 'plus tard';
 const before={file:t.file,rev:t.rev,tag:t.tag,pic:t.engraved};
 t.file=file;t.rev=Date.now();t.engraved=!!c;t.tag={...t.tag,...g,...(c&&{pic:c.blob})};
 try{await saveFile(t)}catch(e){t.file=before.file;t.rev=before.rev;t.tag=before.tag;t.engraved=before.pic;throw e}
 draw();syncSoon();return c?'':'photo';
}
let engraving=false;
async function engraveAll(){
 if(engraving||!db)return;engraving=true;regroup();
 for(const t of files.filter(due)){
  let x;try{x=await engrave(t)}catch(e){x='erreur'}
  if(x==='format'){t.kind='autre';saveFile(t).catch(()=>{})}
 }
 engraving=false;
}
setInterval(engraveAll,36e5);

// Titre refusé par YouTube : on le range dans « Indisponibles » et on passe au suivant, sans toucher à sa note.
let refusals=0;
function refused(code){
 const t=cur;if(!t?.id)return;
 if(![100,101,150].includes(code))return say('YouTube ne peut pas lire ce titre (erreur '+code+').');
 const mine=yt.find(x=>x.key===t.key);if(mine){mine.no='err';set('yt-tracks',JSON.stringify(yt))}
 const other=groupOf(t).find(x=>x!==t&&x.key!==t.key&&!x.no);
 if(other&&++refusals<=5){const k=atKey;links[other.key]={...links[other.key],lu:Date.now()};keepLinks();load(other,true);atKey=leadKey(k);syncSoon();return say('« '+parts(t).title+' » ne se lit plus sur YouTube : l’autre version fusionnée prend le relais.')}
 upnext=upnext.filter(x=>x.key!==t.key);const next=mixAt+1;mixed=mixed.filter((x,i)=>i<next||x.key!==t.key);
 const go=++refusals<=5&&coming().some(x=>x.key!==t.key)&&step(1);
 purge(new Set([t.key]));draw();if(layers.includes('fileq'))drawQueue();
 say('« '+parts(t).title+' » ne se lit pas ici : rangé dans Bibliothèque → Indisponibles.'+(go?'':' Choisis un autre titre.'));
}
const ytOk=()=>cur?.id&&player?.getPlayerState&&player.getVideoData?.()?.video_id===cur.id;
const playing=()=>cur?.id?!!player?.getPlayerState&&player.getPlayerState()===1:!a.paused;
// Titre YouTube demandé, pas encore parti : le bouton montre déjà « pause » et bat doucement.
let asked=0;
const loading=()=>{if(!cur?.id||playing())return false;const s=ytOk()?player.getPlayerState():-1;return s===3||s===-1&&Date.now()-asked<10000};
const time=()=>cur?.id?(ytOk()?player.getCurrentTime():0):a.currentTime;
const length=()=>cur?.id?(ytOk()?player.getDuration():0):(isFinite(a.duration)?a.duration:0);
let soughtAt=0;
const seek=s=>{if(!cur||inAd())return;soughtAt=Date.now();const v=Math.max(0,Math.min(length(),s));if(cur.id){if(ytOk())player.seekTo(v,true)}else if(length())a.currentTime=v};
// État média Android : métadonnées complètes et commandes de l'écran verrouillé.
function syncMediaSession(withMetadata=false){
 if(!('mediaSession'in navigator)||!cur)return;
 try{
  if(withMetadata&&'MediaMetadata'in window){
   const p=parts(cur),yid=cur.id||cur.orig?.id,src=picOf(cur)||(cur.id&&cur.thumb)||(yid?'https://i.ytimg.com/vi/'+yid+'/hqdefault.jpg':'');
   navigator.mediaSession.metadata=new MediaMetadata({title:p.title,artist:p.artist||' ',album:albumOf(cur)||' ',artwork:src?[{src,sizes:'512x512',type:'image/jpeg'}]:[]});
  }
  navigator.mediaSession.playbackState=playing()?'playing':'paused';
  const ad=inAd(),d=ad?realLength():length(),position=ad?posAt:time(),rate=cur.id?(player?.getPlaybackRate?.()||1):(a.playbackRate||1);
  if(d>0&&Number.isFinite(d)&&Number.isFinite(position))navigator.mediaSession.setPositionState({duration:d,playbackRate:rate,position:Math.max(0,Math.min(d,position))});
 }catch(e){}
}

// ---------- lecture commune ----------
let url=null,resume=false;
function savePos(){if(cur?.file&&a.currentTime>0)set('pos:'+cur.key,a.ended?0:a.currentTime)}
let startAt=0;
async function load(t,go,at=0){
 {const f=go&&offFile(t);if(f){if(at){set('pos:'+f.key,at);resume=true}const r=load(f,true,at);atKey=t.key;mark();return r}} // la place dans la liste reste celle du titre
 if(t.id&&go&&!netOk())return say('Pas de connexion internet : seuls tes fichiers peuvent être lus.');
 asked=t.id&&go?Date.now():0;
 startAt=at;retry=false;leave=0;bgTry=t.id&&go&&document.hidden?Date.now():0;
 if(cur&&!won&&heardPart()>=.3)mark_('p',cur.key);
 heard=content=posAt=0;counted=won=false;votes=fairPlay();
 savePos();cur=t;atKey=t.key;if(go)say('');set('last',t.key);
 a.pause();if(player?.pauseVideo)player.pauseVideo();
 $('now').textContent=$('mt').textContent=parts(t).title;$('by').textContent=$('ms').textContent=parts(t).artist;document.title=parts(t).title+(parts(t).artist?' • '+parts(t).artist:'');art(t,$('mart'));{const c=document.querySelector('.cover'),p=picOf(t)||(t.orig?'https://i.ytimg.com/vi/'+t.orig.id+'/mqdefault.jpg':'');c.textContent='';if(p){const i=new Image();i.alt='';i.onerror=orOwn(i,t);i.src=p;c.append(i)}}
 syncMediaSession(true);
 showLike(false);
 if(t.id){
  a.removeAttribute('src');a.load();ui();mark();
  try{const p=await getPlayer();if(cur!==t)return;go?p.loadVideoById(t.id,at):p.cueVideoById(t.id,at);rating()}catch(e){}
 }else{
  if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(t.file);a.src=url;a.playbackRate=+$('rate').value;
  if(go)a.play().catch(e=>{if(e.name!=='NotAllowedError')return;if(document.hidden)for(const n of [1,3,8])setTimeout(()=>{if(cur===t&&a.paused&&!a.currentTime)a.play().catch(()=>{})},n*1000);else say('Appuie sur Lecture.')});
  ui();mark();
 }
 if(layers.includes('fileq'))drawQueue();
}
function toggle(){
 leave=bgTry=0; // pause voulue : elle ne dit rien sur l'arrière-plan
 if(playing()||loading())bgStop('toi');
 if(cur?.id&&!playing()&&(!netOk()||document.hidden&&get('yt-fond')==='non')&&!bgPlays(cur)&&bgStep())return;
 if(!cur){const r=found();if(!r.length)return say('Ajoute d’abord un titre.');setQueue(r,'Titres likés',searchId());return load(r[0],true)}
 if(cur.id&&!playing()&&offFile(cur))return void load(cur,true,time()||startAt);
 if(cur.id){if(player?.getPlayerState?.()===1||loading()&&player?.pauseVideo){asked=0;player.pauseVideo();return}if(!ytOk())return load(cur,true);player.playVideo()}
 else a.paused?a.play().catch(e=>{if(e.name!=='AbortError')say('Ce fichier ne peut pas être lu.')}):a.pause();
}
const on=id=>$(id).getAttribute('aria-pressed')==='true';
// ---------- arrière-plan : on observe si YouTube continue quand l'appli n'est plus à l'écran, sans jamais le forcer ----------
// 'yt-fond' : 'oui' ou 'non', propre à cet appareil, revu à chaque sortie de l'appli avec un titre YouTube en cours.
let leave=0,leavePos=0,bgTry=0;
// 'yt-suite' : moment du dernier titre YouTube qui n'a pas réussi à démarrer hors de l'écran.
const bgFound=v=>{leave=bgTry=0;if(get('yt-fond')!==v)set('yt-fond',v)};
// Titre fusionné dont la version lue est YouTube : sans internet, son fichier joue à sa place (demande de Pauline). Son choix revient avec la connexion.
const offFile=t=>t.id&&!netOk()?(under.get(t.key)||[]).find(x=>x.file):undefined;
const bgPlays=t=>!t.id||!filesOnly()||!!offFile(t);
document.addEventListener('visibilitychange',()=>{if(document.hidden||!bgCut)return;const {t,id}=bgCut;clearTimeout(id);bgCut=null;if(cur===t&&!playing()&&ytOk())player.playVideo()});
document.addEventListener('visibilitychange',()=>{if(bgTry&&!document.hidden&&!playing()&&Date.now()-bgTry>3000)set('yt-suite',Date.now());bgTry=0;leave=document.hidden&&cur?.id&&playing()?Date.now():0;leavePos=leave?time():0});
// Le MP3 n'arrive qu'après 15 secondes (demande de Pauline) : quitter l'appli sans faire exprès ne fait pas perdre la musique en cours. De retour avant, elle reprend où elle en était.
let bgDelay=15000,bgCut=null;
function ytPaused(){ // coupé par YouTube juste après la sortie : un MP3 prend la suite, la musique ne s'arrête pas
 if(!document.hidden||!leave||Date.now()-leave>=12000)return;const now_=Date.now()-leave<4000,t=cur;bgFound('non');
 if(now_){clearTimeout(bgCut?.id);bgCut={t,id:setTimeout(()=>{bgCut=null;if(document.hidden&&cur===t&&!playing()&&!loading())bgStep()||goOn()},bgDelay)}}
}
function goOn(){const l=all(),ok=l.filter(x=>bgPlays(x)&&!x.no),n=get('shuf')==='1'?ok.length&&pick(ok):ok[0];if(n&&l.length>1){setQueue(l,'Titres likés');load(n,true);return true}} // la liste n'a rien qui puisse jouer, ou elle est finie : la musique continue avec les titres likés
setInterval(()=>{
 if(!document.hidden||!cur?.id)return;
 if(leave&&Date.now()-leave>=12000){if(playing()&&(inAd()||time()-leavePos>3))bgFound('oui');else leave=0}
 if(bgTry&&Date.now()-bgTry>=7000){bgTry=0;if(playing())bgFound('oui');else{if(player?.getPlayerState?.()!==3)set('yt-suite',Date.now());if(upnext.concat(queue).some(t=>t!==cur&&bgPlays(t)))step(1);else goOn()}} // titre YouTube qui ne démarre pas en arrière-plan : un fichier prend la suite
},1000);
// Pourquoi la musique s'est arrêtée hors de l'écran : noté pendant la lecture, expliqué au retour dans Paramètres.
let bgSince=0;
function bgNote(){if(document.hidden&&cur&&playing())set('fond',JSON.stringify({d:bgSince,t:Date.now(),y:!!cur.id,n:parts(cur).title,s:syncBusy}))}
function bgStop(q){if(!document.hidden)return;const x=json('fond',null);if(x)set('fond',JSON.stringify({...x,q}))} // arrêt voulu
function bgWhy(closed){
 const x=json('fond',null);if(!x)return;try{localStorage.removeItem('fond')}catch(e){}
 if(x.q||!closed&&(playing()||loading())||closed&&x.t-x.d<2e4)return; // appli fermée juste après l'avoir quittée : c'est voulu
 const min=Math.max(0,Math.round((x.t-x.d)/6e4)),d=new Date(x.t);
 set('fond-dit','Dernier arrêt hors écran : '+frDay(d,{day:'numeric',month:'long'})+' à '+d.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})+', après '+(min?many(min,'minute'):'moins d’une minute')+', pendant « '+x.n+' » ('+(x.y?'YouTube':'MP3')+'). '+
  (closed?'L’appli a été fermée, par toi ou par Android'+(x.s?', pendant une synchronisation':'')+'. Si ce n’est pas toi : Paramètres de la tablette ou du téléphone → Applis → Chrome → Batterie → Sans restriction.':x.y?'YouTube s’est coupé tout seul hors de l’écran.':'La musique a été mise en pause par Android ou par une autre appli.'));
}
const drawWhy=()=>{$('bgwhy').textContent=get('fond-dit')||'';$('bgwhy').hidden=!get('fond-dit')};
document.addEventListener('visibilitychange',()=>{if(document.hidden){bgSince||=Date.now();bgNote()}else{bgSince=0;bgWhy();drawWhy()}});
setInterval(bgNote,5000);
// Prochain titre qui peut jouer en arrière-plan. La place dans la liste ne bouge pas : les titres passés reviennent au retour dans l'appli.
function bgStep(){
 const u=upnext.findIndex(bgPlays),place_=atKey;let t;
 if(u>=0)t=upnext.splice(u,1)[0];
 else{const l=queue.filter(x=>bgPlays(x)&&!x.no),rest=l.filter(x=>x!==cur);if(!l.length)return;
  if(on('shuf'))t=pick(rest.length?rest:l);else{const i=queue.findIndex(x=>x.key===(queue.includes(cur)?cur.key:atKey));t=queue.slice(i+1).find(x=>l.includes(x))||l[0]}}
 if(!t)return;
 load(t,true);atKey=place_;return true;
}
function step(d){
 if(!cur)return;
 if(d>0&&filesOnly()){const o=order(),n=upnext[0]||o[here(o)+1];if(n&&!bgPlays(n)&&bgStep())return true}
 if(d>0&&upnext.length){playNext(0);return true}
 const o=order(),n=o.length,i=here(o);if(!n)return;
 let k=d<0&&leadKey(cur.key)!==leadKey(atKey)&&i>=0?i:i+d;if(on('rep')&&!on('shuf'))k=(k+n)%n;
 if(d<0&&!netOk())while(o[k]&&!bgPlays(o[k]))k--; // hors connexion : le fichier d'avant
 if(o[k]){if(on('shuf'))mixAt=k;load(o[k],true);return true}
}
function ended(){
 const t=cur,k=atKey;if(t?.file)set('pos:'+t.key,0);
 if(sleepEnd){bgStop('veille');setSleep(0);say('Bonne nuit : la musique s’est arrêtée à la fin du titre.');return ui()}
 if(t&&get('rep')==='2'){load(t,true);atKey=k;votes=false;return} // « Répéter ce titre » : ce n'est pas un tirage au sort, la note ne bouge pas
 if(step(1))return;if(get('suite')==='non'||!t)return bgStop('fin');
 goOn();
}
// Précédent : après 3 secondes d'écoute, revient d'abord au début du titre, comme Spotify.
const prev=()=>{if(cur&&time()>3&&length()&&!inAd()){seek(0);ui()}else step(-1)};
// ---------- minuteur de veille ----------
let sleepAt=0,sleepEnd=false;
function setSleep(x){sleepEnd=x==='end';sleepAt=x>0?Date.now()+x*6e4:0;a.volume=1;drawSleep()}
function drawSleep(){
 const on_=sleepEnd||sleepAt>0,m=Math.max(1,Math.ceil((sleepAt-Date.now())/6e4)),left=sleepEnd?'Fin du titre':m+' min';
 $('sleep').classList.toggle('lit',on_);$('sleft').textContent=on_?left:'';$('sleep').setAttribute('aria-label','Minuteur de veille'+(on_?' : '+left:''));
 $('snow').textContent=sleepEnd?'La musique s’arrêtera à la fin du titre.':on_?'La musique s’arrêtera dans '+many(m,'minute')+'.':'';$('soff').hidden=!on_;
}
for(const b of $('sleepsheet').querySelectorAll('button'))b.onclick=()=>{const x=b.dataset.min;setSleep(x==='end'?x:+x);back();say(x==='end'?'La musique s’arrêtera à la fin du titre.':+x?'La musique s’arrêtera dans '+(x==='60'?'1 heure':x+' minutes')+'.':'Minuteur désactivé.')};
$('sleep').onclick=()=>{drawSleep();show('sleepsheet')};
setInterval(()=>{
 if(!sleepAt)return;drawSleep();const left=sleepAt-Date.now();
 if(cur?.file)a.volume=left<8000?Math.max(0,left/8000):1; // un fichier baisse doucement avant de s'arrêter
 if(left>0)return;if(cur&&(playing()||loading())){bgStop('veille');leave=bgTry=asked=0;cur.id?player?.pauseVideo?.():a.pause();say('Bonne nuit : la musique est en pause.')}setSleep(0);
},1000);

// ---------- affichage ----------
function place(){
 const v=$('video'),yt=!!cur?.id,open=!$('np').hidden,seen=yt;
 v.classList.toggle('show',seen);$('mini').classList.toggle('vid',yt);document.body.classList.toggle('vid',yt);
 $('slot').hidden=!yt;document.querySelector('.cover').classList.toggle('gone',yt);
 if(!seen)return;
 const r=menuOpen()?{top:12,left:(innerWidth-56)/2,width:56,height:56}:$(open?'slot':'mslot').getBoundingClientRect();
 Object.assign(v.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px',right:'auto',bottom:'auto',margin:'0',zIndex:open?'5':'2'});
}
function ui(){
 $('mini').hidden=!cur;$('like').hidden=$('mlike').hidden=$('share').hidden=!cur?.id;
 const wait=loading(),p=!!cur&&(wait||playing());for(const id of ['play','mplay'])$(id).classList.toggle('wait',wait);
 if(open_())fitTitle();
 $('play').classList.toggle('on',p);$('play').setAttribute('aria-label',p?'Pause':'Lecture');
 icon($('mplay'),p?'pause':'play');
 for(const k of PAGES)icon($(k).querySelector('.pgo'),p&&!!queueId&&$(k).pageId===queueId?'pause':'play');
 // pendant une pub, la barre reste où en est la musique
 const ad=inAd(),t=cur?ad?posAt:time():0,n=cur?ad?realLength():length():0,v=n?t/n*1000:0;
 $('seek').disabled=ad;document.body.classList.toggle('ad',ad);
 $('dur').textContent=fmt(n);if(!sliding){$('cur').textContent=ad?'Pub':fmt(t);$('seek').value=v;$('seek').style.setProperty('--p',v/10+'%');$('seek').setAttribute('aria-valuetext',fmt(t)+' sur '+fmt(n))}$('bar').style.width=v/10+'%';
 drawOdds();syncMediaSession();
 place();
}
// La chance que ce titre soit tiré au sort dans la liste en cours : sa note divisée par la somme des notes. Rien si l'aléatoire est coupé.
function drawOdds(){
 if(!open_()||!cur)return;const k=leadKey(cur.key),mine=noteOf(queue.find(t=>t.key===k)||cur),sig=on('shuf')?[k,queue.length,mine].join():'';if(sig===oddsSig&&oddsFor===queue)return;oddsSig=sig;oddsFor=queue;
 const l=sig?queue.some(t=>leadKey(t.key)===k)?queue:all():[],sum=l.reduce((n,t)=>n+noteOf(t),0),p=sum&&l.length>1?mine/sum:0;
 $('odds').textContent=p?'Proba '+(p*100).toLocaleString('fr',{maximumSignificantDigits:2})+' %':'';
}
setInterval(()=>{if(cur?.id)ui()},500);
let last=0;
a.ontimeupdate=()=>{if(cur?.file){ui();if(Date.now()-last>3000){last=Date.now();savePos()}}};
a.onloadedmetadata=()=>{const p=+get('pos:'+cur.key);if(resume&&p<a.duration-2)a.currentTime=p;resume=false;ui()};
a.onplay=()=>{retry=false;ui()};a.onpause=()=>{savePos();ui()};a.onended=ended;
let broken=0;
a.onerror=()=>{ // fichier abîmé : la musique continue avec le suivant (5 de suite au plus)
 if(!cur?.file||!a.getAttribute('src'))return;const n=parts(cur).title,go=++broken<=5&&coming().length+upnext.length>0&&step(1);
 say('« '+n+' » ne peut pas être lu : le fichier est abîmé ou son format n’est pas accepté.'+(go?' Je passe au suivant.':''));
};
a.addEventListener('playing',()=>{broken=0});
$('play').onclick=$('mplay').onclick=toggle;
$('prev').onclick=prev;$('next').onclick=$('mnext').onclick=skip;
// Le doigt sur la barre montre l'endroit ; le morceau n'y va qu'une fois, quand on lâche.
let sliding=false;
$('seek').oninput=e=>{sliding=true;const v=e.target.value;e.target.style.setProperty('--p',v/10+'%');$('cur').textContent=fmt(v/1000*length())};
$('seek').onchange=e=>{sliding=false;seek(e.target.value/1000*length());ui()};
for(const k of ['pointercancel','blur'])$('seek').addEventListener(k,()=>{sliding=false});
$('rate').value=get('rate')||'1';
$('rate').onchange=e=>{set('rate',e.target.value);a.playbackRate=+e.target.value;player?.setPlaybackRate?.(+e.target.value)};
const flag=(id,v)=>{for(const e of id==='shuf'?[$('shuf'),$('lshuf'),...document.querySelectorAll('.pshuf')]:[$(id)])e.setAttribute('aria-pressed',v);set(id,v?'1':'0');if(id==='shuf')mixFor=null;if(layers.includes('fileq'))drawQueue()};
flag('shuf',get('shuf')==='1');$('shuf').onclick=()=>flag('shuf',get('shuf')!=='1');
// Répéter : non, la liste, ce titre.
const setRep=n=>{flag('rep',n>0);set('rep',n);icon($('rep'),n===2?'repeat1':'repeat');$('rep').setAttribute('aria-label',['Répéter : non','Répéter la liste','Répéter ce titre'][n])};
setRep(+get('rep')||0);$('rep').onclick=()=>{const n=((+get('rep')||0)+1)%3;setRep(n);say(['Répétition arrêtée','La liste se répète','Ce titre se répète'][n])};
$('suite').checked=get('suite')!=='non';$('suite').onchange=e=>set('suite',e.target.checked?'oui':'non');
for(const e of [$('lshuf'),...document.querySelectorAll('.pshuf')])e.onclick=()=>flag('shuf',get('shuf')!=='1');
$('open').onclick=()=>show('np');
$('close').onclick=back;
// Glisser à gauche ou à droite change de titre ; glisser vers le bas réduit l'écran du morceau.
function swipe(el,down){
 let x,y;
 el.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
 el.addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
  if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))dx<0?skip():step(-1);
  else if(down&&dy>90&&dy>2*Math.abs(dx)&&$('np').scrollTop<=0)back();
 },{passive:true});
}
// Titre trop long pour l'écran du morceau : il défile doucement.
let fitted='';const open_=()=>!$('np').hidden;
function fitTitle(){
 const e=$('now'),k=e.textContent+innerWidth;if(k===fitted)return;fitted=k;e.classList.remove('long');const over=e.scrollWidth-e.clientWidth;
 if(over>2){e.style.setProperty('--over',-over-4+'px');e.style.setProperty('--t',Math.max(5,over/22+3)+'s');e.classList.add('long')}
}
// Appui long sur un titre : ses options. Glisser un titre vers la droite : file d'attente.
{let g=null,timer=0,eat=0;const end=()=>{clearTimeout(timer);const x=g;g=null;if(x?.mode==='slide'){x.li.classList.remove('slide','far');x.sw.remove()}return x};
 document.addEventListener('touchstart',e=>{
  end();const li=e.target.closest?.('li');if(!li?.track&&!li?.group||e.touches.length>1)return;const me=g={li,x:e.touches[0].clientX,y:e.touches[0].clientY,mode:''};
  timer=setTimeout(()=>{if(g===me&&!me.mode){me.mode='held';navigator.vibrate?.(12);li.track?sheet(li.track):groupSheet(li.group)}},480);
 },{passive:true});
 document.addEventListener('touchmove',e=>{
  if(!g||g.mode==='held')return;const dx=e.touches[0].clientX-g.x,dy=Math.abs(e.touches[0].clientY-g.y);
  if(!g.mode){
   if(dy>10||dx<-10)return void end();if(dx<14||dx<1.5*dy)return;if(!g.li.track||g.li.track.no)return void end();
   clearTimeout(timer);g.mode='slide';g.li.classList.add('slide');g.sw=document.createElement('span');g.sw.className='sw';g.sw.innerHTML='<svg aria-hidden="true"><use href="#i-queue"/></svg>';g.li.append(g.sw);
  }
  g.d=Math.min(110,Math.max(0,dx-14));const far=g.d>64;if(far&&!g.li.classList.contains('far'))navigator.vibrate?.(8);g.li.classList.toggle('far',far);g.li.style.setProperty('--d',g.d+'px');
 },{passive:true});
 document.addEventListener('touchend',()=>{const x=end();if(!x?.mode)return;eat=Date.now();if(x.mode==='slide'&&x.d>64)enqueue(x.li.track)},{passive:true});
 document.addEventListener('touchcancel',end,{passive:true});
 document.addEventListener('click',e=>{if(Date.now()-eat<350){eat=0;e.preventDefault();e.stopPropagation()}},true); // le doigt qu'on relève n'est pas un toucher
 document.addEventListener('contextmenu',e=>{const li=e.target.closest?.('li');if(!li?.track&&!li?.group)return;e.preventDefault();if(!g&&!menuOpen())li.track?sheet(li.track):groupSheet(li.group)}); // clic droit sur ordinateur
}
// Clavier : espace, flèches (10 secondes), Échap, / pour chercher.
document.addEventListener('keydown',e=>{
 if(layers.includes('jplay'))return; // pendant le blind test, le clavier sert au jeu
 if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Escape'&&layers.length){e.preventDefault();return void back()}
 if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;
 if(e.key===' '&&e.target.tagName!=='BUTTON'&&cur){e.preventDefault();toggle()}
 else if((e.key==='ArrowRight'||e.key==='ArrowLeft')&&cur&&!menuOpen()){e.preventDefault();seek(time()+(e.key==='ArrowRight'?10:-10));ui()}
 else if(e.key==='/'&&!layers.length){e.preventDefault();$('q').focus()}
});
// Hors connexion : les titres YouTube sont grisés, la musique continue avec les fichiers.
const netState=()=>document.body.classList.toggle('off',!netOk());netState();
// Un titre YouTube bloqué : s'il n'y a plus de réseau, son fichier prend la suite au même endroit, sinon le prochain titre lisible.
let stuck=0,probing=false,probeAt=0;
const probe=()=>fetch('sw.js',{method:'HEAD',cache:'no-store',signal:patience(6)}).then(()=>true,()=>false); // HEAD : jamais servi par la copie de l'appareil
function setDead(v){if(deadNet===v)return;deadNet=v;netState();if(!v){syncSoon();auto()}}
setInterval(async()=>{
 if(probing)return;
 if(deadNet&&Date.now()-probeAt>15000){probing=true;const y=await probe();probing=false;probeAt=Date.now();if(y)setDead(false);return}
 const s=ytOk()?player.getPlayerState():-1,wait=!!cur?.id&&!playing()&&(s===3||s===-1&&asked>0);
 if(!wait){stuck=0;return}stuck||=Date.now();const n=Date.now()-stuck;
 if(n<(navigator.onLine?10000:2500))return;
 const t=cur;if(navigator.onLine&&!deadNet){probing=true;const y=await probe();probing=false;probeAt=Date.now();stuck=0;if(y||cur!==t||playing())return;setDead(true)}
 stuck=0;const p=time()||startAt;
 if(offFile(t)){const k=atKey;load(t,true,p);atKey=k;return say('Plus de connexion : la musique continue avec ton fichier.')}
 if(upnext.concat(queue).some(x=>x!==t&&bgPlays(x))&&step(1))say('Plus de connexion : la musique continue avec tes fichiers.');else{asked=0;say('Pas de connexion internet.')}
},1000);
addEventListener('offline',()=>{netState();if(yt.length)say(files.length?'Hors connexion : la musique continue avec tes fichiers.':'Pas de connexion internet.')});
addEventListener('online',()=>{deadNet=false;netState();syncSoon();auto()});
swipe($('mini'));swipe($('stage'),true);
// Un seul bouton Lecture : il défile avec la page puis reste collé en haut (style.css). Seul le bandeau derrière lui apparaît, en fondu suivant le doigt.
const band=()=>{const top=parseFloat(getComputedStyle($('mix')).top),v=Math.max(0,Math.min(1,(scrollY-document.querySelector('main>.actions').offsetTop+top)/16+1)),s=$('stick');s.style.opacity=v;s.style.visibility=v?'visible':'hidden';s.querySelector('span').style.opacity=Math.max(0,v*3-2)};
addEventListener('scroll',band,{passive:true});addEventListener('resize',band);
$('np').onscroll=place;addEventListener('resize',place);{let w=innerWidth;addEventListener('resize',()=>{if(innerWidth!==w){w=innerWidth;if(layers.includes('recap')){drawRecap();mark()}}})}addEventListener('pagehide',savePos);
if('mediaSession'in navigator)for(const [k,f] of Object.entries({play:()=>{if(!playing())toggle()},pause:()=>{if(playing()||loading())toggle()},previoustrack:prev,nexttrack:skip,seekbackward:()=>seek(time()-10),seekforward:()=>seek(time()+10),seekto:d=>seek(d.seekTime)}))try{navigator.mediaSession.setActionHandler(k,d=>{if(!layers.includes('jplay'))f(d)})}catch(e){}

// ---------- fichiers du téléphone ----------
const store=m=>db.transaction('t',m).objectStore('t');
// Chrome ferme parfois cette mémoire après une longue veille : elle se rouvre seule, sinon plus rien ne s'enregistrerait.
function stay(base,name,put){base.onclose=()=>{const again=()=>{const r=indexedDB.open(name,1);r.onsuccess=()=>{put(r.result);stay(r.result,name,put)};r.onerror=()=>setTimeout(again,5000)};again()}}
$('files').onchange=e=>{
 for(const f of e.target.files){
  const t={key:f.name+'|'+f.size,name:f.name.replace(/\.[^.]+$/,''),file:f,at:Date.now()};
  if(files.some(x=>x.key===t.key))continue;
  files.push(t);
  if(db)try{const r=store('readwrite').put(t);r.transaction.onabort=()=>say('Pas assez de place : ce fichier ne sera pas gardé après fermeture.')}catch(x){say('Fichier non gardé après fermeture.')}
 }
 e.target.value='';draw();measure();syncSoon();
};
// Un titre en remplace un autre : note, écoutes, date d'ajout et place dans la file passent de l'un à l'autre.
function moveTo(from,to){
 const o=from.key,n=to.key,votes=mult[n]??1,rated=o in notes||votes!==1,note=+(ownNote(from)*votes).toPrecision(12),plain_=unrated[o],both=+((mult[o]??1)*(mult[n]??1)).toPrecision(12);
 for(const m of [notes,unrated,mult]){delete m[n];delete m[o]}
 if(rated)notes[n]=note;else if(plain_!==undefined)unrated[n]=plain_;if(both!==1)mult[n]=both;
 for(const M of Object.values(plays)){const x=M.t[o];if(x){const y=M.t[n]||[0,0];M.t[n]=[y[0]+x[0],y[1]+x[1]];delete M.t[o]}for(const L of DAILY)for(const D of Object.values(M[L]||{}))if(D[o]){D[n]=+((D[n]||0)+D[o]).toFixed(2);delete D[o]}}
 const p=parts(to);if(playNames[o]||playNames[n]){playNames[n]=[p.title,p.artist,albumOf(to),to.id||''];delete playNames[o]}
 set('notes',JSON.stringify(notes));set('unrated',JSON.stringify(unrated));set('mult',JSON.stringify(mult));dirty=true;saveplays();
 // si le titre d'arrivée était déjà dans la liste, il ne doit pas y être deux fois
 const same=mixFor===queue,swap=t=>t===from?to:t;
 queue=(queue.includes(from)?queue.filter(t=>t!==to):queue).map(swap);mixed=mixed.map(swap);upnext=upnext.map(swap);if(same)mixFor=queue;
 if(atKey===o)atKey=n;
}
// Avant une fusion, on note la part du titre YouTube : à la séparation, chacun retrouve la sienne.
// Ce qui a été écouté depuis la fusion reste au fichier, puisque c'est lui qui jouait.
let zeroFor=null,zeroAt=100;
const parts_=json('fusions',{}),zero=()=>{if(zeroFor!==unrated){zeroFor=unrated;const v=Object.values(unrated).sort((x,y)=>x-y);zeroAt=v[v.length>>1]||100}return zeroAt}; // la note de départ la plus courante : un titre arrivé hier peut avoir la sienne
const votesOf=k=>Object.values(json('sync-mult',{})).reduce((n,x)=>n*(x[k]??1),mult[k]??1);
function remember(y,t){
 const o=y.key,p={};
 for(const [m,M] of Object.entries(plays)){const x={t:[...(M.t[o]||[0,0])]};for(const L of DAILY){x[L]={};for(const [d,D] of Object.entries(M[L]||{}))if(D[o])x[L][d]=D[o]}if(M.t[o])p[m]=x}
 parts_[t.key]={o,p,m:mult[o]??1,ry:ownNote(y)/votesOf(o)/zero(),rt:ownNote(t)/votesOf(t.key)/zero()};set('fusions',JSON.stringify(parts_));
}
const forget=t=>{delete parts_[t.key];set('fusions',JSON.stringify(parts_))};
function giveBack(t,y){
 const s=parts_[t.key],o=y.key,k=t.key;moveTo(t,y);if(!s||s.o!==o)return;
 for(const [m,M] of Object.entries(plays)){
  const all_=M.t[o],own=s.p[m]?.t||[0,0];if(!all_)continue;
  const mine=[Math.min(own[0],all_[0]),Math.min(own[1],all_[1])],rest=[all_[0]-mine[0],all_[1]-mine[1]];
  if(mine[0]||mine[1])M.t[o]=mine;else delete M.t[o];if(rest[0]||rest[1]>.5)M.t[k]=rest;
  for(const L of DAILY)for(const [d,D] of Object.entries(M[L]||{}))if(D[o]){const a=Math.min(D[o],s.p[m]?.[L]?.[d]||0),b=+(D[o]-a).toFixed(2);if(a)D[o]=a;else delete D[o];if(b>.5)D[k]=b}
 }
 if(Object.values(plays).some(M=>M.t[k])){const p=parts(t);playNames[k]=[p.title,p.artist,albumOf(t),'']}
 const both=mult[o]??1,ref=zero(),rest=+(both/s.m).toPrecision(12);delete mult[o];if(s.m!==1)mult[o]=s.m;if(Math.abs(rest-1)>1e-9)mult[k]=rest;
 for(const [x,q] of [[o,s.ry],[k,s.rt]]){const v=votesOf(x),n=+(ref*q*v).toPrecision(12);delete notes[x];delete unrated[x];if(Math.abs(v-1)>1e-9)notes[x]=n;else if(Math.abs(n-100)>1e-6)unrated[x]=n}
 forget(t);recenter();for(const [n,v] of [['notes',notes],['unrated',unrated],['mult',mult]])set(n,JSON.stringify(v));dirty=true;saveplays();
}
const ytKept=()=>new Set(files.map(t=>t.orig?.id).filter(Boolean)); // titres YouTube remplacés par un fichier
let swapOn=false;
async function replaceBy(y,f,mine){
 const key=mine?.key||f.name+'|'+f.size,known=mine||files.find(x=>x.key===key);
 if(known?.orig)return say('Ce fichier remplace déjà un autre titre.');
 if(!mine)say('Remplacement en cours…');
 const own=known?.tag||await readTag(f);if(!yt.includes(y))return say('Ce titre n’est plus dans ta liste.');
 const t=known||{key,name:f.name.replace(/\.[^.]+$/,''),file:f},p=parts(y),at=cur===y?time()||startAt:0;
 t.was={title:own.title||'',artist:own.artist||'',album:own.album||'',...(own.pic&&{pic:own.pic})}; // infos d'origine, rendues si on annule
 t.tag={title:p.title,artist:p.artist||own.artist||'',album:albumOf(y)||own.album||'',...byHand(t),...(own.pic&&{pic:own.pic})};
 t.thumb=y.thumb;t.at=y.at||0;t.orig={...y};t.le=Date.now();t.here=true;if(t.solo){t.solo=t.solo.filter(i=>i!==y.id);if(!t.solo.length)delete t.solo}t.dirty=true;syncSoon();
 remember(y,t);moveTo(y,t);if(!known)files.push(t);
 yt=yt.filter(x=>x!==y);set('yt-tracks',JSON.stringify(yt));
 if(db)try{const q=store('readwrite').put(t);q.transaction.onabort=()=>say('Pas assez de place : ce fichier ne sera pas gardé après fermeture.')}catch(x){say('Fichier non gardé après fermeture.')}
 if(cur===y){const k=[heard,content,counted,won,votes],place_=atKey;won=true; // même morceau : pas une nouvelle écoute
 if(at)set('pos:'+key,at);resume=true;load(t,swapOn);atKey=place_;[heard,content,counted,won,votes=votes]=k;posAt=at}
 t.engraved=false;if(mine)return;
 draw();measure();say('Titre remplacé par ton fichier. Tu as 60 jours pour les séparer.');
}
// Le titre YouTube revient et le fichier reste, sous son propre nom. Ces deux-là ne seront plus rapprochés.
async function unswap(t){
 const y=t.orig,old=t.file,g=t.was||{};if(!y)return;
 t.solo=[...new Set([...(t.solo||[]),y.id])];t.engraved=false;t.dirty=true;
 delete t.orig;delete t.le;delete t.thumb;delete t.was;t.tag={...g,...byHand(t)};t.at=Date.now();giveBack(t,y);
 const twin=sameVideo(t,y.id); // un autre fichier tient déjà cette vidéo : elle ne revient pas en double
 if(twin)moveTo(y,twin);else if(!yt.some(x=>x.id===y.id)){yt.unshift(y);set('yt-tracks',JSON.stringify(yt))}
 if(cur===t){$('now').textContent=$('mt').textContent=parts(t).title;$('by').textContent=$('ms').textContent=parts(t).artist;atKey=y.key}
 draw();
 try{
  await saveFile(t);const write=t.rev&&kindOf(new Uint8Array(await old.slice(0,12).arrayBuffer()));
  if(write){
   const c=g.pic&&await square(g.pic).catch(()=>null),p=parts(t),file=new File([write(new Uint8Array(await old.arrayBuffer()),{title:p.title,artist:p.artist,album:albumOf(t),pic:c?new Uint8Array(await c.blob.arrayBuffer()):null,side:c?.side})],old.name,{type:old.type,lastModified:Date.now()});
   await sameSound(old,file);if(files.includes(t)&&t.file===old){t.file=file;t.rev=Date.now();await saveFile(t)}
  }
 }catch(e){}
 syncSoon();
}

// La version 69 pouvait réunir deux titres YouTube sous un même fichier : ils sont de nouveau à part.
function unmore(){
 const l=files.filter(t=>t.more);if(!l.length)return;
 for(const t of l){for(const y of t.more)if(!yt.some(x=>x.id===y.id))yt.unshift(y);delete t.more;t.dirty=true;saveFile(t).catch(()=>{})}
 set('yt-tracks',JSON.stringify(yt));
}
// Titres réunis sous une seule ligne, avec « Séparer » pour chacun.
// Une fusion se défait pendant 60 jours, puis elle est définitive. Celles faites avant la version 73 comptent à partir de sa première ouverture.
const DAYS=60,firstDay=+get('fusion-debut')||(()=>{const n=Date.now();set('fusion-debut',n);return n})();
const daysLeft=since=>Math.max(0,Math.ceil(DAYS-(Date.now()-since)/864e5));
const tiedAt=t=>{
 const x=links[t.key]?.to?links[t.key]:links[keyOf(t)];if(x?.to)return x.since||firstDay;
 const m=leadKey(t.key),s=[m,...(under.get(m)||[]).map(u=>u.key)].map(k=>links[k]?.to&&links[k].since).filter(Boolean);return s.length?Math.min(...s):t.le||firstDay;
};
// Une fusion définitive ne laisse plus de trace à l'écran : ni icône, ni liste (choix de Pauline). Les titres restent réunis.
const origLeft=t=>t.orig&&!t.orig.hors?daysLeft(t.le||firstDay):0;
const undoable=t=>origLeft(t)>0||(under.get(t.key)||[]).some(u=>daysLeft(tiedAt(u))>0||origLeft(u)>0);
// Passé ce délai, le souvenir des écoutes d'avant ne sert plus.
function forgetOld(){let n=0;for(const t of files)if(t.orig&&parts_[t.key]&&!daysLeft(t.le||firstDay)){delete parts_[t.key];n++}if(n)set('fusions',JSON.stringify(parts_))}
const groupOf=t=>{regroup();const m=byKey().get(leadKey(t.key))||t;return [m,...(under.get(m.key)||[])]};
const keyOf=t=>t.orig&&!t.orig.hors?t.orig.key:t.key;
function keepLinks(){
 set('liens',JSON.stringify(links));regroup();
 // la file en cours ne garde que la ligne principale
 const by=byKey(),same=mixFor===queue,to=l=>l.map(t=>lead.has(t.key)&&t!==cur?by.get(lead.get(t.key)):t),once=l=>[...new Set(l)];
 queue=once(to(queue));mixed=to(mixed);upnext=to(upnext);if(same)mixFor=queue;if(lead.has(atKey)&&cur?.key!==atKey)atKey=lead.get(atKey);
 draw();
}
function tie(list,main){const at=Date.now();for(const t of list)for(const k of new Set([t.key,keyOf(t)]))if(t!==main||links[k])links[k]={...(links[k]?.lu&&{lu:links[k].lu}),...(t===main?{to:'',at}:{to:keyOf(main),at,since:links[k]?.to?links[k].since||firstDay:at})}}
// Réunit autant de titres qu'on veut. S'il y a un fichier et un titre YouTube, le fichier prend aussi ses infos et sa photo.
async function joinAll(list,quiet){
 const l=[...new Set(list.flatMap(groupOf))];let f=l.find(t=>t.orig)||l.find(t=>t.file);const y=l.find(t=>t.id);
 if(f&&!f.orig&&y&&!chosen(l)?.id&&cur!==y&&cur!==f){await replaceBy(y,f.file,f);l.splice(l.indexOf(y),1);delete links[y.key]}
 f||=list[0];if(l.length>1)tie(l,f);for(const t of l)if(t.file&&!t.here){t.here=true;await saveFile(t)}
 if(!quiet){keepLinks();syncSoon()}return f;
}
const twinsOf=t=>groupOf(t).filter(x=>x!==t&&x.orig&&x.orig.key===t.orig?.key); // autres fichiers fusionnés avec la même vidéo
// Choisit la version lue d'un groupe. y : le titre YouTube dont le fichier t avait pris la place ; il redevient un titre du même groupe.
async function pickPlayed(t,y){
 const l=groupOf(t),at=Date.now();let main=t;
 if(y){
  const since=t.le||firstDay,added=t.at,twins=twinsOf(t).map(x=>[x,x.le||firstDay,x.at]);await unswap(t);t.at=added;for(const [x,,at_] of twins){await unswap(x);x.at=at_}main=yt.find(x=>x.id===y.id);if(!main){keepLinks();return t} // la synchronisation vient de changer ce groupe
  tie([...l,main],main);
  links[t.key].since=since;await saveFile(t);for(const [x,le] of twins){if(links[x.key])links[x.key].since=le;await saveFile(x)}
 }else if(t.file&&!t.orig){ // retour au fichier : il reprend les infos et la photo du titre YouTube, sans repartir pour 60 jours
  const z=l.find(x=>x.id&&t.solo?.includes(x.id));
  if(z){const since=tiedAt(t);swapOn=cur===z&&playing();delete links[z.key]?.lu;await replaceBy(z,t.file,t);t.le=since;if(l.length>2)tie(l.filter(x=>x!==z),t);await saveFile(t)}
 }
 for(const k of new Set([main.key,keyOf(main)]))links[k]={...links[k],at,lu:at};
 keepLinks();syncSoon();return main;
}
async function apart(t){ // t quitte son groupe, les autres restent ensemble
 const g=groupOf(t),rest=g.filter(x=>x!==t),at=Date.now();
 if(rest.length>1)tie(rest,rest[0]);else if(rest[0])for(const k of [rest[0].key,keyOf(rest[0])])if(links[k])links[k]={to:'',at};
 for(const k of new Set([t.key,keyOf(t)]))links[k]={to:'',at,...(k===t.key&&t.orig&&{seul:1})};
 keepLinks();syncSoon();
}
async function apartOrig(t){ // le titre YouTube d'un fichier s'en va, le fichier garde le reste du groupe
 const y=t.orig,g=groupOf(t),twins=twinsOf(t);await unswap(t);refuse(t,y);for(const x of twins)await unswap(x);if(g.length>1){tie(g,g[0]);links[y.key]={to:'',at:Date.now()}}
 keepLinks();syncSoon();
}
// ---------- infos des fichiers retrouvées sur YouTube, même hors des J'aime ----------
// YouTube accepte 100 recherches par jour : le lecteur avance un peu chaque jour. Il ne garde qu'un résultat sûr (même titre, même auteur,
// même version, même durée à 3 s près) et le propose dans « fusions à valider » ; après un oui, c'est définitif (choix de Pauline).
let looking=false;
// Un fichier sans auteur est cherché par son titre seul, sauf les noms automatiques (mémo vocal, message audio, « Piste 3 »…).
const clearName=t=>{const k=readings(t)[0]?.k||'';return /\p{L}{3}/u.test(k)&&!/^(track|piste|titre|audio|aud|ptt|rec|record(ing)?|enregistrement|voix|voice|memo|vocal|whatsapp|unknown|inconnu|sans titre|untitled)\b/.test(k)};
// Fichiers dont il ne manque que l'album : une seule recherche chacun, après les autres.
const asked_=t=>t.trouve&&!t.orig&&!t.solo?.includes(t.trouve.id||t.trouve); // proposé, pas encore de réponse
const toAlbum=()=>files.filter(t=>!t.alb&&!asked_(t)&&t.tag&&!albumOf(t)&&t.dur>40&&t!==cur&&(t.cherche||source(t))&&readings(t).some(x=>x.who.length));
const toLook=()=>{regroup();const ask_=new Set(doubts.flatMap(listOf)),l=files.filter(t=>!t.orig&&!ask_.has(t)&&(!t.cherche||t.edit?.at>t.cherche||t.cherche<1798385597871&&slug(parts(t).artist)!==slug(rawParts(t).artist))&&t.tag&&t.dur>40&&t!==cur&&!source(t)&&(readings(t).some(x=>x.who.length)||clearName(t)));
 l.sort((x,y)=>!!(x.tag.pic&&x.tag.artist)-!!(y.tag.pic&&y.tag.artist));return deviceName==='Tablette'?l.reverse():l}; // les moins complets d'abord ; chaque appareil part d'un bout
const results=l=>l.map(([id,name,ch,dur,alb])=>({key:'yt:'+id,id,name,artist:ch.replace(/ - Topic$/,''),dur,album:alb||undefined,top:/ - Topic$/.test(ch)}));
// Album du même morceau (même titre, même auteur, même version) dans une autre vidéo trouvée, la durée la plus proche d'abord.
function albumFrom(t,l){
 const v=versions(t.name+' '+parts(t).title),mine_=readings(t);
 return results(l).filter(y=>y.album&&versions(y.name)===v&&readings(y).some(a=>mine_.some(b=>a.k===b.k&&samePeople(a.who,b.who)))).sort((x,y)=>Math.abs(x.dur-t.dur)-Math.abs(y.dur-t.dur))[0]?.album||'';
}
// YouTube confirme qui est l'auteur : corrige un nom « Titre - Auteur » lu à l'envers, même si aucune vidéo n'a la bonne durée.
function setRight(t,l){
 if(t.edit||t.orig||t.tag?.artist&&t.tag?.title&&slug(t.tag.artist)!==slug(t.tag.title))return false;const p=nameSides(t.name);if(!p)return false;
 const hit=([who,what])=>results(l).some(y=>{const k=core(what);return k&&readings(y).some(a=>a.k===k)&&samePeople(people(y.artist),people(who))}),a=hit(p),b=hit([p[1],p[0]]);
 if(a===b)return false;t.tag={...t.tag,artist:a?p[0]:p[1],title:a?p[1]:p[0]};return true;
}
function sameSong(t,l){
 const v=versions(t.name+' '+parts(t).title),mine_=readings(t);
 if(!mine_.some(x=>x.who.length)){ // sans auteur : seulement un morceau officiel, et si tous les résultats de même titre et de même durée sont du même auteur
  const c=results(l).filter(y=>y.dur&&Math.abs(y.dur-t.dur)<=3&&versions(y.name)===v&&readings(y).some(a=>a.k===mine_[0]?.k)),y=c.find(y=>y.top&&Math.abs(y.dur-t.dur)<=2);
  return y&&c.every(x=>readings(x).some(a=>samePeople(a.who,people(y.artist))))?y:undefined;
 }
 return results(l)
  .filter(y=>y.dur&&Math.abs(y.dur-t.dur)<=3&&versions(y.name)===v&&readings(y).some(a=>mine_.some(b=>a.k===b.k&&samePeople(a.who,b.who))))
  .sort((x,y)=>y.top-x.top||Math.abs(x.dur-t.dur)-Math.abs(y.dur-t.dur))[0]; // le morceau officiel avant un clip
}
// Titre trouvé par la recherche : proposé à Pauline, rien n'est changé avant son accord (31 décembre 2026).
function claim(t,y,l){const {top,...z}=y;t.trouve={...z,album:y.album||albumFrom(t,l||[])||undefined}}
// Elle a dit oui à un titre absent de ses J'aime : ses infos et sa photo vont dans le fichier, définitivement.
async function fillFrom(t,y){
 if(!files.includes(t)||t.orig)return;const own=t.tag||{};t.was={title:own.title||'',artist:own.artist||'',album:own.album||'',...(own.pic&&{pic:own.pic})};
 t.tag={title:y.name,artist:y.artist||own.artist||'',album:y.album||own.album||'',...byHand(t),...(own.pic&&{pic:own.pic})};
 t.orig={...y,hors:true};delete t.trouve;t.thumb=true;t.le=Date.now()-DAYS*864e5;t.here=true;t.engraved=false;t.alb||=Date.now();t.dirty=true;know=null;await saveFile(t);if(cur===t)showNames();
}
async function lookUp(){
 if(looking||measuring||!script_()||!navigator.onLine||document.hidden||!db||Date.now()<(+get('cherche-pause')||0))return;
 looking=true;let found=0,albums=0,turned_=false;
 try{
  for(let t;!document.hidden;){
   const whole=toLook()[0];t=whole||toAlbum()[0];if(!t)break;const p=parts(t),name=(p.artist+' ').trimStart()+p.title.replace(/^\d{1,3}\s*[-._)]+\s*/,'');
   const l=(await ask('chercher',{texte:name.slice(0,120)})).titres;if(!files.includes(t)||whole&&t.orig)continue;
   t.alb=Date.now();t.dirty=true;
   if(setRight(t,l))turned_=true;
   if(whole){const y=sameSong(t,l);t.cherche=Date.now();delete t.trouve;if(y&&(!t.solo?.includes(y.id)||changes()(t)>saidNo(t,y))){claim(t,y,l);t.alb=undefined;found++;await saveFile(t);if(found%5===1)drawDoubts();drawLook();await new Promise(r=>setTimeout(r,1500));continue}}
   if(!albumOf(t)){const al=albumFrom(t,l);if(al){t.tag={...t.tag,album:al};if(t.orig)t.engraved=false;albums++}}
   await saveFile(t);if(found&&found%10===0)draw();drawLook();await new Promise(r=>setTimeout(r,1500));
  }
 }catch(e){
  // limite du jour atteinte : elle repart à minuit, heure de Californie (9 h en France)
  const n=new Date();n.setUTCHours(8,30,0,0);if(n<=Date.now())n.setUTCDate(n.getUTCDate()+1);
  set('cherche-pause',/quota/i.test(e.message)?+n:Date.now()+(old_(e)?6*36e5:6e5));set('cherche-etat',/quota/i.test(e.message)?'limite':old_(e)?'script':'');
 }
 looking=false;if(turned_&&!albums){draw();syncSoon()}if(albums){draw();engraveAll();syncSoon();say(albums>1?albums+' albums retrouvés sur YouTube.':'1 album retrouvé sur YouTube.')}if(found){drawDoubts();syncSoon();say(found>1?found+' titres trouvés sur YouTube Music, à valider.':'1 titre trouvé sur YouTube Music, à valider.',()=>$('hpair').onclick(),'Voir')}
 drawLook();
}
function drawLook(){
 const n=toLook().length+toAlbum().length,k=files.filter(t=>t.orig?.hors).length,st=get('cherche-etat'),wait=Date.now()<(+get('cherche-pause')||0);
 $('lookstat').textContent=!script_()||!n&&!k?'':'Infos retrouvées sur YouTube : '+many(k,'fichier')+'. '+(n?many(n,'fichier')+' à chercher'+(wait&&st==='script'?' : le script Google est à mettre à jour.':wait&&st==='limite'?', la suite demain (100 recherches par jour).':'.'):'Recherche terminée.');
}
if(get('cherche-etat')==='script'){set('cherche-pause',0);set('cherche-etat','')} // le script a pu être mis à jour entre-temps
setTimeout(lookUp,15000);setInterval(lookUp,6e4);
let fused=null,picking=false;
function openFused(t){fused=t;drawFused();show('fusesheet')}
function drawFused(){
 const g=groupOf(fused),rows=[],seen=new Set(),line=(x,name,under_,go,since,on_,pick_)=>{const left=since?daysLeft(since):0;if(go){under_+=left?' • séparable '+left+' j':' • fusion définitive';if(!left)go=null}const li=document.createElement('li'),d=document.createElement(pick_?'button':'div'),l=label_(x);l.children[0].textContent=name;l.children[1].textContent=(on_?'Version lue • ':'')+under_;d.className='t';d.append(art(x),l);li.append(d);li.classList.toggle('lu',!!on_);
  if(pick_){d.setAttribute('aria-label','Lire cette version : '+name);d.onclick=async()=>{if(picking)return;picking=true;try{fused=await pick_();drawFused();say('Cette version sera lue à partir de maintenant.')}finally{picking=false}}}
  if(go){const b=document.createElement('button');b.className='pill';b.textContent='Séparer';b.setAttribute('aria-label','Séparer '+name);b.onclick=async()=>{await go();fused=g.find(x=>undoable(groupOf(x)[0]));if(fused)drawFused();else await back();say('« '+name+' » est de nouveau à part.')};li.append(b)}return li};
 for(const t of g){
  if(t!==g[0]&&!daysLeft(tiedAt(t))&&!origLeft(t))continue; // définitif : effacé de la liste
  const on_=t===g[0],go=on_?null:()=>apart(t),since=go&&tiedAt(t),pick_=on_||t.no?null:()=>pickPlayed(t);
  if(t.file){rows.push(line({key:t.key,name:t.name,tag:t.orig?t.was:t.tag},t.edit?.title||(t.orig?t.name:parts(t).title),'Fichier'+(t.dur?' • '+fmt(t.dur):''),go,since,on_,pick_));rows.at(-1).append(btn('x','Modifier les infos du fichier','pencil',()=>openEdit(t)));if(origLeft(t)&&!seen.has(t.orig.key)&&seen.add(t.orig.key))rows.push(line(t.orig,parts(t.orig).title,'YouTube • '+sub(t.orig),()=>apartOrig(t),t.le||firstDay,false,t.orig.hors||t.orig.no?null:()=>pickPlayed(t,t.orig)))}
  else rows.push(line(t,parts(t).title,'YouTube • '+sub(t),go,since,on_,pick_));
 }
 $('flist').replaceChildren(...rows);
}
// Choix des titres à réunir : les plus ressemblants d'abord, ou la recherche.
let joinTo=null,joinSet=new Set();
function openJoin(t){joinTo=t;joinSet=new Set();$('jq').value='';$('jtitle').textContent='Fusionner « '+parts(t).title+' » avec…';drawJoin();show('joinsheet');$('jlist').scrollTop=0}
function drawJoin(){
 const q=plain($('jq').value.trim()),mine=new Set(groupOf(joinTo)),k=new Set(readings(joinTo).map(x=>x.k)),who=readings(joinTo)[0]?.who||[],words=new Set([...k].join(' ').split(' ').filter(w=>w.length>2)),l=all().filter(t=>!mine.has(t));
 const near=t=>{const r=readings(t);return (r.some(x=>k.has(x.k))?100:0)+(r.some(x=>samePeople(x.who,who))?10:0)+(r[0]?.k||'').split(' ').filter(w=>words.has(w)).length*15};
 const is=matcher(q),rows=q?l.filter(t=>is(hay(t))):l.map(t=>[t,near(t)]).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]).map(x=>x[0]),picked_=[...joinSet];
 $('jlist').replaceChildren(...picked_.concat(rows.filter(t=>!joinSet.has(t)).slice(0,50)).map(t=>{
  const li=document.createElement('li'),b=document.createElement('label'),i=document.createElement('input'),x=label_(t);x.children[1].textContent=(t.file?'Fichier':'YouTube')+(sub(t)?' • '+sub(t):'');
  b.className='t set';i.type='checkbox';i.checked=joinSet.has(t);i.onchange=()=>{i.checked?joinSet.add(t):joinSet.delete(t);joinCount()};b.append(art(t),x,i);li.append(b);return li}));
 $('jnone').hidden=rows.length+picked_.length>0;joinCount();
}
const joinCount=()=>{const n=joinSet.size;$('jok').disabled=!n;$('jok').textContent=n?'Fusionner '+many(n+1,'titre'):'Choisis un ou plusieurs titres'};
$('jq').oninput=drawJoin;
// Fusion d'artistes : les noms ressemblants d'abord, ou la recherche. Toujours séparable.
let artTo='',artSet=new Set(),artName=false;
// Deuxième étape, demandée par Pauline : quel nom garder pour les artistes réunis.
function nameArt(){
 const l=groups('artist').filter(g=>artSet.has(g.key)),me=slug(artTo),by=new Map(groups('artist').map(g=>[g.key,g])),names=new Map();
 for(const n of [artTo,...l.map(g=>g.name),...Object.values(merged).filter(x=>x.to&&[me,...l.map(g=>g.key)].includes(slug(sameAs(x.name)))).map(x=>x.name)]){const y=spaced(noVevo(n));if(!names.has(slug(y)))names.set(slug(y),y)}
 artName=true;$('atitle').textContent='Quel nom garder ?';for(const x of [$('amine'),$('aq').closest('.find'),$('anone'),$('aok'),$('aname')])x.hidden=true;
 $('alist').replaceChildren(...[...names].map(([key,name])=>{
  const g=by.get(key),li=document.createElement('li'),b=document.createElement('button'),a=portrait(art(g?face(g):{key:'',name:''}),key),x=label_({key:'',name});a.classList.add('round');x.children[0].textContent=name;x.children[1].textContent=g?many(g.list.length,'titre'):'Fusionné';
  b.className='t';b.append(a,x);b.onclick=()=>keepName(name,l);li.append(b);return li}));
 $('alist').scrollTop=0;$('alist').querySelector('button').focus({preventScroll:true});
}
async function keepName(name,l){
 if(!artName)return;artName=false;const at=Date.now(),k=slug(name);
 for(const g of [{key:slug(artTo),name:artTo},...l])if(g.key!==k)merged[g.key]={to:name,name:g.name,at};
 if(merged[k]?.to)merged[k]={to:'',name,at};
 pageKey.artist=k;await back();keepMerged();say(l.length?many(l.length+1,'artiste')+' réunis sous « '+name+' ».':'Nom gardé : « '+name+' ».');
}
function openArt(name){artTo=name;artName=false;artSet=new Set();for(const x of [$('amine'),$('aq').closest('.find'),$('aok')])x.hidden=false;$('aq').value='';$('atitle').textContent='Fusionner « '+name+' » avec…';drawArt();show('artsheet');$('alist').scrollTop=0}
function drawArt(){
 const q=plain($('aq').value.trim()),me=slug(artTo),l=groups('artist').filter(g=>g.key!==me),words=new Set(plain(artTo).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2));
 const near=g=>(g.key.includes(me)||me.includes(g.key)?50:0)+plain(g.name).split(/[^\p{L}\p{N}]+/u).filter(w=>words.has(w)).length*20;
 const is=matcher(q),rows=q?l.filter(g=>is(g.name)):l.map(g=>[g,near(g)]).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]).map(x=>x[0]),on_=l.filter(g=>artSet.has(g.key));
 const line=(g,name,under_)=>{const x=label_(g?g.list[0]:{key:'',name});x.children[0].textContent=name;x.children[1].textContent=under_;return x};
 $('amine').replaceChildren(...Object.values(merged).filter(x=>x.to&&slug(sameAs(x.name))===me).map(x=>{
  const li=document.createElement('li'),d=document.createElement('div'),b=document.createElement('button');d.className='t';d.append(line(null,x.name,'Fusionné'));b.className='pill';b.textContent='Séparer';b.setAttribute('aria-label','Séparer '+x.name);
  b.onclick=()=>{merged[slug(x.name)]={to:'',name:x.name,at:Date.now()};keepMerged();drawArt();say('« '+x.name+' » est de nouveau à part.')};li.append(d,b);return li}));
 $('alist').replaceChildren(...on_.concat(rows.filter(g=>!artSet.has(g.key)).slice(0,50)).map(g=>{
  const li=document.createElement('li'),b=document.createElement('label'),i=document.createElement('input'),a_=portrait(art(face(g)),g.key);a_.classList.add('round');b.className='t set';i.type='checkbox';i.checked=artSet.has(g.key);
  i.onchange=()=>{i.checked?artSet.add(g.key):artSet.delete(g.key);artCount()};b.append(a_,line(g,g.name,many(g.list.length,'titre')),i);li.append(b);return li}));
 $('aname').hidden=!$('amine').children.length;$('anone').hidden=rows.length+on_.length>0;artCount();
}
const artCount=()=>{const n=artSet.size;$('aok').disabled=!n;$('aok').textContent=n?'Fusionner '+many(n+1,'artiste'):'Choisis un ou plusieurs artistes'};
$('aq').oninput=drawArt;
$('aok').onclick=nameArt;$('aname').onclick=()=>{artSet=new Set();nameArt()};
$('jok').onclick=async()=>{const l=[joinTo,...joinSet];$('jok').disabled=true;const m=await joinAll(l);await back();say(l.length+' titres réunis sur la ligne « '+parts(m).title+' ».')};
$('fadd').onclick=async()=>{const t=groupOf(fused)[0];await back();openJoin(t)};

// ---------- remplacement automatique : un fichier du téléphone prend la place du même titre liké ----------
// Sûr (même titre, même auteur, même version, même durée) : remplacé. Presque : on demande. Sinon : rien.
const bare=x=>(x||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,' ');
const VERSION={live:/\b(live|concert|en public)\b/,remix:/\b(remix|rmx|mix|edit|bootleg|mashup)\b/,acoustique:/\b(acoustic|acoustique|unplugged|piano)\b/,vitesse:/\b(sped up|speed up|slowed|nightcore|reverb|8d)\b/,sansvoix:/\b(instrumental|karaoke)\b/,reprise:/\b(cover|reprise)\b/,demo:/\bdemo\b/};
const versions=x=>Object.keys(VERSION).filter(k=>VERSION[k].test(bare(x))).join();
// Titre sans habillage : « (Official Video) », « feat. … », numéro de piste.
const core=x=>bare(x).replace(/[([{][^)\]}]*[)\]}]/g,' ').replace(/\b(feat|ft|featuring)\b.*$/,'').replace(/\b(official|officiel|clip|music video|lyrics?|video|audio|visuali[sz]er|hd|hq|4k|remaster(ed)?( \d{4})?)\b/g,' ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const people=x=>bare(x).split(/,|&|\/|;|\b(?:feat|ft|featuring|x|et|and|with|avec)\b\.?/).map(p=>p.replace(/[^\p{L}\p{N}]+/gu,' ').trim()).filter(p=>p.length>1);
// Lectures possibles d'un nom : « Auteur - Titre » s'écrit dans les deux sens.
const readings=t=>parts(t).reads??=reads_(t),versionOf=t=>parts(t).vers??=versions(t.name+' '+parts(t).title); // gardés tant que le titre ne change pas
function reads_(t){
 const p={...parts(t)},bare_=x=>t.file?x.replace(/^\d{1,3}\s*[-._)]+\s*/,''):x,name=bare_(p.title);p.artist=bare_(p.artist);const l=[[name,p.artist]],m=name.match(/^(.+?)\s+[-–—|]\s+(.+)$/);
 if(t.file&&p.artist&&!t.tag?.title)l.push([p.artist,name]); // nom de fichier « Titre - Auteur »
 if(m)l.push([m[2],m[1]+', '+p.artist],[m[1],m[2]+', '+p.artist]);
 return l.map(([a,b])=>({k:core(a),who:peopleOf(b)})).filter(x=>x.k);
}
const peopleOf=x=>people(x).flatMap(n=>merged[slug(n)]?.to?[n,...people(sameAs(n))]:[n]); // un artiste fusionné compte aussi sous le nom gardé
const samePeople=(a,b)=>a.some(x=>b.some(y=>x===y||x.length>3&&y.length>3&&(' '+x+' ').includes(' '+y+' ')||x.length>3&&y.length>3&&(' '+y+' ').includes(' '+x+' ')||x.replace(/ /g,'')===y.replace(/ /g,'')));
// Après un changement fait par Pauline (titre renommé, donné à un autre artiste, artistes fusionnés), les fusions possibles sont reproposées, même celles refusées avant. Un « Non » plus récent que le changement est respecté.
// refus : { « titre\ntitre » : date du Non }. Partagé entre ses appareils.
const refus=json('refus',{}),pairKey=(x,y)=>[keyOf(x),keyOf(y)].sort().join('\n'),SOLO_FROM=Date.UTC(2026,11,31,10,46);
const refuse=(x,y)=>{refus[pairKey(x,y)]=Date.now();set('refus',JSON.stringify(refus))};
function refusJoin(x){let n=0;for(const [k,at] of Object.entries(x||{}))if(Number.isFinite(at)&&at>(refus[k]||0)){refus[k]=at;n++}if(n){set('refus',JSON.stringify(refus));drawDoubts()}}
function changes(){ // titre → date du dernier changement
 const by=new Map();for(const x of Object.values(merged))if(x.to){const k=slug(sameAs(x.name));by.set(k,Math.max(by.get(k)||0,x.at||0))}
 return t=>Math.max(0,...groupOf_(t).flatMap(x=>[renamed[x.id]?.at||0,renamed[x.orig?.id]?.at||0,x.edit?.at||0,...(by.size?artistsAll(x).map(n=>by.get(slug(n))||0):[])]));
}
const saidNo=(x,y)=>Math.max(refus[pairKey(x,y)]||0,x.solo?.includes(y.id)||y.solo?.includes(x.id)?SOLO_FROM:0,...[x,y].map(t=>groupOf_(t).length<2&&links[keyOf(t)]?.to===''?links[keyOf(t)].at||0:0));
// Les autres fusions possibles autour des titres changés : même titre, même artiste, durée proche.
function askPairs(done){
 const at=changes(),out=[],taken=new Set(done.flat()),l=shown().filter(t=>!t.file||t.tag),hot=l.filter(t=>at(t)&&!taken.has(t));if(!hot.length)return out;
 const by=new Map();for(const y of l)for(const x of readings(y))(by.get(x.k)||by.set(x.k,[]).get(x.k)).push([y,x.who]);
 for(const t of hot){if(taken.has(t))continue;let best=null;
  for(const x of readings(t))for(const [y,who] of by.get(x.k)||[]){
   if(y===t||taken.has(y)||!samePeople(x.who,who)||Math.max(at(t),at(y))<=saidNo(t,y))continue;
   const gap=t.dur&&y.dur?Math.abs(t.dur-y.dur):null,like=versionOf(t)===versionOf(y);if(!(like?gap===null||gap<=60:gap!==null&&gap<=3))continue;
   const n=(like?0:100)+(gap??61);if(!best||n<best[1])best=[y,n]}
  if(best){taken.add(t).add(best[0]);out.push(t.file||!best[0].file?[t,best[0],false,true]:[best[0],t,false,true])}
 }
 return out;
}
// Quelques secondes après le changement (le temps de pouvoir l'annuler), l'appli cherche et le dit.
let askSoon;
function askAgain(){clearTimeout(askSoon);askSoon=setTimeout(async()=>{
 if(pairing)return askAgain();const id=x=>pairKey(x[0],x[1]),old=new Set(doubts.map(id));await pairUp();
 const n=doubts.filter(x=>!old.has(id(x))).length;if(n)say(n>1?n+' fusions à valider.':'1 fusion à valider.',()=>$('hpair').onclick(),'Voir')},6000)}
// → [[fichier, titre YouTube, sûr], …], un seul titre par fichier
function twins(){
 const by=new Map(),out=[],taken=new Set(),at=changes(),no=(t,y)=>(t.solo?.includes(y.id)||refus[pairKey(t,y)])&&Math.max(at(t),at(y))<=saidNo(t,y);
 for(const y of yt)for(const x of readings(y)){const l=by.get(x.k)||by.set(x.k,[]).get(x.k);l.push([y,x.who])}
 for(const t of files){
  if(t.orig||!t.tag||t.dur===undefined)continue;const seen=new Map(),v=versionOf(t);
  for(const x of readings(t))for(const [y,who] of by.get(x.k)||[]){
   if(no(t,y)||taken.has(y.id)||leadKey(t.key)===leadKey(y.key))continue;
   const gap=t.dur&&y.dur?Math.abs(t.dur-y.dur):null,ok=samePeople(x.who,who),like=versions(y.name)===v;
   const rank=ok&&like&&gap!==null&&gap<=3?0:ok&&like&&(gap===null||gap<=60)?1:ok&&gap!==null&&gap<=3?2:!x.who.length&&like&&gap!==null&&gap<=3?3:9;
   if(rank<9&&(!seen.has(y)||seen.get(y)[0]>rank))seen.set(y,[rank,gap??99]);
  }
  const best=[...seen].sort(([,p],[,q])=>p[0]-q[0]||p[1]-q[1])[0];
  if(best){taken.add(best[0].id);out.push([t,best[0],best[1][0]===0&&!t.solo?.length&&!refus[pairKey(t,best[0])]])}
 }
 return out;
}
// Tous les autres titres identiques, sans limite de nombre : fichiers en double, même morceau liké deux fois…
// Un titre que Pauline a séparé n'est plus jamais réuni tout seul.
function sameSets(){
 const by=new Map(),sets=[],free=t=>!t.solo?.length&&links[t.key]?.to!==''&&links[keyOf(t)]?.to!=='';
 for(const t of shown()){
  if(!t.dur||t.file&&!t.tag||!groupOf_(t).every(free))continue;const v=versionOf(t),rs=readings(t);let set_=null;
  for(const x of rs)set_||=(by.get(x.k)||[]).find(g=>g.v===v&&!g.list.some(z=>refus[pairKey(z,t)])&&Math.abs(g.dur-t.dur)<=3&&samePeople(x.who,g.who(x.k)));
  if(set_){set_.list.push(t);continue}
  const g={v,dur:t.dur,list:[t],who:k=>rs.filter(x=>x.k===k).flatMap(x=>x.who)};sets.push(g);
  for(const k of new Set(rs.map(x=>x.k)))(by.get(k)||by.set(k,[]).get(k)).push(g);
 }
 return sets.filter(g=>g.list.length>1).map(g=>g.list);
}
const groupOf_=t=>[t,...(under.get(t.key)||[])]; // sans tout recalculer
let pairing=false,doubts=[];
async function pairUp(){ // aucune fusion toute seule : Pauline valide tout (31 décembre 2026)
 if(pairing||!db)return;pairing=true;try{await new Promise(r=>setTimeout(r));drawDoubts()}finally{pairing=false}
}
// Les fusions proposées : [titre, titre, identiques]. x.l : tous les titres de la fusion.
const listOf=x=>x.l||[x[0],x[1]],samePairs=()=>doubts.filter(x=>x[2]);
function proposals(){
 const sets=sameSets().map(l=>{const f=l.find(t=>t.file)||l[0];const x=[f,l.find(t=>t!==f),true];x.l=l;return x}),in_=new Map(sets.flatMap((x,i)=>x.l.map(t=>[t,i])));
 const pairs=twins().filter(([t,y])=>!(in_.has(t)&&in_.get(t)===in_.get(y))),out=[...sets,...pairs.filter(x=>x[2]),...pairs.filter(x=>!x[2])],taken=new Set(out.flatMap(listOf));
 const at=changes(),once=new Set();for(const t of files)if(t.trouve&&!t.orig&&!taken.has(t)&&!(t.edit?.at>t.cherche)){ // (renommé depuis : cherché de nouveau) trouvé par la recherche YouTube : dans la liste, ou ailleurs sur YouTube Music (x.hors)
  const id=t.trouve.id||t.trouve,in_l=yt.find(x=>x.id===id)||files.find(x=>x!==t&&x.orig?.id===id),y=in_l||t.trouve.id&&t.trouve;if(!y||in_l&&leadKey(y.key)===leadKey(t.key)||(refus[pairKey(t,y)]||t.solo?.includes(id))&&at(t)<=saidNo(t,y))continue;
  if(!in_l){if(once.has(id))continue;once.add(id)} // deux fichiers, même vidéo : le second est proposé après la réponse au premier
  const x=[t,y,true];x.hors=!in_l;out.push(x);taken.add(t).add(y)}
 return out.concat(askPairs(out.map(listOf)));
}
function drawDoubts(){doubts=proposals();showDoubts()}
let pairOne=false,pairOff=new Set(); // pairOne : un par un ; pairOff : décochés dans la liste
function showDoubts(){
 const n=doubts.length;$('hpair').hidden=!n;$('hpair').textContent=n>1?n.toLocaleString('fr')+' fusions à valider':'1 fusion à valider';
 if(!n)return;
 const same=samePairs(),many_=!pairOne&&same.length>1;for(const x of $('pone').children)x.hidden=many_;$('pmany').hidden=!many_;
 $('ptitle').textContent=many_?'Fusionner les titres identiques ?':'C’est le même titre ?';$('pleft').textContent=many_?'Même titre, même artiste, même durée. Les titres trouvés sur YouTube Music donnent leurs infos et leur photo à ton fichier, définitivement. Décoche ceux que tu ne veux pas réunir.':[n>1&&'Encore '+n.toLocaleString('fr')+' à valider.',doubts[0].hors&&'Si oui, ton fichier prend ces infos et cette photo, définitivement.'].filter(Boolean).join(' ');$('pnot').textContent=doubts[0].hors?'Non, laisser mon fichier':'Non, garder les deux';$('pleft').hidden=!$('pleft').textContent;
 const from=(x,h)=>x.file?'Ton fichier':h?'Trouvé sur YouTube Music':'Dans tes titres YouTube Music';
 if(many_){
  $('plist_').replaceChildren(...same.slice(0,100).map(x=>{const li=document.createElement('li'),b=document.createElement('label'),i=document.createElement('input'),l=label_(x[0]),id=pairKey(x[0],x[1]),f=listOf(x).filter(t=>t.file).length,v=listOf(x).length-f;
   l.children[1].textContent=[f&&many(f,'fichier'),v&&(x.hors?'trouvé sur YouTube Music':v+' YouTube')].filter(Boolean).join(' + ')+' • '+sub(x[0]);b.className='t set';i.type='checkbox';i.checked=!pairOff.has(id);i.onchange=()=>{i.checked?pairOff.delete(id):pairOff.add(id);count_()};b.append(art(x[0]),l,i);li.append(b);return li}));
  const count_=()=>{const k=same.slice(0,100).filter(x=>!pairOff.has(pairKey(x[0],x[1]))).length;$('pall').disabled=!k;$('pall').textContent=k?'Fusionner '+many(k,'titre'):'Rien de coché'};count_();return}
 $('pline').replaceChildren(...listOf(doubts[0]).flatMap(t=>{const p=document.createElement('p'),d=document.createElement('div');p.className='hint';p.textContent=from(t,doubts[0].hors);d.className='t';d.append(art(t),label_(t));return [p,d]}));
}
$('hpair').onclick=()=>{pairOne=false;pairOff=new Set();drawDoubts();if(doubts.length)show('pairsheet')};
async function mergeAll(l){
 let n=0;for(const x of l){if(x.hors)await fillFrom(x[0],x[1]);else await joinAll(listOf(x),true);if(++n%5===0)await new Promise(r=>setTimeout(r))}
 if(n){keepLinks();draw();drawPages();syncSoon();if(l.some(x=>x.hors)){drawTally();engraveAll()}}return n;
}
let answering=false;
const after=async done=>{ // la question suivante s'affiche tout de suite, la liste complète est refaite juste après
 const used=new Set(done.flatMap(listOf));doubts=doubts.filter(x=>!listOf(x).some(t=>used.has(t)));if(doubts.length)showDoubts();await new Promise(r=>setTimeout(r));drawDoubts();if(!doubts.length&&layers.at(-1)==='pairsheet')await back()};
const answer=yes=>async()=>{
 const x=doubts[0];if(!x)return back();if(answering)return;answering=true;
 try{
  if(yes)await mergeAll([x]);
  else{const l=listOf(x);for(const a of l)for(const b of l){if(a.key<b.key)refuse(a,b);if(a.file&&!a.orig&&b.id&&!a.solo?.includes(b.id)){a.solo=[...(a.solo||[]),b.id];a.dirty=true;await saveFile(a).catch(()=>{})}}syncSoon()}
  await after([x]);if(yes)say('Titres fusionnés.');
 }finally{answering=false}
};
$('hpair').hidden=true;
$('pyes').onclick=answer(true);$('pnot').onclick=answer(false);$('pones').onclick=()=>{pairOne=true;showDoubts()};
$('pall').onclick=async()=>{
 if(answering)return;answering=true;const l=samePairs().slice(0,100).filter(x=>!pairOff.has(pairKey(x[0],x[1])));$('pall').disabled=true;$('pall').textContent='Fusion en cours…';
 try{const n=await mergeAll(l);if(samePairs().every(x=>l.includes(x)||pairOff.has(pairKey(x[0],x[1]))))pairOne=true;await after(l);say(many(n,'fusion')+' faite'+(n>1?'s':'')+'.')}finally{answering=false}
};
function remove(t,fromElsewhere){
 if(t.drive&&!fromElsewhere){set('sync-suppr',JSON.stringify([...json('sync-suppr',[]),t.drive]));syncSoon()}
 if(t.orig&&!t.orig.hors){const y=t.orig,twin=sameVideo(t,y.id);if(twin){moveTo(t,twin);forget(t)}else if(!yt.some(x=>x.id===y.id)){moveTo(t,y);forget(t);yt.unshift(y);set('yt-tracks',JSON.stringify(yt));say('Fichier retiré : le titre YouTube est revenu.')}}
 if(db)try{store('readwrite').delete(t.key)}catch(e){}
 files=files.filter(x=>x!==t);unqueue(t);
 if(cur===t){a.pause();a.removeAttribute('src');a.load();cur=null;ui();if(layers.includes('np'))back()}
 draw();
}
// Page rechargée : on retrouve la liste, l'ordre, le titre et l'endroit, et la musique repart si elle jouait.
let kept=json('session',null),retry=false,filesIn=false;
function keep(){
 if(!cur||!filesIn&&kept&&queue===keptQueue)return;const k=l=>l.map(t=>t.key); // fichiers pas encore lus : la liste gardée est la bonne, celle-ci est incomplète
 set('session',JSON.stringify({at:Date.now(),on:playing()||retry,key:cur.key,pos:inAd()?posAt:time()||startAt,atKey,q:k(queue),up:k(upnext),mix:mixFor===queue?k(mixed):null,mixAt,from:$('from').textContent,id:queueId,n:[heard,content,counted,won,votes]}));
}
addEventListener('pagehide',keep);document.addEventListener('visibilitychange',()=>{if(document.hidden)keep()});
function keptLists(){
 const by=new Map(all().map(t=>[t.key,t])),l=k=>(k||[]).map(x=>by.get(leadKey(x))).filter(Boolean);
 queue=keptQueue=l(kept.q);upnext=l(kept.up);if(kept.mix){mixed=l(kept.mix);mixAt=l(kept.mix.slice(0,kept.mixAt+1)).length-1;mixFor=queue}else mixFor=null;
}
const restore=()=>{
 if(cur){if(kept&&keptQueue&&queue===keptQueue)keptLists();widen();return} // les fichiers du téléphone arrivent après
 const l_=all(),k_=leadKey(kept?.key||get('last')),t=l_.find(t=>t.key===k_);if(!t)return;
 if(!kept||leadKey(kept.key)!==t.key||!kept.q?.length){kept=null;setQueue(l_,'Titres likés');resume=true;load(t,false);return}
 const go=kept.on&&Date.now()-kept.at<6e4&&performance.getEntriesByType('navigation')[0]?.type==='reload';
 keptLists();$('from').textContent=kept.from;queueId=kept.id||'';widen(l_);resume=true;load(t,go,kept.pos||0);retry=go;atKey=kept.atKey;[heard,content,counted,won,votes=votes]=kept.n;posAt=kept.pos||0;
};
try{
 const r=indexedDB.open('lecteur',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('t',{keyPath:'key'});r.onerror=()=>say('Chrome n’arrive pas à ouvrir la mémoire de tes fichiers. Ferme le lecteur puis rouvre-le.');
 r.addEventListener('error',()=>filesIn=true);r.onsuccess=()=>{db=r.result;stay(db,'lecteur',x=>{db=x});const q=store('readonly').getAll();q.onsuccess=()=>{
  files=q.result.concat(files.filter(t=>!q.result.some(x=>x.key===t.key)));unmore();forgetOld();draw();restore();filesIn=true;measure();syncAll();scan();setTimeout(()=>healAll().finally(engraveAll),5000)}};
}catch(e){say('Ce navigateur ne garde pas les fichiers.')}

// ---------- compte YouTube ----------
// Une demande sans réponse est abandonnée : sinon la synchronisation resterait bloquée jusqu'au prochain démarrage.
const patience=s=>AbortSignal.timeout?.(s*1000);
async function api(path,params,method='GET'){
 const r=await fetch('https://www.googleapis.com/youtube/v3/'+path+'?'+new URLSearchParams(params),{signal:patience(60),method,headers:{Authorization:'Bearer '+token}});
 if(r.status===401){token=null;set('yt-token','')}
 if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(r.status+' '+(j.error?.errors?.[0]?.reason||''))}
 return r.status===204?{}:r.json();
}
const author=n=>(n||'').replace(/ - Topic$|\s*VEVO$/i,'');
// Les morceaux officiels ont une description « Provided to YouTube by… / Titre · Artiste / Album ».
const albumIn=d=>/^Provided to YouTube by .+\r?\n\r?\n.+ · .+\r?\n\r?\n(.+)/.exec(d||'')?.[1].trim()||'';
const track=(id,sn)=>({...(sn.resourceId&&sn.publishedAt&&{at:Date.parse(sn.publishedAt)||0}),album:sn.album??albumIn(sn.description),key:'yt:'+id,id,name:sn.title,artist:author(sn.videoOwnerChannelTitle),thumb:sn.thumbnails?.default?.url});
const seconds=d=>{const m=/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d||'')||[];return(+m[1]||0)*86400+(+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0)};
// ---------- script Google personnel : même chose, sans reconnexion ----------
const script_=()=>get('gs-url')&&get('gs-code');
const linked=()=>!!(script_()||token);
// Ce que chaque réponse doit contenir : sinon l'adresse mène à un autre script, ou son code est incomplet.
const ANSWER={artistes:'photos',likes:'titres',durees:'durees',chercher:'titres',synchro:'autres',lecture:'autres',fichiers:'fichiers',ouvrir:'adresse',lire:'morceau'};
async function ask(action,data){
 // Sans en-tête particulier : Apps Script n'accepte que les requêtes simples.
 // Google renvoie parfois une page d'erreur passagère : on réessaie deux fois (sauf l'envoi d'un morceau, qui ne doit pas partir deux fois).
 let j,page='',n=0,ok=false;
 for(const wait of action==='envoyer'?[0]:[0,3000,8000]){
  if(wait)await new Promise(r=>setTimeout(r,wait));
  let r,x;try{r=await fetch(get('gs-url'),{method:'POST',signal:patience(action==='envoyer'||action==='lire'?300:150),body:JSON.stringify({...data,action,code:get('gs-code')})});x=await r.text()}catch(e){throw e.name==='TimeoutError'?new Error('Google n’a pas répondu à temps'):Object.assign(new Error('la connexion internet a coupé'),{cut:true})}n=r.status;
  try{j=JSON.parse(x);ok=true;break}catch(e){const d=new DOMParser().parseFromString(x,'text/html');d.querySelectorAll('script,style').forEach(e=>e.remove());page=(d.body?.textContent||d.title||'').replace(/\s+/g,' ').trim().slice(0,160)}
 }
 if(!ok)throw new Error('Google a répondu par une page d’erreur (« '+action+' », '+n+') : '+(page||'page vide'));
 if(j?.erreur)throw new Error(/urlfetch|bandwidth/i.test(j.erreur)?'Google limite le nombre d’échanges par jour, ça reprendra demain':j.erreur);
 if(!j||typeof j!=='object'||ANSWER[action]&&!(ANSWER[action] in j))throw Object.assign(new Error('cette adresse ne répond pas comme le script du lecteur (« '+action+' » → '+(j&&typeof j==='object'?Object.keys(j).slice(0,4).join(', ')||'vide':typeof j)+')'+(j?.error||j?.message?' : '+String(j.error?.message||j.error||j.message).slice(0,120):'')),{wrong:true});
 return j;
}
// Une source des J'aime : [titres {id, name, artist, thumb}, indisponibles, reçus, annoncés]
async function likesOf(source,path,params){
 const ok=[],gone=[];let total=0,n=0;
 if(script_()){
  const r=await ask('likes',{source});total=r.total;n=r.titres.length;
  for(const [id,title,ch,there,album='',le=''] of r.titres)there?ok.push(track(id,{title,album,...(le&&{resourceId:1,publishedAt:le}),videoOwnerChannelTitle:ch,thumbnails:{default:{url:'https://i.ytimg.com/vi/'+id+'/default.jpg'}}})):gone.push(id);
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
// Durée et format : { id: { d:durée, v:1 si l'image est verticale } }
async function details(ids){
 const out={};if(!ids.length)return out;
 if(script_()){
  const r=await ask('durees',{ids});
  for(const id in r.durees)out[id]={b:r.bloquees?.includes(id),d:r.durees[id],v:r.verticales?+r.verticales.includes(id):undefined};
  return out;
 }
 for(let k=0;k<ids.length;k+=50)for(const x of (await api('videos',{part:'contentDetails,player,status',maxHeight:720,id:ids.slice(k,k+50).join()})).items||[])
  out[x.id]={b:x.status?.embeddable===false,d:x.contentDetails?.duration,v:+(+x.player?.embedWidth<.9*+x.player?.embedHeight)};
 return out;
}
// Un Short : vidéo verticale de 3 minutes maximum, qui n'est pas un morceau officiel d'album.
const isShort=t=>!t.album&&(t.v===1&&t.dur<=181||/#shorts?\b/i.test(t.name));
// J'aime changés ici il y a moins de 10 minutes : YouTube met un moment à les répercuter dans ses listes.
const touched=new Map();
let syncing=false;
async function sync(quiet){
 if(syncing)return;syncing=true;
 const tell=t=>{if(!quiet)say(t)};
 try{tell('Récupération de tes titres likés…');
  // La liste de YouTube Music (LM) suffit, sans les vidéos qui ne sont pas de la musique.
  // Les deux autres ne servent que si Google la refuse et qu'on ne l'a encore jamais reçue.
  const music=await likesOf('ytm','playlistItems',{part:'snippet',playlistId:'LM'}).catch(e=>({error:e.message})),only=!music.error&&music.ok.length>0;
  if(!script_()&&!token)throw new Error('session');
  if(!only&&get('yt-src')==='ytm')throw new Error('liste YouTube Music non reçue'+(music.error?' ('+music.error+')':'')+', rien n’a changé');
  const likes=only?'':script_()?'':(await api('channels',{part:'contentDetails',mine:true})).items?.[0]?.contentDetails.relatedPlaylists.likes;
  const sources=[
   ['YouTube Music'],
   ['Vidéos aimées','videos','playlistItems',{part:'snippet',playlistId:likes||'LL'}],
   ['Mes notes « J’aime »','notes','videos',{part:'snippet',myRating:'like'}],
  ];
  if(only)sources.length=1;
  const got=await Promise.all(sources.map(([,s,path,params])=>!s?music:likesOf(s,path,params).catch(e=>({error:e.message}))));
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
  const before=new Map(yt.map(t=>[t.id,t]));
  const shorts=new Set(json('yt-shorts',[]).filter(id=>found.has(id))),all_=found.size;
  const swapped=ytKept();for(const id of [...shorts,...swapped])found.delete(id);
  for(const t of found.values()){const b=before.get(t.id);if(b?.dur)t.dur=b.dur;if(b?.v!==undefined)t.v=b.v;if(b?.no!==undefined)t.no=b.no}
  // Date du J'aime donnée par YouTube ; si elle manque ou paraît fausse (presque tout « récent »), date de première apparition ici.
  {const l=[...found.values()],odd=l.length>50&&l.filter(isNew).length>l.length/2;
   for(const t of l)if(odd||!t.at){const b=before.get(t.id);t.at=b?(odd&&!b.seen?0:b.at||0):before.size?Date.now():0;if(!b&&before.size)t.seen=1;else if(b?.seen)t.seen=1}}
  const missing=[...found.values()].filter(t=>t.dur===undefined||t.v===undefined||t.no===undefined||t.no==='embed').map(t=>t.id);
  if(missing.length){tell('Lecture des durées…');const d=await details(missing);for(const id of missing){const t=found.get(id);if(d[id]||t.dur===undefined)t.dur=seconds(d[id]?.d);t.no=d[id]?.b?'embed':t.no==='err'?'err':d[id]||t.no===undefined?'':t.no;if(d[id]?.v!==undefined)t.v=d[id].v}}
  for(const t of [...found.values()])if(isShort(t)){shorts.add(t.id);found.delete(t.id)}
  set('yt-shorts',JSON.stringify([...shorts]));report.push('Shorts masqués : '+shorts.size,...(swapped.size?['Remplacés par un fichier : '+swapped.size]:[]));
  // Liste nettement plus courte lors d'une actualisation automatique : réponse sans doute incomplète, on ne retire rien.
  const partial=quiet&&all_<(only&&music.n>=music.total?.5:.9)*yt.filter(t=>!t.link).length;
  for(const t of yt)if((t.link||partial&&!shorts.has(t.id))&&!found.has(t.id))found.set(t.id,t);
  const fresh=[];
  for(const [id,c] of touched){
   if(Date.now()-c.at>6e5){touched.delete(id);continue}
   if(!c.liked)found.delete(id);else if(!found.has(id))fresh.push(c.t);
  }
  const kept_=ytKept(),next=[...fresh,...found.values()].filter(t=>!kept_.has(t.id)),sig=l=>l.map(t=>[t.id,t.name,t.artist,t.album,t.dur,t.v,!!t.link,t.at,t.no].join()).join('|'),same=sig(next)===sig(yt);
  {const old=new Map([...json('yt-gone',[]).map(t=>[t.id,t]),...before]),ids=[...gone].filter(id=>!found.has(id)&&!kept_.has(id));
   set('yt-gone',JSON.stringify(ids.map(id=>{const o=old.get(id);return {id,name:o?.name||'',artist:o?.artist||'',thumb:o?.name?o.thumb:''}})))}
  const no=next.filter(t=>t.no);report.push('Lisibles seulement sur YouTube Music : '+no.length);if(no.length)purge(new Set(no.map(t=>t.key)));
  if(!same){yt=next;set('yt-tracks',JSON.stringify(yt));draw();pairUp()}
  if(only)set('yt-src','ytm');
  set('yt-at',Date.now());set('yt-report',report.join('\n'));$('report').textContent=report.join('\n');
  tell(found.size+' titres likés récupérés'+(shorts.size?', '+shorts.size+' Shorts masqués':''));
 }catch(e){
  const m=script_()?'Actualisation impossible : '+e.message:token?'YouTube a refusé : '+e.message:'Session Google terminée : touche « Actualiser » à nouveau.';
  tell(m);if(quiet)$('report').textContent=(get('yt-report')||'')+'\n'+m;
 }finally{syncing=false}
}
// À l'ouverture et au retour dans l'appli, au plus toutes les 5 minutes.
// ---------- dossiers surveillés : Pauline montre un dossier une fois, l'appli y cherche les sons et demande lesquels suivre ----------
// watch : [{id, handle, name, dirs:{chemin:{on, n}}, seen:[chemin/fichier]}], dans une base à part.
let watch=[],watchDb=null,scanning=false,locked=[];
const SOUND=/\.(mp3|m4a|aac|flac|wav|ogg|oga|opus|weba)$/i;
const OTHER=/\.(mp4|webm|mka|mkv|wma|aiff?|ape|m4b|amr|3gp)$/i; // peut-être de la musique, mais pas pris : signalés dans le bilan
const watchStore=m=>watchDb.transaction('d',m).objectStore('d');
const keepWatch=w=>new Promise((ok,ko)=>{const q=watchStore('readwrite').put(w).transaction;q.oncomplete=ok;q.onabort=()=>ko(q.error)});
{const r=indexedDB.open('dossiers',1);r.onupgradeneeded=()=>r.result.createObjectStore('d',{keyPath:'id'});
 r.onsuccess=()=>{watchDb=r.result;stay(watchDb,'dossiers',x=>{watchDb=x});watchStore('readonly').getAll().onsuccess=e=>{watch=e.target.result;drawWatch();scan()}}}
const savedOf=key=>new Promise((ok,ko)=>{const q=store('readonly').get(key);q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)});
async function* sounds(dir,path=''){
 const subs=[];
 for await(const h of dir.values()){if(h.name.startsWith('.'))continue;if(h.kind==='directory')subs.push(h);else if(SOUND.test(h.name))yield [path,h];else if(OTHER.test(h.name))yield [path,h,true]}
 if(path.split('/').length<8)for(const h of subs)try{yield* sounds(h,path?path+'/'+h.name:h.name)}catch(e){} // dossier protégé par Android
}
// Fichier enregistré depuis le lecteur puis retrouvé dans un dossier : même taille et même nom.
const outName=t=>{const p=parts(t);return [p.artist,p.title].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g,'_')};
// Même « Auteur - Titre », où que l'invité soit écrit : un fichier enregistré avant sous « Hatik - La meilleure (feat. Jok'air) » est reconnu.
const nameKey=n=>[...new Set(plain(n).split(/[^\p{L}\p{N}]+/u))].filter(w=>w&&!/^(feat|ft|featuring)$/.test(w)).sort().join(' ')||plain(n);
const nameKeys=t=>{const p=parts_of(t);return [outName(t),[p.artist,p.title].filter(Boolean).join(' - ')].map(nameKey)};
const twinOf=f=>{const name=f.name.replace(/\.[^.]+$/,'').replace(/ \(\d+\)$/,'');return files.some(x=>x.rev&&x.file.size===f.size&&(x.name===name||nameKeys(x).includes(nameKey(name))))};
// Le même fichier sous un autre nom, comme « titre (1) ».
const copyOf=async f=>{for(const x of files)if(x.file.size===f.size)try{if(await sameBytes(x.file,f))return true}catch(e){}return false};
// Où est passé chaque fichier trouvé : affiché dans les paramètres.
let tally=json('bilan',null);
function drawTally(){
 if(db)drawLook();
 const joined=files.filter(t=>t.orig).length;const l=['Ta liste : '+many(all().length,'titre')+' = '+many(files.length,'fichier')+(joined?' (dont '+joined.toLocaleString('fr')+' fusionnés avec YouTube)':'')+' + '+live().length.toLocaleString('fr')+' titres YouTube seuls'+(lead.size?' − '+lead.size.toLocaleString('fr')+' réunis par toi':'')];
 if(tally){
  const b=tally,add=(n,t)=>{if(n)l.push('• '+n.toLocaleString('fr')+' '+t)};
  l.push('Trouvés dans tes dossiers : '+many(b.all,'fichier'));
  add(b.ok,'dans le lecteur');add(b.twice,'en double (même nom et même taille)');add(b.off,'dans des dossiers non cochés ci-dessus');add(b.gone,'déjà présents sous un autre nom, ou retirés du lecteur');add(b.wait,'pas encore ajoutés');add(b.bad,'illisibles');add(b.other,'dans un autre format (vidéo, WMA…), non pris');
  if(b.full)l.push('Il n’y a plus assez de place sur cet appareil pour la suite.');
 }
 if(locked.length)l.push('Dossiers à autoriser à nouveau : '+locked.map(w=>w.name).join(', '));
 $('tally').textContent=l.join('\n');
}
async function scan(){
 if(!db||!watchDb||scanning)return;scanning=true;let added=0,full=false;const sum={all:0,ok:0,twice:0,off:0,gone:0,wait:0,bad:0,other:0},had=new Set();const fresh=[];locked=[];
 for(const w of watch){
  if(await w.handle.queryPermission({mode:'read'}).catch(()=>'')!=='granted'){locked.push(w);continue}
  const count={},seen=new Set(w.seen),every=[],bad=new Set();let new_=0;
  try{
   for await(const [path,h,odd] of sounds(w.handle)){
    if(odd){sum.other++;continue}
    every.push([path,path+'/'+h.name]);count[path]=(count[path]||0)+1;const at=path+'/'+h.name;
    if(seen.has(at)&&w.keys?.[at]&&!files.some(x=>x.key===w.keys[at])){ // avant la version 70, un fichier de même taille qu'un autre était ignoré : on le reprend
     const k=w.keys[at],i=k.lastIndexOf('|'),old={name:k.slice(0,i),size:+k.slice(i+1)};if(files.some(x=>x.rev&&x.file.size===old.size)&&!twinOf(old))seen.delete(at)}
    if(full||!w.dirs[path]?.on||seen.has(at))continue;
    let f;try{f=await h.getFile()}catch(e){bad.add(at);continue}
    if(!f.size||Date.now()-f.lastModified<8000)continue; // encore en téléchargement
    const key=f.name+'|'+f.size;
    if(!files.some(x=>x.key===key)&&!twinOf(f)&&!await copyOf(f)){
     // copie complète : l'original peut ensuite être supprimé du téléphone
     try{f=new File([await f.arrayBuffer()],f.name,{type:f.type||'audio/mpeg',lastModified:f.lastModified})}catch(e){bad.add(at);continue}
     const t={key,name:f.name.replace(/\.[^.]+$/,''),file:f,at:Date.now()};
     try{await saveFile(t);t.file=(await savedOf(key))?.file||f}catch(e){full=true;continue} // version rangée sur l'appareil : la mémoire est libérée
     files.push(t);added++;new_++;if(added%10===0)$('wstat').textContent='Ajout de tes fichiers : '+added.toLocaleString('fr')+'…';if(added%100===0)draw();
    }
    seen.add(at);(w.keys||={})[at]=key;
    if(new_>=25){new_=0;w.seen=[...seen];await keepWatch(w)} // interrompu, il reprendra ici
   }
   for(const p in w.dirs)w.dirs[p].n=count[p]||0;
   for(const p in count)if(!w.dirs[p]){w.dirs[p]={on:false,n:count[p]};fresh.push([w,p])}
   w.seen=[...seen];await keepWatch(w);
   const have=new Set(files.map(t=>t.key));sum.all+=every.length;
   for(const [p,at] of every){const k=w.keys?.[at];
    if(k&&have.has(k)||seen.has(at)&&!k){if(k&&had.has(k))sum.twice++;else sum.ok++;if(k)had.add(k)}
    else if(bad.has(at))sum.bad++;else if(!w.dirs[p]?.on)sum.off++;else if(seen.has(at))sum.gone++;else sum.wait++}
  }catch(e){w.gone=e.name==='NotFoundError'}
 }
 if(watch.length&&!locked.length)set('scan-at',Date.now());
 if(watch.length&&!locked.length){tally={...sum,all:sum.all+sum.other,full};set('bilan',JSON.stringify(tally))}
 scanning=false;if(added){draw();measure();syncSoon();say(added>1?added+' nouveaux titres ajoutés':'1 nouveau titre ajouté')}
 if(full)say('Pas assez de place sur cet appareil : certains fichiers n’ont pas été ajoutés.');
 drawWatch();if(fresh.length)askDirs(fresh);
}
// Originaux d'un titre dans les dossiers surveillés : [dossier, chemin/fichier]
const originals=t=>watch.flatMap(w=>Object.entries(w.keys||{}).filter(([,k])=>k===t.key).map(([at])=>[w,at]));
async function eraseOriginals(t,l=originals(t),fast){ // fast : droit déjà donné, dossiers déjà ouverts, suivi enregistré par l'appelant
 let done=0,failed=0,gone=0,why='';
 for(const [w,at] of l)try{
  if(!fast&&await w.handle.requestPermission({mode:'readwrite'})!=='granted')throw 0;
  const way=at.split('/').filter(Boolean),name=way.pop(),open_=async()=>{let d=w.handle;for(const x of way)d=await d.getDirectoryHandle(x);return d},d=await(fast?fast.get(way.join('/'))||fast.set(way.join('/'),open_()).get(way.join('/')):open_());
  const f=await(await d.getFileHandle(name)).getFile();if(f.name+'|'+f.size!==t.key&&!(t.rev&&f.size===t.file.size&&await sameBytes(f,t.file)))throw {name:'modifié depuis'}; // un autre fichier a pris sa place : on n'y touche pas
  await d.removeEntry(name);done++;delete w.keys[at];if(!fast){w.seen=w.seen.filter(x=>x!==at);await keepWatch(w)}
 }catch(e){if(e?.name==='NotFoundError'){delete w.keys[at];if(!fast)keepWatch(w).catch(()=>{});gone++}else{failed++;why=e?.name||'droit refusé'}}
 return [done,failed,gone,why];
}
// Un bouton « Supprimer les originaux » par dossier suivi, seulement pour les sons synchronisés, une fois la copie retrouvée entière dans Drive.
const toClean=(w,p)=>{if(!w.dirs[p]?.on)return [];const by=new Map(files.map(t=>[t.key,t]));return Object.entries(w.keys||{}).flatMap(([at,k])=>{const t=at.slice(0,at.lastIndexOf('/'))===p&&by.get(k);return t?.drive?[[t,at]]:[]})};
// Contenu du Drive, relu à chaque synchronisation : vieux de moins de 10 minutes, il sert tout de suite. Le Drive est long à répondre avec des milliers de titres.
let driveList=null,driveAsk=null;
const keepList=l=>{driveList={at:Date.now(),by:new Map(l.filter(f=>!f.supprime).map(f=>[f.id,f]))};return driveList.by};
const askList=()=>driveAsk||=ask('fichiers',{}).then(r=>keepList(r.fichiers)).finally(()=>{driveAsk=null});
const freshList=()=>driveList&&Date.now()-driveList.at<6e5?driveList.by:null;
// La copie dans Drive est entière si elle a la taille du fichier du lecteur, ou celle de l'original (infos réécrites ici, pas encore renvoyées).
const whole=(t,by)=>{const f=by?.get(t.drive);return !!f&&f.infos.key===t.key&&(f.taille===t.file.size||f.taille===+t.key.slice(t.key.lastIndexOf('|')+1))};
let cleaning=null; // suppression en cours : {w, p, n, k, text}
function cleanShow(text){if(text!==undefined)cleaning.text=text;const b=$('cleannow');if(!b)return;b.querySelector('b').textContent=cleaning.text;b.querySelector('i').style.width=cleaning.k/cleaning.n*100+'%'}
async function cleanOriginals(w,p){
 if(cleaning)return;const l=toClean(w,p),n=l.length;if(!n)return;
 cleaning={w,p,n,k:0,text:'Préparation…'};drawWatch();let done=0,gone=0,wait=0,bad=0,why='';
 try{
  let by=freshList();const asked=askList().then(x=>by=x).catch(()=>null); // la question part pendant que Chrome demande le droit ; sa réponse sert dès qu'elle arrive
  if(await w.handle.requestPermission({mode:'readwrite'}).catch(()=>'')!=='granted')return say('Chrome n’a pas donné le droit de supprimer dans ce dossier.');
  const dirs=new Map(),dead=new Set(),count=()=>cleanShow('Suppression : '+cleaning.k.toLocaleString('fr')+' sur '+n.toLocaleString('fr')+'…'),keep=async()=>{w.seen=w.seen.filter(x=>!dead.has(x));await keepWatch(w)};let saved=0;
  const run=async list=>{const late=[];let i=0;const one=async()=>{while(i<list.length){const [t,at]=list[i++];if(!whole(t,by)){late.push([t,at]);continue}const x=await eraseOriginals(t,[[w,at]],dirs);done+=x[0];bad+=x[1];gone+=x[2];why||=x[3];if(x[0]||x[2])dead.add(at);cleaning.k++;count();if(cleaning.k-saved>=100){saved=cleaning.k;await keep()}}};await Promise.all(Array.from({length:6},one));return late};
  let left=by?(count(),await run(l)):l;
  if(left.length){ // pas vus dans la dernière liste : on attend la réponse du Drive
   if(!cleaning.k)cleanShow('Vérification des copies dans ton Drive…');
   if(!await asked&&!done&&!gone)return say('Drive ne répond pas : rien n’a été supprimé.');
   left=await run(left);wait=left.length;
  }
  await keep();
 }finally{cleaning=null;drawWatch()}
 await scan();drawWatch();
 if(wait)syncSoon();
 const rest=[wait&&many(wait,'copie')+' pas encore à jour dans Drive : réessaie après la synchronisation',bad&&many(bad,'fichier')+' que l’appareil n’a pas voulu effacer ('+why+')'].filter(Boolean);
 $('cleanstat').textContent=rest.length?done+' original'.replace(/al$/,done>1?'aux':'al')+' supprimé'+(done>1?'s':'')+'. Il reste : '+rest.join(' ; ')+'.':'';
 say(rest.length?many(done,'fichier')+' supprimé'+(done>1?'s':'')+' sur '+(n-gone)+'. Le détail est au-dessus de tes dossiers.':done+gone>1?(done+gone)+' originaux supprimés.':'Original supprimé.');
}
function cleanRow(w,p,n){
 const b=document.createElement('button'),s=document.createElement('span'),m=document.createElement('small'),mine=cleaning?.w===w&&cleaning.p===p;b.className='set clean';b.disabled=!!cleaning;
 if(mine){const x=document.createElement('b'),i=document.createElement('i');b.id='cleannow';x.textContent=cleaning.text;i.style.width=cleaning.k/cleaning.n*100+'%';m.textContent='Garde le lecteur ouvert.';s.append(x,m);b.append(s,i);return b}
 s.textContent=n>1?'Supprimer les '+n+' originaux synchronisés':'Supprimer l’original synchronisé';m.textContent='Du dossier « '+dirName(w,p)+' ». Le lecteur et ton Drive '+(n>1?'les':'le')+' gardent.';s.append(m);b.append(s);
 b.onclick=()=>cleanOriginals(w,p);return b;
}
// ---------- remettre les fichiers du lecteur dans un vrai dossier de cet appareil ----------
// Chaque musique une seule fois (une ligne = un fichier), et seulement si elle n'est ni dans ce dossier ni dans un dossier suivi.
let putting=false;
const plainName=n=>n.replace(/\.[^.]+$/,'').replace(/ \(\d+\)$/,'');
const realName=t=>{const i=t.key.lastIndexOf('|'),name=t.key.slice(0,i);if(t.file.size===+t.key.slice(i+1))return name; // infos réécrites : « Auteur - Titre »
 return (outName(t)||plainName(name))+(name.match(/\.\w+$/)||['.mp3'])[0]};
const sameBytes=async(a,b)=>{ // début, milieu et fin identiques : le même fichier, même renommé
 for(const at of [0,a.size>>1,Math.max(0,a.size-65536)]){const [x,y]=await Promise.all([a,b].map(async f=>new Uint8Array(await f.slice(at,at+65536).arrayBuffer())));if(x.some((v,i)=>v!==y[i]))return false}
 return true};
// have.keys : « nom|taille » ; have.sizes : fichiers par taille ; have.names : taille par nom
async function onDevice(t,have){
 if(have.keys.has(t.key)||have.keys.has(plainName(realName(t))+'|'+t.file.size))return true;
 const p=parts(t);if(p.artist&&p.title&&nameKeys(t).some(k=>have.names.get(k)>=t.file.size/3))return true; // même « Auteur - Titre », autre qualité
 for(const f of have.sizes.get(t.file.size)||[])try{if(await sameBytes(f,t.file))return true}catch(e){}
 return false;
}
async function putBack(){
 if(putting)return;
 let dir;try{dir=await showDirectoryPicker({id:'sortie',mode:'readwrite'})}catch(e){if(e.name!=='AbortError')say('Ce dossier ne peut pas être ouvert : choisis-en un autre.');return}
 putting=true;$('wout').disabled=true;const show_=t=>$('outstat').textContent=t;let done=0,bad=0,stop='';
 try{
  if(await dir.requestPermission({mode:'readwrite'})!=='granted')throw new Error('droit');
  show_('Recherche des musiques déjà sur cet appareil…');
  const have={keys:new Set(),sizes:new Map(),names:new Map(),old:new Map()},taken=new Set(),look=async(h,mine_)=>{for await(const [,x] of sounds(h))try{const f=await x.getFile();if(mine_)have.old.set(f.name+'|'+f.size,[...(have.old.get(f.name+'|'+f.size)||[]),[x,f]]);const n=plainName(f.name),k=nameKey(n);have.keys.add(f.name+'|'+f.size).add(n+'|'+f.size);have.sizes.set(f.size,[...(have.sizes.get(f.size)||[]),f]);have.names.set(k,Math.max(f.size,have.names.get(k)||0))}catch(e){}};
  await look(dir,true);for await(const n of dir.keys())taken.add(n.toLowerCase());
  for(const w of watch)try{if(await w.handle.queryPermission({mode:'read'})==='granted')await look(w.handle)}catch(e){}
  const mine=shown().filter(t=>t.file),l=[];
  for(const t of mine){let here=false;for(const x of groupOf_(t))if(x.file&&await onDevice(x,have)){here=true;break}if(!here)l.push(t)}
  // infos YouTube écrites dans le lecteur : l'ancienne version du dossier choisi est remplacée sur place, sous le même nom
  let fresh=0;const olds=[];for(const t of files)if(t.rev)for(const [h,f] of have.old.get(t.key)||[])if(f.size!==t.file.size||!await sameBytes(f,t.file))olds.push([t,h]);
  for(const [t,h] of olds){
   show_('Mise à jour des infos : '+(fresh+1).toLocaleString('fr')+' sur '+olds.length.toLocaleString('fr')+'… Garde le lecteur ouvert.');let out;
   try{out=await h.createWritable();await out.write(t.file);await out.close();fresh++}catch(x){try{await out?.abort()}catch(y){}if(x.name==='QuotaExceededError'){stop='Il n’y a plus assez de place sur cet appareil. ';break}} // en cas d'échec, l'ancienne version reste entière
  }
  const n=l.length,here=mine.length-n;
  for(const t of stop?[]:l){
   const name=realName(t),i=name.lastIndexOf('.'),a=i<0?name:name.slice(0,i),e=i<0?'':name.slice(i);let as=name;for(let k=1;taken.has(as.toLowerCase());k++)as=a+' ('+k+')'+e;
   show_('Téléchargement : '+(done+bad+1).toLocaleString('fr')+' sur '+n.toLocaleString('fr')+'… Garde le lecteur ouvert.');let out,made=false;
   try{const h=await dir.getFileHandle(as,{create:true});made=true;out=await h.createWritable();await out.write(t.file);await out.close();if((await h.getFile()).size!==t.file.size)throw new Error('incomplet');taken.add(as.toLowerCase());done++}
   catch(x){
    try{await out?.abort()}catch(y){}if(made)try{await dir.removeEntry(as)}catch(y){} // pas de morceau de fichier laissé derrière
    bad++;if(x.name==='QuotaExceededError'){stop='Il n’y a plus assez de place sur cet appareil. ';break}if(x.name==='NotAllowedError'){stop='Chrome a retiré l’accès au dossier. ';break}
   }
  }
  const left=n-done;
  show_((done?many(done,'musique')+' dans « '+dir.name+' ». ':'')+(fresh?many(fresh,'musique')+' mise'+(fresh>1?'s':'')+' à jour avec les infos YouTube. ':'')+(olds.length>fresh?many(olds.length-fresh,'musique')+' à mettre à jour. ':'')+(here?many(here,'musique')+' déjà sur cet appareil. ':'')+stop+(left?many(left,'musique')+' pas encore '+(left>1?'téléchargées':'téléchargée')+' : touche à nouveau le bouton, il reprendra là.':''));
  say(left?'Téléchargement incomplet : '+done+' sur '+n+'.':olds.length>fresh?'Mise à jour incomplète : '+fresh+' sur '+olds.length+'.':n||fresh?'Téléchargement terminé.':'Tout est déjà sur cet appareil.');
 }catch(e){show_(e.message==='droit'?'Chrome n’a pas donné le droit d’écrire dans ce dossier.':'Téléchargement interrompu : touche à nouveau le bouton, il reprendra là.')}
 putting=false;$('wout').disabled=false;
}
$('wout').onclick=putBack;
const dirName=(w,p)=>p?p.split('/').pop():w.name;
function dirRow(w,p,changed){
 const l=document.createElement('label'),s=document.createElement('span'),m=document.createElement('small'),i=document.createElement('input'),d=w.dirs[p];
 l.className='set';i.type='checkbox';i.checked=d.on;s.textContent=dirName(w,p);m.textContent=(p?w.name+'/'+p+' • ':'')+many(d.n,'fichier');s.append(m);l.append(s,i);i.onchange=()=>changed(i.checked);return l;
}
// Fichiers du dossier déjà copiés partout : les originaux ne servent plus.
function canDelete(w){
 const by=new Map(files.map(t=>[t.key,t]));let safe=0,wait=0;
 for(const k of Object.values(w.keys||{})){const t=by.get(k);if(t)t.drive?safe++:wait++}
 return [safe,wait];
}
function drawWatch(){
 $('wadd').hidden=!window.showDirectoryPicker;$('wout').hidden=!window.showDirectoryPicker||!files.length;$('wno').hidden=!!window.showDirectoryPicker;
 $('wallow').hidden=!locked.length;$('hallow').hidden=!locked.length||Date.now()-(+get('scan-at')||0)<864e5; // sur l'accueil, un rappel par jour au plus
 if(!scanning)$('wstat').textContent='';drawTally();drawCounts();
 const sent_=new Set(files.filter(t=>t.drive).map(t=>t.key));
 $('wlist').replaceChildren(...watch.flatMap(w=>{
  const n_=new Map();if(script_())for(const [at,k] of Object.entries(w.keys||{})){const p=at.slice(0,at.lastIndexOf('/'));if(w.dirs[p]?.on&&sent_.has(k))n_.set(p,(n_.get(p)||0)+1)}if(cleaning?.w===w&&!n_.get(cleaning.p))n_.set(cleaning.p,1) // originaux déjà copiés, comptés en un seul passage
  const rows=Object.keys(w.dirs).sort().flatMap(p=>[dirRow(w,p,async v=>{w.dirs[p].on=v;await keepWatch(w);drawWatch();if(v)scan()}),...(n_.get(p)?[cleanRow(w,p,n_.get(p))]:[])]),p=document.createElement('p'),b=document.createElement('button'),n=document.createElement('span'),[safe,wait]=canDelete(w);
  p.className='hint';p.textContent=w.gone?'Dossier « '+w.name+' » introuvable : il a été déplacé ou supprimé.':!rows.length?'« '+w.name+' » : aucun fichier audio pour le moment.':!safe&&!wait?'':!script_()?many(safe+wait,'titre')+' gardés dans le lecteur, sur cet appareil seulement.':wait?many(wait,'titre')+' en attente de synchronisation : ne supprime pas encore les originaux.':'Tout est dans le lecteur et dans ton Drive ('+many(safe,'titre')+') : '+'tu peux supprimer les originaux.';
  b.className='set';n.textContent='Ne plus surveiller « '+w.name+' »';b.append(n);b.onclick=()=>{watch=watch.filter(x=>x!==w);locked=locked.filter(x=>x!==w);watchStore('readwrite').delete(w.id);drawWatch();say('Les titres déjà ajoutés restent dans le lecteur.')};
  return [...rows,p,b];
 }));
}
function askDirs(l){
 const want=new Set(l);
 $('dlist').replaceChildren(...l.map(x=>{x[0].dirs[x[1]].on=true;const r=dirRow(x[0],x[1],v=>v?want.add(x):want.delete(x));x[0].dirs[x[1]].on=false;return r}));
 $('dok').onclick=async()=>{back();for(const [w,p] of want)w.dirs[p].on=true;for(const w of new Set(l.map(x=>x[0])))await keepWatch(w);say(want.size?'Ajout des titres…':'');drawWatch();scan()};
 show('dirsheet');
}
$('wadd').onclick=async()=>{
 let h;try{h=await showDirectoryPicker({id:'musique',mode:'readwrite'})}catch(e){if(e.name!=='AbortError')say('Ce dossier ne peut pas être ouvert : choisis-en un autre.');return}
 for(const w of watch)if(await w.handle.isSameEntry(h))return say('Ce dossier est déjà surveillé.');
 const w={id:crypto.randomUUID(),handle:h,name:h.name,dirs:{},seen:[]};watch.push(w);await keepWatch(w);$('wstat').textContent='Recherche des sons…';await scan();
 if(!Object.keys(w.dirs).length)say('Aucun fichier audio dans ce dossier pour le moment.');
};
$('wallow').onclick=$('hallow').onclick=async()=>{for(const w of locked)try{if(await w.handle.requestPermission({mode:'readwrite'})!=='granted')break}catch(e){break}scan()} // même droit que le sélecteur : une seule question pour tous les dossiers;
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&watch.length)scan()});
setInterval(()=>{if(!document.hidden&&watch.length)scan()},3e5);
// Écran gardé allumé pendant un import ou une synchronisation : si l'appareil s'endort, Android met tout en pause.
let awake=null;
setInterval(async()=>{
 const busy=scanning||syncBusy||putting||cleaning;if(!navigator.wakeLock)return;
 if(busy&&!awake&&!document.hidden)try{awake=await navigator.wakeLock.request('screen');awake.onrelease=()=>awake=null}catch(e){}
 if(!busy&&awake){awake.release().catch(()=>{});awake=null}
},4000);

// ---------- synchronisation entre appareils, par le script Google et un dossier Drive ----------
const device=get('appareil')||(()=>{const id=[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,'0')).join('');set('appareil',id);return id})();
const deviceName=Math.min(screen.width,screen.height)>=600?'Tablette':'Téléphone';
const status=t=>{$('syncstat').textContent=t;set('sync-etat',t)};
const old_=e=>/demande inconnue/.test(e.message);
let syncErr='',todo=null; // todo : ce qui reste à envoyer et à recevoir pendant une synchronisation
const unread=new Map(); // fichiers que l'appareil n'arrive plus à lire
let syncBusy=false,syncAt=0,syncTimer=0,sentStats='',again_=false;
function syncSoon(){clearTimeout(syncTimer);syncTimer=setTimeout(syncAll,3000)}
async function syncAll(){
 if(!script_()||!navigator.onLine||!db)return;
 if(syncBusy){again_=true;return}
 syncBusy=true;syncAt=Date.now();
 syncErr='';let bad=null;
 try{try{await syncStats()}catch(e){if(e.wrong||old_(e))throw e;bad=e} // des écoutes qui ne passent pas ne bloquent plus l'envoi des fichiers
  const wait=await syncFiles();if(bad)throw bad;
  drawWatch();status('Synchronisé à '+new Date().toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})+(wait?' • '+wait:''));
 }catch(e){syncErr=old_(e)?'le script Google est à mettre à jour':e.message;drawWatch();if(e.wrong)$('gsf').hidden=!($('gsbox').open=true);status(old_(e)?'Synchronisation : le script Google est à mettre à jour.':'Synchronisation interrompue : '+e.message)}
 syncBusy=false;todo=null;if(!$('settings').hidden)drawCounts();if(again_){again_=false;syncSoon()}
}
// Où sont les fichiers : dans le Drive, ou encore sur un seul appareil. Chaque appareil partage la liste (raccourcie) de ce qui lui reste à envoyer.
const tiny=k=>{let h=0;for(let i=0;i<k.length;i++)h=Math.imul(h,31)+k.charCodeAt(i)|0;return (h>>>0).toString(36)};
const waiting=()=>files.filter(t=>!t.drive).map(t=>tiny(t.key)).sort().join(' '),stored=()=>files.filter(t=>t.drive).length,owned=()=>files.map(t=>tiny(t.key)).sort().join(' ');
let driveKeys=get('drive-cles')===null?null:new Set(get('drive-cles').split(' ').filter(Boolean)); // ce que le Drive contient vraiment, relu à chaque synchronisation
const keepDrive=()=>set('drive-cles',[...driveKeys].join(' '));
// Le compte de la liste : fichiers + YouTube Music − fusionnés − indisponibles = titres affichés. Une vidéo remplacée par un fichier compte dans YouTube Music et dans les fusionnés.
function total_(){
 const v=new Set(yt.map(t=>t.id)),no=yt.filter(t=>t.no).length,n=all().length;
 for(const t of files){if(t.orig&&!t.orig.hors)v.add(t.orig.id);for(const y of t.more||[])v.add(y.id)}
 return {files:files.length,ytm:v.size,no,all:n,fused:files.length+v.size-no-n};
}
// Les deux appareils comptent de la même façon : la liste du Drive comparée à la liste de chaque appareil.
function drawCounts(){
 const box=$('counts');box.hidden=!script_();if(box.hidden)return;
 const set_=x=>new Set((x||'').split(' ').filter(Boolean)),D=driveKeys,now=Date.now();
 let l=[{nom:deviceName,me:true,all:set_(owned())}];
 const rest=Object.values(others).filter(x=>typeof x.attente==='string').map(x=>({nom:x.nom||'Autre appareil',le:x.le||0,...(typeof x.tous==='string'?{all:set_(x.tous)}:{wait:set_(x.attente),ici:x.ici||0})})).sort((x,y)=>y.le-x.le);
 for(const x of rest)if(now-x.le<6048e5||!l.some(y=>y.nom===x.nom))l.push(x); // une ancienne installation du même appareil ne compte plus
 const n=new Map(),out=[],line=(x,v)=>{const p=document.createElement('p'),b=document.createElement('b');p.textContent=x;b.textContent=v===null?'—':v.toLocaleString('fr');p.append(b);out.push(p)},head=x=>{const h=document.createElement('h3');h.textContent=x;out.push(h)},box_=n=>{const d=document.createElement('div');d.className='dev';d.append(...out.splice(n));out.push(d)};
 for(const d of l){d.only=[...d.all||d.wait].filter(k=>!D?.has(k));for(const k of d.only)n.set(k,(n.get(k)||0)+1)}
 line('Titres dans ton Drive',D?D.size:null);
 {const c=total_(),me=l.find(d=>d.me).all,less=(x,v)=>{line(x,v);if(v)out.at(-1).lastChild.prepend('− ')};
  line('Titres dans YouTube Music',c.ytm);less('À déduire, car fusionnés',c.fused);
  if(c.no)less('À déduire, car indisponibles',c.no);
  if(D){const miss=[...D].filter(k=>!me.has(k)).length,extra=c.files-D.size+miss;if(miss)less('À déduire, car pas encore sur cet appareil',miss);if(extra)line('À ajouter, car pas encore dans le Drive',extra)}
  line('Total dans ta liste',c.all);out.at(-1).className='sum'}
 for(const d of l.sort((x,y)=>y.nom.localeCompare(x.nom,'fr'))){ // même ordre sur les deux
  const from=out.length;
  head(d.nom+(d.me?' (cet appareil)':''));
  line('Titres dans cet appareil',d.all?d.all.size:d.ici+d.wait.size);
  line('Pas encore dans le Drive',D?d.only.filter(k=>n.get(k)===1).length:null);
  line('Manquants par rapport au Drive',D?d.all?[...D].filter(k=>!d.all.has(k)).length:Math.max(0,D.size-d.ici-(d.wait.size-d.only.length)):null);
  if(!d.me&&d.le){const p=document.createElement('p'),t=new Date(d.le);p.className='hint';p.textContent='Dernier changement reçu : '+(dayOf(t)===dayOf(new Date())?'aujourd’hui':frDay(t,{day:'numeric',month:'long'}))+' à '+t.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})+'.';out.push(p)}
  box_(from);
 }
 const both=[...n.values()].filter(x=>x>1).length;
 if(both){head('Sur plusieurs appareils');line('Pas encore dans le Drive',both)}
 if(l.length<2){const p=document.createElement('p');p.className='hint';p.textContent='Ton autre appareil apparaîtra ici après sa prochaine synchronisation avec cette version.';out.push(p)}
 box.replaceChildren(...why_(l),...out);
}
// Pourquoi des titres attendent encore, en clair.
function why_(l){
 const mine=files.filter(t=>!t.drive).length,out=[],say_=x=>{const p=document.createElement('p');p.className='why';p.textContent=x;out.push(p)};
 const D=driveKeys,miss=D?[...D].filter(k=>!l.find(d=>d.me).all.has(k)).length:0,here=deviceName==='Tablette'?'cette tablette':'ce téléphone';
 if(mine||miss){
  const what=[mine&&many(mine,'titre')+' à envoyer depuis '+here,miss&&many(miss,'titre')+' à recevoir'].filter(Boolean).join(', ')+'. ';
  if(!navigator.onLine)say_(what+'Pas d’internet : ça reprendra tout seul.');
  else if(onlyWifi())say_(what+'En attente du Wi-Fi : active « Synchroniser aussi en 4G / 5G » pour ne plus attendre.');
  else if(todo){const gone=(Date.now()-todo.at)/1000,left=todo.n-todo.done,min=todo.done>4?Math.ceil(gone/todo.done*left/60):0;
   say_(what+'C’est en cours'+(min?' : encore environ '+(min<60?many(min,'minute'):Math.floor(min/60)+' h '+two(min%60)):'')+'. Laisse le lecteur affiché, ou écoute un de tes MP3 : sinon Android met la synchronisation en pause.')}
  else if(syncBusy)say_(what+'Vérification du Drive…');
  else if(syncErr)say_(what+'Arrêté : '+syncErr+'. Nouvel essai tout seul dans 3 minutes au plus, si le lecteur reste affiché.');
  else if(mine>unread.size||miss)say_(what+'Ça reprend tout seul dans 3 minutes au plus, si le lecteur reste affiché.');
 }
 const lost=files.filter(t=>!t.drive&&unread.has(t.key));
 if(lost.length)say_('Impossible à envoyer, '+here+' n’arrive plus à lire '+(lost.length>1?'ces fichiers':'ce fichier')+' : '+lost.slice(0,5).map(t=>parts(t).title).join(', ')+(lost.length>5?'…':'')+'. Ajoute-'+(lost.length>1?'les':'le')+' à nouveau.');
 for(const d of l)if(!d.me&&D&&d.only.length)say_(many(d.only.length,'titre')+(d.only.length>1?' attendent':' attend')+' sur l’autre appareil ('+d.nom.toLowerCase()+') : ouvre le lecteur dessus et laisse-le affiché.');
 return out;
}
async function syncStats(){
 saveplays();const key=toShared(),noms={},m={},round=(k,v)=>typeof v==='number'?Math.round(v):v;
 for(const k in playNames)noms[key(k)]=playNames[k];for(const k in mult)m[key(k)]=mult[k];
 const data={v:1,liens:links,masques:masked,retraits:pulled,refus,renoms:renamed,artistes:merged,genres,listes:playlists,recents:recents.slice(0,60),nom:deviceName,attente:waiting(),ici:stored(),tous:owned(),jeu:typeof jeuShare==='function'?jeuShare():undefined,plays:JSON.parse(JSON.stringify(pack(addPlays({},plays,key)),round)),noms,mult:m},text=JSON.stringify(data);
 const r=await ask('synchro',{appareil:device,vus:Object.fromEntries(Object.entries(others).map(([id,x])=>[id,x.version])),...(text!==sentStats&&{donnees:{...data,le:Date.now()}})});
 sentStats=text;
 const done=json('sync-mult',{}),local=toLocal();let fresh=false,joinedNow=false;
 for(const a of r.autres){
  if(!a.donnees)continue;fresh=true;
  others[a.id]={version:a.version,nom:a.donnees.nom,plays:unpack(a.donnees.plays),attente:a.donnees.attente,ici:a.donnees.ici,tous:a.donnees.tous,le:a.donnees.le,recents:a.donnees.recents};
  maskJoin(a.donnees.masques);pullJoin(a.donnees.retraits);refusJoin(a.donnees.refus);renameJoin(a.donnees.renoms);
  if(typeof jeuJoin==='function')jeuJoin(a.donnees.jeu);
  let who_=false;for(const [k,x] of Object.entries(a.donnees.artistes||{}))if(!merged[k]||later_(x,merged[k])){merged[k]=x;who_=true}
  const list_=joinLists(a.donnees.listes);
  if(list_)set('playlists',JSON.stringify(playlists));
  for(const [k,x] of Object.entries(a.donnees.genres||{})){if(newerGenre(x,genres[k])){genres[k]=x;who_=true}}
  if(who_)set('genres',JSON.stringify(genres));
  if(who_){set('artistes',JSON.stringify(merged));know=null}
  if(who_||list_)draw();
  for(const [k,x] of Object.entries(a.donnees.liens||{}))if(!links[k]||later_(x,links[k])){links[k]=x;joinedNow=true} // le geste le plus récent gagne
  // on n'applique que ce qui a changé depuis la dernière fois
  const seen=done[a.id]||={};
  for(const [k,v] of Object.entries(a.donnees.mult||{})){const f=v/(seen[k]??1);seen[k]=v;if(Math.abs(f-1)>1e-9){const t={key:local(k)};notes[t.key]=+(ownNote(t)*f).toPrecision(12)}}
  for(const [k,v] of Object.entries(a.donnees.noms||{}))playNames[local(k)]||=v;
 }
 if(!fresh)return;if(joinedNow)keepLinks();
 recenter();set('notes',JSON.stringify(notes));set('sync-mult',JSON.stringify(done));keepOthers();dirty=true;saveplays();remix();drawPages();
}
// --- fichiers : chacun n'est envoyé et reçu qu'une fois
const saveFile=t=>new Promise((ok,ko)=>{const q=store('readwrite').put(t).transaction;q.oncomplete=ok;q.onabort=()=>ko(new Error('pas assez de place sur cet appareil'))});
const infosOf=t=>({key:t.key,name:t.name,at:t.at||0,rev:t.rev,engraved:t.engraved,tag:t.tag?{title:t.tag.title,artist:t.tag.artist,album:t.tag.album}:undefined,thumb:t.orig?t.thumb:undefined,orig:t.orig,le:t.le,cherche:t.cherche,trouve:t.orig?undefined:t.trouve,alb:t.alb,edit:t.edit,solo:t.solo,was:t.was&&{title:t.was.title,artist:t.was.artist,album:t.was.album}});
const PART=3*1024*1024;
const to64=blob=>new Promise((ok,ko)=>{const f=new FileReader();f.onload=()=>ok(f.result.slice(f.result.indexOf(',')+1));f.onerror=ko;f.readAsDataURL(blob)});
const from64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
// Taille des morceaux envoyés : 3 Mo, ou 256 Ko si les gros envois sont refusés ou coupés deux fois de suite.
// Après 5 fichiers passés en petits morceaux, on retente les gros (deux fois au plus) : une simple coupure ne ralentit plus tout.
let part=0,cuts=0,smallOk=0,regrow=0;
async function sendFile(t){
 const size=part||PART;
 const {file,rev,drive:old}=t,was=t.dirty;try{await file.slice(0,1024).arrayBuffer()}catch(e){throw Object.assign(new Error('fichier illisible sur cet appareil'),{unread:true})}
 t.dirty=false;let done_=false; // changé pendant l'envoi : repasse à « à renvoyer »
 try{
 const {adresse}=await ask('ouvrir',{infos:infosOf(t),taille:file.size,mime:file.type});let id;
 for(let k=0;k<file.size;k+=size)try{id=(await ask('envoyer',{adresse,debut:k,total:file.size,morceau:await to64(file.slice(k,k+size))})).id}catch(e){
  // la réponse s'est perdue, mais le fichier est peut-être bien arrivé : on regarde avant de le renvoyer
  if(k+size>=file.size)id=(await ask('fichiers',{}).catch(()=>({fichiers:[]}))).fichiers.find(f=>!f.supprime&&f.id!==old&&f.infos.key===t.key&&(f.infos.rev||0)===(rev||0))?.id;
  if(id)break;if(file.size>262144&&(!e.cut||++cuts>1)){part=262144;smallOk=0}throw e.cut?e:new Error(e.message+' [morceau de '+Math.ceil(Math.min(size,file.size-k)/1024)+' Ko]')}
 if(!id)throw new Error('fichier mal envoyé');
 if(!files.includes(t)){await ask('supprimer',{id});return}
 done_=true;cuts=0;if(part&&file.size>part&&++smallOk>4&&regrow<2){part=smallOk=0;regrow++}t.drive=id;t.dirty||=t.rev!==rev;await saveFile(t);if(old&&old!==id)await ask('supprimer',{id:old}).catch(()=>{});
 }finally{if(!done_)t.dirty||=was}
}
const bytesOf=async f=>{const bits=[];for(let k=0;k<f.taille;k+=PART)bits.push(from64((await ask('lire',{id:f.id,debut:k})).morceau));const file=new File(bits,f.infos.name,{type:f.mime});if(file.size!==f.taille)throw new Error('fichier mal reçu');return file};
// Titre YouTube remplacé sur un autre appareil : même remplacement ici. Refusé pendant qu'il joue, on réessaie après.
function adopt(t,infos){
 const y=yt.find(x=>x.id===infos.orig.id);if(y&&cur===y)return false;
 t.was=infos.was&&{...infos.was,...byHand(t)};t.tag={...infos.tag,...byHand(t),...(t.tag?.pic&&{pic:t.tag.pic})};t.thumb=infos.thumb;t.at=infos.at;t.orig=infos.orig;t.le=infos.le;
 if(!infos.orig.hors){remember(y||infos.orig,t);moveTo(y||infos.orig,t)}else if(y)moveTo(y,t);if(y){yt=yt.filter(x=>x!==y);set('yt-tracks',JSON.stringify(yt))}
 return true;
}
// Pendant une longue réception, la liste est redessinée au plus toutes les 2 secondes.
let drawLater=0;const drawSoon=()=>{drawLater||=setTimeout(()=>{drawLater=0;draw()},2000)};
async function getFile(f){
 const {infos}=f;if(infos.orig&&cur?.id===infos.orig.id)return false;
 const file=await bytesOf(f);
 if(files.some(x=>x.key===infos.key))return true;
 const t={key:infos.key,name:infos.name,file,at:infos.at,drive:f.id,rev:infos.rev,engraved:infos.engraved,cherche:infos.cherche,trouve:infos.trouve,alb:infos.alb,edit:infos.edit,solo:infos.solo};t.tag={...(await readTag(file)),...infos.tag};
 if(infos.orig&&!adopt(t,infos))return false;
 files.push(t);await saveFile(t);drawSoon();return true;
}
// Pauline autorise toutes les connexions ; l'interrupteur « Aussi en 4G / 5G » permet de revenir au Wi-Fi seul.
const onlyWifi=()=>get('sync-mobile')==='non'&&navigator.connection?.type==='cellular';
$('syncnow').onclick=()=>{if(!navigator.onLine)return say('Pas d’internet.');say(syncBusy?'La synchronisation est déjà en cours.':'Synchronisation lancée.');syncAll();drawCounts()};
$('mobile').checked=get('sync-mobile')!=='non';$('mobile').onchange=e=>{set('sync-mobile',e.target.checked?'oui':'non');if(e.target.checked)syncSoon()};
// Pendant une longue synchronisation, les comptes suivent sans redessiner à chaque fichier.
let followLater=0;const follow=()=>{if(!$('settings').hidden)followLater||=setTimeout(()=>{followLater=0;drawWatch()},1000)};
async function syncFiles(){
 for(const id of json('sync-suppr',[])){try{await ask('supprimer',{id})}catch(e){if(e.cut||old_(e))throw e;if(!/404/.test(e.message))continue}set('sync-suppr',JSON.stringify(json('sync-suppr',[]).filter(x=>x!==id)))}
 // suppression refusée par Drive : elle sera retentée, sans bloquer les envois ni faire revenir le titre
 const listed=(await ask('fichiers',{})).fichiers;keepList(listed);const dying=new Set(json('sync-suppr',[])),remote=listed.filter(f=>f.infos.key&&!dying.has(f.id)),live_=new Map();
 // Même morceau deux fois dans le Drive (envoyé par les deux appareils en même temps) : tous gardent la même copie, l'autre part à la corbeille du Drive.
 const newer=(x,y)=>(x.infos.rev||0)-(y.infos.rev||0)||(x.infos.edit?.at||0)-(y.infos.edit?.at||0)||(x.infos.le||0)-(y.infos.le||0)||(x.id<y.id?1:-1),twice=[];
 for(const f of remote)if(!f.supprime){const k=f.infos.key,o=live_.get(k),win=!o||newer(f,o)>0;if(o)twice.push(win?o:f);if(win)live_.set(k,f)}
 for(const f of twice)if(f.taille===live_.get(f.infos.key).taille||(f.infos.rev||0)<(live_.get(f.infos.key).infos.rev||0))await ask('supprimer',{id:f.id}).catch(()=>{});
 let later=0;const state=()=>waiting()+'|'+owned();let told=state();
 let telling=Promise.resolve();const tell=()=>telling=telling.catch(()=>{}).then(async()=>{if(state()!==told){await syncStats();told=state()}}); // un à la fois
 driveKeys=new Set([...live_.keys()].map(tiny));keepDrive();drawCounts();
 // Copie qui n'existe plus du tout dans le Drive (dossier supprimé…) : si elle manque encore un jour après, elle est renvoyée.
 {const ids=new Set(listed.map(f=>f.id)),was=json('drive-perdus',{}),lost={};
  for(const t of files)if(t.drive&&!ids.has(t.drive)&&!live_.has(t.key)){const k=tiny(t.key),d=was[k]||Date.now();if(Date.now()-d>864e5){delete t.drive;await saveFile(t)}else lost[k]=d}
  set('drive-perdus',JSON.stringify(lost))}
 for(const f of remote)if(f.supprime&&!live_.has(f.infos.key)){const t=files.find(x=>x.drive===f.id);if(t){if(cur===t&&playing())later++;else remove(t,true)}}
 let moved_=false,kept_=0;const late=[]; // mises à jour de fichiers déjà dans le Drive : après les nouveaux, et sans pouvoir les bloquer
 for(const [k,f] of live_){
  const t=files.find(x=>x.key===k);if(!t)continue;
  if(t.drive!==f.id){t.drive=f.id;if(t.orig&&!f.infos.orig)t.dirty=true;await saveFile(t)}
  if(f.infos.orig&&t.orig&&!t.dirty&&f.infos.orig.id!==t.orig.id){ // réuni avec une autre vidéo sur un autre appareil : le dernier geste envoyé vaut partout
   if(cur===t||cur?.id===f.infos.orig.id){later++;continue}
   const solo=t.solo;await unswap(t);t.solo=solo;t.rev=0;t.dirty=false}
  if(f.infos.orig&&!t.orig&&!t.dirty){if(adopt(t,f.infos)){await saveFile(t);draw()}else later++}
  if(f.infos.alb&&!t.alb){t.alb=f.infos.alb;if(!albumOf(t)&&f.infos.tag?.album)t.tag={...t.tag,album:f.infos.tag.album};if(!t.orig&&f.infos.tag?.artist&&f.infos.tag.title)t.tag={...t.tag,artist:f.infos.tag.artist,title:f.infos.tag.title};await saveFile(t);draw()}
  if(f.infos.cherche>(t.cherche||0)){t.cherche=f.infos.cherche;if(f.infos.trouve&&!t.orig)t.trouve=f.infos.trouve;await saveFile(t);if(t.trouve)drawDoubts()}
  if(later_(f.infos.edit,t.edit)){t.edit=f.infos.edit;t.tag={...t.tag,...byHand(t)};if(t.was)Object.assign(t.was,byHand(t));await saveFile(t);draw()} // infos corrigées sur un autre appareil
  if(later_(t.edit,f.infos.edit))t.dirty=true; // correction effacée du Drive par l'envoi simultané d'un autre appareil : on la remet
  if(!t.dirty&&f.infos.solo){ // « Non » ou annulation faits sur un autre appareil
   for(let k=0;k<9&&t.orig&&f.infos.orig?.id!==t.orig.id&&f.infos.solo.includes(t.orig.id);k++){await unswap(t);t.rev=0;t.dirty=false}
   if(String(t.solo||'')!==String(f.infos.solo)){t.solo=f.infos.solo;await saveFile(t);drawDoubts()}
  }
  if(!t.dirty&&f.infos.at&&t.at!==f.infos.at){t.at=f.infos.at;moved_=true;if(kept_++<20)await saveFile(t)} // même date d'ajout, donc même ordre partout ; retenue petit à petit
  if(t.orig&&!f.infos.orig&&!t.dirty)t.dirty=true; // fusion que le Drive ne connaît pas et que personne n'a défaite : on la renvoie
  const theirs=f.infos.rev||0,ours=t.rev||0; // contenu réécrit (étiquettes) : la version la plus récente remplace l'autre
  if(theirs!==ours&&onlyWifi()){later++;continue}
  const infos_=async()=>{if(!t.dirty||!files.includes(t)||!t.drive)return;t.dirty=false;try{await ask('infos',{id:t.drive,infos:infosOf(t)})}catch(e){t.dirty=true;throw e}await saveFile(t)};
  if(ours>theirs){t.drive=f.id;late.push(async()=>{if(files.includes(t))await sendFile(t)});continue}
  if(theirs>ours){late.push(async()=>{if(!files.includes(t)||(t.rev||0)!==ours)return;const file=await bytesOf(f),g=await readTag(file);t.file=file;t.rev=theirs;t.engraved=f.infos.engraved;t.tag={...t.tag,...f.infos.tag,...byHand(t),...(g.pic&&{pic:g.pic})};await saveFile(t);drawSoon();await infos_()});continue}
  if(t.dirty)late.unshift(infos_);
 }
 if(moved_)draw();
 const up=files.filter(t=>!t.drive&&!live_.has(t.key)),down=[...live_.values()].filter(f=>!files.some(t=>t.key===f.infos.key)),n=up.length+down.length;up.sort((x,y)=>unread.has(x.key)-unread.has(y.key));
 const wifi=n>0&&onlyWifi();if(wifi){await tell();up.length=down.length=0} // les corrections de texte, minuscules, passent quand même
 let i=0,halt=null,slow=0;todo={n:up.length+down.length+late.length,done:0,at:Date.now()};
 // un fichier qui échoue est repris une fois, puis laissé pour plus tard sans bloquer les suivants ; trois échecs de suite : le réseau ou Google refuse, on arrête
 let miss=0;
 const one=async(text,f)=>{
  i++;
  for(const wait of [0,5000]){
   if(wait)await new Promise(r=>setTimeout(r,wait));status(text+' '+Math.min(i,todo.n)+' sur '+todo.n+'…');
   try{if(await f()===false)later++;miss=0;if(slow)slow--;todo.done++;return}catch(e){if(e.unread){todo.done++;return void later++}slow=5;if(wait){todo.done++;if(++miss>2||old_(e)||/pas assez de place/.test(e.message))halt||=e;later++}}
   if(halt)return;
  }
 };
 // trois à la fois ; un seul quand Google ou le réseau peine, jusqu'à cinq réussites. On attend toujours la fin des envois commencés
 const each=async(l,text,f)=>{const q=[...l];await Promise.all([0,1,2].map(async k=>{while(q.length&&!halt){if(k&&(slow||document.hidden)){await new Promise(r=>setTimeout(r,500));continue}const x=q.shift();await one(text,()=>f(x))}}));if(halt)throw halt};
 let sent=0;
 try{
 await each(up,'Envoi',async t=>{
  try{await sendFile(t);unread.delete(t.key)}catch(e){if(e.unread)unread.set(t.key,1);throw e}
  if(t.drive){driveKeys.add(tiny(t.key));keepDrive();if(++sent%20===0)await tell().catch(()=>{})}follow()}); // le nombre en attente baisse à chaque envoi
 await each(down,'Réception',async f=>{const r=await getFile(f);if(++sent%20===0)await tell().catch(()=>{});follow();return r});
 await each(late,'Mise à jour',f=>f());
 if(down.length){draw();measure()}
 }finally{await tell().catch(()=>{})} // même interrompu, les autres appareils voient le nouveau compte
 return wifi?many(n,'fichier')+' en attente du Wi-Fi':later?many(later,'fichier')+' à la prochaine fois':'';
}
// --- lecture en cours : reprise sur un autre appareil
const unfinished=()=>files.some(t=>!t.drive&&!unread.has(t.key))||!!driveKeys&&(k=>[...driveKeys].some(x=>!k.has(x)))(new Set(files.map(t=>tiny(t.key))));
let sig_='',sentAt=0,offer=null,offerAt=0,refusedOffer=get('sync-refus')||'',lastPlay=+get('joue-at')||0,oldScript=false;
// d : secondes depuis la dernière vraie lecture. Un appareil en pause qui donne de ses nouvelles n'est pas plus récent pour autant.
// « cede » : la lecture est partie sur un autre appareil, celui-ci n'a plus rien à proposer tant qu'il ne rejoue pas.
let cededAt=0;
function nowState(){
 const key=toShared();return {k:key(cur.key),t:parts(cur).title,a:parts(cur).artist,p:inAd()?posAt:time()||startAt,on:playing(),d:playing()?0:get('cede')?1e9:Math.max(0,Math.round((Date.now()-lastPlay)/1000)),f:$('from').textContent,shuf:on('shuf'),v:+$('rate').value||1,h:[heard,content,counted,won,votes],u:upnext.slice(0,20).map(t=>key(t.key)),q:coming().slice(0,40).map(t=>key(t.key))};
}
async function tellNow(extra){
 if(!script_()||oldScript)return;sentAt=Date.now();
 try{
  const r=await ask('lecture',{appareil:device,nom:deviceName,...(cur&&lastPlay&&{etat:nowState()}),...extra});
  if(r.arret&&cur&&playing()){bgStop('autre');cur.id?player.pauseVideo():a.pause();say('La lecture continue sur : '+r.arret)}
  if(r.arret){cededAt=Date.now();set('cede','1')}
  offer=r.autres.filter(x=>x.etat&&x.age<43200&&Date.now()-(x.age+(x.etat.d||0))*1000>lastPlay).sort((x,y)=>y.etat.on-x.etat.on||x.age+(x.etat.d||0)-y.age-(y.etat.d||0))[0]||null;offerAt=Date.now();drawOffer();
 }catch(e){oldScript=old_(e)}
}
const offerPos=()=>offer.etat.p+(offer.etat.on?Math.min(offer.age+(Date.now()-offerAt)/1000,60)*offer.etat.v:0);
function drawOffer(){
 const same=!!offer&&!offer.etat.on&&!!cur&&leadKey(toLocal()(offer.etat.k))===leadKey(cur.key)&&offerPos()<=(time()||startAt)+5; // déjà ici, au même endroit ou plus loin
 const show_=!!offer&&!same&&!(cur&&playing())&&refusedOffer!==offer.id+offer.etat.k+Math.round(offer.etat.on?0:offer.etat.p);$('handoff').hidden=!show_;if(!show_)return;
 $('hfrom').textContent=(offer.etat.on?'En lecture sur : ':'Écouté sur : ')+offer.nom;$('htitle').textContent=offer.etat.t+' • '+fmt(offerPos());
}
$('hgo').onclick=()=>{
 const o=offer,e=o.etat,local=toLocal(),by=new Map(all().map(t=>[t.key,t])),t=by.get(leadKey(local(e.k))),l=k=>(k||[]).map(x=>by.get(leadKey(local(x)))).filter(Boolean);
 if(!t)return say('Ce titre n’est pas encore sur cet appareil : attends la fin de la synchronisation.');
 const p=Math.max(0,Math.min(offerPos(),(t.dur||1e9)-1)),next=l(e.q),list=e.f==='Titres likés'?all():[t,...next];
 if(on('shuf')!==e.shuf)flag('shuf',e.shuf);
 setQueue(list,e.f);if(t.file){set('pos:'+t.key,p);resume=true}load(t,true,p);upnext=l(e.u);
 if(e.shuf){mixed=[t,...next];mixAt=0;mixFor=queue}
 [heard,content,counted,won,votes=votes]=e.h;posAt=p;offer=null;drawOffer();lastPlay=Date.now();set('joue-at',lastPlay);tellNow({prendre:o.id});
};
$('hno').onclick=()=>{refusedOffer=offer.id+offer.etat.k+Math.round(offer.etat.on?0:offer.etat.p);set('sync-refus',refusedOffer);drawOffer()};
setInterval(()=>{
 if(!script_())return;const isOn=!!cur&&playing(),now=Date.now(),sig=cur?cur.key+isOn:'';
 if(isOn){lastPlay=now;if(now-cededAt>4000&&get('cede'))localStorage.removeItem('cede');if(now-(+get('joue-at')||0)>5000)set('joue-at',now)}
 if(!navigator.onLine)return;
 if(lastPlay&&sig!==sig_&&(isOn||sig_.endsWith('true'))||now-sentAt>(isOn?15000:20000)&&!document.hidden||isOn&&now-sentAt>15000)tellNow();
 sig_=sig;drawOffer();
 if(now-syncAt>($('settings').hidden||document.hidden?18e4:2e4)&&(!document.hidden||isOn&&!cur.id&&unfinished()))syncAll(); // paramètres ouverts : les comptes suivent. Écran éteint : Android laisse l'appli active pendant qu'un MP3 joue
},1000);
document.addEventListener('visibilitychange',()=>{
 if(!script_())return;
 if(!document.hidden){tellNow();if(Date.now()-syncAt>3e4)syncAll();return}
 if(cur&&lastPlay&&!oldScript)fetch(get('gs-url'),{method:'POST',keepalive:true,body:JSON.stringify({action:'lecture',code:get('gs-code'),appareil:device,nom:deviceName,etat:nowState()})}).catch(()=>{});
});
$('syncstat').textContent=get('sync-etat')||'';
const auto=()=>{if(linked()&&navigator.onLine&&document.visibilityState==='visible'&&Date.now()-(+get('yt-at')||0)>3e5)sync(true)};
document.addEventListener('visibilitychange',auto);
// Tirer la page vers le bas actualise les titres sans recharger la page : la musique continue.
{let x=0,y=null,far=false;const top=()=>!layers.length&&scrollY<=0;
 document.addEventListener('touchstart',e=>{y=top()&&e.touches.length===1?e.touches[0].clientY:null;x=e.touches[0].clientX;far=false},{passive:true});
 document.addEventListener('touchmove',e=>{
  if(y===null)return;const dy=e.touches[0].clientY-y,dx=Math.abs(e.touches[0].clientX-x);
  if(!top()||dy<-10||dx>60&&dx>dy){if(far)say('');y=null;return}
  const now=dy>110;if(now!==far){far=now;say(far?'Relâche pour actualiser…':'')}
 },{passive:true});
 document.addEventListener('touchend',()=>{
  if(y===null||!far)return;y=null;
  if(!navigator.onLine)return say('Pas de connexion internet.');
  if(syncing)return say('Actualisation déjà en cours.');
  linked()?sync():say('Session Google terminée : touche « Actualiser mes titres likés » dans les paramètres.');
 },{passive:true});
 document.addEventListener('touchcancel',()=>{if(y!==null&&far)say('');y=null},{passive:true});
}
const showLinked=()=>{const y=!!script_();$('oldkey').hidden=y;$('gsoff').hidden=$('syncnow').hidden=!y;$('gsf').hidden=y;$('gsok').hidden=!y;$('gsbox').open=!y;$('gson').hidden=y||!json('gs-avant',null)};
// Deuxième copie de la connexion, dans une autre mémoire du navigateur : si la première disparaît sans que Pauline ait déconnecté, elle est remise.
const spare=(mode,f)=>new Promise(ok=>{try{const r=indexedDB.open('connexion',1);r.onupgradeneeded=()=>r.result.createObjectStore('c');r.onerror=()=>ok();r.onsuccess=()=>{const d=r.result,q=f(d.transaction('c',mode).objectStore('c'));q.onsuccess=()=>{ok(q.result);d.close()};q.onerror=()=>{ok();d.close()}}}catch(e){ok()}});
const keepScript=()=>{if(script_()){const x=[get('gs-url'),get('gs-code')];set('gs-avant',JSON.stringify(x));return spare('readwrite',o=>o.put(x,'script'))}};
async function healScript(){
 if(script_())return keepScript();
 const x=await spare('readonly',o=>o.get('script'));if(!x||script_())return;
 set('gs-url',x[0]);set('gs-code',x[1]);keepScript();showLinked();say('Connexion au script rétablie.');sync();syncAll();
}
healScript();setInterval(()=>{if(!document.hidden)healScript()},6e4); // dernière connexion réussie : se reconnecter ne demande plus de tout recoller
// Connexion : l'adresse et le code ne sont gardés que si le script répond.
async function link(u,c){
 const was=[get('gs-url')||'',get('gs-code')||''];
 say('Connexion au script…');set('gs-url',u);set('gs-code',c);
 // deux demandes : la connexion n'est gardée que si les deux réponses sont les bonnes
 return ask('durees',{ids:[]}).then(()=>ask('fichiers',{})).then(()=>{keepScript();$('gsurl').value=$('gscode').value='';showLinked();sync();oldScript=false;syncAll();tellNow()},
  x=>{set('gs-url',was[0]);set('gs-code',was[1]);showLinked();if(x.wrong)$('gsf').hidden=!($('gsbox').open=true);say('Connexion impossible : '+x.message)});
}
$('gsf').onsubmit=e=>{
 e.preventDefault();const u=$('gsurl').value.trim(),c=$('gscode').value.trim();
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u))return say('L’adresse doit commencer par https://script.google.com/macros/s/ et finir par /exec');
 if(!c)return say('Colle aussi le code secret.');
 link(u,c);
};
$('gson').onclick=()=>{const [u,c]=json('gs-avant',['','']);link(u,c)};
// Déconnecter demande deux touchers, pour ne pas le faire par erreur.
let offAt=0;const offText=(a,b)=>{$('gsoff').firstChild.firstChild.data=a;$('gsoff').querySelector('small').textContent=b},offIdle=()=>{offAt=0;offText('Déconnecter le script','Arrête la synchronisation sur cet appareil')};
$('gsoff').onclick=()=>{
 if(Date.now()-offAt>6000){offAt=Date.now();offText('Toucher encore pour déconnecter','La synchronisation s’arrêtera sur cet appareil');setTimeout(()=>{if(Date.now()-offAt>=5900)offIdle()},6000);return}
 if(Date.now()-offAt<400)return; // double toucher involontaire
 offIdle();keepScript();spare('readwrite',o=>o.delete('script'));set('gs-url','');set('gs-code','');showLinked();say('Script déconnecté. « Reconnecter le script » le remet en un toucher.');
};
// Mémoire protégée : sans cela, Chrome peut effacer les musiques quand l'appareil manque de place.
async function protect(){
 if(!navigator.storage?.persist)return;
 const ok=await navigator.storage.persisted()||await navigator.storage.persist();
 $('safe').textContent=ok?'Protégée : Chrome ne l’efface pas tout seul.':'Pas encore protégée : si l’appareil manque de place, Chrome peut l’effacer. Installe le lecteur sur l’écran d’accueil et garde tes MP3 d’origine.';
}
protect().catch(()=>{});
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
 // Google passe devant le lecteur et YouTube se coupe : on relance au retour.
 const was=playing(),who=cur,again=()=>{
  if(!was||cur!==who)return;
  const go=()=>{if(cur===who&&!playing())who.id?player.playVideo():a.play().catch(()=>{})};
  document.hidden?document.addEventListener('visibilitychange',go,{once:true}):setTimeout(go,300);
 };
 google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/youtube.force-ssl',
  callback:r=>{if(!r.access_token)return say('Connexion refusée : '+(r.error||'inconnue'));
   again();token=r.access_token;set('yt-token',JSON.stringify({t:token,end:Date.now()+((+r.expires_in||3600)-60)*1000}));sync()},
  error_callback:e=>{again();say('Fenêtre Google : '+(e?.type||'erreur'))}}).requestAccessToken();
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
 try{await rate(t,liked);liked?say('Ajouté aux Titres likés'):say('Retiré des Titres likés',()=>relike(t))}
 catch(e){if(t===cur)showLike(!liked);say('YouTube a refusé : '+e.message)}
};
$('share').onclick=()=>share(cur);
// ---------- file d’attente ----------
const spot=e=>[...$('qup').children].indexOf(e.closest('li')); // place actuelle, même après un déplacement
// Poignée : on tire le titre pour changer l'ordre. Au clavier : flèches haut et bas.
function grip(li,t,list=upnext,done){
 const b=btn('x grip','Déplacer '+t.name,'grip',null);let y=0,at=0,run=0;
 // c'est la ligne voisine qui bouge dans la page : déplacer celle que le doigt tient la ferait lâcher
 const move=d=>{const i=[...li.parentNode?.children||[]].indexOf(li),k=i+d;if(i<0||k<0||k>=list.length)return false;const [x]=list.splice(i,1);list.splice(k,0,x);d>0?li.before(li.nextElementSibling):li.after(li.previousElementSibling);return true};
 // près du bord, la liste défile toute seule
 const edge=()=>{const s=li.closest('.scr')||li.closest('[role=dialog]');if(!s||!li.classList.contains('drag'))return;const r=s.getBoundingClientRect(),v=at<r.top+60?-7:at>r.bottom-60?7:0;if(v){const was=s.scrollTop;s.scrollTop+=v;y-=s.scrollTop-was;b.onpointermove({clientY:at})}run=requestAnimationFrame(edge)};
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);y=at=e.clientY;li.classList.add('drag');run=requestAnimationFrame(edge)};
 b.onpointermove=e=>{if(!li.classList.contains('drag'))return;at=e.clientY;const h=li.offsetHeight;let d=e.clientY-y;while(d>h*.6&&move(1)){y+=h;d-=h}while(d<-h*.6&&move(-1)){y-=h;d+=h}li.style.transform='translateY('+d+'px)'};
 b.onpointerup=b.onpointercancel=()=>{cancelAnimationFrame(run);if(!li.classList.contains('drag'))return;li.classList.remove('drag');li.style.transform='';done?.(t)};
 b.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();if(move(e.key==='ArrowDown'?1:-1))done?.(t);b.focus()}};
 return b;
}
// Derniers titres écoutés, sur tous les appareils.
let pastOn=false;
function drawPast(){
 $('qnexts').hidden=pastOn;$('qpast').hidden=!pastOn;[...$('qtabs').children].forEach((b,i)=>b.setAttribute('aria-pressed',!!i===pastOn));if(!pastOn)return;
 const by=byKey(),local=toLocal(),today=dayOf(new Date()),when=n=>{const d=new Date(n),h=d.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'});return dayOf(d)===today?h:frDay(d,{weekday:'short',day:'numeric',month:'short'})+' à '+h};
 const l=[...recents.slice(0,60),...Object.values(others).flatMap(x=>x.recents||[])].sort((x,y)=>y[1]-x[1]||(x[0]<y[0]?-1:1)).map(([k,n])=>{const x=local(k);return [by.get(leadKey(by.get(x)?.key||x)),n]}).filter(([t],i,a_)=>t&&!t.no&&t!==a_[i-1]?.[0]).slice(0,60);
 $('qnone').hidden=l.length>0;
 $('qold').replaceChildren(...l.map(([t,n])=>{const li=document.createElement('li'),b=document.createElement('button'),x=label_(t);x.children[1].textContent=[parts(t).artist,when(n)].filter(Boolean).join(' • ');b.className='t';b.append(art(t),x);b.onclick=()=>{setQueue(all(),'Titres likés');load(t,true)};li.append(b,btn('x','Ajouter '+parts(t).title+' à la file d’attente','queue',()=>enqueue(t)));li.dataset.key=t.key;return li}));
 mark();
}
[...$('qtabs').children].forEach((b,i)=>b.onclick=()=>{pastOn=!!i;drawPast();$('fileq').firstElementChild.scrollTop=0});
function drawQueue(){
 drawPast();
 const line=(t,go,drop)=>{const li=document.createElement('li'),b=document.createElement('button');b.className='t';b.append(art(t),label(t));b.onclick=go;li.append(b);if(drop)li.append(btn('x','Retirer '+t.name+' de la file d’attente','x',drop),grip(li,t));li.dataset.key=t.key;return li};
 const next=coming(),some=next.slice(0,50);
 $('qnow').replaceChildren(...(cur?[line(cur,back)]:[]));if(cur)$('qnow').firstChild.dataset.key=cur.key;
 $('qhand').hidden=!upnext.length;
 $('qup').replaceChildren(...upnext.map((t,i)=>line(t,function(){playNext(spot(this))},function(){upnext.splice(spot(this),1);drawQueue()})));
 $('qlist').hidden=!next.length;$('qfrom').textContent='À suivre : '+$('from').textContent;
 $('qnext').replaceChildren(...some.map((t,i)=>line(t,()=>{if(on('shuf')&&(netOk()||bgPlays(t)))mixAt+=i+1;load(t,true)})));
 const more=next.length-some.length;$('qmore').hidden=!more;$('qmore').textContent='et '+many(more,'autre titre').replace('autre titre','autre'+(more>1?'s':'')+' titre');
 mark();
}
$('qopen').onclick=()=>{pastOn=false;show('fileq');$('fileq').firstElementChild.scrollTop=0;drawQueue()};
$('qclear').onclick=()=>{const l=upnext,n=l.length;upnext=[];drawQueue();say(many(n,'titre')+(n>1?' retirés':' retiré')+' de la file d’attente',()=>{upnext=l.concat(upnext).filter(t=>files.includes(t)||yt.includes(t));if(layers.includes('fileq'))drawQueue()})};
async function share(t){
 if(!t?.id)return;
 const url='https://music.youtube.com/watch?v='+t.id;
 if(navigator.share){try{await navigator.share({url})}catch(e){if(e.name!=='AbortError')say('Partage impossible : '+url)}}
 else{try{await navigator.clipboard.writeText(url);say('Lien copié.')}catch(e){say(url)}}
}

// ---------- recherche, tri, réglages, menu d’un titre ----------
$('q').oninput=()=>draw(true);
$('q').addEventListener('focus',()=>setTimeout(()=>{for(const k of ['artist','album'])for(const g of groups(k))easy(g.name)},250)); // prêt pendant que le clavier s'ouvre
// Un seul menu « Trier par » pour la liste et la bibliothèque.
let sorting='likes';
const showSort=()=>{const lib=sorting==='lib',now=lib?sortNow():sortBy;for(const b of $('sortsheet').querySelectorAll('button')){b.hidden=b.dataset.sort===(lib?'artist':'count')||b.dataset.sort==='year'&&!(lib&&libKind==='album');b.setAttribute('aria-checked',b.dataset.sort===now)}
 $('sortsheet').querySelector('[data-sort=title]').firstChild.data=lib?'Nom':'Titre'};
for(const b of $('sortsheet').querySelectorAll('button'))b.onclick=()=>{
 if(sorting==='lib'&&libKind==='album'){albSort=b.dataset.sort;set('asort',albSort)}else if(sorting==='lib'){libSort=b.dataset.sort;set('lsort',libSort)}else{sortBy=b.dataset.sort;set('sort',sortBy)}
 sorting==='lib'?drawPages():draw();back()};
$('sortb').onclick=()=>{sorting='likes';showSort();show('sortsheet')};
$('lsort').onclick=()=>{sorting='lib';showSort();show('sortsheet')};
$('lq').oninput=()=>{drawLib();mark()};
for(const b of $('lspan').children)b.onclick=()=>{rankSpan=b.dataset.s;set('rank-span',rankSpan);drawLib();mark();$('lib').scrollTop=0};
for(const [id,k] of [['cart','artist'],['calb','album'],['cplay','plist'],['crank','rank'],['cno','no']])$(id).onclick=()=>{libKind=k;set('lib',k);drawLib();mark();$('lib').scrollTop=0};
$('lsync').onclick=()=>$('sync').click();
$('tlikes').onclick=async()=>{if(!layers.length)scrollTo({top:0,behavior:'smooth'});while(layers.length)await back()};
for(const [id,k] of [['tlib','lib'],['trecap','recap']])$(id).onclick=async()=>{
 while(layers.length&&layers.at(-1)!==k)await back();
 if(layers.length)return $(k).scrollTo({top:0,behavior:'smooth'});
 show(k);drawPages();ui()};
for(const b of document.querySelectorAll('.pback'))b.onclick=back;
// une ligne par artiste du morceau
function artistRows(t){
 const l=artistsOf(t),first=$('sartist');document.querySelectorAll('.sartist2').forEach(x=>x.remove());first.hidden=!l.length;first.lastChild.data=l.length>1?'Voir '+l[0]:'Voir l’artiste';
 for(const n of l.slice(1).reverse()){const b=first.cloneNode(true);b.removeAttribute('id');b.className='sartist2';b.lastChild.data='Voir '+n;b.onclick=()=>openPage('artist',slug(n));first.after(b)}
}
$('sartist').onclick=()=>openPage('artist',artistKey(picked));
// Nom de l'artiste dans le grand lecteur : un seul, sa page ; plusieurs, le menu pour choisir.
$('by').onclick=()=>{if(!cur)return;const l=artistsOf(cur);if(l.length>1)sheet(cur);else if(l.length)openPage('artist',artistKey(cur))};
$('salbum').onclick=()=>openPage('album',albumKey(picked));
$('old').onclick=()=>$('sync').click();
$('gear').onclick=()=>{drawTally();drawCounts();show('settings');if(script_()&&navigator.onLine&&!freshList()&&!syncBusy&&watch.some(w=>Object.keys(w.dirs).some(p=>toClean(w,p).length)))askList().catch(()=>{})}; // prêt avant de toucher « Supprimer »
$('sclose').onclick=back;
$('nmore').onclick=()=>cur&&sheet(cur);
// Grand bouton de l'accueil : toujours une nouvelle musique, tirée au sort. Le titre en cours compte comme passé (choix de Pauline). Pause et reprise : la barre du bas.
$('mix').onclick=()=>{
 let r=found();if(!r.length)return;const t=cur,may=votes,early=quick(),here=netOk()?r:r.filter(x=>x.file||offFile(x)),l=here.filter(x=>leadKey(x.key)!==leadKey(cur?.key||''));
 setQueue(r,'Titres likés',searchId());load(on('shuf')?pick(l.length?l:here.length?here:r):(here[0]||r[0]),true);if(early)vote(t,'s',-1,may);
};
let picked=null;
function sheet(t){
 picked=t;$('sdel').classList.remove('sure');$('stitle').textContent=parts(t).title;$('sby').textContent=sub(t)+' • '+noteText(t);art(t,$('sart'));
 $('sunswap').hidden=!undoable(groupOf(t)[0]);$('ssave').hidden=!t.file;$('sdel').lastChild.data=t.file&&originals(t).length?'Supprimer du lecteur et de l’appareil':'Retirer du lecteur';$('snext').hidden=$('splay').hidden=!!t.no;$('sout').hidden=layers.at(-1)!=='plist'||!playlists[pageKey.plist];$('sback').hidden=t.no!=='err';$('sshare').hidden=$('smusic').hidden=!t.id;artistRows(t);$('salbum').hidden=!albumKey(t);$('sunlike').hidden=!t.id||!!t.link;$('sdel').hidden=!(t.file||t.link);
 discRow(t);show('sheet');
}
// Sur la page d'un artiste : « Retirer de la discographie ». Ailleurs, ou plus tard : « Remettre ».
let discKey='';
function discRow(t){
 const g=layers.at(-1)==='artist'&&oneGroup('artist',pageKey.artist),out=g&&g.list.includes(t),l=out?[]:artistsAll(t).filter(n=>isPulled(t,slug(n)));
 discKey=out?g.key:'';$('sdisc').hidden=!out&&!l.length;$('sdisc').firstChild.firstChild.setAttribute('href',out?'#i-minus':'#i-undo');
 $('sdisc').lastChild.data=out?'Retirer de la discographie de '+g.name:'Remettre dans la discographie de '+l.join(' et ');
 $('sdisc').onclick=async()=>{await back();
  if(!out){pull(t,l.map(slug),false);return say('« '+parts(t).title+' » est de nouveau chez '+l.join(' et ')+'.')}
  pull(t,[g.key]);say('« '+parts(t).title+' » n’est plus chez '+g.name+'. Il reste dans tes titres.',()=>pull(t,[g.key],false))};
}
for(const id of ['sheet','sortsheet','fileq','pairsheet','fusesheet','joinsheet','editsheet','artsheet','dirsheet','sleepsheet','addsheet','namesheet','fillsheet','gsheet','rsheet'])$(id).onclick=e=>{if(e.target===$(id))back()};
$('snext').onclick=async()=>{await back();enqueue(picked)};
function enqueue(t){if(!cur){setQueue(all(),'Titres likés');return load(t,true)}upnext.push(t);if(layers.includes('fileq'))drawQueue();say('« '+parts(t).title+' » ajouté à la file d’attente')}
$('splay').onclick=async()=>{await back();addTo([picked],parts(picked).title)};
// Options d'un album, d'un artiste ou d'une playlist entière.
let pickedG=null;
function groupSheet({kind,key}){
 const g=oneGroup(kind,key);if(!g?.list.length)return;if(kind==='album')g.list=inOrder(g.list);pickedG=g;
 cover(g,$('gart'));$('gname').textContent=g.name;$('gby').textContent=[g.artist,many(g.list.length,'titre')].filter(Boolean).join(' • ');$('gartist').hidden=kind!=='album';show('gsheet');
}
$('gplay').onclick=async()=>{const g=pickedG;await back();if(!on('shuf'))flag('shuf',true);start(g.list,g.name,g.kind+':'+g.key)};
$('gqueue').onclick=async()=>{
 const g=pickedG,l=g.list;await back();if(!cur)return start(l,g.name,g.kind+':'+g.key);
 upnext.push(...l);if(layers.includes('fileq'))drawQueue();
 say(l.length>1?many(l.length,'titre')+' ajoutés à la file d’attente':'1 titre ajouté à la file d’attente',()=>{for(const t of l){const i=upnext.lastIndexOf(t);if(i>=0)upnext.splice(i,1)}if(layers.includes('fileq'))drawQueue()});
};
$('gadd').onclick=async()=>{const g=pickedG;await back();addTo(g.list,g.name)};
$('gartist').onclick=()=>openPage('artist',artistKey(pickedG.list[0]));
$('sout').onclick=async()=>{const t=picked,id=pageKey.plist,p=playlists[id],was={...p.songs};await back();inList(id,t,false);say('Retiré de « '+p.name+' »',()=>{const n=Date.now();for(const k in was)if(was[k][2]&&!p.songs[k]?.[2])p.songs[k]=[was[k][0],n,1];keepLists()})};
$('pfill').onclick=()=>{giveTo='';$('fq').value='';drawFill();show('fillsheet');$('fpick').scrollTop=0};
$('sback').onclick=async()=>{await back();picked.no='';set('yt-tracks',JSON.stringify(yt));draw();say('Titre remis dans ta liste.')};
$('sedit').onclick=async()=>{await back();openEdit(picked)};
$('editf').onsubmit=async e=>{
 e.preventDefault();const t=editing,x={title:$('etitle').value.trim(),artist:$('eartist').value.trim(),album:$('ealbum').value.trim()};
 if(!x.title)return say('Écris au moins un titre.');$('esave').disabled=true;
 const was=parts(t).artist;if(!t.file){renameYt(t,x);chooseSpelling(was,x.artist);await back();return say('Titre renommé dans le lecteur.')}
 try{const inFile=await saveEdit(t,x);chooseSpelling(was,x.artist);await back();say(inFile?'Infos écrites dans le fichier.':'Infos changées dans le lecteur. Ce format de fichier ne permet pas de les écrire dedans.')}catch(k){$('esave').disabled=false;say('Le fichier n’a pas pu être modifié : il est resté comme avant.')}
};
$('sjoin').onclick=async()=>{await back();openJoin(picked)};
$('sunswap').onclick=async()=>{await back();openFused(picked)};
$('sshare').onclick=async()=>{await back();share(picked)};
// Ouvre l'appli YouTube Music (ou son site), seule autorisée à jouer en arrière-plan.
// « RDAMVM » + titre = la radio de ce titre : des morceaux similaires s'enchaînent.
const openMusic=t=>goMusic('music.youtube.com/watch?v='+t.id+'&list=RDAMVM'+t.id);
function goMusic(path){ // ouvre l'appli YouTube Music sur Android, sinon le site
 a.pause();if(player?.pauseVideo)player.pauseVideo();
 const web='https://'+path;
 location.href=/Android/.test(navigator.userAgent)?'intent://'+path+'#Intent;scheme=https;package=com.google.android.apps.youtube.music;S.browser_fallback_url='+encodeURIComponent(web)+';end':web;
}
$('smusic').onclick=async()=>{await back();openMusic(picked)};
function dropYt(t){yt=yt.filter(x=>x!==t);unqueue(t);set('yt-tracks',JSON.stringify(yt));draw()}
$('ssave').onclick=()=>{
 const t=picked,p=parts(t),l=document.createElement('a'),ext=(t.file.name?.match(/\.\w+$/)||['.mp3'])[0];back();
 l.href=URL.createObjectURL(t.file);l.download=[p.artist,p.title].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g,'_')+ext;l.click();setTimeout(()=>URL.revokeObjectURL(l.href),6e4);say('Fichier enregistré dans Téléchargements.');
};
$('sdel').onclick=async()=>{
 const t=picked;if(!t.file){await back();dropYt(t);return say('« '+parts(t).title+' » retiré.',()=>{if(yt.includes(t))return;yt.push(t);set('yt-tracks',JSON.stringify(yt));draw()})}
 const has=originals(t).length>0,b=$('sdel');
 if(!b.classList.contains('sure')){b.classList.add('sure');b.lastChild.data=has&&!t.drive?'Pas encore dans ton Drive : toucher encore pour supprimer':'Toucher encore pour supprimer';b.at=Date.now();return}
 if(Date.now()-b.at<400)return; // double toucher involontaire
 const [done,failed]=has?await eraseOriginals(t):[0,0];await back();remove(t);drawWatch();
 if(failed)say('Retiré du lecteur, mais Chrome n’a pas pu supprimer l’original.');else if(done)say(t.drive?'Supprimé du lecteur et de cet appareil. Copie gardée 30 jours dans la corbeille de Drive.':'Supprimé du lecteur et de cet appareil.');
};
async function relike(t){try{await rate(t,true);if(t.id===cur?.id)showLike(true);say('Remis dans tes Titres likés')}catch(e){say('YouTube a refusé : '+e.message)}}
$('sunlike').onclick=async()=>{
 await back();const t=picked;
 if(!linked())return say(NOLINK);
 try{await rate(t,false);if(t.id===cur?.id)showLike(false);say('Retiré des Titres likés',()=>relike(t))}
 catch(e){say('YouTube a refusé : '+e.message)}
};
function videoId(text){
 let u;try{u=new URL(text.trim())}catch(e){return null}
 const h=u.hostname.replace(/^(www|m|music)\./,''),m=u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
 if(h==='youtu.be')return u.pathname.slice(1,12);
 return h==='youtube.com'?u.searchParams.get('v')||(m&&m[1]):null;
}
async function addLink(id){
 let t=yt.find(t=>t.id===id);
 if(t&&!t.no||files.some(t=>t.orig?.id===id))return say('Ce titre est déjà dans ta liste.');
 if(!t){
  let name='Titre YouTube',artist='';
  try{const j=await (await fetch('https://www.youtube.com/oembed?format=json&url=https://youtu.be/'+id,{signal:patience(15)})).json();name=j.title||name;artist=author(j.author_name)}catch(x){}
  t={key:'yt:'+id,id,name,artist,thumb:'https://i.ytimg.com/vi/'+id+'/default.jpg',link:true,at:Date.now()};
  if(linked())try{const d=(await details([id]))[id];if(d){t.dur=seconds(d.d);t.no=d.b?'embed':'';if(d.v!==undefined)t.v=d.v}}catch(x){} // durée, et droit d'être lu ici
  if(yt.some(x=>x.id===id))return;yt.push(t);set('yt-tracks',JSON.stringify(yt));
 }
 draw();say(t.no?'YouTube ne permet pas de lire « '+parts(t).title+' » ici : rangé dans Bibliothèque → Indisponibles.':'« '+parts(t).title+' » ajouté à ta musique.');
}
$('linkf').onsubmit=async e=>{
 e.preventDefault();const id=videoId($('link').value);
 if(!id)return say('Colle le lien d’un titre YouTube.');
 $('link').value='';await addLink(id);
};
// Titre partagé vers le lecteur depuis YouTube ou YouTube Music (bouton « Partager » d'Android).
let shared='';
// Raccourcis de l'icône de l'appli (appui long sur l'écran d'accueil du téléphone).
async function shortcut(to){
 if(location.search)history.replaceState(history.state,'',location.pathname);
 while(layers.length)await back();
 if(to==='chercher'){scrollTo(0,0);$('q').focus()}else if(to==='recap')$('trecap').click();else if(to==='classement'){$('tlib').click();$('crank').click()}
}
function takeShare(url){
 const p=new URL(url,location).searchParams,to=p.get('faire');if(to)return void shortcut(to);const l=['lien','texte','titre'].map(k=>p.get(k)||'').join(' ');if(!l.trim()||url===shared)return;shared=url;
 if(location.search)history.replaceState(history.state,'',location.pathname);
 const id=(l.match(/https?:\/\/\S+/g)||[]).map(videoId).find(Boolean);id?addLink(id):say('Ce partage ne contient pas de titre YouTube.');
}
takeShare(location.href);window.launchQueue?.setConsumer?.(x=>{if(x.targetURL)takeShare(x.targetURL)});
// ---------- mise à jour du lecteur ----------
// Une nouvelle version s'installe seule, sans couper la musique : la page se recharge quand rien ne joue et que l'appli n'est plus à l'écran (ou vient de s'ouvrir).
const born=Date.now(),myVersion=new URL(document.currentScript.src).searchParams.get('v');let outdated=false,used=false,swAt=Date.now();
addEventListener('pointerdown',()=>{used=true},{capture:true,once:true});
function renew(){
 if(!outdated||cur&&(playing()||loading())||document.hidden&&Date.now()-lastPlay<6e5||retry||layers.length||scanning||syncBusy||putting||engraving||looking||pairing||$('q').value)return;
 if(document.hidden||!used&&Date.now()-born<15000){keep();bgWhy();location.reload()}
}
if('serviceWorker'in navigator&&'caches'in window){
 navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-swAt>6e5){swAt=Date.now();r.update().catch(()=>{})}})).catch(()=>{});
 navigator.serviceWorker.addEventListener('controllerchange',async()=>{outdated=(await caches.keys()).some(k=>+k.replace('lecteur-v','')>+myVersion);renew()});
 document.addEventListener('visibilitychange',renew);setInterval(renew,6e4);
}
// Une seule fenêtre à la fois : deux lecteurs ouverts ensemble effaceraient les écoutes l'un de l'autre.
// La dernière ouverte prend le relais ; l'ancienne enregistre tout, répond, puis se met en pause. La nouvelle relit alors ce qui vient d'être enregistré.
if('BroadcastChannel'in window){
 const c=new BroadcastChannel('lecteur-fenetre'),me=[Date.now(),Math.random()];
 c.onmessage=({data:{de,suite,cache,reste}})=>{
  if(gone)return;
  if(reste){if(reste.join()===me.join()){gone=true;location.replace('pause.html')}return}
  if(cache&&(!document.hidden||playing()||loading()))return c.postMessage({reste:de}); // rouverte toute seule, hors de l'écran : elle ne coupe pas la musique
  if(suite){if(suite.join()===me.join()&&Date.now()-me[0]<4000){gone=true;location.replace(came.split('#')[0])}return}
  if(de[0]<me[0]||de[0]===me[0]&&de[1]<me[1])return;
  if(Date.now()-de[0]<4000){listen();dirty=true;saveplays();savePos();keep()} // réveillée longtemps après : ses données sont déjà enregistrées, et plus vieilles
  gone=true;c.postMessage({suite:de});location.replace('pause.html');
 };
 c.postMessage({de:me,cache:document.hidden});
}
bgWhy(true);drawWhy();
draw();restore();auto();
if(yt.length)getPlayer().catch(()=>{}); // prêt avant le premier toucher, pour démarrer tout de suite
