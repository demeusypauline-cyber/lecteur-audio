// ---------- Blind test ----------
// Joué avec les MP3 du lecteur : une vidéo YouTube doit rester visible, donc elle donnerait la réponse. Rien n'est compté dans les écoutes ni les notes.
const J_MODES={
 jour:['Défi du jour','5 titres, une seule fois par jour. Le même défi sur tous tes appareils.','star',5,15],
 classe:['Classique','15 secondes et 4 réponses. Plus tu es rapide, plus tu marques.','music',10,15],
 qui:['Qui chante ?','Trouve l’artiste.','mic',10,15],
 une:['Une seconde','Tu n’entends qu’une seconde. Tu en veux plus ? Ça coûte des points.','bolt',10,0],
 fou:['Platine folle','À l’envers, accéléré, au ralenti ou sous l’eau.','vinyl',10,20],
 dj:['Mashup','Deux titres joués en même temps. Trouve les deux.','disco',8,25],
 photo:['Pochette mystère','Sans le son : la photo devient nette petit à petit.','image',10,15],
 amis:['Entre amis','2 à 4 joueurs, un gros bouton chacun. Le plus rapide répond.','users',10,30],
};
const J_FX={envers:'À l’envers',vite:'Accéléré',lent:'Au ralenti',eau:'Sous l’eau'},J_STEPS=[1,2,4,8,16];
const jEl=(tag,cls,...kids)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids.filter(x=>x!==null&&x!==undefined&&x!==''));return e};
const jIcon=n=>{const e=document.createElement('span');e.className='ji';e.innerHTML='<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';return e};
const jBtn=(cls,go,...kids)=>{const b=jEl('button',cls,...kids);b.onclick=go;return b};
const jGet=()=>({rec:{},rates:{},noms:[],...json('jeu',{})}),jSet=x=>set('jeu',JSON.stringify({...jGet(),...x}));
// Hasard ordinaire, ou toujours le même pour une journée donnée.
const jHash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);h^=h>>>13;h=Math.imul(h,1540483477);return (h^h>>>15)>>>0};
const jSeed=s=>{let a=jHash(s);return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}};
const jMix=(l,R=Math.random)=>{l=l.slice();for(let i=l.length-1;i>0;i--){const k=Math.floor(R()*(i+1));[l[i],l[k]]=[l[k],l[i]]}return l};

// ---- les titres possibles ----
const jKey=t=>{const p=parts(t);return slug(p.artist||'')+'|'+slug(p.title)};
function jSongs(photo){ // une chanson = une entrée, même en plusieurs fichiers
 regroup();const m=new Map();
 for(const t of photo?files.concat(yt):files){if(!photo&&(!t.file||t.dur&&t.dur<25)||photo&&!(t.thumb||t.orig||picOf(t))||!parts(t).title)continue;const k=jKey(t);if(!m.has(k))m.set(k,t)}
 return m;
}
function jHeard(){const s={};for(const P of [plays,...Object.values(others).map(x=>x.plays||{})])for(const M of Object.values(P))for(const [k,x] of Object.entries(M?.t||{})){const q=leadKey(k);s[q]=(s[q]||0)+(x[1]||0)}return s}
function jPool(src,photo){
 const m=jSongs(photo),l=[...m.values()];
 if(src==='top'){const s=jHeard(),v=t=>s[leadKey(t.key)]||0;return l.filter(t=>v(t)>=60).sort((x,y)=>v(y)-v(x)).slice(0,100)}
 if(src==='rates'){const r=jGet().rates;return l.filter(t=>r[jKey(t)])}
 if(src.startsWith('pl:')){const g=groups('plist').find(g=>'pl:'+g.key===src),ks=new Set((g?.list||[]).map(jKey));return l.filter(t=>ks.has(jKey(t)))}
 return l;
}
function jSources(){
 const l=[['all','Tous mes titres'],['top','Mes 100 plus écoutés'],['rates','Ma revanche : ceux que j’ai ratés'],...groups('plist').map(g=>['pl:'+g.key,'Playlist : '+g.name])];
 return l.map(([k,n])=>[k,n,jPool(k).length]).filter(([k,,n])=>k==='all'||n>=5);
}

