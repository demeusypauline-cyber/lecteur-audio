// ---------- DJ set ----------
// Un set = 7 chansons et un thème. On ne cherche ni le titre ni l'artiste, mais le mot caché qui va avec le thème. Le premier à 2 sets gagne.
// Seul contre le DJ : il prend chaque carte manquée. Le perdant d'un set choisit le thème suivant. Joué avec les MP3, comme le blind test.
for(const k of ['dj-tempo','dj-min','dj-court'])localStorage.removeItem(k);
const D_LEN=7,D_WIN=2,D_TIME=20,D_BLOCK=5;
// thème : nom, icône, question, puis « Mot affiché:formes cherchées » (sans accents, français et anglais). Les mots à double sens sont laissés de côté.
const D_THEMES={
 animaux:['Animaux','paw','Quel animal ?','Chat:chat,chats,cat,cats,kitty;Chien:chien,chiens,dog,dogs,doggy;Loup:loup,loups,wolf,wolves;Lion:lion,lions,lionne;Tigre:tigre,tiger,tigers;Ours:ours,bears,teddy bear;Oiseau:oiseau,oiseaux,bird,birds,birdie;Papillon:papillon,papillons,butterfly,butterflies;Serpent:serpent,serpents,snake,snakes,cobra;Cheval:cheval,chevaux,horse,horses,pony;Poisson:poisson,poissons,fish;Singe:singe,singes,monkey,monkeys;Gorille:gorille,gorilla;Requin:requin,shark,sharks;Aigle:aigle,eagle,eagles;Corbeau:corbeau,raven,crow;Colombe:colombe,dove,doves;Abeille:abeille,bee,bees;Vache:vache,cow;Cochon:cochon,pig,pigs;Mouton:mouton,moutons,sheep;Renard:renard,fox;Lapin:lapin,bunny,rabbit;Souris:souris,mouse;Rat:rat,rats;Panthère:panthere,panther;Éléphant:elephant,elephants;Baleine:baleine,whale;Cygne:cygne,swan;Poule:poule,chicken;Araignée:araignee,spider,spiders;Dauphin:dauphin,dolphin,dolphins;Crocodile:crocodile,alligator;Tortue:tortue,turtle;Rossignol:rossignol,nightingale'],
 couleurs:['Couleurs','palette','Quelle couleur ?','Bleu:bleu,bleus,bleue,blue;Noir:noir,noire,noirs,black;Blanc:blanc,blanche,blancs,white;Rouge:rouge,rouges,red;Vert:vert,verte,green;Jaune:jaune,yellow;Gris:gris,grise,grey,gray;Violet:violet,violette,purple;Orange:orange;Marron:marron,brown;Rose:rose,pink;Doré:dore,gold,golden;Argenté:argente,silver;Turquoise:turquoise;Indigo:indigo;Multicolore:rainbow,colors,colours,couleurs'],
 prenoms:['Prénoms','user','Quel prénom ?','adele,alice,alison,amelie,amy,andrea,angela,angelina,angie,anna,annie,antoine,arthur,barbara,ben,bella,benjamin,bernadette,billie,bobby,camille,caroline,cecile,cecilia,charlie,charlotte,chloe,claire,clara,daniel,david,delilah,diana,eleanor,elena,elise,elisa,ella,emilie,emily,emma,eric,eva,fanny,felicia,fernando,frankie,gabriel,gabrielle,georges,gloria,hannah,helena,helene,henri,ines,isabelle,jack,jacques,jade,james,jenny,jessica,jessie,jimmy,joe,john,johnny,jolene,joseph,josephine,jude,jules,julia,julie,juliette,kevin,laura,layla,lea,leo,leon,lisa,lola,lou,louis,louise,lucas,lucie,lucy,lucille,luka,madeleine,manon,marcel,marcia,margot,maria,marie,marina,martin,mary,mathilde,matilda,michael,michel,michelle,mona,nathalie,nicolas,nina,nora,olivia,ophelia,oscar,patricia,paul,pauline,peggy,peter,pierre,prudence,rebecca,rita,robert,romeo,rosalie,rosie,roxanne,sally,samantha,sandra,sara,sarah,simon,sofia,sophie,stan,stella,stephanie,suzanne,suzette,sylvie,thomas,tom,tommy,valerie,vanessa,victor,victoria,vincent,william,yasmine,yvette,zoe'],
 lieux:['Villes et pays','globe','Quel endroit ?','Paris:paris,parisienne,parisien;Londres:londres,london;New York:new york,brooklyn,manhattan;Los Angeles:los angeles;Marseille:marseille;Tokyo:tokyo;Berlin:berlin;Rome:rome,roma;Madrid:madrid;Barcelone:barcelone,barcelona;Miami:miami;Californie:californie,california;Amérique:amerique,america,american,americain;Brésil:bresil,brazil,brasil;Mexique:mexique,mexico;Cuba:cuba,havane,havana;Dubaï:dubai;Bali:bali;Chine:chine,china;Japon:japon,japan;Inde:inde,india;Espagne:espagne,spain,espana;Italie:italie,italia,italy;Portugal:portugal,lisbonne;Afrique:afrique,africa;Congo:congo,kinshasa;Algérie:algerie,alger,algeria;Maroc:maroc,marrakech,casablanca;Tunisie:tunisie,tunis;Égypte:egypte,egypt;Lyon:lyon;Lille:lille;Toulouse:toulouse;Bruxelles:bruxelles,brussels;Amsterdam:amsterdam;Moscou:moscou,moscow;Istanbul:istanbul;Hollywood:hollywood;Texas:texas;Chicago:chicago;Hawaï:hawaii,hawai;Jamaïque:jamaique,jamaica;Angleterre:angleterre,england;France:france;Corée:coree,korea,seoul;Las Vegas:vegas;Bretagne:bretagne;Corse:corse;Venise:venise,venice;Vienne:vienna;Colombie:colombie,colombia,bogota;Porto Rico:puerto rico'],
 nombres:['Nombres','hash','Quel nombre ?','1:one;2:deux,two;3:trois,three;4:quatre,four;5:cinq,five;6:six;7:sept,seven;8:huit,eight;9:nine;10:dix,ten;11:onze,eleven;12:douze,twelve;13:treize,thirteen;17:seventeen;18:eighteen;20:vingt,twenty;30:trente,thirty;40:quarante,forty;50:cinquante,fifty;100:cent,hundred;1000:mille,thousand;1000000:million,millions'],
 corps:['Le corps','hand','Quelle partie du corps ?','Cœur:coeur,coeurs,heart,hearts,corazon,heartbeat;Yeux:yeux,oeil,eyes,eye,ojos;Main:main,mains,hand,hands;Tête:tete,head;Corps:corps,body,bodies;Bouche:bouche,mouth;Lèvres:levres,lips,lipstick;Cheveux:cheveux,hair;Pied:pied,pieds,foot,feet;Bras:bras,arms;Peau:peau,skin;Sang:sang,blood,bloody;Os:bone,bones;Visage:visage,face,faces;Doigt:doigt,doigts,finger,fingers;Dents:dents,teeth;Larmes:larme,larmes,tears,teardrops;Hanches:hanches,hips;Ventre:ventre,belly;Cerveau:cerveau,brain;Épaule:epaule,epaules,shoulder,shoulders;Jambes:jambes,legs;Voix:voix,voice,voices'],
 ciel:['Ciel et météo','cloud','Que vois-tu dans le ciel ?','Soleil:soleil,sun,sunshine,sunny,sunlight;Lune:lune,moon,moonlight,luna;Étoile:etoile,etoiles,star,stars,starlight,estrella;Pluie:pluie,rain,raining,rainy;Neige:neige,snow,snowman;Vent:vent,vents,wind,winds;Orage:orage,storm,thunderstorm;Tempête:tempete,tempest;Tonnerre:tonnerre,thunder;Éclair:eclair,eclairs,lightning;Ciel:ciel,sky,skies,skyfall,cielo;Nuage:nuage,nuages,cloud,clouds;Arc-en-ciel:arc en ciel,rainbow;Froid:froid,cold,freeze;Ouragan:ouragan,hurricane;Planète:planete,planet,planets;Espace:espace,space,galaxy,galaxie;Mars:mars;Coucher de soleil:sunset,sunsets;Lever de soleil:sunrise,aurore;Brouillard:brouillard,fog'],
 table:['À table !','fork','Qu’est-ce qui se mange ou se boit ?','Sucre:sucre,sucree,sugar;Miel:miel,honey;Café:cafe,coffee,espresso;Chocolat:chocolat,chocolate;Cerise:cerise,cerises,cherry,cherries;Pastèque:pasteque,watermelon;Fraise:fraise,fraises,strawberry,strawberries;Citron:citron,lemon,lemons;Limonade:limonade,lemonade;Banane:banane,banana;Pomme:pomme,apple;Pêche:peche,peach,peaches;Orange:orange;Gâteau:gateau,cake;Bonbon:bonbon,bonbons,candy;Pain:bread;Crème:creme,cream;Beurre:beurre,butter;Sel:salt;Vin:wine;Champagne:champagne;Bière:biere,beer;Whisky:whisky,whiskey;Tequila:tequila;Vodka:vodka;Rhum:rhum,rum;Eau:water,agua;Lait:milk,milkshake;Mangue:mangue,mango;Noix de coco:coco,coconut;Poivre:poivre,pepper,peppers;Pizza:pizza;Glace:ice cream;Soda:soda,coca,cola;Pop-corn:popcorn'],
 temps:['Le temps qui passe','clock','Quel moment ?','Matin:matin,matins,morning,manana;Soir:soir,soirs,tonight,evening;Nuit:nuit,nuits,night,nights,noche;Minuit:minuit,midnight;Jour:jour,jours,day,days,journee,dia;Lundi:lundi,monday;Mardi:mardi,tuesday;Mercredi:mercredi,wednesday;Jeudi:jeudi,thursday;Vendredi:vendredi,friday;Samedi:samedi,saturday;Dimanche:dimanche,sunday;Été:ete,summer,summertime,verano;Hiver:hiver,winter;Printemps:printemps,spring;Automne:automne,autumn;Janvier:janvier,january;Février:fevrier,february;Avril:avril,april;Juin:juin,june;Juillet:juillet,july;Août:aout,august;Septembre:septembre,september;Octobre:octobre,october;Novembre:novembre,november;Décembre:decembre,december;Noël:noel,christmas,xmas;Demain:demain,tomorrow;Hier:hier,yesterday;Aujourd’hui:aujourd hui,today;Heure:heure,heures,hour,hours;Minute:minute,minutes;Toujours:toujours,always,forever;Jamais:jamais,never;Année:annee,annees,ans,year,years;Week-end:weekend,week end,weekends'],
 emotions:['Émotions','heart','Quelle émotion ?','Amour:amour,amours,love,lover,lovers,loving,amor;Haine:haine,hate;Joie:joie,joy;Bonheur:bonheur,heureux,heureuse,happy,happiness,happier;Tristesse:triste,tristesse,sad,sadness;Peur:peur,peurs,fear,scared,afraid;Colère:colere,angry,anger,rage;Solitude:seul,seule,solitude,alone,lonely;Folie:fou,folle,folie,crazy,insane,madness;Jalousie:jaloux,jalouse,jalousie,jealous,jealousy;Espoir:espoir,hope;Rêve:reve,reves,rever,dream,dreams,dreaming,dreamer;Douleur:douleur,douleurs,mal,hurt,hurts;Pardon:pardon,desole,desolee,sorry,apologize;Merci:merci,thank,thanks,gracias;Confiance:confiance,trust;Manque:manque,manques,miss,missing;Désir:desir,desire;Honte:honte,shame,ashamed;Paix:paix,peace'],
 famille:['Famille et amis','users','De qui parle-t-on ?','Maman:maman,mama,mamma,mom,mommy,mother,mere;Papa:papa,daddy,dad,father,pere,papaoutai;Frère:frere,freres,frerot,brother,brothers,bro;Sœur:soeur,soeurs,sister,sisters;Bébé:bebe,baby,babe,babies;Fille:fille,filles,girl,girls,girlfriend,chica;Garçon:garcon,garcons,boy,boys,boyfriend;Enfant:enfant,enfants,kid,kids,child,children;Ami:ami,amis,amie,amies,friend,friends,amigo,amigos;Homme:homme,hommes,man,men,hombre;Femme:femme,femmes,woman,women,lady,ladies,mujer;Mari:mari,husband;Épouse:wife,epouse;Voisin:voisin,voisine,neighbor,neighbour;Famille:famille,family,familia'],
 fete:['Musique et fête','confetti','Quel mot de la fête ?','Danse:danse,danser,dansez,dance,dancing,dancer,dances,baila,bailando;Musique:musique,music,musica;Chanson:chanson,chansons,song,songs;Fête:fete,fetes,party,fiesta;Club:club,clubs;Rock:rock,rockstar;Disco:disco;Radio:radio;Guitare:guitare,guitar,guitars;Piano:piano;Tambour:tambour,drum,drums;Concert:concert,concerts;Micro:micro,mic,microphone;Beat:beat,beats;Blues:blues;Tango:tango;Samba:samba;Violon:violon,violin;Mélodie:melodie,melody;Silence:silence;Bruit:bruit,noise;Ballerine:ballerine,ballerina;DJ:dj;Rap:rap,rappeur'],
 nature:['Nature','tree','Que vois-tu dans la nature ?','Mer:mer,mers,sea,mar;Océan:ocean,oceans;Montagne:montagne,montagnes,mountain,mountains;Forêt:foret,forest,woods;Arbre:arbre,arbres,tree,trees;Fleur:fleur,fleurs,flower,flowers,flor;Rose:rose,roses;Rivière:riviere,river;Île:ile,iles,island,islands;Plage:plage,beach;Feu:feu,fire,fuego,wildfire;Flamme:flamme,flammes,flame,flames;Terre:terre,earth;Monde:monde,world,mundo;Désert:desert;Diamant:diamant,diamants,diamond,diamonds;Sable:sable,sand;Vague:vague,vagues,wave,waves;Jardin:jardin,garden;Lac:lac,lake;Jungle:jungle;Volcan:volcan,volcano;Pierre:stone,stones,rolling stone;Eau:eau,eaux,water;Colline:colline,hill,hills'],
 voyage:['En route','car','Avec quoi, ou par où ?','Voiture:voiture,voitures,car,cars;Bateau:bateau,bateaux,boat,ship,titanic;Avion:avion,airplane,airplanes,plane,planes,paper planes;Train:train,trains;Route:route,routes,road,roads,highway;Taxi:taxi;Moto:moto,motorbike,motorcycle;Fusée:fusee,rocket;Bus:bus;Vélo:velo,bike,bicycle,bicyclette;Rue:rue,rues,street,streets,boulevard;Voyage:voyage,voyages,voyager,trip,journey,viaje;Pont:pont,bridge,bridges;Hôtel:hotel,motel;Métro:metro,subway;Ferrari:ferrari;Mercedes:mercedes,benz;Porsche:porsche;Lamborghini:lambo,lamborghini,gallardo;Maison:maison,house,home,casa;Ville:ville,villes,city,cities,town;Banlieue:banlieue,ghetto,quartier'],
 contes:['Contes et légendes','wand','Quel personnage ou quelle merveille ?','Roi:roi,rois,king,kings,rey;Reine:reine,reines,queen,queens,reina;Prince:prince;Princesse:princesse,princess;Ange:ange,anges,angel,angels;Diable:diable,devil,diablo;Démon:demon,demons;Dieu:dieu,dieux,god,gods,dios;Paradis:paradis,paradise,heaven;Enfer:enfer,hell;Fantôme:fantome,fantomes,ghost,ghosts;Monstre:monstre,monstres,monster,monsters;Vampire:vampire,vampires;Zombie:zombie,zombies;Sorcière:sorciere,witch;Magie:magie,magic,magique,magical;Dragon:dragon,dragons;Licorne:licorne,unicorn;Héros:heros,hero,heroes;Sirène:sirene,sirenes,mermaid,siren;Géant:geant,geants,giant,giants;Château:chateau,castle,castles;Pirate:pirate,pirates;Miracle:miracle,miracles;Superman:superman;Cendrillon:cendrillon,cinderella;Trésor:tresor,treasure'],
 objets:['Objets','couch','Quel objet ?','Porte:porte,portes,door,doors;Fenêtre:fenetre,window,windows;Lit:bed;Miroir:miroir,mirror,mirrors,mirrorball;Téléphone:telephone,phone,allo,telephone,hello;Photo:photo,photos,photograph,picture,pictures;Lettre:lettre,lettres,letter,letters;Table:table;Lampe:lampe,lamp;Lumière:lumiere,lumieres,light,lights;Clé:cle,cles,key,keys;Robe:robe,dress;Chaussures:chaussures,shoes,sneakers;Chapeau:chapeau,hat;Chemise:chemise,shirt;Veste:veste,jacket;Bague:bague,ring,rings;Couronne:couronne,crown;Argent:money,cash,dollar,dollars,argent;Balle:balle,balles,bullet,bullets;Pistolet:gun,guns,pistolet;Livre:livre,book,books;Horloge:horloge,clock,clocks;Ballon:ballon,ballons,balloon,balloons;Verre:verre,glass;Chaîne:chaines,chain,chains,chained;Couteau:couteau,knife'],
 genre:['Genre musical','vinyl','Quel genre ?',null,t=>genreOf(t)],
 mots:['Combien de mots','list','Combien de mots dans le titre ?',null,t=>{const n=dWords(dTitle(t)).length;return n>0&&n<7?many(n,'mot'):''}],
 lettre:['Première lettre','text','Par quelle lettre commence le titre ?',null,t=>(dWords(dTitle(t))[0]?.w[0]||'').toUpperCase().replace(/[^A-Z]/,'')],
};
for(const x of Object.values(D_THEMES))x[2]=x[2].replace(' ?','\u00a0?');
const dBooks={};
function dBook(k){ // thème -> {forme cherchée : mot affiché}, et tous ses mots
 if(dBooks[k])return dBooks[k];const m=new Map(),s=D_THEMES[k][3];
 if(k==='prenoms')for(const w of s.split(','))m.set(w,w[0].toUpperCase()+w.slice(1));
 else for(const x of s.split(';')){const [name,l]=x.split(':');for(const w of l.split(','))m.set(w,name)}
 return dBooks[k]={m,all:[...new Set(m.values())]};
}
// Le titre sans « (clip officiel) », « feat. », etc.
const dTitle=t=>parts(t).title.replace(/[([][^)\]]*(?:offici|video|vidéo|lyric|paroles|audio|feat|ft\.|prod|remix|live|version|clip|remaster|edit|visuali|session|cover)[^)\]]*[)\]]/gi,' ').replace(/\s(?:feat|ft)\b.*$/i,'').trim()||parts(t).title;
const dWords=s=>[...s.matchAll(/[\p{L}\p{N}]+/gu)].map(x=>({w:plain(x[0]).replace(/œ/g,'oe'),i:x.index,j:x.index+x[0].length}));
function dFind(k,text){ // les mots du thème présents dans un texte, avec leur place
 const {m}=dBook(k),l=dWords(text),out=[];
 for(let i=0;i<l.length;i++)for(let n=3;n;n--){
  if(i+n>l.length)continue;const w=l.slice(i,i+n).map(x=>x.w).join(' '),v=m.get(w)||(k==='nombres'&&n===1&&/^[1-9]\d{0,3}$/.test(w)?w:'');
  if(v){out.push({v,i:l[i].i,j:l[i+n-1].j});i+=n-1;break}
 }
 return out;
}
let dFor='',dFound={}; // calculé une fois par liste de titres
function dThemes(){
 const pool=jPool('all'),id=pool.length+'|'+pool.reduce((n,t)=>(n+jHash(t.key+parts(t).title+parts(t).artist))>>>0,0)+'|'+Object.keys(genres).length;if(id===dFor)return dFound;dFor=id;dFound={};
 const words=pool.map(t=>[t,dTitle(t),parts(t).artist||'']);
 for(const [k,[,,,s,of]] of Object.entries(D_THEMES)){
  const l=[];for(const [t,title,artist] of words){
   if(of){const v=of(t);if(v)l.push({t,v,all:[v]});continue}
   const a=dFind(k,title),b=a.length||k==='prenoms'?[]:dFind(k,artist),h=a[0]||b[0];if(h)l.push({t,v:h.v,all:[...a,...b].map(x=>x.v),at:h,by:!a.length});
  }
  const names=new Set(l.map(x=>x.v));if(l.length>=D_LEN&&names.size>=(s?4:3))dFound[k]=l;
 }
 return dFound;
}

