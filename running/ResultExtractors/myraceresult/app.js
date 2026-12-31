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
  let p = s.split(/,+/);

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

function parseLines(lines) {
  const all = [];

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
        'gespl',
        'gesamtplatz',
        'gesamtpl',
        'rang',
        'rank',
      ],

      bib: ['start', 'stnr', 'snr', 'startnr', 'startnummer', 'bib'],

      name: [
        'name',
        'namevorname',
        'nachname',
        'athlet',
        'teilnehmer',
        'participant',
      ],

      club: ['verein', 'vereinteam', 'vereinwohnort', 'club', 'team'],

      year: ['jg', 'jahrg', 'jahrgang', 'geburtsjahr', 'year'],

      nationality: ['nat', 'nation', 'nationalität'],

      age: ['ak', 'akpl', 'plak', 'altersklasse', 'agegroup'],

      gender: ['mw', 'mwpl', 'geschlecht', 'gender'],

      net: ['netto', 'nettozeit', 'net', 'nettime'],

      gross: ['brutto', 'bruttozeit', 'gross', 'grosstime'],

      time: ['zeit', 'time', 'endzeit', 'ergebnis'],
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
    const cols = [];

    for (const token of tokens) {
      const type = headerType(token.text);

      if (type && !cols.some((c) => c.type === type)) {
        cols.push({
          type,

          x: token.x,
        });
      }
    }

    const has = (type) => cols.some((c) => c.type === type);

    if (
      !has('place') ||
      !has('name') ||
      !(has('net') || has('gross') || has('time'))
    ) {
      return null;
    }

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
        if (token.x >= col.x - 18) {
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

    const text = tokens.map((t) => t.text).join(' ');

    if (!text) {
      continue;
    }

    // A heading can be repeated on every page.

    const header = readHeader(tokens);

    if (header) {
      columns = header;

      continue;
    }

    // Try to identify a competition heading
    // containing a distance.

    if (
      !/^\d+\.\s/.test(text) &&
      !/^\d+\.?\s+.*\b\d+:\d{2}(?::\d{2})?\b/.test(text) &&
      /(?:\d\s*km\b|\d{3,5}\s*m(?![\p{L}\p{N}_]))/iu.test(text) &&
      !/zeit/i.test(text)
    ) {
      if (contest !== text) {
        counts = {
          M: 0,
          W: 0,
        };

        lastPlace = 0;

        countsReliable = true;
      }

      contest = text;

      continue;
    }

    // No recognised table heading yet.

    if (!columns) {
      continue;
    }

    const c = cells(tokens, columns);

    // ==================================================
    // OVERALL PLACE
    // ==================================================

    const place = (c.place || '').match(/^\s*(\d+)\.?\s*$/);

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

    for (const token of timeTokens) {
      const closest = timeCols.reduce((a, b) =>
        Math.abs(token.x - a.x) < Math.abs(token.x - b.x) ? a : b
      );

      parsedTimes[closest.type] = token.text;
    }

    const raceTime =
      parsedTimes.net || parsedTimes.time || parsedTimes.gross || '';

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
      c.age = combined[1] + '. ' + combined[2];

      c.gender = combined[3] + '. ' + combined[4];
    }

    // Normalise class-first results (e.g. "W40 11.") to rank first.
    c.age = (c.age || '').replace(/^([MW]\S*)\s+(\d+)\.?$/i, '$2. $1');

    const ageMatch = (c.age || '').match(/^\s*(\d+)\.?\s*(.*?)\s*$/);

    const genderMatch = (c.gender || '').match(/^\s*(\d+)\.?\s*([MW])\s*$/i);

    const ak = ageMatch ? ageMatch[2] : c.age || '';

    const sex = genderMatch
      ? genderMatch[2].toUpperCase()
      : /^M/i.test(ak)
      ? 'M'
      : /^W/i.test(ak)
      ? 'W'
      : '';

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

    if (km) {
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

      distance,
    };

    r.reason = match(r.name, r.club);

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

async function loadPDF(data) {
  let lines = await pdfLines(data);

  let all = parseLines(lines);

  // Erste nicht leere Zeile als Titel verwenden.

  const rawTitle = lines.find((x) => x.text.trim())?.text || '';

  // Veranstaltungstitel automatisch formatieren.

  const formattedTitle = formatEventTitle(rawTitle);

  return {
    title: formattedTitle,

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

    let total = 0;

    let detectedTitle = '';

    for (let i = 0; i < files.length; i++) {
      let f = files[i];

      log(`Lese Datei ${i + 1} von ${files.length}:\n` + f.name);

      let a = await loadPDF(new Uint8Array(await f.arrayBuffer()));

      if (currentImport !== importVersion) {
        return;
      }

      if (!detectedTitle) {
        detectedTitle = a.title;
      }

      total += a.all.length;

      out.push(...a.matched);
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

// Eigenständiges SVG-Symbol.
// Keine Font-Awesome-Abhängigkeit im exportierten HTML.

const linkIcon =
  '<svg xmlns="http://www.w3.org/2000/svg"' +
  ' width="15" height="15"' +
  ' viewBox="0 0 24 24"' +
  ' fill="none" stroke="currentColor"' +
  ' stroke-width="2"' +
  ' stroke-linecap="round"' +
  ' stroke-linejoin="round"' +
  ' style="vertical-align:-2px;margin-right:4px"' +
  ' aria-hidden="true">' +
  '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>' +
  '<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>' +
  '</svg>';

// ==================================================
// HTML-CODE GENERIEREN
// ==================================================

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