// ---- le son : jusqu'à deux titres à la fois, indépendants du lecteur ----
let jCtx=null;const jAudio=()=>{jCtx||=new (window.AudioContext||window.webkitAudioContext)();if(jCtx.state==='suspended')jCtx.resume().catch(()=>{});return jCtx};
const jDecks=new Set();
async function jBackward(t,at){ // un morceau du fichier, retourné
 const dur=t.dur||200,rate=t.file.size/dur,cut=t.file.slice(Math.floor(t.file.size*at),Math.floor(t.file.size*at+rate*22));let b,from=0;
 try{b=await jAudio().decodeAudioData(await cut.arrayBuffer());if(b.duration<6)throw 0}catch(e){if(t.file.size>2e7)throw e;b=await jAudio().decodeAudioData(await t.file.arrayBuffer());from=Math.floor(b.length*at)}
 const n=Math.min(b.length-from,Math.floor(b.sampleRate*22)),o=jCtx.createBuffer(b.numberOfChannels,n,b.sampleRate);
 for(let c=0;c<b.numberOfChannels;c++){const x=b.getChannelData(c).slice(from,from+n);x.reverse();o.copyToChannel(x,c)}
 return o;
}
function jDeck(t,at,fx=''){
 const d={stop:null,pause:null,play:null,ready:null,seek0:null};let dead=false;jDecks.add(d);
 if(fx==='envers'){
  let node=null,vol=null;
  d.ready=jBackward(t,at).then(b=>{if(dead)throw new Error('fini');vol=jCtx.createGain();node=jCtx.createBufferSource();node.buffer=b;node.connect(vol).connect(jCtx.destination);node.start()});
  d.pause=()=>jCtx?.suspend();d.play=()=>jCtx?.resume();
  d.stop=()=>{if(dead)return;dead=true;jDecks.delete(d);if(node){vol.gain.linearRampToValueAtTime(0,jCtx.currentTime+.3);node.stop(jCtx.currentTime+.35)}};
  return d;
 }
 const e=new Audio(),url=URL.createObjectURL(t.file);let start=0,fade=0;e.preload='auto';d.el=e;
 e.preservesPitch=!fx;e.playbackRate=e.defaultPlaybackRate=fx==='vite'?1.55:fx==='lent'?.68:1;
 if(fx==='eau'){const c=jAudio(),f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=420;f.Q.value=4;c.createMediaElementSource(e).connect(f).connect(c.destination)}
 d.ready=new Promise((ok,no)=>{
  const end=setTimeout(()=>no(new Error('trop long')),7000);
  e.onloadedmetadata=()=>{start=Number.isFinite(e.duration)?Math.max(0,Math.min(e.duration*at,e.duration-32)):0;if(start)e.currentTime=start;e.play().catch(no)};
  e.onplaying=()=>{clearTimeout(end);dead?no(new Error('fini')):ok()};e.onerror=()=>{clearTimeout(end);no(new Error('illisible'))};
 });d.ready.catch(()=>{});
 e.src=url;
 d.pause=()=>e.pause();d.play=()=>{if(!dead)return e.play().catch(()=>{})};d.seek0=()=>{e.currentTime=start};
 d.stop=()=>{if(dead)return;dead=true;jDecks.delete(d);let v=e.volume;fade=setInterval(()=>{v-=.12;if(v>0&&!e.paused)e.volume=v;else{clearInterval(fade);e.pause();e.removeAttribute('src');URL.revokeObjectURL(url)}},40)};
 return d;
}
const jHush=()=>{for(const d of [...jDecks])d.stop()};
function jBeep(good){try{const c=jAudio(),n=c.currentTime;(good?[660,990]:[220,165]).forEach((f,i)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=f;o.type=good?'sine':'triangle';g.gain.setValueAtTime(.0001,n+i*.11);g.gain.linearRampToValueAtTime(.16,n+i*.11+.02);g.gain.linearRampToValueAtTime(.0001,n+i*.11+.17);o.connect(g).connect(c.destination);o.start(n+i*.11);o.stop(n+i*.11+.18)})}catch(e){}}

