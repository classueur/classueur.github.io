// ==================================================
// HILFSFUNKTIONEN
// ==================================================

const $ = (id) => document.getElementById(id);

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[c])
  );

const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const t = (key) => window.RaceLang ? window.RaceLang.t(key) : key;
let lastLog = 'Bereit.';
let lastSupplement = '';

// Translate messages while retaining the original for a language change.
function message(text) {
  if (window.RaceLang?.language !== 'en') return text;
  const exact = {
    'Bereit.': 'Ready.',
    'Listen lokal im Browser gespeichert.': 'Lists saved locally in your browser.',
    'Bitte mindestens eine PDF-Datei auswählen.': 'Please select at least one PDF file.',
    'Bitte mindestens einen Vereinsnamen oder einen Namen eingeben.': 'Please enter at least one club name or one person’s name.',
    'Bitte markierten HTML-Code manuell kopieren.': 'Please copy the selected HTML code manually.',
    'Keine fehlenden passenden Angaben ergänzt. Bitte Standarddistanz und Höhenmeter prüfen.': 'No matching missing details were added. Please check the default distance and elevation gain.',
    'Zum Ergänzen der Tabelle bitte „Fehlende Angaben ergänzen“ wählen.': 'To update the table, select “Fill in missing details”.',
    'Keine Ergebniszeilen erkannt.\nDas PDF-Format wird möglicherweise noch nicht unterstützt.': 'No result rows recognised.\nThis PDF format may not yet be supported.',
  };
  if (exact[text]) return exact[text];
  let m = text.match(/^Lese Datei (\d+) von (\d+):\n([\s\S]*)$/);
  if (m) return `Reading file ${m[1]} of ${m[2]}:\n${m[3]}`;
  m = text.match(/^(\d+) Ergebniszeile\(n\) ergänzt\.$/);
  if (m) return `${m[1]} result row(s) updated.`;
  m = text.match(/^(\d+) erkannte Ergebniszeilen; (\d+) Treffer\.\n[\s\S]*$/);
  if (m) return `${m[1]} result rows recognised; ${m[2]} matches.\nCheck the PDF format and M-F placings. Unrecognised rows may be missing.`;
  if (text.startsWith('Import fehlgeschlagen: ')) return 'Import failed: ' + message(text.slice('Import fehlgeschlagen: '.length));
  if (text.startsWith('Listen konnten nicht gespeichert werden: ')) return 'Lists could not be saved: ' + text.slice('Listen konnten nicht gespeichert werden: '.length);
  return text;
}
const log = (text) => { lastLog = text; $('log').textContent = message(text); };
const supplementStatus = (text) => { lastSupplement = text; $('supplement-status').textContent = message(text); };

// ==================================================
// VEREINE UND LÄUFER*INNEN
// ==================================================

try {
  $('clubs').value = localStorage.getItem('rr-clubs-custom') || '';

  $('names').value = localStorage.getItem('rr-names-custom') || '';
} catch {}

$('save').onclick = () => {
  try {
    localStorage.setItem('rr-clubs-custom', $('clubs').value);

    localStorage.setItem('rr-names-custom', $('names').value);

    log('Listen lokal im Browser gespeichert.');
  } catch (e) {
    log('Listen konnten nicht gespeichert werden: ' + e.message);
  }
};

// ==================================================
// ERGEBNISSPEICHER UND TABELLENSTRUKTUR
// ==================================================

let rows = [];

let importVersion = 0;

let copyTimer;

const fields = [
  'name',
  'distance',
  'time',
  'ak',
  'akrank',
  'gender',
  'overall',
];

const heads = ['who', 'what', 'time', 'age', 'age_place', 'mf', 'overall'];

// ==================================================
// IDENTIFIKATION DER LÄUFER*INNEN
// ==================================================

function match(name, club) {
  let n = norm(club);

  if (
    $('clubs')
      .value.split('\n')
      .some((x) => norm(x) && n === norm(x))
  ) {
    return 'Verein';
  }

  if (
    $('names')
      .value.split('\n')
      .some((x) => norm(x) && norm(x) === norm(name))
  ) {
    return 'Name – prüfen';
  }

  return '';
}

// ==================================================
// FORMATIERUNG VON ZEITEN UND NAMEN
// ==================================================

function time(s) {
  let p = s.replace(',', '.').split(':').map(Number);

  if (p.length === 2) {
    p.unshift(0);
  }

  if (p.length !== 3 || p.some((x) => !Number.isFinite(x))) {
    return s;
  }

  let t = Math.round(p[0] * 3600 + p[1] * 60 + p[2]);

  return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
}

function nameFix(s) {
  // Some reports insert a space inside hyphenated surnames.
  let p = s.replace(/(\p{L})-\s+(?=\p{Lu})/gu, '$1-').split(/,+/);

  return p.length === 2 ? p[1].trim() + ' ' + p[0].trim() : s.trim();
}

// ==================================================
// VERANSTALTUNGSTITEL FORMATIEREN
// ==================================================

function formatEventTitle(rawTitle) {
  let title = String(rawTitle || '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!title) return '';

  // Datum erkennen: TT.MM.JJJJ

  const dateMatch = title.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/);

  let date = '';

  if (dateMatch) {
    date = [
      dateMatch[1].padStart(2, '0'),
      dateMatch[2].padStart(2, '0'),
      dateMatch[3],
    ].join('.');

    // Datum aus dem ursprünglichen Titel entfernen.

    title = title.replace(dateMatch[0], '');
  }

  // Überflüssige Trennzeichen am Anfang und Ende
  // entfernen. Einzelne Punkte innerhalb des Namens
  // bleiben erhalten, z. B. "35. Weihnachtsmarktlauf".

  title = title
    .replace(/^[\s.,;|–—-]+/, '')
    .replace(/[\s.,;|–—-]+$/, '')
    .trim();

  // Veranstaltungsname und Veranstaltungsort trennen.
  // Typische PDF-Trennzeichen:
  // "..", "...", "|", ";"

  const parts = title
    .split(/\.{2,}|[|;]/)
    .map((x) => x.trim())
    .filter(Boolean);

  // Ersten Teil als Veranstaltungsnamen übernehmen.

  let eventName = parts[0] || '';

  // Weitere Angaben nur übernehmen, wenn sie nicht
  // bereits vollständig im Veranstaltungsnamen stehen.

  for (const part of parts.slice(1)) {
    const normalizedPart = norm(part);

    const normalizedName = norm(eventName);

    if (!normalizedPart) continue;

    const alreadyIncluded = (' ' + normalizedName + ' ').includes(
      ' ' + normalizedPart + ' '
    );

    if (!alreadyIncluded) {
      eventName += ', ' + part;
    }
  }

  // Datum an den Anfang setzen.

  if (date && eventName) {
    return date + ' – ' + eventName;
  }

  return eventName || date;
}

// ==================================================
// DISTANZEN UND HÖHENMETER ERGÄNZEN
// ==================================================

function distanceKey(s) {
  return String(s).trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');
}

function supplementRows() {
  const standard = $('distance').value.trim();

  const hm = $('elevation').value.trim();

  const validHM = hm !== '' && Number.isInteger(Number(hm)) && Number(hm) >= 0;

  let changed = 0;

  for (const r of rows) {
    const before = r.distance || '';

    let d = before.trim();

    // Fehlende Distanz ergänzen.

    if (!d || d === '–') {
      d = standard;
    }

    // Höhenmeter nur bei passender Distanz ergänzen.
    // Bereits vorhandene Höhenmeter bleiben erhalten.

    if (
      d &&
      standard &&
      validHM &&
      !/\b(?:HM|Höhenmeter)\b/i.test(d) &&
      distanceKey(d) === distanceKey(standard)
    ) {
      d += ', ' + hm + ' HM';
    }

    // Angaben in der tatsächlichen Tabelle speichern.

    if (d !== before) {
      r.distance = d;

      changed++;
    }
  }

  return changed;
}

$('supplement').onclick = () => {
  const n = supplementRows();

  render();

  supplementStatus(n
    ? `${n} Ergebniszeile(n) ergänzt.`
    : 'Keine fehlenden passenden Angaben ergänzt. ' +
      'Bitte Standarddistanz und Höhenmeter prüfen.');
};

// ==================================================
// ERKENNUNG VON ERGEBNISZEILEN
// ==================================================

