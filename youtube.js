// Onglet YouTube : lecteur officiel (vidéo visible) et playlists du compte en lecture seule.
(()=>{
let player=null,ready=null,token=null;
// Jeton Google gardé jusqu'à son expiration (environ 1 h) pour ne pas se reconnecter à chaque ouverture.
try{const k=JSON.parse(get('yt-token'));if(k&&k.end>Date.now())token=k.t}catch(e){}
const note=t=>$('ymsg').textContent=t;
const script=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();ko()};document.head.append(s)});
const tab=y=>{$('yt-view').hidden=!y;$('files-view').hidden=y;document.querySelector('h1').textContent=y?'YouTube':'Ma musique';mini();$('tabY').setAttribute('aria-selected',y);$('tabF').setAttribute('aria-selected',!y);
 if(!y&&player&&player.pauseVideo)player.pauseVideo()};
$('tabF').onclick=()=>tab(false);$('tabY').onclick=()=>tab(true);
function getPlayer(){
 return ready||(ready=new Promise((ok,ko)=>{
  window.onYouTubeIframeAPIReady=()=>{player=new YT.Player('yt',{width:'100%',height:'100%',playerVars:{playsinline:1,rel:0},
   events:{onReady:()=>ok(player),onStateChange:e=>{if(e.data===1){a.pause();rating();mark()}},onError:()=>note('Ce morceau refuse la lecture hors de YouTube.')}})};
  script('https://www.youtube.com/iframe_api').catch(()=>{ready=null;note('Pas de connexion internet.');ko()});
 }));
}
function parse(text){
 let u;try{u=new URL(text.trim())}catch(e){return null}
 const h=u.hostname.replace(/^(www|m|music)\./,'');
 if(h!=='youtube.com'&&h!=='youtu.be')return null;
 const list=u.searchParams.get('list'),m=u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
 const v=h==='youtu.be'?u.pathname.slice(1,12):u.searchParams.get('v')||(m&&m[1]);
 return list||v?{list,v}:null;
}
window.parseYouTube=parse;
const current=()=>player&&player.getVideoData&&player.getVideoData().video_id;
const showLike=v=>{$('like').setAttribute('aria-pressed',v);$('like').textContent=v?'♥ Aimé':'♡ J’aime'};
async function rating(){
 const id=current();showLike(false);if(!token||!id)return;
 try{const j=await api('videos/getRating',{id});if(id===current())showLike(j.items?.[0]?.rating==='like')}catch(e){}
}
$('like').onclick=async()=>{
 const id=current();
 if(!id)return note('Lance d’abord un morceau.');
 if(!token)return note('Connecte-toi d’abord avec « Voir mes playlists ».');
 const liked=$('like').getAttribute('aria-pressed')==='true';
 try{
  const r=await fetch('https://www.googleapis.com/youtube/v3/videos/rate?'+new URLSearchParams({id,rating:liked?'none':'like'}),{method:'POST',headers:{Authorization:'Bearer '+token}});
  if(!r.ok)throw new Error(r.status);
  if(id===current())showLike(!liked);note('');
 }catch(e){note('YouTube a refusé. Reconnecte-toi.')}
};
$('share').onclick=async()=>{
 const d=player&&player.getVideoData&&player.getVideoData();
 if(!d||!d.video_id)return note('Lance d’abord un morceau.');
 const url='https://music.youtube.com/watch?v='+d.video_id;
 if(navigator.share){try{await navigator.share({title:d.title,url})}catch(e){if(e.name!=='AbortError')note('Partage impossible : '+url)}}
 else{try{await navigator.clipboard.writeText(url);note('Lien copié.')}catch(e){note(url)}}
};
$('linkf').onsubmit=async e=>{
 e.preventDefault();const x=parse($('link').value);
 if(!x)return note('Ce lien n’est pas un lien YouTube.');
 note('');a.pause();const p=await getPlayer();
 x.list?p.loadPlaylist({listType:'playlist',list:x.list}):p.loadVideoById(x.v);
};
async function api(path,params){
 const r=await fetch('https://www.googleapis.com/youtube/v3/'+path+'?'+new URLSearchParams({maxResults:50,...params}),{headers:{Authorization:'Bearer '+token}});
 if(r.status===401){token=null;set('yt-token','')}
 if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(r.status+' '+(j.error?.errors?.[0]?.reason||'')+' : '+(j.error?.message||''))}
 return r.json();
}
async function all(path,params,max){
 let out=[],page='';
 do{const j=await api(path,page?{...params,pageToken:page}:params);out=out.concat(j.items||[]);page=j.nextPageToken}while(page&&out.length<max);
 return out;
}
function row(title,src,onclick){
 const li=document.createElement('li'),btn=document.createElement('button');let pic;
 if(src){pic=new Image();pic.src=src;pic.alt='';pic.className='art'}else pic=art(title);
 btn.className='t';btn.append(pic,title);btn.onclick=onclick;li.append(btn);return li;
}
let rows=[];
const up=()=>scrollTo({top:0,behavior:'smooth'});
function showLists(){
 queue=[];
 $('pl').replaceChildren(...rows.map(x=>row(x.snippet.title,x.snippet.thumbnails?.default?.url,()=>open_(x))));
}
let queue=[];
function mark(){
 const id=player&&player.getVideoData&&player.getVideoData().video_id;
 [...$('pl').children].forEach(li=>li.classList.toggle('on',li.dataset.id===id));
}
async function start(k){
 a.pause();const p=await getPlayer();p.loadPlaylist(queue,k);up();
}
async function open_(x){
 try{note('Chargement…');
  const items=(await all('playlistItems',{part:'snippet',playlistId:x.id},200)).slice(0,200)
   // les vidéos privées ou supprimées n'ont pas de miniature
   .filter(t=>t.snippet.thumbnails?.default);
  if(!items.length)return note('Cette playlist est vide.');
  queue=items.map(t=>t.snippet.resourceId.videoId);
  const back=row('Toutes mes playlists',null,()=>{note('');showLists()});
  back.querySelector('.art').textContent='‹';
  $('pl').replaceChildren(back,...items.map((t,k)=>{const li=row(t.snippet.title,t.snippet.thumbnails.default.url,()=>start(k));li.dataset.id=queue[k];return li}));
  note(x.snippet.title+' · '+items.length+' titre(s)');start(0);
 }catch(e){note('Session Google terminée : touche « Voir mes playlists ».')}
}
async function library(){
 try{note('Chargement…');
  const mine=await all('playlists',{part:'snippet',mine:true},500);
  const likes=(await api('channels',{part:'contentDetails',mine:true})).items?.[0]?.contentDetails.relatedPlaylists.likes;
  rows=(likes?[{id:likes,snippet:{title:'Vidéos aimées'}}]:[]).concat(mine);
  showLists();set('yt-lists',JSON.stringify(rows));
  note(rows.length?rows.length+' playlist(s)':'Aucune playlist sur cette chaîne.');
 }catch(e){note('Google a refusé : '+e.message.replace(/<[^>]*>/g,''))}
}
// La liste des playlists reste affichée d'une ouverture à l'autre.
try{rows=JSON.parse(get('yt-lists'))||[];showLists()}catch(e){rows=[]}
$('cid').value=get('cid')||'';$('cid').onchange=e=>set('cid',e.target.value.trim());
// Préchargé pour que la fenêtre Google s'ouvre directement au toucher.
let gis=null;const loadGis=()=>gis||(gis=script('https://accounts.google.com/gsi/client').catch(()=>{gis=null}));
$('tabY').addEventListener('click',()=>{if($('cid').value)loadGis()});
$('login').onclick=()=>{
 const id=$('cid').value.trim();
 if(!id)return note('Il manque la clé Google (voir « Réglage Google » en bas).');
 if(!window.google){loadGis();return note('Connexion à Google… touche à nouveau le bouton.')}
 google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/youtube.force-ssl',
  callback:r=>{if(r.access_token){token=r.access_token;set('yt-token',JSON.stringify({t:token,end:Date.now()+((+r.expires_in||3600)-60)*1000}));library();rating()}else note('Connexion refusée : '+(r.error||'inconnue'))},
  error_callback:e=>note('Fenêtre Google : '+(e?.type||'erreur'))}).requestAccessToken();
};
})();