// ---- le menu ----
function drawJeu(){
 const x=jGet(),src=jSources(),today=dayOf(new Date()),box=$('jmodes'),n=src[0][2];
 if(!src.some(([k])=>k===get('jeu-src')))set('jeu-src',src.some(([k,,n])=>k==='top'&&n>=20)?'top':'all');
 $('jsrc').replaceChildren(...src.map(([k,name,n])=>{const o=document.createElement('option');o.value=k;o.textContent=name+' ('+n.toLocaleString('fr')+')';return o}));$('jsrc').value=get('jeu-src');
 $('jpick').hidden=n<5;$('jnone').hidden=n>=5;
 $('jnone').textContent='Le blind test se joue avec les MP3 de cet appareil, et il en faut au moins 5. Un titre YouTube ne peut pas servir : sa vidéo, toujours visible, donnerait la réponse. La Pochette mystère marche avec tous tes titres.';
 const photos=n<5?jPool('all',true).length:9;
 box.replaceChildren(...Object.entries(J_MODES).map(([k,[name,text,ico]])=>{
  const done=k==='jour'&&x.jour?.d===today,best=x.rec[k],note=done?'Fait : '+x.jour.score.toLocaleString('fr')+' points':best?'Record : '+best.toLocaleString('fr'):'';
  const b=jBtn('jcard '+k,()=>k==='amis'?jFriends():jStart(k),jIcon(ico),jEl('strong','',name),jEl('span','',text),note&&jEl('em','',note));b.disabled=(k==='photo'?photos:n)<5;return b}));
}
$('jsrc').onchange=e=>set('jeu-src',e.target.value);
$('jopen').onclick=()=>{drawJeu();show('jeu')};$('jback').onclick=back;$('jquit').onclick=back;

