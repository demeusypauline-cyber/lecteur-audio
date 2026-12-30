// ---------- DJ set ----------
// Une file de MP3 choisie selon l'ambiance, rangée par tempo et par énergie, jouée par le lecteur habituel (écran éteint compris).
// Chaque titre se fond dans le suivant : l'ancien finit sur une seconde platine pendant que le nouveau monte, son tempo rapproché du précédent.
const DJ_MOODS={soiree:['Soirée','Tes titres les plus rythmés, de plus en plus fort.','confetti'],chill:['Chill','Doux et lent, pour se poser.','leaf'],montee:['Montée','Ça commence calme, ça explose, puis ça redescend.','peak'],perles:['Perles oubliées','Les titres que tu n’écoutes presque jamais.','gem']};
const DJ_FADE=8,DJ_PART=110;
const djOn=()=>queueId==='djset'&&!!cur,djShort=()=>get('dj-court')!=='non';
let djTempo=null,djToken=0;const tempos=()=>djTempo||=json('dj-tempo',{}),tempoOf=t=>tempos()[tiny(t.key)];
// Tempo (battements par minute) et énergie, lus sur 24 secondes du morceau.
async function djRead(t){
 const known=tempoOf(t);if(known)return known;const R=22050,ctx=new OfflineAudioContext(1,R,R),dur=t.dur||200,per=t.file.size/dur;let b;
 try{b=await ctx.decodeAudioData(await t.file.slice(Math.floor(t.file.size*.35),Math.floor(t.file.size*.35+per*24)).arrayBuffer());if(b.duration<10)throw 0}
 catch(e){if(t.file.size>2e7)return null;try{b=await ctx.decodeAudioData(await t.file.arrayBuffer())}catch(e){return null}}
 const from=b.duration>40?Math.floor(b.length*.35):0,x=b.getChannelData(0).subarray(from,from+R*24);
 return tempos()[tiny(t.key)]=djMeasure(x,R);
}
function djMeasure(x,R){
 const H=256,n=Math.floor(x.length/H),e=new Float32Array(n),lo=new Float32Array(n);let sum=0,low=0;
 for(let i=0;i<n;i++){let s=0,l=0;for(let j=i*H;j<i*H+H;j++){const v=x[j];low+=.02*(v-low);s+=v*v;l+=low*low}sum+=s;e[i]=Math.log(1+1e3*s/H);lo[i]=Math.log(1+1e3*l/H)}
 const f=new Float32Array(n);let mean=0;for(let i=1;i<n;i++)mean+=f[i]=Math.max(0,e[i]-e[i-1])+1.5*Math.max(0,lo[i]-lo[i-1]);mean/=n;for(let i=0;i<n;i++)f[i]-=mean;
 const fps=R/H,at=L=>{let s=0;for(let i=L;i<n;i++)s+=f[i]*f[i-L];return s/(n-L)},r=[];let best=0,top=-1;
 for(let L=Math.floor(fps*60/185);L<=Math.ceil(fps*60/62);L++){r[L]=at(L);const bpm=60*fps/L,w=r[L]*Math.exp(-.5*(Math.log2(bpm/118)/.7)**2);if(w>top){top=w;best=L}}
 const p=r[best-1]??0,q=r[best]??0,s=r[best+1]??0,d=p-2*q+s,lag=best+(d?Math.max(-.5,Math.min(.5,.5*(p-s)/d)):0),zero_=at(0)||1;
 return [Math.round(600*fps/lag)/10,Math.round(1000*(Math.min(1,Math.sqrt(sum/(n*H))*3)*.6+Math.min(1,mean*2.2)*.4))/1000,+(Math.max(0,q)/zero_).toFixed(2)];
}
const djSaveTempo=()=>set('dj-tempo',JSON.stringify(tempos()));
// Écart entre deux tempos, en octaves ; la moitié et le double se mélangent aussi bien.
const djGap=(x,y)=>Math.min(...[.5,1,2].map(m=>Math.abs(Math.log2(y*m/x))));
function djRatio(from,to){const x=tempoOf(from)?.[0],y=tempoOf(to)?.[0];if(!x||!y)return 1;const r=[.5,1,2].map(m=>x/(y*m)).sort((p,q)=>Math.abs(Math.log(p))-Math.abs(Math.log(q)))[0];return Math.abs(r-1)<=.08?r:1}
function djOrder(l,mood,count){ // l : [titre, tempo, énergie]
 const rank=l.slice().sort((x,y)=>x[2]-y[2]);rank.forEach((x,i)=>x[3]=rank.length>1?i/(rank.length-1):.5);
 const goal=p=>mood==='soiree'?.55+.45*p:mood==='chill'?.12+.13*Math.sin(p*Math.PI):mood==='montee'?p<.7?.1+.9*p/.7:1-.7*(p-.7)/.3:.5+.2*Math.sin(p*6);
 const left=l.slice(),out=[];
 while(out.length<count&&left.length){
  const g=goal(count>1?out.length/(count-1):0),last=out.at(-1),who=last&&slug(parts(last[0]).artist||'');let best=0,low=1e9;
  left.forEach((x,i)=>{const c=Math.abs(x[3]-g)*2+(last?Math.min(.5,djGap(last[1],x[1]))*2:0)+(who&&slug(parts(x[0]).artist||'')===who?.8:0);if(c<low){low=c;best=i}});
  out.push(left.splice(best,1)[0]);
 }
 return out.map(x=>x[0]);
}
async function djStart(mood){
 const token=++djToken,mins=+(get('dj-min')||60),every=jPool('all').filter(t=>t.file.size>2e5||t.dur>=40);if(every.length<4)return say('Il faut au moins 4 MP3 sur cet appareil.');
 const avg=djShort()?DJ_PART-DJ_FADE:Math.max(60,every.reduce((n,t)=>n+(t.dur||200),0)/every.length-DJ_FADE),count=Math.min(every.length,Math.max(4,Math.ceil(mins*60/avg)));
 let l=jMix(every);if(mood==='perles'){const s=jHeard(),v=t=>s[leadKey(t.key)]||0;l.sort((x,y)=>v(x)-v(y));l=l.slice(0,Math.max(count,Math.ceil(l.length/3)));l=jMix(l)}
 const want=Math.min(l.length,Math.ceil(count*(mood==='perles'?1.3:2.5))),known=l.filter(tempoOf),list=known.slice(0,Math.floor(want*.6));for(const t of l)if(list.length<want&&!list.includes(t))list.push(t); // la moitié environ de titres jamais analysés : le choix s'élargit à chaque set
 const end=Date.now()+20000;let k=0;djWait(0,list.length);
 const one=async()=>{while(k<list.length&&Date.now()<end&&token===djToken){const t=list[k++];await djRead(t).catch(()=>null);djWait(k,list.length);await new Promise(r=>setTimeout(r))}};await Promise.all([one(),one()]);
 djSaveTempo();if(token!==djToken)return;
 const ok=list.map(t=>[t,...(tempoOf(t)||[110,.5])]).filter(([t])=>tempoOf(t)||known.length+k<count),rows=djOrder(ok.length>=Math.min(4,count)?ok:list.map(t=>[t,110,.5]),mood,count);
 djWait(-1);upnext=[];setQueue(rows,'DJ set • '+DJ_MOODS[mood][0],'djset');djCue(rows[0]);await load(rows[0],true);djDraw();$('djset').scrollTop=0;
}
function djWait(k,n){const w=$('djwait');w.hidden=k<0;$('djmoods').inert=k>=0;if(k<0)return;w.querySelector('p').textContent='Je prépare ton set : j’écoute le tempo de tes titres… '+k+' sur '+n;w.querySelector('i').style.width=k/n*100+'%';if(!k)w.scrollIntoView({block:'nearest'})}
// Le titre suivant démarre à son meilleur moment, pas à l'introduction.
function djCue(t){if(djShort()&&t?.file&&(t.dur||0)>DJ_PART+40){set('pos:'+t.key,Math.round(t.dur*.22));resume=true}}