// ---- le match ----
let M_=null; // sets gagnés, thèmes posés sur la table, thèmes déjà joués
function dTable(){ // 5 thèmes au plus sur la table, le reste sert de pioche
 const all=dThemes(),m=M_||={me:0,dj:0,table:[],used:[]};m.table=m.table.filter(k=>all[k]&&!m.used.includes(k));
 const free=jMix(Object.keys(all).filter(k=>!m.table.includes(k)&&!m.used.includes(k))).sort((x,y)=>!D_THEMES[x][3]-!D_THEMES[y][3]);
 while(m.table.length<5&&free.length)m.table.push(free.shift());return m;
}
function dCards(m){return m.table.map((k,i)=>jBtn('jcard t'+i,()=>dStart(k),jIcon(D_THEMES[k][1]),jEl('strong','',D_THEMES[k][0]),jEl('span','',D_THEMES[k][3]?D_THEMES[k][2]:'Avec le titre en tête : '+D_THEMES[k][2].toLowerCase())))}
const dDots=n=>'●'.repeat(n)+'○'.repeat(D_WIN-n);
function dScore(m){const e=jEl('div','dscore',jEl('span','','Toi',jEl('b','',dDots(m.me))),jEl('span','','Le DJ',jEl('b','',dDots(m.dj))));e.setAttribute('role','img');e.setAttribute('aria-label','Sets gagnés : toi '+m.me+', le DJ '+m.dj);return e}
function djDraw(){
 const m=dTable(),none=!m.table.length,best=jGet().rec.set||0;$('djnone').hidden=!none;$('djpick').hidden=none;
 $('djscore').replaceChildren(m.me||m.dj?dScore(m):'');$('djbest').textContent=best?'Ton record : '+many(best,'match')+' gagné'+(best>1?'s':'')+' de suite.':'';
 $('djmoods').replaceChildren(...dCards(m));
}
$('djopen').onclick=()=>{djDraw();show('djset')};$('djback').onclick=back;
let dLast=[];
function dStart(k){
 const all=dThemes()[k];if(!all)return djDraw();const l=jMix(all).sort((x,y)=>dLast.includes(x.t.key)-dLast.includes(y.t.key)),q=[],seen={},ks=new Set(),few=D_THEMES[k][3];
 for(let turn=1;q.length<D_LEN&&turn<=D_LEN;turn++)for(const x of l){ // des mots différents d'abord ; deux chansons au plus où le mot est dans le nom de l'artiste, s'il y a le choix
  if(q.length===D_LEN)break;if(ks.has(x.t.key)||(seen[x.v]||0)>=turn||few&&turn<3&&x.by&&q.filter(y=>y.by).length>=2)continue;
  ks.add(x.t.key);seen[x.v]=(seen[x.v]||0)+1;q.push({...x,at_:.2+Math.random()*.4});
 }
 const mine=[...new Set(all.map(x=>x.v))],book=few?dBook(k).all:k==='mots'?[1,2,3,4,5,6].map(n=>many(n,'mot')):k==='genre'?[...new Set(FAMILIES.map(x=>x[0]))]:[...'ABCDEFGHIJKLMNOPRSTV'];
 for(const x of q){const no=new Set(x.all),bad=[...new Set([...jMix(mine).slice(0,4),...jMix(book)])].filter(v=>!no.has(v)).slice(0,5);x.opts=jMix([x.v,...bad]);if(!few&&k!=='genre')x.opts.sort()}
 dLast=[...dLast,...ks].slice(-60);jOpen('set','DJ set');M_.used.push(k);M_.table=M_.table.filter(x=>x!==k);clearInterval(G?.tick);
 G={mode:'set',theme:k,q:jMix(q),spare:l.filter(x=>!ks.has(x.t.key)),i:-1,cards:[],log:[],joker:true};dNext();
}
const dCount=(g,w)=>g.cards.filter(x=>x===w).length,D_NEED=Math.ceil(D_LEN/2);
function dNext(){
 const g=G;if(!g)return;jHush();clearInterval(g.tick);g.i++;if(g.i>=g.q.length||dCount(g,1)>=D_NEED||dCount(g,0)>=D_NEED)return dEnd();
 const q=g.q[g.i],T=D_THEMES[g.theme];g.phase='wait';g.left=D_TIME;g.block=0;g.miss=0;
 g.disc=jEl('div','jdisc',jEl('i',''),jEl('span','jhole',jIcon(T[1])));g.bar=jEl('i','');g.info=jEl('p','jinfo',T[2]);g.info.setAttribute('aria-live','polite');
 g.row=jEl('div','dcards');dRow();$('jnum').textContent=T[0];$('jpts').textContent=dCount(g,1)+' – '+dCount(g,0);
 g.btns=q.opts.map((v,n)=>{const b=jBtn('jans',()=>dPick(v),jEl('b','',String(n+1)),jEl('span','',jEl('strong','',v)));b.of=v;return b});
 g.more=jEl('div','jmore',g.joker&&parts(q.t).artist?jBtn('jsmall',e=>{if(g.phase!=='ask')return;g.joker=false;e.currentTarget.remove();g.info.textContent='C’est '+parts(q.t).artist},'Joker : qui chante ?'):null,jBtn('jsmall',()=>{if(g.phase==='ask')dTell(null)},'Je passe'));
 jStage(jEl('div','jtop',g.row,g.disc,jEl('div','jtime',g.bar),g.info),jEl('div','jlow',jEl('div','janss six',...g.btns),g.more));dListen(q);
}
function dRow(){const g=G,n=g.q.length;g.row.replaceChildren(...Array.from({length:n},(_,i)=>jEl('span',g.cards[i]===1?'me':g.cards[i]===0?'dj':i===g.i?'now':'',String(i+1))));g.row.setAttribute('role','img');g.row.setAttribute('aria-label','Chanson '+Math.min(n,g.i+1)+' sur '+n+'. Toi '+dCount(g,1)+', le DJ '+dCount(g,0))}
async function dListen(q){
 const g=G,here=()=>G===g&&g.q[g.i]===q&&g.phase==='wait';
 try{const d=jDeck(q.t,q.at_);g.decks=[d];await d.ready}catch(e){
  if(!here())return;const x=g.spare.shift(); // fichier illisible : une autre chanson, ou une carte de moins
  if(x){const no=new Set(x.all),book=q.opts.filter(v=>!no.has(v));g.q[g.i]={...x,at_:.3,opts:jMix([x.v,...book.slice(0,5)])}}else g.q.splice(g.i,1);
  g.i--;return dNext();
 }
 if(!here())return;g.phase='ask';g.disc.classList.add('spin');let was=performance.now();
 g.tick=setInterval(()=>{
  const now=performance.now(),dt=(now-was)/1000;was=now;if(document.hidden||g.phase!=='ask')return;
  g.left=Math.max(0,g.left-dt);g.bar.style.transform='scaleX('+g.left/D_TIME+')';g.bar.classList.toggle('hot',g.left<5);
  if(g.block>0){const n=Math.ceil(g.block);g.block-=dt;if(g.block<=0){for(const b of g.btns)b.disabled=b.classList.contains('bad');g.info.textContent='Dernière chance !'}else if(Math.ceil(g.block)!==n||!g.said){g.said=true;g.info.textContent='Raté ! Le DJ te bloque '+Math.ceil(g.block)+' s'}}
  if(!g.left)dTell(null);
 },100);
}
function dPick(v){
 const g=G,q=g.q[g.i];if(g.phase!=='ask'||g.block>0)return;if(v===q.v)return dTell(v);
 const b=g.btns.find(b=>b.of===v);b.classList.add('bad');b.append(jIcon('x'));g.miss++;if(g.miss>1||g.left<=D_BLOCK)return dTell(v);
 jBeep(false);navigator.vibrate?.([60,60,60]);g.block=D_BLOCK;g.said=true;for(const b of g.btns)b.disabled=true;g.info.textContent='Raté ! Le DJ te bloque '+D_BLOCK+' s'; // comme dans le jeu : répondre au hasard coûte 5 secondes
}
function dHidden(q){ // le titre, avec le mot surligné
 const title=dTitle(q.t),a=parts(q.t).artist||'',cut=(s,on)=>on&&q.at?[s.slice(0,q.at.i),jEl('mark','',s.slice(q.at.i,q.at.j)),s.slice(q.at.j)]:[s];
 return jEl('span','dword',...cut(title,!q.by),a?' • ':'',...cut(a,q.by));
}
function dTell(v){
 const g=G,q=g.q[g.i],ok=v===q.v;g.phase='told';clearInterval(g.tick);g.cards[g.i]=ok?1:0;g.log.push({t:q.t,ok:ok?1:0});
 for(const b of g.btns){b.disabled=true;const good=b.of===q.v;b.classList.toggle('good',good);if(good)b.append(jIcon('check'));else if(!b.classList.contains('bad'))b.classList.add('off')}
 jBeep(ok);navigator.vibrate?.(ok?40:[60,60,60]);const hole=g.disc.querySelector('.jhole'),a=art(q.t);hole.replaceChildren(a);for(const i of hole.querySelectorAll('img'))i.loading='eager';g.disc.classList.add('told');dRow();$('jpts').textContent=dCount(g,1)+' – '+dCount(g,0);
 g.info.replaceChildren(jEl('strong',ok?'':'no',ok?'Carte n° '+(g.i+1)+' pour toi':'Le DJ prend la carte n° '+(g.i+1)),dHidden(q));
 const over=g.i===g.q.length-1||dCount(g,1)>=D_NEED||dCount(g,0)>=D_NEED,b=jBtn('pill jnext',dNext,over?'Fin du set':'Chanson suivante');g.more.replaceChildren(b);b.focus({preventScroll:true});if(b.getBoundingClientRect().bottom>innerHeight)b.scrollIntoView({block:'end'});
}
function dEnd(){
 const g=G,me=dCount(g,1),dj=dCount(g,0),win=me!==dj?me>dj:g.cards.at(-1)===1,m=M_;win?m.me++:m.dj++;g.phase='fini';g.btns=null; // égalité : la carte la plus haute départage
 const over=m.me>=D_WIN||m.dj>=D_WIN,x=jGet();let streak=+get('dj-suite')||0;
 if(over){streak=m.me>=D_WIN?streak+1:0;set('dj-suite',streak);if(streak>(x.rec.set||0)){jSet({rec:{...x.rec,set:streak}});syncSoon()}}
 const again=()=>{M_=null;dTable();back()},t=dTable(),next=t.table[Math.floor(Math.random()*t.table.length)],done=over||!next;$('jnum').textContent=$('jpts').textContent='';
 const low=jEl('div','jlow');
 if(done)low.append(jEl('div','jmore',jBtn('pill',again,'Nouveau match')));
 else if(win)low.append(jEl('div','jmore',jEl('p','jinfo','Le DJ a perdu : c’est lui qui choisit le prochain thème.'),jBtn('pill',()=>dStart(next),'Thème : '+D_THEMES[next][0])));
 else low.append(jEl('h2','','À toi de choisir le prochain thème'),jEl('div','jgrid dgrid',...dCards(t)));
 low.append(jList(g.log));
 const title=!done?win?'Set gagné !':'Set pour le DJ':m.me>m.dj?'Tu as battu le DJ !':'Le DJ gagne le match';
 jStage(win&&(done||me===D_NEED&&!dj)?jParty():null,jEl('div','jtop',jEl('p','jinfo',D_THEMES[g.theme][0]),jEl('strong','jbig',me+' – '+dj),jEl('h2','',title),dScore(m),done&&m.me>m.dj&&streak>1?jEl('p','jinfo',streak+' matchs gagnés de suite'):null),low);
 if(done)M_=null;
}