// ---- la partie ----
let G=null,jLock=null;const jTurns={}; // G : partie en cours
function jStage(...kids){$('jbox').replaceChildren(...kids.filter(Boolean));$('jplay').scrollTop=0}
function jOpen(mode){
 if(playing()||loading())toggle();jHush();jAudio();$('jplay').className=mode;$('jname').textContent=J_MODES[mode][0];
 if(!layers.includes('jplay')){show('jplay');navigator.wakeLock?.request('screen').then(l=>{if(layers.includes('jplay'))jLock=l;else l.release()}).catch(()=>{})}
 try{navigator.mediaSession.metadata=new MediaMetadata({title:'Blind test',artist:'À toi de deviner'})}catch(e){}
}
function jStop(){clearInterval(G?.tick);G=null;jHush();jLock?.release().catch(()=>{});jLock=null;$('jbox').replaceChildren();syncMediaSession(true);if(!$('jeu').hidden)drawJeu()}
function jChoices(t,pool,n,qui,R,also=[]){ // n mauvaises réponses, sans doublon ; souvent une du même artiste, pour corser
 const name=x=>slug(qui?parts(x).artist||'':parts(x).title),seen=new Set([t,...also].map(name)),out=[],take=x=>{const k=name(x);if(out.length<n&&k&&!seen.has(k)){seen.add(k);out.push(x)}};
 const l=jMix(pool,R);if(!qui&&R()<.6){const a=slug(parts(t).artist||''),x=a&&l.find(x=>slug(parts(x).artist||'')===a&&!seen.has(name(x)));if(x)take(x)}
 for(const x of l)take(x);return out;
}
function jStart(mode,who){
 const [,,,count,total]=J_MODES[mode],day=dayOf(new Date()),jour=mode==='jour',photo=mode==='photo',old=jGet().jour;
 if(jour&&old?.d===day){jOpen(mode);return jDone(old)}
 const every=jPool('all',photo).filter(t=>mode!=='qui'||parts(t).artist);let pool=jour?every:jPool(get('jeu-src')||'all',photo).filter(t=>mode!=='qui'||parts(t).artist);if(pool.length<5)pool=every;
 const R=jour?jSeed(day):Math.random,l=jour?pool.map(t=>[jHash(day+jKey(t)),t]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]):jMix(pool),q=[];
 if(!jour){const last=jTurns[mode]||[];l.sort((x,y)=>last.includes(jKey(x))-last.includes(jKey(y)))} // pas deux fois les mêmes d'une partie à l'autre
 for(let i=0;i<l.length&&q.length<count;i++){
  const t=l[i],x={t,at:.2+R()*.4};
  if(mode==='dj'){const t2=l[++i];if(!t2)break;if(slug(parts(t2).title)===slug(parts(t).title))continue;x.t2=t2;x.at2=.2+R()*.4}
  const near=jour?l.slice(count):pool.length>20?pool:every,mine=[x.t,x.t2].filter(Boolean),wrong=jChoices(t,near,4-(x.t2?0:1),mode==='qui',R,mine);
  if(wrong.length<(x.t2?2:1))continue;x.opts=jMix([...mine,...wrong],R);
  if(mode==='fou')x.fx=Object.keys(J_FX)[Math.floor(R()*4)];q.push(x);
 }
 if(!q.length)return say('Il n’y a pas assez de titres différents pour ce jeu.');
 jTurns[mode]=q.map(x=>jKey(x.t));jOpen(mode);clearInterval(G?.tick);G={mode,q,spare:l.slice(-20),i:-1,score:0,streak:0,log:[],half:true,total,day,who};jNext();
}
function jNext(){
 const g=G;if(!g)return;jHush();clearInterval(g.tick);g.i++;if(g.i>=g.q.length)return jEnd();
 const q=g.q[g.i],photo=g.mode==='photo';g.phase='wait';g.picked=[];g.step=0;g.left=g.total;g.busy=0;
 const disc=jEl('div','jdisc',jEl('i',''),jEl('span','jhole',photo?'':jIcon(q.fx?'vinyl':'question')));if(q.fx)disc.classList.add(q.fx);
 if(q.t2)disc.classList.add('two');if(photo){const a=art(q.t);a.querySelector('img').loading='eager';disc.className='jphoto';disc.replaceChildren(a)}
 g.disc=disc;g.bar=jEl('i','');g.info=jEl('p','jinfo');g.info.setAttribute('aria-live','polite');
 g.info.textContent=q.fx?J_FX[q.fx]:q.t2?'Trouve les deux titres':g.mode==='qui'?'Qui chante ?':g.mode==='amis'?'Le premier qui sait appuie':'Quel est ce titre ?';
 $('jnum').textContent=(g.i+1)+' / '+g.q.length;
 const top=jEl('div','jtop',disc,jEl('div','jtime',g.bar),g.info);g.low=jEl('div','jlow');
 if(g.mode==='amis')jBuzzers();else jAnswers();
 jStage(top,g.low);jListen(q);
}
async function jListen(q){
 const g=G,here=()=>G===g&&g.q[g.i]===q&&g.phase==='wait';
 try{
  if(g.mode==='photo'){const i=g.disc.querySelector('img');if(!i.complete)await new Promise((ok,no)=>{i.onload=ok;const e=i.onerror;i.onerror=()=>{e?.();no(new Error('photo'))}});if(!i.naturalWidth)throw new Error('photo')}
  else{const l=[jDeck(q.t,q.at,q.fx)];if(q.t2)l.push(jDeck(q.t2,q.at2));g.decks=l;await Promise.all(l.map(d=>d.ready))}
 }catch(e){
  if(!here())return;jHush();const t=g.spare.find(t=>!g.q.some(x=>x.t===t)); // fichier illisible : un autre titre prend sa place
  if(t&&g.mode!=='dj'&&g.mode!=='jour'){g.spare=g.spare.filter(x=>x!==t);q.t=t;q.at=.3;q.opts=jMix([t,...jChoices(t,g.spare.concat(g.q.map(x=>x.t)),3,g.mode==='qui',Math.random)]);if(q.fx==='envers')q.fx='vite'}else g.q.splice(g.i,1);
  g.i--;return jNext();
 }
 if(!here())return;g.phase='ask';g.disc.classList.add('spin');
 if(g.mode==='une')return jPeek();
 let was=performance.now();g.tick=setInterval(()=>{
  const now=performance.now(),dt=(now-was)/1000;was=now;if(document.hidden||g.phase!=='ask')return;g.left=Math.max(0,g.left-dt);g.bar.style.transform='scaleX('+g.left/g.total+')';g.bar.classList.toggle('hot',g.left<5);
  if(g.mode==='photo')g.disc.style.setProperty('--b',(34*(g.left/g.total)**1.3).toFixed(1)+'px');
  if(!g.left)jTell(null);
 },100);
}
// « Une seconde » : l'extrait s'arrête, puis s'allonge si on le demande.
function jPeek(){
 const g=G,d=g.decks[0],n=J_STEPS[g.step];clearTimeout(g.cut);d.seek0();g.disc.classList.add('spin');Promise.resolve(d.play()).then(()=>{g.cut=setTimeout(()=>{if(G===g&&g.phase==='ask'){d.pause();g.disc.classList.remove('spin')}},n*1000)});
 g.bar.style.transform='scaleX('+n/16+')';g.info.textContent=(n>1?n+' secondes':'1 seconde')+' • '+(1000-g.step*200)+' points en jeu';
 const more=J_STEPS[g.step+1];g.more.replaceChildren(jBtn('jsmall',jPeek,'Réécouter'),more?jBtn('jsmall',()=>{g.step++;jPeek()},'Écouter '+more+' secondes (−200)'):'');
}
function jAnswers(){
 const g=G,q=g.q[g.i],qui=g.mode==='qui';g.more=jEl('div','jmore');
 g.btns=q.opts.map((t,k)=>{const p=parts(t),b=jBtn('jans',()=>jPick(t),jEl('b','',String(k+1)),jEl('span','',jEl('strong','',qui?p.artist:p.title),!qui&&p.artist?jEl('small','',p.artist):''));b.of=t;return b});
 if(g.mode!=='une'){if(g.half&&g.mode!=='jour')g.more.append(jBtn('jsmall',e=>{if(g.phase!=='ask')return;g.half=false;const bad=jMix(g.btns.filter(b=>b.of!==q.t&&b.of!==q.t2&&!b.disabled)).slice(0,2);for(const b of bad){b.disabled=true;b.classList.add('off')}e.target.remove()},'50/50'));g.more.append(jBtn('jsmall',()=>{if(g.phase==='ask')jTell(null)},'Je ne sais pas'))}
 g.low.append(jEl('div','janss',...g.btns),g.more);
}
function jPick(t){
 const g=G,q=g.q[g.i];if(g.phase!=='ask')return;
 if(!q.t2)return jTell(t);
 const b=g.btns.find(b=>b.of===t),k=g.picked.indexOf(t);if(k>=0){g.picked.splice(k,1);b.classList.remove('on');return}
 g.picked.push(t);b.classList.add('on');if(g.picked.length===2)jTell(t);
}
function jTell(t){ // t : la réponse donnée, null = pas de réponse
 const g=G,q=g.q[g.i],same=(x,y)=>!!x&&(g.mode==='qui'?slug(parts(x).artist)===slug(parts(y).artist):x===y);g.phase='told';clearInterval(g.tick);clearTimeout(g.cut);g.disc.classList.remove('spin');
 const hits=q.t2?g.picked.filter(x=>x===q.t||x===q.t2).length/2:same(t,q.t)?1:0,full=hits===1,fast=g.total?g.left/g.total:0;
 g.streak=full?g.streak+1:0;const bonus=g.streak>=3?100:0,won=hits?Math.round((g.mode==='une'?1000-g.step*200:500+500*fast)*hits/10)*10+bonus:0;g.score+=won;
 g.log.push({t:q.t,t2:q.t2,ok:hits,won,fast:g.mode==='une'?g.step<2:fast>.6});
 {const r=jGet().rates;for(const x of [q.t,q.t2])if(x){const k=jKey(x);if(q.t2?g.picked.includes(x):full)delete r[k];else r[k]=1}const ks=Object.keys(r);for(const k of ks.slice(0,Math.max(0,ks.length-300)))delete r[k];jSet({rates:r})}
 for(const b of g.btns){b.disabled=true;const good=same(b.of,q.t)||b.of===q.t2;b.classList.toggle('good',good);if(good)b.append(jIcon('check'));else if(b.of===t||g.picked.includes(b.of)){b.classList.add('bad');b.append(jIcon('x'))}else b.classList.add('off')}
 jBeep(full);navigator.vibrate?.(full?40:[60,60,60]);jShow(q);
 g.info.replaceChildren(jEl('strong',won?'':'no',won?'+'+won.toLocaleString('fr'):t?'Raté':'Trop tard'),q.t2?'':parts(q.t).title+(parts(q.t).artist?' • '+parts(q.t).artist:''),bonus?jEl('em','',g.streak+' à la suite ! +100'):'');
 $('jpts').textContent=g.score.toLocaleString('fr');jGo();
}
function jShow(q){ // la réponse : pochette sur le disque, et le vrai son
 const g=G;if(g.mode!=='photo'){const hole=g.disc.querySelector('.jhole'),a=art(q.t);hole.replaceChildren(a);if(q.t2)hole.append(art(q.t2));for(const i of hole.querySelectorAll('img'))i.loading='eager';g.disc.classList.add('told','spin')}else g.disc.style.setProperty('--b','0px');
 if(q.fx||g.mode==='photo'&&q.t.file){jHush();jDeck(q.t,q.at)}else if(g.mode==='une'||g.mode==='amis')for(const d of g.decks)d.play();
}
function jGo(){const g=G,last=g.i===g.q.length-1,b=jBtn('pill jnext',jNext,last?'Voir mon résultat':'Suivant');g.more.replaceChildren(b);b.focus({preventScroll:true});if(b.getBoundingClientRect().bottom>innerHeight)b.scrollIntoView({block:'end'})}

