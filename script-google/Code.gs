// Relais entre le lecteur audio et mes J'aime YouTube.
// Il sait seulement lire les J'aime, lire des durées, et mettre ou retirer un J'aime.

// À lancer une seule fois : donne l'autorisation et affiche le code secret.
function demarrer() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('code')) p.setProperty('code', Utilities.getUuid());
  var r = YouTube.Videos.list('id', { myRating: 'like', maxResults: 1 });
  console.log('Tout va bien : ' + r.pageInfo.totalResults + ' titres aimés trouvés.');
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
    else if (q.action === 'note') r = { note: YouTube.Videos.getRating(verifier(q.id)).items[0].rating };
    else if (q.action === 'noter') r = noter(q.id, q.note);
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