// Shared by automatic imports and the editable column preview.
// Match whole headings, collapsing multiword labels at their first anchor.
const intlFields = {
 place:'place pos position overall overallrank overallplace overallpos overallposition generalrank classement clt clas scratch ranggeneral classementgeneral plgen posgen posizione posass classifica classificagenerale assoluta',
 bib:'bib bibnumber bibno number racebib dossard doss dos ndossard ndoss pettorale pett pet npettorale',
 name:'athlete runner fullname competitor nom nomcomplet coureur concorrente atleta nominativo',
 last:'surname lastname familyname cognome',
 first:'firstname givenname prenom nome',
 club:'club team runningclub equipe association licenceclub societa squadra gruppo',
 year:'year birthyear yearofbirth yob annee anneenaissance anneedenaissance neen anno annodinascita nascita',
 nationality:'country nationality pays nationalite nazione nazionalita',
 gender:'sex gender mf hf sexe genre sesso',
 sexRank:'genderrank genderplace sexrank sexplace genderpos genderposition mfplace mfrank rangsexe plsexe cltsexe cltgen ranghf plhf possex possesso classificasesso',
 age:'agegroup category agecategory division class categorie cat categoria fascia',
 ageRank:'categoryrank categoryplace agegrouprank agegroupplace agplace agrank divisionrank catrank catplace catpos rankcat rangcat rangcategorie placecat plcat cltcat classementcategorie poscat classificacategoria posizionecategoria',
 net:'net nett nettime netttime tempsreels tpsreels chiptime chip realtime tempsnet tempsreel tempspuce tpsreel tpsnet temponetto temporeale',
 gross:'gross brut gun grosstime guntime officialtime tempsbrut tempsofficiel tpsbrut tempolordo tempoufficiale',
 time:'time finishtime elapsed elapsedtime result finish temps tps tempsfinal chrono duree tempo tempofinale tempoimpiegato arrivo',
 distance:'distance parcours distanza percorso',
 splits:'split splits intermediate intermediaire intermedio passaggio',
 diff:'gap difference ecart distacco'
};
const internationalKey=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const intlIndex=new Map(Object.entries(intlFields).flatMap(([k,v])=>v.split(' ').map(s=>[s,k])));
function internationalHeader(words){
 const word=t=>t.text??t.v;
 const line=words.map(word).join(' ');
 if(!/\b(?:time|net|gross|finish|elapsed|chip|temps|tps|chrono|tempo|arrivo|duree|real|reel|netto|zeit|brutto|nettozeit)\b|(?:time|tempo|temps|zeit)\b/i.test(line) ||
 !/\b(?:name|nom|cognome|nome|nominativo|atleta|participant|runner|athlete|surname|competitor|concorrente|coureur|lastname)\b/i.test(line) ||
 !/\b(?:bib|place|rank|position|overall|runner|athlete|surname|nom|dossard|temps|tps|chrono|cognome|nome|pettorale|atleta|tempo|classifica|nominativo|time|finishtime|netttime|nettime|chiptime|guntime|category|categorie|sexe|sesso|sex|gender|agegroup|competitor|coureur|arrivo|concorrente|firstname|lastname)\b/i.test(internationalKeyWords(line)))return words;
 const out=[];
 for(let i=0;i<words.length;){
  let n=1,field;
  for(let size=Math.min(3,words.length-i);size>=1;size--){
   const key=internationalKey(words.slice(i,i+size).map(word).join(''));
   if(size>1&&words.slice(i,i+size).some(t=>!internationalKey(word(t))))continue;
   if(size>1&&words[i+size-1].x-words[i].x>85*(size-1))continue;
   // Do not join adjacent independent columns such as "Gender Rank".
   if(size>1&&words[i+1].x-words[i].x>Math.max(46,word(words[i]).length*9+10))continue;
   if(intlIndex.has(key)){field=intlIndex.get(key);n=size;break}
  }
  out.push({...words[i],field});i+=n;
 }
 const separate=out.some(w=>w.field==='first')&&out.some(w=>w.field==='last'||w.field==='name');
 if(separate)for(const w of out)if(w.field==='name')w.field='last';
 if(!separate)for(const w of out)if(w.field==='first')w.field='name';
 if(!out.some(w=>w.field==='place'||/^(platz|rank|rang|gespl|pl)\.?$/i.test(word(w)))&&['ageRank','sexRank'].includes(out[0]?.field)){
  out[0].scope=out[0].field==='ageRank'?'age':'gender';out[0].field='place';
 }
 return out;
}
function internationalKeyWords(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function raceSex(value,age){
 const s=internationalKey(value||'');
 if(/^(f|w|female|women|woman|femme|femmes|feminin|femminile|donna|donne)$/.test(s))return 'W';
 if(/^(m|h|male|men|man|homme|hommes|masculin|maschile|uomo|uomini)$/.test(s))return 'M';
 const code=(age||'').trim().toUpperCase();
 const tail=code.match(/^(?:[MVE]\d+|SE|ES|JU|CA|MI|BE|MA|VE|U\d+)\s*([FHM])$/);
 if(tail)return tail[1]==='F'?'W':'M';
 if(/^(?:F(?:$|\d|EM|HK)|SF\d*\b|W|FRAUEN|WOMEN|DONNE)/.test(code))return 'W';
 if(/^(?:M|H(?:$|\d|OMMES)|SM\d*\b|UOMINI)/.test(code))return 'M';
 return '';
}

function parseLines(lines) {
  const all = [];
  let ranking = 'overall', group = '', race = '';
  // The leftmost rank can refer to a category instead of the entire race.
  const sexHeading = /^(?:M\/?W-?(?:Pl?\.?)?|-?MWP)\s/i;
  const ageHeading = /^AK-(?:P|Pl\.?)?\s/i;
  let groupedResults = false;
  let twoLine = false, pending = null;
  const paired = new Map();
  const clock = /^\d+:\d{2}(?::\d{2})?(?:[,.]\d+)?$/;


  let columns = null;

  let contest = '';

  let counts = {
    M: 0,
    W: 0,
  };

  let lastPlace = 0;

  let countsReliable = true;

  // ==================================================
  // TEXT ITEMS INTO WORDS
  //
  // PDF.js can combine several words or even parts
  // of different columns in one text item.
  //
  // Estimate the horizontal position of each word
  // using the position and width of the text item.
  // ==================================================

  function words(items) {
    const result = [];

    for (const item of items) {
      const text = item.str;

      for (const m of text.matchAll(/\S+/g)) {
        result.push({
          text: m[0],

          x: item.x + (item.width * m.index) / text.length,
        });
      }
    }

    return result.sort((a, b) => a.x - b.x);
  }

  // ==================================================
  // RECOGNISE COLUMN HEADINGS
  //
  // Different result lists may use different names
  // for the same information.
  // ==================================================

  function headerType(text) {
    const label = text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

    const aliases = {
      place: [
        'platz',
        'pl',
        'gesamtplatzi', 'gesamtplatzierung', 'mwp', 'gespl', 'gesp', 'ges',
        'gesamtplatz',
        'gesamtpl',
        'rang',
        'rank',
      ],

      bib: ['start', 'sta', 'star', 'startn', 'stn', 'stnr', 'snr', 'startnr', 'startnummer', 'bib'],

      name: [
        'name',
        'namevorname',
        'nachname',
        'athlet',
        'teilnehmer',
        'participant',
      ],

      laps: ['anzahlru', 'runden', 'anzahlrunden'], yearsOld: ['alter'],
      first: ['vorname', 'vornam'], points: ['pkt', 'punkte'], diff: ['dif', 'diff'],
      club: ['vereinort', 'verein', 'vereinteam', 'vereinwohnort', 'club', 'team'],

      year: ['ja', 'jah', 'jahr', 'jg', 'jahrg', 'jahrgang', 'geburtsjahr', 'year'],

      nationality: ['nat', 'nati', 'nation', 'nationalität'],

      age: ['alterskl', 'ak', 'akpl', 'plak', 'altersklasse', 'agegroup'],

      gender: ['mw', 'mwpl', 'geschlecht', 'gender'],

      net: ['netto', 'nettozeit', 'net', 'nettime'],

      gross: ['brutto', 'bruttozeit', 'gross', 'grosstime'],

      time: ['ziel', 'zeit', 'time', 'endzeit', 'ergebnis'],
    };

    return Object.keys(aliases).find((key) => aliases[key].includes(label));
  }

  // ==================================================
  // DETECT A TABLE HEADER
  //
  // A recognised header must contain at least:
  // - overall place;
  // - name;
  // - a time column.
  // ==================================================

  function readHeader(tokens) {
    if (tokens.some(t=>clock.test(t.text))) return null;
    tokens=internationalHeader(tokens);
    const cols = [];
    // Preserve the distinct overall columns before regional classifications.
    const labels = tokens.map(t => t.text).join(' ');
    // Overall and regional placings may share a header.
    const triple = /Ges\. Ges\. M\/W Ges\. AK/i.test(labels);
    if (triple) {
      let n = 0;
      for (const t of tokens) {
        if (/^RLP$/i.test(t.text)) { cols.push({type:'regional', x:t.x}); break; }
        const type = /^Ges\.$/i.test(t.text) ? ['place','sexRank','ageRank'][n++] :
          /^(M\/W|AK)$/i.test(t.text) && n ? null : headerType(t.text);
        if (type) cols.push({type,x:t.x});
      }
      return cols;
    }
    const split = /^AKPl\.? .*Name/i.test(labels) && !/Zeit/i.test(labels);


    for (const token of tokens) {
      let type = token.field==='last' ? 'name' : token.field || headerType(token.text);
      const label = token.text;
      if (token === tokens[0] && (sexHeading.test(labels) || ageHeading.test(labels) ||
          /^(Rng|GesamtPlatzier)\s/i.test(labels))) type = 'place';
      if (/^(Jhg\.|Jahrga)$/i.test(label)) type = 'year';
      if (/^AnzahlRunde$/i.test(label)) type = 'laps';
      if (/^(Land|Messpu|Geschle)$/i.test(label)) type = 'boundary';
      if (/^G\.-Pl\.$/i.test(label)) type = 'otherRank';
      if (/^(AKP|AkRng)$/i.test(label)) type = 'ageRank';
      if (/^Platz Name Verein Jhg\./i.test(labels)) {
        if (label === 'Klasse') type = 'age';
        if (label === 'M/F') type = 'sexRank';
        if (label === 'AK') type = 'ageRank';
        if (label === 'Nr') type = 'bib';
      }
      if (/^Platz Altersklasse Vorname und Verein/i.test(labels) && label === 'Vorname') type = 'name';
      if (/^Rng Snr Name,/i.test(labels) && label === 'Vorname') type = null;
      if (/^Pl\. St Nr Name .*Schwimmen .*Gesamt$/i.test(labels)) {
        if (label === 'St') type = 'bib';
        if (label === 'Schwimmen') type = 'splits';
        if (label === 'Gesamt') type = 'time';
        if (label === 'Pl.' && token !== tokens[0]) type = 'ageRank';
      }
      if (/^AK-?Pl\.?\s/i.test(labels) && !/\b(?:GesPl|Platz)\b/i.test(labels) && token === tokens[0]) type = 'place';
      if (/^Platz$/i.test(token.text) && cols.some(c=>c.type==='place') && /Platz AK AK/i.test(labels)) type='age';
      if (/^Runde$/i.test(token.text) || /^\d+(?:[,.]\d*)?$/.test(token.text) && /\bkm\b/i.test(labels)) type='splits';

      if (type === 'time' && /Zeit Zeit$/i.test(labels) && token !== tokens[tokens.length-1]) type = 'net';
      if (type === 'time' && /Zeit Zeit$/i.test(labels) && token === tokens[tokens.length-1]) type = 'gross';
      if (type === 'time' && /^Ziel$/i.test(token.text) && /Netto|Brutto/i.test(labels)) type = 'status';
      if (type && !cols.some((c) => c.type === type)) {
        cols.push({
          type,

          x: token.x,
        });
      }
    }

    const has = (type) => cols.some((c) => c.type === type);

    if (
      (!has('place') && !/^(?:Snr\. Name Nat\. Jg\. (?:m\/w Zeit|Verein AnzahlRunde Ziel)|Vorname Name Verein Jahrga Geschle Nettozeit)$/i.test(labels)) ||
      !has('name') ||
      !(split || has('net') || has('gross') || has('time'))
    ) {
      return null;
    }

    if(tokens[0]?.scope) cols.scope=tokens[0].scope;
    if (split) cols.push({type:'secondLine', x:10000});
    return cols.sort((a, b) => a.x - b.x);
  }

  // ==================================================
  // ASSIGN WORDS TO COLUMNS
  //
  // Some PDF values start slightly before the
  // corresponding heading, for example when numbers
  // are right-aligned. The tolerance accounts for this.
  // ==================================================

  function cells(tokens, cols) {
    const result = {};

    for (const col of cols) {
      result[col.type] = [];
    }

    for (const token of tokens) {
      let selected = cols[0];

      for (const col of cols) {
        if (token.x >= col.x - (col.type === 'bib' && cols.some(c=>c.type==='splits') ? 3 : col.type === 'age' && /^\d+\.$/.test(token.text) ? 23 : col.type === 'name' && cols.some(c=>c.type==='laps') ? 18 : col.type === 'age' ? 16 : 10)) {
          selected = col;
        }
      }

      result[selected.type].push(token.text);
    }

    for (const key of Object.keys(result)) {
      result[key] = result[key].join(' ').trim();
    }

    return result;
  }

  // ==================================================
  // PROCESS LINES
  // ==================================================

  for (const line of lines) {
    const tokens = words(line.items);

    let text = tokens.map((t) => t.text).join(' ');
    if(!tokens.some(t=>clock.test(t.text))){
      text=text.replace(/(\d(?:[.,]\d+)?)\s*(?:kilometres?|kilometers?|kilomètres?|chilometri|kms?\b|k\b)/gi,'$1 km')
        .replace(/(\d)\s*(?:mètres?|metres?|meters?|metri)\b/gi,'$1 m')
        .replace(/^(?:results|résultats|risultati)?\s*(\d+(?:[.,]\d+)?)\s*(?:miles?|miglia)\b/i,'$1-Meilen-');
    }

    if (!text) {
      continue;
    }

    // A heading can be repeated on every page.

    const header = readHeader(tokens);

    if (/^Ergebnisse$/i.test(text)) groupedResults = true;
    if (groupedResults && /^(?:Master [MW]\d+|Junior\w* U\d+|(?:männliche|weibliche) (?:Kinder|Jugend) U\d+|Männer|Frauen)$/i.test(text)) {
      ranking = 'age';
      group = text.replace(/^Master /i, '');
      continue;
    }
    if (groupedResults && /^(Männlich|Weiblich)$/i.test(text)) {
      ranking = 'gender';
      group = '';
      continue;
    }
    if (/^\d+(?:[,.]\d+)?-Meilen-(?:Trail|Walker)$/i.test(text)) {
      contest = text;
      continue;
    }
    if (!tokens.some(t=>clock.test(t.text))) {
      const phrase=internationalKeyWords(text).trim();
      const kind=phrase.match(/^(overall results|general classification|classement general|classement scratch|classifica generale|classifica assoluta|age group results|results by age group|classement par categorie|resultats par categorie|classifica per categoria|classifica di categoria|gender results|results by gender|classement par sexe|classifica per sesso)\b/i);
      if(kind&&!header){
        ranking=/age group|categorie|categoria/i.test(kind[1])?'age':/gender|sexe|sesso/i.test(kind[1])?'gender':'overall';
        if(!/\d/.test(text))continue;
      }
      if(/^(men|women|male|female|hommes|femmes|masculin|feminin|uomini|donne|maschile|femminile)$/i.test(phrase)&&ranking!=='age'){
        ranking='gender';continue;
      }
      if(ranking==='age'&&/^(?:[FMWHS]\d{1,2}(?:[-–]\d{2}|[FHM])?|(?:SE|ES|JU|CA|MI|BE|MA|VE)[FHM]|S[FM]\d*)$/i.test(phrase)){
        group=text;continue;
      }
    }
    const title = text.match(/^Ergebnisliste\s+(AK|M\/?W)\b\s*(.*)/i);
    if (/^Ergebnisliste .*Durchschnitt\s+\d+:/i.test(text)) {
      columns = null;
      ranking = 'average';
      continue;
    }
    if (ranking === 'average' && !title) continue;
    if (title) {
      ranking = title[1].toUpperCase() === 'AK' ? 'age' : 'gender';
      if (race !== title[2]) { group = ''; contest = ''; }
      race = title[2];
    } else if (/^(Zieleinlaufliste|Ergebnisliste)\b/i.test(text)) {
      ranking = 'overall';
    }
    if (header) {
      if (sexHeading.test(text) || /^Pl\. St Nr Name .*Schwimmen/i.test(text)) ranking = 'gender';
      if (/^GesamtPlatzier\s/i.test(text)) ranking = 'age';
      if (ageHeading.test(text)) ranking = 'age';
      if (!header.some(col => col.type === 'place')) ranking = 'unranked';
      if (/^MWP\b/i.test(text)) ranking = 'gender';
      if (/^AK-?Pl\.?\s/i.test(text) && !/\b(?:GesPl|Platz)\b/i.test(text)) ranking = 'age';
      twoLine = header.some(c=>c.type==='secondLine');
      if(header.scope) ranking=header.scope;
      columns = header;

      continue;
    }

    if (title || /^Ergebnisliste\b/i.test(text)) {
      if (title && race) contest = race;
      if (!title && /\d\s*(km|m)\b/i.test(text)) contest = text;
      continue;
    }
    if (columns && columns.some(col=>col.type==='laps') && /^[mwf]$/i.test(text)) {
      if (ranking === 'age') group = text;
      else ranking = columns.some(col=>col.type==='place') ? 'gender' : 'unranked';
      continue;
    }
    if (ranking === 'age' && /^(?:[MW]\s*U?\d+|Männer|Frauen|Senior\w*\s+[MW]\d+|Allg\. .+|Bambini .+|(?:männliche|weibliche) Jugend U\s*\d+|[mw]\. Jugend .+|[MW]J\s*U\d+)$/i.test(text)) {
      group = text.replace(/^Senior\w*\s+/i,'');
      continue;
    }
    if (/^\d+\s+Meter\b/i.test(text)) {
      contest = text.replace(/Meter/i,'m'); group = ''; continue;
    }
    // Try to identify a competition heading
    // containing a distance.

    if (
      !/^\d+\.\s/.test(text) &&
      !tokens.some(t => clock.test(t.text)) &&
      /(?:\d\s*km\b|\d{3,5}\s*m(?![\p{L}\p{N}_]))/iu.test(text) &&
      !/zeit/i.test(text)
    ) {
      const heading = text.replace(/^(?:Zieleinlaufliste|Ergebnisliste)\s+/i,'');
      if (contest !== heading) {
        counts = {
          M: 0,
          W: 0,
        };

        lastPlace = 0;

        countsReliable = true;
      }

      contest = heading;

      continue;
    }

    // No recognised table heading yet.

    if (!columns) {
      continue;
    }

    let c = cells(tokens, columns);
    if (twoLine) {
      if (/^\d+\.?$/.test(c.place) && c.name && c.bib) {
        pending = c;
        continue;
      }
      if (!pending || !clock.test(tokens[0].text)) continue;
      c = pending;
      pending = null;
      c.club = tokens.slice(1).map(t=>t.text).join(' ');
      c.time = tokens[0].text;
    }
    // A second placing can be printed between place and bib without a heading.
    if (c.place === undefined) {
      if (!tokens.some(t=>clock.test(t.text)) || !c.name || (c.bib !== undefined && !/^\d+$/.test(c.bib))) continue;
      ranking = 'unranked';
    }
    const extraAge = (c.place || '').match(/^(\d+)\.?\s+(\d+)\.\s*(.*)$/);
    if (extraAge && groupedResults && !c.place.split(' ')[0].endsWith('.')) {
      // Finish order and AK placing printed side by side.
      c.place = extraAge[1];
      c.age = extraAge[2] + '. ' + extraAge[3];
      ranking = 'overall';
    } else if (extraAge && groupedResults) {
      c.place = extraAge[1];
      if (extraAge[3] || group) {
        ranking = 'age';
        group = extraAge[3] || group;
        c.place = extraAge[2];
      }
    }
    if (ranking === 'gender' && c.age && /\s\d+\.$/.test(c.bib || '')) {
      c.age = c.bib.split(' ').pop() + ' ' + c.age;
    }
    if (c.age && c.year && /^\d{2}\s+[MW]/i.test(c.year) && /^\d+$/.test(c.age)) {
      c.age = c.age + '. ' + c.year.split(' ').slice(1).join(' ');
    }
    if (c.age && /^\D.*\s\d+$/.test(c.age) && columns.some(col=>col.type==='boundary')) {
      c.age = c.age.replace(/^(.+)\s+(\d+)$/, '$2. $1');
    }
    if (c.year === '' && c.name) c.name = c.name.replace(/\s+(?:19|20)\d{0,2}$/, '');
    if (c.first) c.first = c.first.replace(/(\D)(?:19|20)\d{2}$/, '$1');
    if (c.first) c.name = (c.first + ' ' + (c.name || '')).trim();
    if(c.ageRank && /^\d+\.?$/.test(c.ageRank)) c.age = c.ageRank + ' ' + (c.age || '');


    // ==================================================
    // OVERALL PLACE
    // ==================================================

    const place = (c.place === undefined ? '0' : c.place).match(/^\s*(\d+)\.?\s*$/);

    if (!place) {
      continue;
    }

    // ==================================================
    // TIME
    //
    // Find time-shaped values and associate them with
    // the nearest time heading.
    //
    // Preference:
    // 1. net time;
    // 2. generic time;
    // 3. gross time.
    // ==================================================

    const timeCols = columns.filter((col) =>
      ['net', 'time', 'gross'].includes(col.type)
    );

    const parsedTimes = {};

    const timeTokens = tokens.filter((token) =>
      /^\d+:\d+(?::\d+)?(?:[,.]\d+)?$/.test(token.text)
    );

    for (const token of twoLine ? [] : timeTokens) {
      const closest = timeCols.reduce((a, b) =>
        Math.abs(token.x - a.x) < Math.abs(token.x - b.x) ? a : b
      );

      if (columns.some(col=>['diff','splits'].includes(col.type)) &&
          Math.abs(token.x-closest.x)>18) continue;
      parsedTimes[closest.type] = token.text;
    }

    const raceTime =
      twoLine ? c.time : parsedTimes.net || parsedTimes.time || parsedTimes.gross || '';

    // ==================================================
    // CHECK CONTINUITY OF THE OVERALL PLACES
    //
    // If a row is missing, calculated M/F placings
    // may no longer be reliable.
    // ==================================================

    // Repeated event titles can start with an edition number.
    // Only timed rows should affect the sequence of places.
    if (!raceTime) continue;

    const rank = Number(place[1]);

    // A lower place can indicate a new competition.

    if (rank < lastPlace) {
      counts = {
        M: 0,
        W: 0,
      };

      lastPlace = 0;

      countsReliable = true;
    }

    if (rank !== lastPlace + 1) {
      countsReliable = false;
    }

    lastPlace = rank;

    if (!c.name || !/^\d+:\d+(?::\d+)?(?:[,.]\d+)?$/.test(raceTime)) {
      countsReliable = false;

      continue;
    }

    // ==================================================
    // AGE CLASS AND M/F PLACE
    //
    // The rank and the letter M/W can sometimes cross
    // the estimated boundary between two columns.
    // ==================================================

    const hasAgeColumn = columns.some((col) => col.type === 'age');

    const hasGenderColumn = columns.some((col) => col.type === 'gender');

    const combined =
      hasAgeColumn && hasGenderColumn
        ? text.match(
            /(\d+)\.\s*([^\d]*?(?:\d+)?)\s+(\d+)\.\s*([MW])\s+\d+:\d+/i
          )
        : null;

    if (combined) {
      if (c.club && c.club.endsWith(' ' + combined[1] + '.')) {
        c.club = c.club.slice(0, -combined[1].length-2);
      }
      c.age = combined[1] + '. ' + combined[2];

      c.gender = combined[3] + '. ' + combined[4];
    }

    // Normalise class-first results (e.g. "W40 11.") to rank first.
    c.age = (c.age || '').replace(/^([MW]\S*)\s+(\d+)\.?$/i, '$2. $1');

    const ageMatch = /^\d{2}[-–]\d{2}$/.test(c.age||'') ? null : (c.age || '').match(/^\s*(\d+)\.?\s*(.*?)\s*$/);

    if (/^\d+\.$/.test(c.gender || '') && /^[MW]\s/i.test(c.net || '')) {
      c.gender += ' ' + c.net[0];
    }
    const genderMatch = (c.gender || '').replace(/^([MWFH])\s*(\d+)\.?$/i,'$2 $1').replace(/f$/i, 'W').replace(/h$/i,'M').match(/^\s*(\d+)\.?\s*([MW])\s*$/i);

    const ak = (ranking === 'age' ? c.age || group : ageMatch ? ageMatch[2] : c.age || '')
      .replace(/^Senior(?:en|innen)\s+(?=[MW])/i, '');

    const sex = genderMatch
      ? genderMatch[2].toUpperCase()
      : raceSex(c.gender,ak);

    let gender = '';

    if (genderMatch) {
      // Use the placing published in the PDF.

      gender = genderMatch[1];

      counts[sex] = Number(gender);
    } else if (sex && countsReliable) {
      // Calculate the placing only while the result
      // list appears to be complete.

      counts[sex]++;

      gender = String(counts[sex]);
    } else if (!sex) {
      countsReliable = false;
    }

    // ==================================================
    // DISTANCE
    // ==================================================

    const km = contest.match(/(\d+(?:[,.]\d+)?)\s*km/i);

    const metres = contest.match(/(\d{3,5})\s*m(?![\p{L}\p{N}_])/iu);

    let distance = '';

    const miles = contest.match(/^(\d+(?:[,.]\d+)?)-Meilen-/i);
    if (/Schwimmen.*(?:Rad|Bike).*Laufen/i.test(contest)) {
      // Multi-sport events have separate distances for each leg.
      distance = '';
    } else if (miles) {
      distance = miles[1] + ' Meilen';
    } else if (km) {
      distance = km[1].replace('.', ',') + ' km';
    } else if (metres) {
      distance = String(Number(metres[1]) / 1000).replace('.', ',') + ' km';
    }

    // ==================================================
    // CREATE RESULT
    // ==================================================

    const r = {
      overall: place[1],

      name: nameFix(c.name),

      club: c.club || '',

      akrank: ageMatch ? ageMatch[1] : '',

      ak,

      gender,

      time: time(raceTime),

      distance: distance || (c.laps && /^\d+$/.test(c.laps) ? c.laps + ' Runden' : ''),
    };

    r.reason = match(r.name, r.club);

    if (c.sexRank && /^\d+\.?$/.test(c.sexRank)) r.gender = c.sexRank.replace(/\.$/,'');
    if(c.distance)r.distance=c.distance;
    if (ranking !== 'overall') {
      r.overall = '';
      r.gender = ranking === 'gender' ? place[1] : '';
      if (ranking === 'age') {
        r.akrank = place[1];
        if (genderMatch) r.gender = genderMatch[1];
        const explicit = (c.gender || '').match(/^(\d+)\.\s*[MW]\b/i);
        if (explicit) r.gender = explicit[1];
      }
      // Some files print each race twice, by sex and by age class.
      const key = JSON.stringify([race,contest,c.bib,raceTime]);
      const old = paired.get(key);
      if (ranking !== 'unranked' && old && old.ranking !== ranking && c.bib) {
        if (r.gender) old.row.gender = r.gender;
        if (r.akrank) { old.row.akrank = r.akrank; old.row.ak = r.ak; }
        paired.delete(key);
        continue;
      }
      if (ranking !== 'unranked') paired.set(key,{ranking,row:r});
    }
    all.push(r);
  }

  return all;
}

// ==================================================
// PDF-DATEIEN LESEN (PDF.js)
// ==================================================

async function pdfLines(data) {
  const pdfjs = await import(
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs'
  );

  pdfjs.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

  const doc = await pdfjs.getDocument({
    data,
  }).promise;

  const lines = [];

  try {
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber);

      const content = await page.getTextContent();

      const groups = [];

      // Group text items by their vertical position.

      for (const item of content.items) {
        if (!item.str?.trim()) {
          continue;
        }

        const y = item.transform[5];

        let group = groups.find((g) => Math.abs(g.y - y) < 2);

        if (!group) {
          group = {
            y,

            items: [],
          };

          groups.push(group);
        }

        group.items.push({
          str: item.str,

          x: item.transform[4],

          width: item.width,
        });
      }

      // Read the lines from top to bottom.

      groups.sort((a, b) => b.y - a.y);

      for (const group of groups) {
        group.items.sort((a, b) => a.x - b.x);

        const text = group.items
          .map((item) => item.str.trim())
          .filter(Boolean)
          .join(' ');

        lines.push({
          text,

          items: group.items,
        });
      }
    }

    return lines;
  } finally {
    await doc.destroy();
  }
}