// ---- entre amis ----
const J_COL=['rose','soleil','corail','creme'];
function jFriends(){
 const names=jGet().noms;let n=Math.min(4,Math.max(2,+get('jeu-n')||2));jOpen('amis');$('jnum').textContent=$('jpts').textContent='';
 const draw=()=>{const l=Array.from({length:n},(_,i)=>{const x=document.createElement('input');x.value=names[i]||'';x.placeholder='Joueur '+(i+1);x.maxLength=14;x.setAttribute('aria-label','Nom du joueur '+(i+1));x.oninput=()=>{names[i]=x.value.trim()};return jEl('label','jplayer '+J_COL[i],x)});
  jStage(jEl('div','jtop',jEl('h2','','Combien de joueurs ?'),jEl('div','chips',...[2,3,4].map(k=>{const b=jBtn('',()=>{n=k;set('jeu-n',k);draw()},String(k));b.setAttribute('aria-pressed',k===n);return b})),jEl('p','jinfo','Posez l’appareil au milieu. Le premier qui reconnaît le titre appuie sur son bouton et répond à voix haute.')),jEl('div','jlow',jEl('div','jplayers',...l),jEl('div','jmore',jBtn('pill',()=>{jSet({noms:names});jStart('amis',Array.from({length:n},(_,i)=>({name:names[i]||'Joueur '+(i+1),n:0,c:J_COL[i]})))},'Commencer'))))};
 draw();
}
function jBuzzers(){
 const g=G;$('jpts').textContent='';g.more=jEl('div','jmore',jBtn('jsmall',()=>{if(g.phase==='ask')jReveal(null)},'Personne ne sait'));
 g.btns=g.who.map((w,i)=>{const b=jEl('button','jbuzz '+w.c,jEl('strong','',w.name),jEl('span','',many(w.n,'point')));b.onpointerdown=b.onclick=()=>jBuzz(i);return b});
 g.low.append(jEl('div','jbuzzs n'+g.who.length,...g.btns),g.more);
}
function jBuzz(i){
 const g=G;if(g.phase!=='ask')return;g.phase='buzz';clearInterval(g.tick);for(const d of g.decks)d.pause();g.disc.classList.remove('spin');jBeep(true);navigator.vibrate?.(80);
 g.btns.forEach((b,k)=>{b.disabled=true;b.classList.toggle('off',k!==i)});g.info.replaceChildren(jEl('strong','',g.who[i].name+', à toi !'));
 setTimeout(()=>{if(G===g&&g.phase==='buzz')g.more.replaceChildren(jBtn('pill jnext',()=>jReveal(i),'Voir la réponse'))},400); // pas de second toucher par erreur
}
function jReveal(i){
 const g=G,q=g.q[g.i],p=parts(q.t);g.phase='told';clearInterval(g.tick);jShow(q);g.info.replaceChildren(jEl('strong','',p.title),p.artist||'');for(const b of g.btns)b.disabled=true;
 const end=ok=>{g.log.push({t:q.t,ok:ok?1:0,by:ok?g.who[i].name:''});if(ok){g.who[i].n++;jBeep(true)}jNext()};
 if(i===null)return g.more.replaceChildren(jBtn('pill jnext',()=>end(false),'Suivant'));
 g.more.replaceChildren(jBtn('pill jnext',()=>end(true),'Bonne réponse'),jBtn('jsmall',()=>end(false),'Raté'));
}