// ---- les deux platines ----
let djTail=null,djCut=0,djFor=null,djPos=0;
function djDrop(){const x=djTail;djTail=null;if(!x)return;x.e.pause();x.e.removeAttribute('src');URL.revokeObjectURL(x.url)}
function djLoad(){djDrop();const url=URL.createObjectURL(cur.file),e=new Audio(url);e.preload='auto';e.volume=0;const x=djTail={e,url,t:cur};e.onloadedmetadata=()=>{e.currentTime=Math.min(e.duration-1,a.currentTime+3)};return x}
async function djMix(fade=4){
 if(djFade)return;const old=cur,next=upnext[0]||coming()[0];if(!next)return void step(1);djFade=true;
 let x=djTail?.t===old?djTail:djLoad();const base=+$('rate').value||1;let live=false;
 try{ // l'ancien titre passe sur la deuxième platine, au même endroit
  if(x.e.readyState<1)await new Promise((ok,no)=>{x.e.addEventListener('loadedmetadata',ok,{once:true});setTimeout(no,1500)});
  x.e.playbackRate=a.playbackRate;x.e.currentTime=a.currentTime+.04;await Promise.race([x.e.play(),new Promise((ok,no)=>setTimeout(no,1500))]);live=cur===old&&!a.paused;
 }catch(e){}
 if(cur!==old||a.paused&&!a.ended){djDrop();djFade=false;return}
 if(live){x.e.currentTime=a.currentTime+.02;x.e.volume=1}a.volume=live?0:1;
 if(next.file)djCue(next);step(1);const now=cur,ratio=live&&now.file?djRatio(old,now):1;if(now.file)a.playbackRate=base*ratio;
 if(!live||!now.file){djDrop();a.volume=1;djFade=false;return djDraw()}
 let k=0,still=0,was=performance.now();djDraw();
 const timer=setInterval(()=>{
  const n=performance.now(),dt=(n-was)/1000;was=n;const other=cur!==now;
  if(!other&&!a.paused&&a.currentTime>0&&a.readyState>2){k+=dt/fade;still=0}else still+=dt;
  if(k<1&&still<2.5&&!other){a.volume=Math.sin(Math.min(1,k)*Math.PI/2);x.e.volume=Math.max(0,Math.cos(Math.min(1,k)*Math.PI/2));return}
  if(djTail===x||!djTail)djDrop();else{x.e.pause()}
  if(!other)a.volume=1;if(other||still>=2.5||ratio===1){if(!other)a.playbackRate=base;clearInterval(timer);djFade=false;a.volume=1;return}
  const r=a.playbackRate/base,step_=dt*.008;if(Math.abs(r-1)<=step_){a.playbackRate=base;clearInterval(timer);djFade=false}else a.playbackRate=base*(r+(r<1?step_:-step_)); // retour tout doux à son vrai tempo
 },100);
}
setInterval(()=>{
 if(!djOn()||!cur.file){if(djTail&&!djFade)djDrop();return}
 const T=a.currentTime,D=a.duration;if(a.paused||!Number.isFinite(D))return;
 if(djFor!==cur){djFor=cur;djPos=T;djCut=D-DJ_FADE-1;if(djShort()&&T>5&&T+DJ_PART<D-DJ_FADE)djCut=T+DJ_PART-DJ_FADE;djDraw()}
 else if(Math.abs(T-djPos)>4)djCut=D-DJ_FADE-1; // déplacé à la main : le titre va jusqu'au bout
 djPos=T;if(djFade||D<30||sleepEnd||get('rep')==='2')return; // veille à la fin du titre, titre répété : pas de fondu
 if(T>djCut-6&&djTail?.t!==cur)djLoad();if(T>=djCut&&T<D-2)djMix(DJ_FADE);
},250);

