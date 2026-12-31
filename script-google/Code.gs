// Relais entre le lecteur audio, mes J'aime YouTube et un dossier « Lecteur audio » de mon Drive.
// YouTube : lire les J'aime et les durées, mettre ou retirer un J'aime.
// Drive : seulement les fichiers créés par ce script (autorisation « drive.file »), pas le reste.

// À lancer une seule fois : donne l'autorisation et affiche le code secret.
function demarrer() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('code')) p.setProperty('code', Utilities.getUuid());
  var r = YouTube.Videos.list('id', { myRating: 'like', maxResults: 1 });
  console.log('Tout va bien : ' + r.pageInfo.totalResults + ' titres aimés trouvés.');
  dossier();
  console.log('Dossier « Lecteur audio » prêt dans Drive.');
  console.log('Code secret : ' + p.getProperty('code'));
}

// À lancer pour couper l'accès : l'ancien code ne marche plus.
function changerLeCode() {
  PropertiesService.getScriptProperties().deleteProperty('code');
  demarrer();
}

function doGet() {
  return ContentService.createTextOutput('Le script fonctionne.');
}

function doPost(e) {
  var r;
  try {
    var q = JSON.parse(e.postData.contents);
    var code = PropertiesService.getScriptProperties().getProperty('code');
    if (!code || q.code !== code) r = { erreur: 'code secret incorrect' };
    else if (q.action === 'likes') r = likes(q.source);
    else if (q.action === 'durees') r = durees(q.ids);
    else if (q.action === 'chercher') r = chercher(q.texte);
    else if (q.action === 'note') r = { note: YouTube.Videos.getRating(verifier(q.id)).items[0].rating };
    else if (q.action === 'noter') r = noter(q.id, q.note);
    else if (q.action === 'pochette') r = pochette(q.id);
    else if (q.action === 'artistes') r = artistes(q.ids);
    else if (q.action === 'synchro') r = synchro(q);
    else if (q.action === 'lecture') r = lecture(q);
    else if (q.action === 'fichiers') r = fichiers();
    else if (q.action === 'ouvrir') r = ouvrir(q);
    else if (q.action === 'envoyer') r = envoyer(q);
    else if (q.action === 'infos') r = modifier(q.id, { description: JSON.stringify(q.infos) });
    else if (q.action === 'supprimer') r = modifier(q.id, { trashed: true });
    else if (q.action === 'lire') r = lire(q);
    else r = { erreur: 'demande inconnue' };
  } catch (x) {
    r = { erreur: String(x.message || x) };
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function verifier(id) {
  if (!/^[\w-]{11}$/.test(id)) throw new Error('titre invalide');
  return id;
}

function noter(id, note) {
  if (note !== 'like' && note !== 'none') throw new Error('note invalide');
  YouTube.Videos.rate(verifier(id), note);
  return { note: note };
}

// Photo d'un titre, pour l'écrire dans le fichier audio.
function pochette(id) {
  var tailles = ['maxresdefault', 'hq720', 'mqdefault'];
  for (var k = 0; k < tailles.length; k++) {
    var r = UrlFetchApp.fetch('https://i.ytimg.com/vi/' + verifier(id) + '/' + tailles[k] + '.jpg', { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) return { image: Utilities.base64Encode(r.getContent()) };
  }
  throw new Error('photo introuvable');
}

// Photo actuelle de la chaîne qui a publié chaque titre : { titre : adresse de la photo }.
function artistes(ids) {
  var chaines = {}, photos = {}, r = {};
  ids = ids.slice(0, 5000).map(verifier);
  for (var k = 0; k < ids.length; k += 50) {
    YouTube.Videos.list('snippet', { id: ids.slice(k, k + 50).join() }).items.forEach(function (v) { chaines[v.id] = v.snippet.channelId; });
  }
  var c = Object.keys(chaines).map(function (id) { return chaines[id]; }).filter(function (x, i, l) { return l.indexOf(x) === i; });
  for (k = 0; k < c.length; k += 50) {
    (YouTube.Channels.list('snippet', { id: c.slice(k, k + 50).join(), maxResults: 50 }).items || []).forEach(function (x) {
      var t = x.snippet.thumbnails || {}, p = t.medium || t['default'];
      if (p) photos[x.id] = p.url;
    });
  }
  for (var id in chaines) if (photos[chaines[id]]) r[id] = photos[chaines[id]];
  return { photos: r };
}

// Le nom de l'album est écrit dans la description des morceaux officiels.
function album(d) {
  var m = /^Provided to YouTube by .+\r?\n\r?\n.+ · .+\r?\n\r?\n(.+)/.exec(d || '');
  return m ? m[1].trim() : '';
}

// Une des trois listes de J'aime, en entier : [id, titre, chaîne, disponible, album].
function likes(source) {
  var liste = 'LM';
  if (source === 'videos') {
    liste = YouTube.Channels.list('contentDetails', { mine: true }).items[0].contentDetails.relatedPlaylists.likes || 'LL';
  }
  var titres = [], total = 0, page = null;
  do {
    var o = { maxResults: 50 };
    if (page) o.pageToken = page;
    var r;
    if (source === 'notes') {
      o.myRating = 'like';
      r = YouTube.Videos.list('snippet', o);
    } else {
      o.playlistId = liste;
      r = YouTube.PlaylistItems.list('snippet', o);
    }
    total = r.pageInfo.totalResults;
    (r.items || []).forEach(function (x) {
      var s = x.snippet;
      var id = s.resourceId ? s.resourceId.videoId : x.id;
      titres.push([id, s.title, s.videoOwnerChannelTitle || s.channelTitle || '', s.thumbnails && s.thumbnails['default'] ? 1 : 0, album(s.description), s.resourceId ? s.publishedAt : '']);
    });
    page = r.nextPageToken;
  } while (page && titres.length < 10000);
  return { titres: titres, total: total };
}

// Durée de chaque titre, et liste des vidéos verticales (pour écarter les Shorts).
function durees(ids) {
  var r = {}, verticales = [], bloquees = [];
  ids = ids.slice(0, 10000).map(verifier);
  for (var k = 0; k < ids.length; k += 50) {
    YouTube.Videos.list('contentDetails,player,status', { id: ids.slice(k, k + 50).join(), maxHeight: 720 }).items.forEach(function (v) {
      r[v.id] = v.contentDetails.duration;
      if (Number(v.player.embedWidth) < 0.9 * Number(v.player.embedHeight)) verticales.push(v.id);
      if (v.status.embeddable === false) bloquees.push(v.id);
    });
  }
  return { durees: r, verticales: verticales, bloquees: bloquees };
}

// Recherche d'un morceau : [id, titre, chaîne, durée en secondes, album]. YouTube en accepte 100 par jour.
function chercher(texte) {
  var ids = (YouTube.Search.list('id', { q: String(texte).slice(0, 120), type: 'video', videoCategoryId: '10', maxResults: 10 }).items || []).map(function (x) { return x.id.videoId; });
  if (!ids.length) return { titres: [] };
  return { titres: YouTube.Videos.list('snippet,contentDetails', { id: ids.join() }).items.map(function (v) {
    var d = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(v.contentDetails.duration) || [];
    return [v.id, v.snippet.title, v.snippet.channelTitle, (d[1] || 0) * 86400 + (d[2] || 0) * 3600 + (d[3] || 0) * 60 + Number(d[4] || 0), album(v.snippet.description)];
  }) };
}

// ---------- synchronisation par Drive ----------
var API = 'https://www.googleapis.com/drive/v3/files', ENVOI = 'https://www.googleapis.com/upload/drive/v3/files';
var MORCEAU = 3 * 1024 * 1024;

function appel(url, o) {
  o = o || {};
  o.headers = o.headers || {};
  o.headers.Authorization = 'Bearer ' + ScriptApp.getOAuthToken();
  o.muteHttpExceptions = true;
  o.followRedirects = false;
  var r = UrlFetchApp.fetch(url, o), n = r.getResponseCode();
  if (n >= 400) {
    var e = new Error('Drive a refusé (' + n + ')');
    e.numero = n;
    throw e;
  }
  return r;
}

function lireJson(url, o) {
  return JSON.parse(appel(url, o).getContentText());
}

function enJson(method, corps) {
  return { method: method, contentType: 'application/json', payload: JSON.stringify(corps) };
}

function idDrive(id) {
  if (!/^[\w-]{10,100}$/.test(id)) throw new Error('fichier invalide');
  return id;
}

function appareil(id) {
  if (!/^[a-z0-9]{8,20}$/.test(id)) throw new Error('appareil invalide');
  return id;
}

// Dossier « Lecteur audio » : créé une fois, recréé s'il a été supprimé.
function dossier() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('dossier');
  if (id) {
    try {
      if (!lireJson(API + '/' + id + '?fields=trashed').trashed) return id;
    } catch (x) {
      if (x.numero !== 404) throw x;
    }
  }
  id = lireJson(API + '?fields=id', enJson('post', { name: 'Lecteur audio', mimeType: 'application/vnd.google-apps.folder' })).id;
  p.setProperty('dossier', id);
  return id;
}

function lister(type, champs) {
  var q = "'" + dossier() + "' in parents and appProperties has { key='type' and value='" + type + "' }", tout = [], page = '';
  do {
    var r = lireJson(API + '?pageSize=1000&fields=' + encodeURIComponent('nextPageToken,files(' + champs + ')') + '&q=' + encodeURIComponent(q) + (page ? '&pageToken=' + encodeURIComponent(page) : ''));
    tout = tout.concat(r.files || []);
    page = r.nextPageToken;
  } while (page);
  return tout;
}

// Chaque appareil écrit son propre fichier, et lit ceux des autres quand ils ont changé.
function synchro(q) {
  var moi = 'appareil-' + appareil(q.appareil) + '.json', autres = [], mien = null;
  lister('donnees', 'id,name,version,trashed').forEach(function (f) {
    if (f.trashed) return;
    if (f.name === moi) mien = f.id;
    else {
      var id = f.name.slice(9, -5), a = { id: id, version: f.version };
      if (!q.vus || q.vus[id] !== f.version) a.donnees = lireJson(API + '/' + f.id + '?alt=media');
      autres.push(a);
    }
  });
  if (q.donnees) {
    if (!mien) mien = lireJson(API + '?fields=id', enJson('post', { name: moi, parents: [dossier()], mimeType: 'application/json', appProperties: { type: 'donnees' } })).id;
    appel(ENVOI + '/' + mien + '?uploadType=media', enJson('patch', q.donnees));
  }
  return { autres: autres };
}

// Ce que joue chaque appareil. « prendre » demande à un autre appareil de s'arrêter.
function lecture(q) {
  var p = PropertiesService.getScriptProperties(), moi = appareil(q.appareil), t = Date.now(), r = { autres: [] };
  if (q.etat) {
    var s = JSON.stringify({ nom: String(q.nom).slice(0, 30), t: t, etat: q.etat });
    if (s.length > 8500) {
      q.etat.q = [];
      s = JSON.stringify({ nom: String(q.nom).slice(0, 30), t: t, etat: q.etat });
    }
    p.setProperty('lecture_' + moi, s);
  }
  if (q.prendre) p.setProperty('arret_' + appareil(q.prendre), JSON.stringify({ t: t, nom: String(q.nom).slice(0, 30) }));
  var tout = p.getProperties();
  if (tout['arret_' + moi]) {
    var a = JSON.parse(tout['arret_' + moi]);
    p.deleteProperty('arret_' + moi);
    if (t - a.t < 60000) r.arret = a.nom;
  }
  Object.keys(tout).forEach(function (k) {
    if (k.indexOf('lecture_') !== 0 || k === 'lecture_' + moi) return;
    var x = JSON.parse(tout[k]);
    r.autres.push({ id: k.slice(8), nom: x.nom, age: (t - x.t) / 1000, etat: x.etat });
  });
  return r;
}

function fichiers() {
  return { fichiers: lister('son', 'id,description,size,mimeType,trashed').map(function (f) {
    return { id: f.id, infos: JSON.parse(f.description || '{}'), taille: Number(f.size), mime: f.mimeType, supprime: !!f.trashed };
  }) };
}

function modifier(id, corps) {
  appel(API + '/' + idDrive(id) + '?fields=id', enJson('patch', corps));
  return { ok: true };
}

// Les fichiers passent par morceaux de 3 Mo.
function ouvrir(q) {
  var o = enJson('post', { name: q.infos.name, description: JSON.stringify(q.infos), parents: [dossier()], appProperties: { type: 'son' } });
  o.headers = { 'X-Upload-Content-Type': q.mime || 'audio/mpeg', 'X-Upload-Content-Length': String(q.taille) };
  var h = appel(ENVOI + '?uploadType=resumable&fields=id', o).getHeaders();
  return { adresse: h.Location || h.location };
}

function envoyer(q) {
  if (String(q.adresse).indexOf(ENVOI + '?') !== 0) throw new Error('adresse invalide');
  var octets = Utilities.base64Decode(q.morceau), debut = Number(q.debut);
  var r = appel(q.adresse, { method: 'put', contentType: 'application/octet-stream', payload: octets, headers: { 'Content-Range': 'bytes ' + debut + '-' + (debut + octets.length - 1) + '/' + Number(q.total) } });
  return r.getResponseCode() === 308 ? {} : { id: JSON.parse(r.getContentText()).id };
}

function lire(q) {
  var debut = Number(q.debut);
  var r = appel(API + '/' + idDrive(q.id) + '?alt=media', { headers: { Range: 'bytes=' + debut + '-' + (debut + MORCEAU - 1) } });
  return { morceau: Utilities.base64Encode(r.getContent()) };
}