// ---- la fin ----
function jParty(){const l=jEl('div','jfete');l.setAttribute('aria-hidden','true');for(let i=0;i<36;i++){const s=document.createElement('i');s.style.cssText='left:'+Math.random()*100+'%;animation-delay:'+Math.random()*1.2+'s;animation-duration:'+(2+Math.random()*1.6)+'s;background:'+['#ee8fb0','#ffd27a','#fff','#ff8f70'][i%4];l.append(s)}return l}
function jWords(part){return part>=.9?'Oreille absolue !':part>=.7?'Tu connais ta musique par cœur.':part>=.5?'Pas mal du tout !':part>=.3?'Tu l’avais sur le bout de la langue…':'Tu es sûr que ce sont tes musiques ?'}
const jSquares=log=>log.map(x=>x.ok===1?x.fast?'🟩':'🟨':x.ok?'🟧':'🟥').join('');
function jEnd(){
 const g=G;jHush();
 if(g.who){const l=g.who.slice().sort((x,y)=>y.n-x.n),win=l.filter(w=>w.n===l[0].n);$('jnum').textContent='';jBeep(true);
  jStage(l[0].n?jParty():null,jEl('div','jtop',jIcon('crown'),jEl('h2','',!l[0].n?'Personne n’a trouvé…':win.length>1?'Égalité !':win[0].name+' gagne !'),jEl('div','jpod',...l.map(w=>jEl('p',w.c,jEl('strong','',w.name),jEl('span','',many(w.n,'point')))))),jEl('div','jlow',jAgain('amis'),jList(g.log)));return}
 const x=jGet(),best=x.rec[g.mode]||0,out={d:g.day,score:g.score,log:g.log.map(x=>({ok:x.ok,fast:x.fast,won:x.won,k:x.t.key,k2:x.t2?.key,n:parts(x.t).title})),n:g.q.length,le:Date.now()};
 if(g.score>best)jSet({rec:{...x.rec,[g.mode]:g.score}});if(g.mode==='jour')jSet({jour:out});g.best=g.score>best&&best>0;syncSoon();jDone(out,g);
}
function jDone(out,g){
 const mode=g?.mode||'jour',good=out.log.filter(x=>x.ok===1).length,by=new Map(files.concat(yt).map(t=>[t.key,t])),jour=mode==='jour';$('jnum').textContent=$('jpts').textContent='';
 const log=g?g.log:out.log.map(x=>({...x,t:by.get(x.k)||{key:x.k||'',name:x.n||'Titre retiré'}})),part=out.score/(out.n*1000);
 jStage(part>=.7||g?.best?jParty():null,jEl('div','jtop',jEl('p','jinfo',g?.best?'Nouveau record !':jour?'Défi du '+frDay(new Date(),{day:'numeric',month:'long'}):J_MODES[mode][0]),jEl('strong','jbig',out.score.toLocaleString('fr')),jEl('p','jinfo','points • '+good+' sur '+out.n),jEl('p','jsq',jSquares(out.log)),jEl('h2','',jWords(part))),jEl('div','jlow',jAgain(mode,out),jList(log)));
}
function jAgain(mode,out){
 const l=jEl('div','jmore');if(mode==='jour')l.append(jEl('p','jinfo','Prochain défi demain.'));else l.append(jBtn('pill',()=>jStart(mode,G?.who?.map(w=>({...w,n:0}))),'Rejouer'));
 if(out&&navigator.share)l.append(jBtn('jsmall',()=>navigator.share({text:'Blind test • '+J_MODES[mode][0]+(mode==='jour'?' du '+frDay(new Date(),{day:'numeric',month:'long'}):'')+'\n'+out.score.toLocaleString('fr')+' points\n'+jSquares(out.log)}).catch(()=>{}),'Partager'));
 l.append(jBtn('jsmall',back,'Autres jeux'));return l;
}
function jList(log){ // toucher un titre : la partie se ferme et il joue vraiment
 const by=new Set(files.concat(yt)),ul=jEl('ul','rows jlist');
 for(const x of log)for(const t of [x.t,x.t2])if(t){const b=jBtn('t',async()=>{if(!by.has(t))return;await back();setQueue([t],'Blind test');load(t,true)},art(t),label_(t),jIcon(x.ok===1?'check':x.ok?'minus':'x'));if(!x.ok)b.classList.add('no');ul.append(jEl('li','',b))}
 return jEl('section','',jEl('h2','','Les titres'),ul);
}
document.addEventListener('visibilitychange',()=>{const g=G;if(!g)return;if(document.hidden)for(const d of jDecks)d.pause();else if(g.phase==='told'||g.phase==='ask'&&g.mode!=='une')for(const d of jDecks)d.play()});
document.addEventListener('keydown',e=>{if(!G||e.target.matches?.('input')||e.repeat)return;const k=+e.key-1,b=k>=0&&G.btns?.[k];if(b&&!b.disabled)b.click()});
// Records et défi du jour, repris d'un appareil à l'autre avec la synchronisation.
function jeuShare(){const {rec,jour,rates}=jGet();return {rec,jour,rates}}
function jeuJoin(y){
 if(!y||typeof y!=='object')return;const x=jGet(),rec={...x.rec};for(const [k,v] of Object.entries(y.rec||{}))if(k in J_MODES&&+v>(rec[k]||0))rec[k]=+v;
 const j=y.jour,newer=j&&Array.isArray(j.log)&&typeof j.d==='string'&&(!x.jour||j.d>x.jour.d||j.d===x.jour.d&&j.le<x.jour.le);jSet({rec,...(newer&&{jour:j})});
}