// ==================================================
// PDF AUSWERTEN UND TITEL FORMATIEREN
// ==================================================

async function loadPDF(data,file) {
  let lines = await pdfLines(data);

  const report = prepare(lines,parseLines(lines),file);
  const all=report.active;

  // Erste nicht leere Zeile als Titel verwenden.

  const rawTitle = lines.find((x) => x.text.trim())?.text || '';

  // Veranstaltungstitel automatisch formatieren.

  const formattedTitle = formatEventTitle(rawTitle);

  return {
    report, title: formattedTitle,

    all,

    matched: all.filter((r) => r.reason),
  };
}

// ==================================================
// LOKALER PDF-IMPORT
// ==================================================

$('import').onclick = async () => {
  const currentImport = ++importVersion;

  $('import').disabled = true;

  try {
    let files = [...$('pdf').files];

    if (!files.length) {
      throw Error('Bitte mindestens eine PDF-Datei auswählen.');
    }

    if (!$('clubs').value.trim() && !$('names').value.trim()) {
      throw Error(
        'Bitte mindestens einen Vereinsnamen ' + 'oder einen Namen eingeben.'
      );
    }

    let out = [];
    const reports=[];

    let total = 0;

    let detectedTitle = '';

    for (let i = 0; i < files.length; i++) {
      let f = files[i];

      log(`Lese Datei ${i + 1} von ${files.length}:\n` + f.name);

      let a = await loadPDF(new Uint8Array(await f.arrayBuffer()), f.name);

      if (currentImport !== importVersion) {
        return;
      }

      if (!detectedTitle) {
        detectedTitle = a.title;
      }

      total += a.all.length;

      reports.push(a.report);
      out.push(...a.matched.map(r=>({...r,source:a.report})));
    }

    if (currentImport !== importVersion) {
      return;
    }

    // Automatisch erkannten Titel nur übernehmen,
    // wenn kein Titel manuell eingegeben wurde.

    if (!$('title').value.trim()) {
      $('title').value = detectedTitle;
    }

    rows = out;
    batch=reports;
    selected=Math.max(0,batch.findIndex(d=>!d.active.length||d.warning));
    draw(!batch[selected].active.length||batch[selected].warning);

    // Vorhandene Veranstaltungsdaten übernehmen.

    supplementRows();

    render();

    supplementStatus('');

    // Importprotokoll

    if (total) {
      log(
        `${total} erkannte Ergebniszeilen; ` +
          `${rows.length} Treffer.\n` +
          'PDF-Format und berechnete M-F-Plätze prüfen. ' +
          'Nicht erkannte Zeilen können fehlen.'
      );
    } else {
      log(
        'Keine Ergebniszeilen erkannt.\n' +
          'Das PDF-Format wird möglicherweise ' +
          'noch nicht unterstützt.'
      );
    }
  } catch (e) {
    if (currentImport === importVersion) {
      log('Import fehlgeschlagen: ' + e.message);
    }
  } finally {
    if (currentImport === importVersion) {
      $('import').disabled = false;
    }
  }
};