// ---- les effets ----
const DJ_PADS={klaxon:['Klaxon','horn'],sirene:['Sirène','siren'],scratch:['Scratch','vinyl'],public:['Bravo','clap']};
function djPad(k){
 const c=jAudio(),n=c.currentTime+.01,out=c.createGain();out.gain.value=.32;out.connect(c.destination);
 const osc=(type,f,s,d,g=.3)=>{const o=c.createOscillator(),v=c.createGain();o.type=type;o.frequency.setValueAtTime(f,s);v.gain.setValueAtTime(0,s);v.gain.linearRampToValueAtTime(g,s+.015);v.gain.setValueAtTime(g,s+d-.05);v.gain.linearRampToValueAtTime(0,s+d);o.connect(v).connect(out);o.start(s);o.stop(s+d);return o};
 const noise=(d,make)=>{const b=c.createBuffer(1,c.sampleRate*d,c.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=make(i/c.sampleRate);const s=c.createBufferSource();s.buffer=b;return s};
 if(k==='klaxon')for(const [s,d] of [[0,.13],[.18,.13],[.36,.75]])for(const f of [466,470,587,701])osc('sawtooth',f,n+s,d,.2);
 if(k==='sirene'){const o=osc('sawtooth',500,n,2.4,.25);for(let i=0;i<4;i++){o.frequency.linearRampToValueAtTime(1250,n+i*.6+.3);o.frequency.linearRampToValueAtTime(500,n+i*.6+.6)}}
 if(k==='scratch'){const s=noise(.7,()=>Math.random()*2-1),f=c.createBiquadFilter(),v=c.createGain();f.type='bandpass';f.Q.value=5;f.frequency.setValueAtTime(500,n);v.gain.setValueAtTime(0,n);for(const [t,q,g] of [[.09,2600,1.6],[.17,600,.2],[.3,3200,1.6],[.38,500,.1],[.46,2800,1.6],[.64,350,0]]){f.frequency.linearRampToValueAtTime(q,n+t);v.gain.linearRampToValueAtTime(g,n+t)}s.connect(f).connect(v).connect(out);s.start(n)}
 if(k==='public'){const s=noise(2.6,t=>(Math.random()*2-1)*(Math.random()<.09?1:.12)*Math.min(1,t*5)*Math.min(1,(2.6-t)*1.1)),f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=1500;f.Q.value=.6;s.connect(f).connect(out);s.start(n)}
 navigator.vibrate?.(30);
}

// ---- la page ----
function djDraw(){
 if($('djset').hidden)return;const on_=djOn(),live=$('djlive');live.hidden=!on_;$('djh').textContent=on_?'Changer d’ambiance':'Choisis une ambiance';
 for(const b of $('djmin').children)b.setAttribute('aria-pressed',b.dataset.m===(get('dj-min')||'60'));$('djcourt').checked=djShort();
 const n=jPool('all').length;$('djnone').hidden=n>=4;for(const b of $('djmoods').children)b.disabled=n<4;
 if(!on_)return;const x=tempoOf(cur),disc=live.querySelector('.jdisc');
 if(live.key!==cur.key){live.key=cur.key;const h=disc.querySelector('.jhole');h.replaceChildren(art(cur));const i=h.querySelector('img');if(i)i.loading='eager'}
 disc.classList.toggle('spin',playing());disc.style.animationDuration=x?(240/x[0]).toFixed(2)+'s':'';
 $('djt').textContent=parts(cur).title;$('dja').textContent=[parts(cur).artist,x?Math.round(x[0])+' BPM':''].filter(Boolean).join(' • ');
 const l=upnext.concat(coming());$('djn').textContent=l.length?'Ensuite : '+parts(l[0]).title+(l.length>1?' • encore '+many(l.length,'titre'):''):'Dernier titre du set';$('djgo').disabled=!l.length;
}
$('djopen').onclick=()=>{show('djset');djDraw()};$('djback').onclick=back;
$('djgo').onclick=()=>{if(!playing())toggle();else djMix(4)};
$('djcourt').onchange=e=>{set('dj-court',e.target.checked?'oui':'non');djFor=null};
for(const b of $('djmin').children)b.onclick=()=>{set('dj-min',b.dataset.m);djDraw()};
$('djmoods').replaceChildren(...Object.entries(DJ_MOODS).map(([k,[name,text,ico]])=>jBtn('jcard d'+k,()=>djStart(k),jIcon(ico),jEl('strong','',name),jEl('span','',text))));
$('djpads').replaceChildren(...Object.entries(DJ_PADS).map(([k,[name,ico]])=>jBtn('djpad',()=>djPad(k),jIcon(ico),jEl('span','',name))));
setInterval(()=>{if(!$('djset').hidden&&!document.hidden)djDraw()},500);