// ==================================================
// BEARBEITBARE ERGEBNISTABELLE
// ==================================================

function render() {
  $('edit').innerHTML =
    '<thead><tr>' +
    heads.map((h) => `<th>${esc(t(h))}</th>`).join('') +
    `<th>${esc(t('match'))}</th><th></th></tr></thead>` +
    '<tbody>' +
    rows
      .map(
        (r, i) =>
          '<tr>' +
          fields
            .map(
              (k) =>
                `<td>
          <input
            data-i="${i}"
            data-k="${k}"
            value="${esc(r[k])}"
            ${k === 'distance' ? `placeholder="${esc(t('distance_hint'))}"` : ''}>
        </td>`
            )
            .join('') +
          `<td>${esc(({Verein: t('club'), 'Name – prüfen': t('name_check'), Manuell: t('manual')})[r.reason] || r.reason)}</td>` +
          `<td>
        <button data-remove="${i}"
                title="${esc(t('remove'))}"
                aria-label="${esc(t('remove'))}">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>` +
          '</tr>'
      )
      .join('') +
    '</tbody>';

  output();
}

// Änderungen in der Tabelle übernehmen

$('edit').oninput = (e) => {
  let { i, k } = e.target.dataset;

  if (k) {
    rows[i][k] = e.target.value;

    output();
  }
};

// Ergebniszeile entfernen

$('edit').onclick = (e) => {
  const button = e.target.closest('button[data-remove]');

  if (button) {
    rows.splice(Number(button.dataset.remove), 1);

    render();
  }
};

// Ergebniszeile hinzufügen

$('add').onclick = () => {
  const r = {
    name: '',
    distance: $('distance').value.trim(),
    time: '',
    ak: '',
    akrank: '',
    gender: '',
    overall: '',
    reason: 'Manuell',
  };

  const hm = $('elevation').value.trim();

  if (
    r.distance &&
    hm !== '' &&
    Number.isInteger(Number(hm)) &&
    Number(hm) >= 0 &&
    !/\b(?:HM|Höhenmeter)\b/i.test(r.distance)
  ) {
    r.distance += ', ' + hm + ' HM';
  }

  rows.push(r);

  render();
};

// ==================================================
// ERGEBNISLINK
// ==================================================

// Ein einzelner Ergebnislink.
// Die Bezeichnung "Ergebnisse" wird automatisch ergänzt.

function readLinks() {
  const raw = $('links').value.trim();

  if (!raw) return [];

  try {
    const url = new URL(raw);

    if (!['http:', 'https:'].includes(url.protocol)) {
      return [];
    }

    return [
      {
        label: t('results'),
        url: url.href,
      },
    ];
  } catch {
    return [];
  }
}

// ==================================================
// LINKSYMBOL
// ==================================================

const linkIcon = '<i class="fa-solid fa-link"></i>';
const wpCSS = `.ergebnis-tag {
  display: inline-block;
  padding: 3px 10px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  background: #f5f5f5;
  color: #555;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

a.laufcups-link {
  font-family: "Montserrat", sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: black;
  text-decoration: none;
}

a.laufcups-link:hover,
a.laufcups-link:focus-visible {
  color: red;
}`;
const formatBar = document.createElement('div');
formatBar.id='rr-format';
formatBar.innerHTML=`
 <div class="rr-switch" role="group">
   <button type="button" id="rr-inline">Inline</button>
   <button type="button" id="rr-wp">TSG KL Homepage code</button>
 </div>
 <span id="rr-format-note"></span>
 <details id="rr-css" hidden>
   <summary>CSS</summary>
   <textarea readonly aria-label="CSS"></textarea>
   <button type="button" id="rr-copy-css"></button>
   <span role="status" id="rr-css-message"></span>
 </details>`;
$('preview').before(formatBar);
const cssField=formatBar.querySelector('textarea');
cssField.value=wpCSS;

let useWP=false;
function formatText(de,en){return window.RaceLang?.language==='en'?en:de}
function showFormat(){
 $('rr-inline').setAttribute('aria-pressed',String(!useWP));
 $('rr-wp').setAttribute('aria-pressed',String(useWP));
 formatBar.firstElementChild.setAttribute('aria-label',formatText('Ausgabeformat für Tags und Link','Tag and link format'));
 $('rr-format-note').textContent=useWP?formatText('Tags und Link mit CSS-Klassen','Tags and link with CSS classes'):formatText('Tags und Link mit eingebetteten Stilen','Tags and link with inline styles');
 $('rr-css').hidden=!useWP;
 $('rr-copy-css').textContent=formatText('CSS kopieren','Copy CSS');
 $('rr-css-message').textContent='';
}
$('rr-copy-css').onclick=async()=>{
 try{await navigator.clipboard.writeText(wpCSS);$('rr-css-message').textContent=formatText('CSS kopiert','CSS copied')}
 catch{cssField.focus();cssField.select();$('rr-css-message').textContent=formatText('Bitte markierten Text kopieren.','Copy the selected text.')}
};
$('rr-inline').onclick=()=>{useWP=false;showFormat();output()};
$('rr-wp').onclick=()=>{useWP=true;showFormat();output()};
window.addEventListener('race-language-change',showFormat);
showFormat();

function output() {
  // Tabellenkopf

  let html = [
    '<table class="race-results-table"',
    '       style="width:100%;border-collapse:collapse;font-size:14px">',

    '  <thead>',
    '    <tr style="background:#333;color:#fff">',

    ...['who', 'what', 'time', 'age'].map(
      (h) => `      <td style="padding:7px">${esc(t(h))}</td>`
    ),

    `      <td colspan="3" style="padding:7px">${esc(t('place_heading'))}</td>`,

    '    </tr>',
    '  </thead>',

    '',
    '  <tbody>',
  ];

  // Ergebniszeilen

  rows.forEach((r, i) => {
    const style =
      'background:' +
      (i % 2 ? '#fff' : '#ececec') +
      ($('podium').checked && [1, 2, 3].includes(Number(r.akrank))
        ? ';font-weight:bold'
        : '');

    html.push(`    <tr style="${style}">`);

    fields.forEach((k) => {
      html.push(`      <td style="padding:7px">${esc(r[k] || '–')}</td>`);
    });

    html.push('    </tr>');

    // Leerzeile zwischen den Ergebniszeilen

    if (i < rows.length - 1) {
      html.push('');
    }
  });

  // Tabelle abschließen

  html.push('  </tbody>', '</table>');

  // Wettkampf-Tags

  const tags = $('tags')
    .value.split(',')
    .map((x) => x.trim())
    .filter(Boolean);

  // Ergebnislink

  const links = readLinks();

  // Tags und Ergebnislink unter der Tabelle

  if (tags.length || links.length) {
    html.push('', '<p>');

    if (useWP) {
      for (const tag of tags) html.push(`<span class="ergebnis-tag">${esc(tag)}</span>`);
      for (const link of links) {
        if (tags.length) html.push('  &nbsp;');
        html.push(
          '  ' + linkIcon,
          '  <a class="laufcups-link"',
          `     href="${esc(link.url)}"`,
          `     target="_blank" rel="noopener">${esc(link.label)}</a>`
        );
      }
    } else {
      // Tags einfügen
  
      tags.forEach((tag) => {
        html.push(
          '  <span class="race-tag"',
  
          '        style="display:inline-block;background:#f5f5f5;border:1px solid #ccc;',
  
          '               border-radius:4px;padding:6px 10px;text-transform:uppercase;',
  
          '               font-size:12px;font-weight:bold;margin-right:8px">',
  
          `    ${esc(tag)}`,
  
          '  </span>'
        );
      });
  
      // Ergebnislink mit Linksymbol einfügen
  
      links.forEach((link, i) => {
        if (i > 0) {
          html.push('  ·');
        }
  
        html.push(
          '  <a class="race-link"',
  
          '     style="display:inline-block;font-weight:bold;color:inherit;margin-right:8px"',
  
          `     href="${esc(link.url)}"`,
  
          '     target="_blank" rel="noopener noreferrer">',
  
          `    ${linkIcon} ${esc(link.label)}`,
  
          '  </a>'
        );
      });
  
    }
    html.push('</p>');
  }

  // HTML-Zeilen zusammenfügen

  const formattedHTML = html.join('\n');

  // Vorschau mit Veranstaltungstitel

  $('preview').innerHTML =
    ($('title').value.trim() ? '<h4>' + esc($('title').value) + '</h4>' : '') +
    formattedHTML;

  // Formatierten HTML-Code zum Kopieren anzeigen

  $('code').value = formattedHTML;
}

// ==================================================
// VORSCHAU AUTOMATISCH AKTUALISIEREN
// ==================================================

for (const id of ['title', 'tags', 'links', 'podium']) {
  $(id).oninput = output;
}

// Hinweis bei Änderungen von Distanz und Höhenmetern

for (const id of ['distance', 'elevation']) {
  $(id).oninput = () => {
    supplementStatus('Zum Ergänzen der Tabelle bitte ' + '„Fehlende Angaben ergänzen“ wählen.');
  };
}

// ==================================================
// HTML-CODE KOPIEREN
// ==================================================

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('code').value);

    $('copy').innerHTML = '<i class="fa-solid fa-check"></i> ' + t('copied');

    clearTimeout(copyTimer);

    copyTimer = setTimeout(() => {
      $('copy').innerHTML = '<i class="fa-solid fa-copy"></i> ' + t('copy_button');
    }, 1500);
  } catch {
    $('code').focus();

    $('code').select();

    log('Bitte markierten HTML-Code manuell kopieren.');
  }
};

// ==================================================
// ERGEBNISSE ZURÜCKSETZEN
// ==================================================

$('reset').onclick = () => {
  // Laufenden Import ungültig machen

  importVersion++;
  batch=[]; selected=0; draw();

  $('import').disabled = false;

  // Importierte Ergebnisse löschen

  rows = [];

  // PDF-Dateiauswahl zurücksetzen

  $('pdf').value = '';

  // Veranstaltungsdaten zurücksetzen

  for (const id of ['title', 'distance', 'elevation', 'tags', 'links']) {
    $(id).value = '';
  }

  $('podium').checked = true;

  supplementStatus('');

  // Kopier-Button zurücksetzen

  clearTimeout(copyTimer);

  $('copy').innerHTML = '<i class="fa-solid fa-copy"></i> ' + t('copy_button');

  // Tabellen und HTML-Code aktualisieren

  render();

  // Aktivitätsprotokoll zurücksetzen

  log('Bereit.');
};

// ==================================================
// INITIALISIERUNG
// ==================================================

render();

// Refresh translated labels and generated HTML without losing edited rows.
window.addEventListener('race-language-change', () => {
  log(lastLog);
  supplementStatus(lastSupplement);
  clearTimeout(copyTimer);
  $('copy').innerHTML = '<i class="fa-solid fa-copy"></i> ' + t('copy_button');
  render();
});

// Translation is loaded before this module, so initialise the status here.
log(lastLog);

// Layout suggestions are kept separate from the established report parser.
// Horizontal coordinates are PDF points, measured from the left page edge.
const roles = {
 skip:['Ignorieren','Ignore'],name:['Name','Name'],first:['Vorname','First name'],last:['Nachname','Surname'],
 club:['Verein','Club'],bib:['Startnummer','Bib'],year:['Jahrgang','Birth year'],overall:['Gesamtplatz','Overall rank'],
 gender:['M/W-Platz','Sex rank'],sex:['Geschlecht','Sex'],ak:['AK','Age class'],akrank:['AK-Platz','Age rank'],
 rankAge:['Platz + AK','Rank + age class'],ageRank:['AK + Platz','Age class + rank'],
 time:['Zeit','Time'],net:['Netto','Net'],gross:['Brutto','Gross'],distance:['Strecke','Distance']
};
const labels={
 name:'athlete name namevorname teilnehmer athlet participant runner',first:'vorname firstname vornam',last:'nachname surname lastname',
 club:'squad verein vereinteam vereinort vereinwohnort club team organisation',bib:'start startnr startnummer bib snr stnr stn startn',
 year:'jahrg jg jahrgang year geburtsjahr jahr',overall:'pos gespl platz pl rang rank gesamt gesamtplatz gesp overall',
 gender:'mwpl mwplatz geschlechtsplatz',sex:'mw geschlecht sex gender',ak:'ak altersklasse agegroup klasse',
 akrank:'akplatz akpl plak akrng',time:'elapsed zeit endzeit ziel zeitnahme time finish ergebnis',net:'netto nettozeit net nettime',
 gross:'brutto bruttozeit gross guntime',distance:'strecke distanz distance'
};
const clockRE=/^\d{1,3}:[0-5]\d(?::[0-5]\d)?(?:[.,]\d+)?$/;
const keyOf=s=>s.toLowerCase().replace(/[^\p{L}\d]/gu,'');
const identify=s=>Object.keys(labels).find(k=>labels[k].split(' ').includes(keyOf(s)))||'skip';
function tokensOf(line){
 return line.items.flatMap(i=>Array.from(i.str.matchAll(/\S+/g),m=>({v:m[0],x:i.x+i.width*m.index/i.str.length}))).sort((a,b)=>a.x-b.x);
}
function cellsOf(words,cols){
 let cells=cols.map(()=>''),j=0;
 for(const {v,x} of words){
  if(x<cols[0].x)continue;
  while(j+1<cols.length&&cols[j+1].x<=x)j++;
  cells[j]+=(cells[j]?' ':'')+v;
 }
 return cells;
}
function infer(lineSet,header){
 const head=header<0?[]:internationalHeader(lineSet[header].words);
 const timed=lineSet.filter(x=>x.timed);
 const sample=timed.slice(0,120);
 let starts=head.map(t=>({x:t.x,role:({place:'overall',last:'last',gender:'sex',sexRank:'gender',age:'ak',ageRank:'akrank',nationality:'skip',diff:'skip',splits:'skip'})[t.field]||t.field||identify(t.v)}));
 // Recurrent left edges and aligned time fields are useful even with no header.
 if(starts.length<2){
  let bins=[];
  for(const row of sample)for(const w of row.words){
   let b=bins.find(t=>Math.abs(t.x-w.x)<5);
   if(!b)bins.push(b={x:w.x,n:0});
   b.n++;
  }
  starts=[];
  for(const b of bins.sort((a,b)=>b.n-a.n)){
   if(b.n>=sample.length*.45&&!starts.some(c=>Math.abs(c.x-b.x)<19))
    starts.push({x:b.x,role:'skip'});
  }
  starts.sort((a,b)=>a.x-b.x);
 }
 if(!starts.length)starts=[{x:0,role:'name'},{x:300,role:'time'}];
 let cols=starts.slice(0,40).map((c,i)=>({x:i?Math.max(1,Math.round(c.x-Math.min(9,(c.x-starts[i-1].x)*.36))):0,role:c.role}));
 cols=cols.filter((c,i)=>!i||c.x>cols[i-1].x);
 const grid=sample.map(r=>cellsOf(r.words,cols));
 for(const [j,col] of cols.entries()){
  const vs=grid.map(r=>r[j]).filter(Boolean);
  if(!vs.length)continue;
  const most=re=>vs.filter(v=>re.test(v)).length/vs.length>=.72;
  if(col.role==='ak'&&most(/^\d+\.?$/))col.role='akrank';
  else if(col.role==='akrank'&&most(/^[MW]/i))col.role='ak';
  else if(most(clockRE)&&!['net','gross'].includes(col.role))col.role='time';
  else if(most(/^\d+\.?\s*[mw]\S*/i))col.role='rankAge';
  else if(most(/^[mw]\S*\s+\d+\.$/i))col.role='ageRank';
  else if(most(/^[mw]$/i)&&col.role==='skip')col.role='sex';
  else if(most(/^[mw](?:\d{2}|[jk]u?\d+|hk)$/i)&&col.role==='skip')col.role='ak';
  else if(most(/^(19|20)\d\d$/)&&col.role==='skip')col.role='year';
  else if(most(/^\d+\.?$/)&&col.role==='skip'&&j===0&&vs.every((v,i)=>!i||parseInt(v)>=parseInt(vs[i-1])))col.role='overall';
  else if(most(/^\p{L}.*[, ]\s*\p{L}/u)&&col.role==='skip'&&!cols.some(c=>['name','last','first'].includes(c.role)))col.role='name';
 }
 return cols;
}
function analyse(lines,base,file){
 const data=lines.map((l,i)=>{const words=tokensOf(l);return {i,words,timed:words.some(w=>clockRE.test(w.v)),text:l.text}});
 let header=-1,best=1;
 for(const r of data){
  if(r.timed)continue;
  let hints=internationalHeader(r.words).map(w=>w.field||identify(w.v)).filter(k=>k!=='skip');
  const score=new Set(hints).size+(hints.includes('name')?2:0)+(hints.some(k=>['net','time','gross'].includes(k))?2:0);
  if(score>best&&r.words.length>=2){best=score;header=r.i}
 }
 const timed=data.filter(r=>r.timed);
 if(header<0&&timed.length){
  // Fallback for headings in other languages, aligned with data columns.
  const row=timed[0];
  const candidate=data.slice(Math.max(0,row.i-5),row.i).reverse().find(r=>
   r.words.length>=2&&r.words.filter(w=>row.words.some(v=>Math.abs(v.x-w.x)<14)).length>=2);
  if(candidate)header=candidate.i;
 }
 const cols=infer(data,header);
 const shape=header<0?[]:data[header].words.map(w=>[keyOf(w.v),Math.round(w.x/4)]);
 // Store a structural identifier only. Never persist raw PDF content.
 let hash=2166136261;
 for(const ch of JSON.stringify(shape))hash=Math.imul(hash^ch.charCodeAt(0),16777619);
 const id=header<0?'':('v1-'+(hash>>>0).toString(16));
 return {data,timed,header,cols,id,file,base,active:base,mode:'base',offset:0};
}
function mapped(doc,cols){
 const seen=new Set(),dupes=[];
 for(const c of cols)if(c.role!=='skip'){
  if(seen.has(c.role))dupes.push(c.role);
  seen.add(c.role);
 }
 if(dupes.length||!['name','first','last'].some(k=>seen.has(k))||!['net','gross','time'].some(k=>seen.has(k)))return null;
 let result=[];
 // Preserve distances and derived M/W placings only for unique, unchanged rows.
 const previous=new Map();
 for(const r of doc.base||[]){
  const k=JSON.stringify([r.name,r.time,r.overall]);
  previous.set(k,previous.has(k)?null:r);
 }
 for(const line of doc.timed){
  let v={},cells=cellsOf(line.words,cols);
  cols.forEach((c,j)=>v[c.role]=cells[j]);
  const name=v.name?(v.first?[v.first,v.name].join(' '):nameFix(v.name)):[v.first,v.last].filter(Boolean).join(' ');
  const raw=[v.net,v.time,v.gross].find(t=>t&&clockRE.test(t));
  if(!clockRE.test(raw)||!/[\p{L}]/u.test(name)||/^(?:DNF|DNS|DSQ|DQ)\b/i.test(line.text))continue;
  const [category,place]=splitClass(v.rankAge||v.ageRank||v.ak);
  const rev=v.ageRank?.match(/^(.+?)\s+(\d+)\.?$/);
  let r={name:v.name&&!v.first?orderedName(name):name,club:v.club||'',overall:ordinal(v.overall),gender:sexPlace(v.gender),ak:rev?.[1]||category,
    akrank:ordinal(v.akrank)||place||rev?.[2]||'',distance:v.distance||'',time:time(raw)};
  const old=previous.get(JSON.stringify([name,r.time,r.overall]));
  if(old&&!seen.has('distance'))r.distance=old.distance;
  if(old&&r.overall&&r.ak===old.ak&&!seen.has('gender'))r.gender=old.gender;
  r.reason=match(name,r.club);result.push(r);
 }
 return result;
}
const storageKey='rr-confirmed-layouts-v1';
function cleanRules(list){
 if(!Array.isArray(list)||list.length>500)throw Error();
 return list.map(r=>{
  if(!/^v1-[a-f0-9]{1,8}$/.test(r.id)||!Array.isArray(r.cols)||r.cols.length<2||r.cols.length>40)throw Error();
  const cols=r.cols.map(({x,role},j)=>{
   if(!Number.isInteger(x)||x<0||x>5000||(j&&x<=r.cols[j-1].x)||!Object.hasOwn(roles,role))throw Error();
   return {x,role};
  });
  if(!mapped({timed:[]},cols))throw Error();
  return {id:r.id,cols};
 });
}
let library=[],batch=[],selected=0;
try{library=cleanRules(JSON.parse(localStorage.getItem(storageKey)||'[]'))}catch{}
// International result tables: distinguish rank values from category codes.
function ordinal(value) {
 const m=String(value||'').trim().match(/^\(?(\d+)(?:st|nd|rd|th|er|re|e|ème|º|°|\.)?\)?$/i);
 return m && +m[1]>0 ? m[1] : '';
}
function splitClass(value) {
 const s=(value||'').trim();
 const before=s.match(/^(\d+)(?:\.\s*|\s+|(?:st|nd|rd|th)\s+)([\p{L}].*)$/iu);
 const after=s.match(/^(.+?)\s*\((\d+)\.?\)$/);
 if(before)return [before[2],ordinal(before[1])];
 if(after)return [after[1],ordinal(after[2])];
 return [s,''];
}
function sexPlace(value){
 const s=(value||'').trim();
 return ordinal(s)||ordinal(s.match(/^(?:[FWHM]\s*\(?(\d+)\.?\)?|(\d+)\.?\s*[FWHM])$/i)?.slice(1).find(Boolean));
}
function orderedName(raw){
 const s=raw.replace(/\s*\(\d+\)\s*$/,'').trim();
 if(s.includes(','))return nameFix(s);
 const parts=s.split(/\s+/);
 const start=parts.findIndex(w=>/\p{Ll}/u.test(w));
 // Keep accents, original spelling, and fully capitalised ambiguous names.
 if(start>0 && parts.slice(0,start).every(w=>/\p{Lu}.*\p{Lu}/u.test(w))
    && /^\p{Lu}/u.test(parts[start]) && parts.slice(start).every(w=>/\p{Ll}/u.test(w)))
  return [...parts.slice(start),...parts.slice(0,start)].join(' ');
 return s;
}
function raceDistance(s){
 if(/\d\s*(?:&|and|\/)\s*\d/i.test(s))return '';
 const m=s.match(/\b(\d+(?:[.,]\d+)?)\s*(km|k|m|miles?)\b/i);
 if(!m)return '';
 const n=Number(m[1].replace(',','.'));
 return String(/^m$/i.test(m[2])?n/1000:n).replace('.',',')+(/mile/i.test(m[2])?' Meilen':' km');
}
function teamPanels(d,h){
 // Read each printed column top to bottom before moving to the next.
 const right=h.words[3].x,cut=right-8;
 let team='',distance='',out=[];
 const headers=d.data.filter(r=>r.text===h.text).map(r=>r.i);
 headers.forEach((start,i)=>{
  const page=d.data.slice(start+1,headers[i+1]);
  for(const side of [false,true])for(const row of page){
   const words=row.words.filter(w=>(w.x>=cut)===side);
   if(!words.length)continue;
   const text=words.map(w=>w.v).join(' ');
   if(/^\d+(?:[.,]\d+)?\s*km$/i.test(text)){distance=raceDistance(text);team='';continue}
   if(!clockRE.test(words.at(-1).v))continue;
   const label=words.slice(1,-1).map(w=>w.v).join(' ');
   if(/^\d+\.$/.test(words[0].v)){team=label;continue}
   if(!/^\d+$/.test(words[0].v)||!label)continue;
   const name=orderedName(label);
   out.push({name,club:'',team,distance,time:time(words.at(-1).v),gender:'',ak:'',akrank:'',overall:'',reason:match(name,'')});
  }
 });
 d.team=true;
 return out;
}
function readInternational(d){
 const headers=d.data.slice(0,40).filter(r=>!r.timed);
 const team=headers.find(r=>/^Dos\. Nom Temps Dos\. Nom Temps$/i.test(r.text));
 if(team&&headers.some(r=>/classement par équipe/i.test(r.text)))return teamPanels(d,team);
 const patterns=[
  ['positions',/^(?:Pos|Pl\.) (?:Cat|MF|AG) (?:MF|AG|Cat) Bib Name Cat Club /i],
  ['ordinal',/^Pos Bib Name M\/F AG AG Pos Club /i],
  ['compact',/^Rang # Prénom NOM M\|F Cat\./i],
  ['french',/^Class(?:e|em|ement) Dos\w* Nom Prénom /i],
  ['paired',/^Rang Dos\.? Nom M\/F Cat\. Club Temps/i],
  ['pace',/^Ran\w* Bib Name Sex Club Age .*Time Per/i],
  ['awards',/^Rank Bib Name Last Name CAT Entered Sex /i],
  ['embedded',/^Rank Name \(Bib\) Gun Time Pace /i],
  ['event',/^Overall Pos Overall Time Bib Name Surname Gender Category /i],
  ['stacked',/^Bib First Name Last Name Gender Group Time Place Place Place/i],
  ['clt',/^Clt Nom - Prénom Nat .*Clt Cat Clt Sx /i],
  ['implicit',/^Dossard Nom Pr[eé]nom Sexe \/sx Cat \/cat/i]
 ];
 let h,kind;
 for(const [key,re] of patterns){h=headers.find(r=>re.test(r.text));if(h){kind=key;break}}
 if(!h)return null;
 const titles=h.words.map(w=>w.v.toLowerCase());
 const data=d.timed.filter(r=>/^\d+\.?\s/.test(r.text));
 if(!data.length)return null;
 const sample=data.slice(0,80);
 // Check the distributions before trusting duplicated labels.
 const numeric=j=>sample.filter(r=>ordinal(r.words[j]?.v)).length>sample.length*.7;
 if(kind==='positions'&&(!numeric(1)||!numeric(2)||!numeric(3)))return null;
 const fields={};h.words.forEach(w=>{fields[keyOf(w.v)]=w.x});
 const catX=fields.cat, clubX=fields.club;
 const repeated=kind==='positions';
 const rankAG=titles[1]==='mf'?2:1,rankMF=3-rankAG;
 // Use recurring data anchors to refine the printed heading positions.
 function anchor(x,accept,radius=14){
  const values=sample.flatMap(r=>r.words.filter(w=>Math.abs(w.x-x)<=radius&&accept(w.v)).map(w=>Math.round(w.x)));
  if(values.length<sample.length*.35)return x;
  return values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
 }
 const categoryStart=repeated?anchor(catX,v=>/^[MFWSV]/i.test(v))-6:0;
 const clubStart=clubX===undefined?Infinity:anchor(clubX,v=>/^\p{L}/u.test(v),12)-6;
 const output=[];
 let distance='',group='',lastSection='';
 const groups=kind==='awards'&&headers.some(r=>/age group awards/i.test(r.text));
 
 const lastClock=/\b(?:gun|brut|gross|official)\b.*\b(?:chip|nett?)\b/i.test(h.text);
 for(const line of d.data){
  const s=line.text;
  if(!line.timed){
   if(groups&&/^(?:U-?\d+[MF]|[FM]\d+(?:-\d+|\+)?)$/i.test(s)){group=s;continue}
   const dist=raceDistance(s.split(/Page\s+\d+/i)[0]);
   if(dist&&!/\d\s*k(?:m)?\s*(?:&|and|\/)\s*\d/i.test(s)&&(!distance||s.length<25||/^Le \d/.test(s))){
    if(!lastSection||/^\d+(?:[.,]\d+)?\s*km?$/i.test(s))distance=dist;
    if(/^\d+(?:[.,]\d+)?\s*km?$/i.test(s))lastSection=s;
   }
   continue;
  }
  if(!/^\d+\.?\s/.test(s))continue;
  const w=line.words,v=w.map(t=>t.v);
  const clocks=w.filter(t=>clockRE.test(t.v));
  if(!clocks.length)continue;
  const at=(a,b)=>w.filter(t=>t.x>=a&&t.x<b).map(t=>t.v).join(' ');
  const firstTime=v.findIndex(t=>clockRE.test(t));
  let raw=clocks[lastClock?clocks.length-1:0].v;
  let overall=ordinal(v[0]),name='',club='',ak='',akrank='',gender='';
  if(repeated){
   // Pos Cat MF Bib ... Cat and Pl MF AG Bib ... Cat
   akrank=ordinal(v[rankAG]);gender=ordinal(v[rankMF]);
   const cut=w.findIndex((t,j)=>j>=4&&t.x>=categoryStart);
   if(cut<0)continue;
   name=v.slice(4,cut).join(' ');
   const body=w.slice(cut,firstTime);
   ak=body[0]?.v||'';
   club=body.slice(1).map(t=>t.v).join(' ');
  }else if(kind==='ordinal'){
   const a=v.findIndex(t=>/^\d+(st|nd|rd|th)$/i.test(t)),b=v.findIndex((t,j)=>j>a&&/^\d+(st|nd|rd|th)$/i.test(t));
   if(a<0||b<0)continue;
   name=v.slice(2,a).join(' ');gender=ordinal(v[a]);ak=v.slice(a+1,b).join(' ');akrank=ordinal(v[b]);club=v.slice(b+1,firstTime).join(' ');
  }else if(kind==='compact'){
   const j=v.findIndex(t=>/^\d+\.[MF]$/i.test(t));
   if(j<0)continue;
   name=v.slice(2,j).join(' ');gender=sexPlace(v[j]);[ak,akrank]=splitClass(v.slice(j+1,firstTime).join(' '));
  }else if(kind==='paired'){
   const j=v.findIndex((t,i)=>/^[MF]$/i.test(t)&&/^\(/.test(v[i+1]));
   if(j<0)continue;
   name=v.slice(2,j).join(' ');gender=ordinal(v[j+1]);
   const k=v.findIndex((t,i)=>i>=j+2&&/^\(\d+\.?\)$/.test(t));
   if(k>0){ak=v.slice(j+2,k).join(' ');akrank=ordinal(v[k]);club=v.slice(k+1,firstTime).join(' ')}
  }else if(kind==='french'){
   const j=v.findIndex((t,i)=>i>2&&/^[mf]$/i.test(t));
   if(j<0)continue;
   name=v.slice(2,/^\d{2,4}$/.test(v[j-1])?j-1:j).join(' ');
   const body=w.slice(j+1,firstTime);
   ak=body.filter(t=>t.x<clubStart).map(t=>t.v).join(' ');
   club=body.filter(t=>t.x>=clubStart).map(t=>t.v).join(' ');
  }else if(kind==='pace'){
   name=at(fields.name-8,fields.sex-7);
   club=at(fields.club-6,fields.age-8);
   ak=at(fields.age-8,fields.agegroup1ran-7);
   akrank=ordinal(at(fields.agegroup1ran-7,fields.per-43));
  }else if(kind==='awards'){
   name=v.slice(2,v.findIndex((t,i)=>i>2&&/^\d+$/.test(t))).join(' ');
   if(!name||name.includes(':'))name=at(fields.name-7,fields.cat-7);
   ak=group;akrank=overall;overall='';
   const entry=at(fields.club-8,fields.finish-8);
   if(!/^(?:#?n\/?a|[\d.\/-]+)$/i.test(entry))club=entry;
  }else if(kind==='embedded'){
   name=v.slice(1,firstTime).join(' ');akrank=ordinal(v[firstTime+2]);
   ak=v.slice(firstTime+3,-1).join(' ');
  }else if(kind==='event'){
   const j=v.findIndex(t=>/^(male|female)$/i.test(t));
   if(j<0)continue;
   name=v.slice(3,j).join(' ');
   const event=v.indexOf('Race',j+1);
   const end=w.findIndex((t,i)=>i>j&&t.x>=fields.gender-5&&ordinal(t.v));
   ak=event===j+1?'':v[j+1];club=v.slice(event>=0?event+2:j+2,end).join(' ');
   gender=ordinal(at(fields.gender-5,fields.category-6));akrank=ordinal(at(fields.category-6,fields.avg-6));raw=clocks.at(-1).v;
  }else if(kind==='stacked'){
   name=v.slice(1,firstTime-2).join(' ');ak=v[firstTime-1];
   overall=ordinal(v[firstTime+1]);gender=ordinal(v[firstTime+2]);akrank=ordinal(v[firstTime+3]);
  }else if(kind==='clt'){
   name=at(fields.nom-5,fields.nat-7);
   ak=v[firstTime-3];akrank=ordinal(v[firstTime-4]);gender=ordinal(v[firstTime-2]);
   club=v.slice(firstTime+2).join(' ');
  }else if(kind==='implicit'){
   const j=v.findIndex((t,i)=>i>2&&/^[mf]$/i.test(t)&&ordinal(v[i+1]));
   if(j<0)continue;
   const mid=fields.prenom-(fields.prenom-fields.nom)*.28;
   const surname=v.slice(2,j).filter((_,n)=>w[n+2].x<mid).join(' '),first=w.slice(2,j).filter(t=>t.x>=mid).map(t=>t.v).join(' ');
   name=first+' '+surname;gender=ordinal(v[j+1]);ak=v[j+2];akrank=ordinal(v[j+3]);
   club=v.slice(j+4,firstTime-1).join(' ');
  }
  name=orderedName(name).trim();
  if(!name||!clockRE.test(raw))continue;
  output.push({overall,name,club,akrank,ak,gender,time:time(raw),distance,reason:match(name,club)});
 }
 d.layout=kind;
 return output;
}

function prepare(lines,base,file){
 const d=analyse(lines,base,file);
 const extra=readInternational(d);
 if(extra?.length && extra.length>=base.length){
  d.base=d.active=extra;
  base=extra;
 }
 const saved=library.find(r=>r.id===d.id);
 if(saved&&!d.team){
  d.cols=structuredClone(saved.cols);
  const a=mapped(d,d.cols);
  if(a?.length && a.length>=base.length){d.active=a;d.mode='saved'}
  else d.warning=true;
 }
 return d;
}
const panel=document.createElement('section');
panel.id='rrmap';
$('log').closest('.top-grid').after(panel);

const lang=()=>window.RaceLang?.language==='en'?1:0;
const tr=(a,b)=>[a,b][lang()];
const roleLabel=k=>roles[k][lang()];
const button=(id,a,b)=>`<button type="button" id="rr-${id}">${tr(a,b)}</button>`;
const el=k=>$('rr-'+k);
function persist(list){
 try{const clean=cleanRules(list);localStorage.setItem(storageKey,JSON.stringify(clean));library=clean;return true}
 catch{alert(tr('Ungültiges Format oder Speicher nicht verfügbar.','Invalid format or browser storage unavailable.'));return false}
}
function stats(d){
 const ranks=d.active.map(r=>+r.overall).filter(Boolean);
 let gaps=ranks.filter((n,i)=>i&&n>ranks[i-1]+1).length;
 return [d.timed.length,d.active.length,d.active.filter(r=>r.reason).length,d.active.filter(r=>r.ak).length,d.active.filter(r=>r.gender).length,ranks.length?gaps:'–'];
}
function classificationNotes(d){
 if(d.team)return [tr('Mannschaftswertung. Suche über Namen. Mannschaftszeiten und -plätze wurden ausgelassen.','Team results. Search by name. Team totals and team places were omitted.')];
 const a=d.active,notes=[];
 if(!a.length)return notes;
 if(d.layout==='awards')notes.push(tr('Nur Klassenplätze. Keine Gesamtplätze übernommen.','Category places only. No overall ranks imported.'));
 const suspect=a.filter(r=>[r.gender,r.akrank].some(x=>x&&(!ordinal(x)||(+r.overall>0&&+x>+r.overall)))||
  (r.ak&&(/^\d+\.?$/.test(r.ak)||r.ak.includes(':')||r.ak.length>36))||(!r.ak&&r.akrank)).length;
 if(suspect)notes.push(tr('Unklare Klassen oder Platzierungen prüfen','Check ambiguous classes or ranks')+' ('+suspect+')');
 const missing=['ak','akrank','gender'].map((k,i)=>{
  const n=a.filter(r=>!r[k]).length;
  return n?tr(['AK','AK-Platz','M/W-Platz'],['age class','class rank','sex rank'])[i]+' ('+n+')':'';
 }).filter(Boolean);
 if(missing.length)notes.push(tr('Fehlende Angaben','Missing fields')+' – '+missing.join(', '));
 return notes;
}
function draw(open=false,manage=false){
 const d=batch[selected];
 const counts=d?stats(d):[];
 const notes=d?classificationNotes(d):[];
 const review=d&&(notes.length||d.warning||!counts[1]||counts[0]!==counts[1]||counts[5]>0);
 const caption=tr('Erkennung prüfen','Check recognition');
 panel.innerHTML=`<h3>${caption}</h3>
 ${d?`<select class="file" id="rr-file" aria-label="PDF">${batch.map((p,i)=>`<option value="${i}" ${i===selected?'selected':''}>${esc(p.file)} · ${p.active.length} / ${p.timed.length}</option>`).join('')}</select>
 <div class="grid">${tr(['Zeitzeilen','Ergebnisse','Treffer','Mit AK','Mit M/W-Platz','Ranglücken'],['Timed lines','Results','Matches','Age classes','Sex ranks','Rank gaps']).map((s,i)=>`<div><b>${counts[i]}</b>${s}</div>`).join('')}</div>
 <div class="${review?'alert':'good'}">${({base:tr('Standardimport','Standard import'),saved:tr('Gespeicherte Zuordnung','Saved mapping'),manual:tr('Manuelle Zuordnung','Manual mapping')})[d.mode]} · ${review?tr('Bitte prüfen','Review required'):tr('Zeilenzahl stimmt überein','Line counts agree')}</div>
 ${notes.map(n=>`<div class="alert" role="status">${esc(n)}</div>`).join('')}
 <p class="hint">${tr('Zwischenzeiten, Kopfzeilen und mehrere Wertungen können die Zählung beeinflussen. Die Zahlen prüfen keine einzelnen Zuordnungen.','Splits, headers and multiple rankings can affect counts. Counts do not verify individual fields.')}</p>
 <details id="rr-editor" ${open?'open':''}><summary>${tr('Spaltenzuordnung','Column mapping')}</summary>
 <p class="hint">${tr('Vorschau vor dem Vereinsfilter. Die Zahl unter jedem Feld ist der linke Spaltenrand in PDF-Punkten. Kleinere Werte verschieben ihn nach links. Die Zuordnung gilt für die gesamte Datei.','Preview before club filtering. Each number is the left boundary in PDF points. Lower values move it left. Mapping applies to the whole file.')}</p>
 <div class="tools">${button('prev','Zurück','Back')}${button('next','Weiter','Next')}${button('guess','Neu erkennen','Detect again')}<span id="rr-page"></span></div>
 <div class="rail" id="rr-rail"></div>
 <div id="rr-preview" aria-live="polite"></div>
 <div class="tools">${button('apply','Übernehmen','Apply')}${button('learn','Übernehmen und speichern','Apply and save')}${button('original','Standardimport','Standard import')}</div>
 <p class="hint">${tr('Nur bestätigte Regeln werden lokal gespeichert. Beim erneuten Import werden sie anhand von Überschriften und Positionen erkannt. Bei gemischten Tabellen den Standardimport bevorzugen.','Only confirmed rules are stored locally. Headings and positions identify them on reimport. Use standard import for mixed layouts.')}</p></details>`:tr('<p>Nach dem PDF-Import können Sie die Spalten hier prüfen.</p>','<p>Import a PDF to review its columns here.</p>')}
 <details ${manage?'open':''}><summary>${tr('Konfigurationen verwalten','Manage layouts')} (${library.length})</summary>
 <p class="hint">${tr('Nur Spaltenrollen, Positionen und Strukturkennungen. Keine Namen oder Ergebniszeilen. Import ergänzt die Liste.','Only column roles, positions and layout IDs. No names or result rows. Import merges saved rules.')}</p>
 ${library.map((r,j)=>`<div class="tools"><b>${r.id===d?.id?'● ':''}${r.id}</b> ${r.cols.map(c=>roleLabel(c.role)).join(' · ')} <button type="button" data-del="${j}">${tr('Löschen','Delete')}</button></div>`).join('')}
 <div class="tools">${button('export','JSON exportieren','Export JSON')}${button('import','JSON importieren','Import JSON')}<input hidden type="file" id="rr-json" accept=".json"></div></details>`;
 panel.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{
  if(confirm(tr('Regel löschen?','Delete rule?'))&&persist(library.filter((_,i)=>i!==+b.dataset.del)))draw(false,true);
 });
 el('export').onclick=()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(library,null,2)],{type:'application/json'}));a.download='layouts.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 };
 el('import').onclick=()=>el('json').click();
 el('json').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
   if(f.size>2000000)throw Error();
   const add=cleanRules(JSON.parse(await f.text()));
   const m=new Map(library.map(r=>[r.id,r]));
   if(add.some(r=>m.has(r.id))&&!confirm(tr('Gleichnamige Regeln ersetzen?','Replace matching rules?')))return;
   add.forEach(r=>m.set(r.id,r));if(persist([...m.values()]))draw(false,true);
  }catch{alert(tr('Ungültige Konfigurationsdatei.','Invalid configuration file.'))}
 };
 if(!d)return;
 el('file').onchange=e=>{selected=+e.target.value;draw(true)};
 el('prev').onclick=()=>{d.offset=Math.max(0,d.offset-8);preview(d)};
 el('next').onclick=()=>{if(d.offset+8<d.timed.length)d.offset+=8;preview(d)};
 el('guess').onclick=()=>{d.cols=infer(d.data,d.header);preview(d)};
 el('apply').onclick=()=>commit(d,false);
 el('learn').onclick=()=>commit(d,true);
 el('original').onclick=()=>commit(d,false,true);
 preview(d);
}
function preview(d){
 const scroll=el('rail').scrollLeft;
 let sample=d.timed.slice(d.offset,d.offset+8);
 const header=d.header<0?[]:cellsOf(d.data[d.header].words,d.cols);
 el('page').textContent=(sample.length?d.offset+1:0)+'–'+(d.offset+sample.length)+' / '+d.timed.length;
 el('rail').innerHTML=`<table><thead><tr>${d.cols.map((c,i)=>`<th>${esc(header[i]||'#'+(i+1))}<br>
 <select aria-label="${tr('Spalte','Column')} ${i+1}" data-role="${i}">${Object.keys(roles).map(k=>`<option value="${k}" ${c.role===k?'selected':''}>${roleLabel(k)}</option>`).join('')}</select><br>
 <input aria-label="x ${i+1}" type="number" min="0" max="5000" data-x="${i}" value="${c.x}">
 <button type="button" title="${tr('Spalte einfügen','Insert column')}" data-add="${i}">+</button>
 <button type="button" title="${tr('Spalte entfernen','Remove column')}" data-cut="${i}">−</button></th>`).join('')}</tr></thead><tbody>
 ${sample.map(r=>'<tr>'+cellsOf(r.words,d.cols).map(s=>'<td>'+esc(s)+'</td>').join('')+'</tr>').join('')}</tbody></table>`;
 el('rail').scrollLeft=scroll;
 el('rail').onchange=e=>{
  const t=e.target.dataset;
  if('role' in t)d.cols[t.role].role=e.target.value;
  if('x' in t){
   const i=+t.x,n=Math.round(+e.target.value);
   if(n>(d.cols[i-1]?.x??-1)&&n<(d.cols[i+1]?.x??5001))d.cols[i].x=n;
  }
  preview(d);
 };
 el('rail').onclick=e=>{
  const t=e.target.dataset;
  if('add' in t&&d.cols.length<40){
   const i=+t.add,x=d.cols[i].x,y=d.cols[i+1]?.x??Math.min(5001,x+100);
   if(y>x+1)d.cols.splice(i+1,0,{x:Math.floor((x+y)/2),role:'skip'});
  }else if('cut' in t&&d.cols.length>2)d.cols.splice(+t.cut,1);
  else return;
  preview(d);
 };
 const a=mapped(d,d.cols);
 el('preview').textContent=!d.timed.length?tr('Keine Zeitwerte im PDF-Text gefunden.','No timed text found.'):!a?tr('Name und Zeit wählen. Jede Rolle außer „Ignorieren“ nur einmal verwenden.','Select name and time. Assign each role only once except Ignore.'):
 tr('Vorschau','Preview')+' · '+a.length+' '+tr('Ergebnisse','results')+' · '+a.filter(r=>r.reason).length+' '+tr('Treffer','matches')+' · '+(d.id||tr('Keine Kopfzeile','No header'));
 if(a?.length){
  const example=a.find(r=>r.reason)||a[0];
  const note=document.createElement('p');note.className='hint';
  note.textContent=tr('Beispiel','Example')+' · '+['name','club','time','distance','ak','akrank','gender','overall'].map(k=>roleLabel(k)+' '+(example[k]||'–')).join(' · ');
  el('preview').append(note);
 }
 el('apply').disabled=d.team||!a?.length;el('learn').disabled=d.team||!a?.length||!d.id;
}
function commit(d,save,original=false){
 const a=original?d.base:mapped(d,d.cols);
 if(!a)return;
 if(rows.some(r=>r.source===d)&&!confirm(tr('Die bisherigen Zeilen dieser PDF einschließlich Bearbeitungen ersetzen?','Replace existing rows for this PDF including edits?')))return;
 if(save&&!persist([...library.filter(r=>r.id!==d.id),{id:d.id,cols:d.cols}]))return;
 d.active=a;d.mode=original?'base':save?'saved':'manual';d.warning=false;
 const index=rows.findIndex(r=>r.source===d);
 rows=rows.filter(r=>r.source!==d);
 a.forEach(r=>r.reason=match(r.name,r.club));
 const fresh=a.filter(r=>r.reason).map(r=>({...r,source:d}));
 rows.splice(index<0?rows.length:index,0,...fresh);
 supplementRows();render();draw(true);
 log(batch.reduce((n,r)=>n+r.active.length,0)+' erkannte Ergebniszeilen; '+rows.length+' Treffer.\nPDF-Format und berechnete M-F-Plätze prüfen.');
}
window.addEventListener('race-language-change',()=>draw(!!el('editor')?.open));
draw();
