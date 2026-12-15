
// ==================================================
// HILFSFUNKTIONEN
// ==================================================

const $ = id => document.getElementById(id);

const esc = s => String(s ?? '').replace(
  /[&<>"']/g,
  c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c])
);

const norm = s => String(s ?? '')
  .toLowerCase()
  .normalize('NFKC')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const log = s => $('log').textContent = s;


// ==================================================
// VEREINE UND LÄUFER*INNEN
// ==================================================

try {

  $('clubs').value =
    localStorage.getItem('rr-clubs-custom') || '';

  $('names').value =
    localStorage.getItem('rr-names-custom') || '';

} catch {}


$('save').onclick = () => {

  try {

    localStorage.setItem(
      'rr-clubs-custom',
      $('clubs').value
    );

    localStorage.setItem(
      'rr-names-custom',
      $('names').value
    );

    log('Listen lokal im Browser gespeichert.');

  } catch (e) {

    log(
      'Listen konnten nicht gespeichert werden: ' +
      e.message
    );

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
  'overall'
];

const heads = [
  'Wer',
  'Was',
  'Zeit',
  'AK',
  'Pl. AK',
  'M-F',
  'GES'
];


// ==================================================
// IDENTIFIKATION DER LÄUFER*INNEN
// ==================================================

function match(name, club) {

  let n = norm(club);

  if (
    $('clubs').value.split('\n')
      .some(x => norm(x) && n === norm(x))
  ) {
    return 'Verein';
  }

  if (
    $('names').value.split('\n')
      .some(x => norm(x) && norm(x) === norm(name))
  ) {
    return 'Name – prüfen';
  }

  return '';

}


// ==================================================
// FORMATIERUNG VON ZEITEN UND NAMEN
// ==================================================

function time(s) {

  let p = s.replace(',', '.')
    .split(':')
    .map(Number);

  if (p.length === 2) {
    p.unshift(0);
  }

  if (
    p.length !== 3 ||
    p.some(x => !Number.isFinite(x))
  ) {
    return s;
  }

  let t = Math.round(
    p[0] * 3600 + p[1] * 60 + p[2]
  );

  return [
    Math.floor(t / 3600),
    Math.floor(t / 60) % 60,
    t % 60
  ]
    .map(x => String(x).padStart(2, '0'))
    .join(':');

}


function nameFix(s) {

  let p = s.split(/,+/);

  return p.length === 2
    ? p[1].trim() + ' ' + p[0].trim()
    : s.trim();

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

  const dateMatch = title.match(
    /\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/
  );

  let date = '';

  if (dateMatch) {

    date = [
      dateMatch[1].padStart(2, '0'),
      dateMatch[2].padStart(2, '0'),
      dateMatch[3]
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
    .map(x => x.trim())
    .filter(Boolean);


  // Ersten Teil als Veranstaltungsnamen übernehmen.

  let eventName = parts[0] || '';


  // Weitere Angaben nur übernehmen, wenn sie nicht
  // bereits vollständig im Veranstaltungsnamen stehen.

  for (const part of parts.slice(1)) {

    const normalizedPart = norm(part);

    const normalizedName = norm(eventName);

    if (!normalizedPart) continue;

    const alreadyIncluded =
      (' ' + normalizedName + ' ')
        .includes(' ' + normalizedPart + ' ');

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

  return String(s)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/,/g, '.');

}


function supplementRows() {

  const standard = $('distance').value.trim();

  const hm = $('elevation').value.trim();

  const validHM =
    hm !== '' &&
    Number.isInteger(Number(hm)) &&
    Number(hm) >= 0;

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

  $('supplement-status').textContent = n

    ? `${n} Ergebniszeile(n) ergänzt.`

    : 'Keine fehlenden passenden Angaben ergänzt. ' +
      'Bitte Standarddistanz und Höhenmeter prüfen.';

};


// ==================================================
// ERKENNUNG VON ERGEBNISZEILEN
// ==================================================

function parseLines(lines) {

  let all = [];

  let contest = '';

  let counts = {};

  for (let line of lines) {

    line = line.trim();

    if (!line) continue;


    // Wettkampf / Distanz erkennen

    if (
      (
        !/^\d+\.?\s/.test(line) ||
        /^\d+(?:[,.]\d+)?\s*km\s*$/i.test(line)
      ) &&
      /\b(?:km|\d{3,5}\s*m)\b/i.test(line) &&
      !line.includes('Zeit')
    ) {

      if (contest !== line) {

        counts = {};

      }

      contest = line;

      continue;

    }


    // Ergebnisformat 1

    let m = line.match(
      /^(\d+)\.\s+\d+\s+(.+?)\s{2,}(.*?)\s{2,}(\d{4})\s+(\d+)\.\s*([MW][A-Z]?\s*(?:U\s*)?\d+)\s+(\d+:\d+(?::\d+)?(?:[,.]\d+)?)$/i
    );

    let r;

    if (m) {

      r = {
        overall: m[1],
        name: nameFix(m[2]),
        club: m[3],
        akrank: m[5],
        ak: m[6],
        time: time(m[7])
      };

    } else {


      // Ergebnisformat 2

      m = line.match(
        /^(\d+)\.\s+\d+\s+(.+?)\s{2,}\d{4}\s+(\d+)\s+([MW]\d+|Männer|Frauen)\s+(.*?)\s{2,}(\d+:\d+(?::\d+)?(?:[,.]\d+)?)$/i
      );

      if (m) {

        r = {
          overall: m[1],
          name: nameFix(m[2]),
          akrank: m[3],
          ak: m[4],
          club: m[5],
          time: time(m[6])
        };

      }

    }

    if (!r) continue;


    // Geschlechterplatzierung berechnen

    let g = r.ak.toUpperCase().startsWith('M')
      ? 'M'
      : 'W';

    r.gender = String(
      counts[g] = (counts[g] || 0) + 1
    );


    // Distanz erkennen

    let km = contest.match(
      /(\d+(?:[,.]\d+)?)\s*km/i
    );

    let metres = contest.match(
      /(\d{3,5})\s*m\b/i
    );

    if (km) {

      r.distance =
        km[1].replace('.', ',') + ' km';

    } else if (metres) {

      r.distance =
        String(Number(metres[1]) / 1000)
          .replace('.', ',') + ' km';

    } else {

      r.distance = '';

    }


    // Vereins- oder Namensübereinstimmung prüfen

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

  const doc = await pdfjs.getDocument({ data }).promise;

  let lines = [];

  try {

    for (let i = 1; i <= doc.numPages; i++) {

      let p = await doc.getPage(i);

      let c = await p.getTextContent();

      let groups = [];

      for (let item of c.items) {

        if (!item.str?.trim()) continue;

        let y = item.transform[5];

        let g = groups.find(
          g => Math.abs(g.y - y) < 2
        );

        if (!g) {

          groups.push(g = {
            y,
            items: []
          });

        }

        g.items.push(item);

      }

      for (
        let g of groups.sort(
          (a, b) => b.y - a.y
        )
      ) {

        let end = null;

        let s = '';

        for (
          let t of g.items.sort(
            (a, b) =>
              a.transform[4] - b.transform[4]
          )
        ) {

          let x = t.transform[4];

          s += (
            end === null
              ? ''
              : x - end > 8
                ? '  '
                : ' '
          ) + t.str.trim();

          end = x + t.width;

        }

        lines.push(s);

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

  const rawTitle =
    lines.find(x => x.trim()) || '';


  // Veranstaltungstitel automatisch formatieren.

  const formattedTitle =
    formatEventTitle(rawTitle);


  return {

    title: formattedTitle,

    all,

    matched: all.filter(r => r.reason)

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

      throw Error(
        'Bitte mindestens eine PDF-Datei auswählen.'
      );

    }

    if (
      !$('clubs').value.trim() &&
      !$('names').value.trim()
    ) {

      throw Error(
        'Bitte mindestens einen Vereinsnamen ' +
        'oder einen Namen eingeben.'
      );

    }

    let out = [];

    let total = 0;

    let detectedTitle = '';

    for (let i = 0; i < files.length; i++) {

      let f = files[i];

      log(
        `Lese Datei ${i + 1} von ${files.length}:\n` +
        f.name
      );

      let a = await loadPDF(
        new Uint8Array(await f.arrayBuffer())
      );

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

    $('supplement-status').textContent = '';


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

      log(
        'Import fehlgeschlagen: ' + e.message
      );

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

    heads.map(h =>
      `<th>${h}</th>`
    ).join('') +

    '<th>Treffer</th><th></th></tr></thead>' +

    '<tbody>' +

    rows.map((r, i) =>

      '<tr>' +

      fields.map(k =>

        `<td>
          <input
            data-i="${i}"
            data-k="${k}"
            value="${esc(r[k])}"
            ${k === 'distance'
              ? 'placeholder="Distanz, HM"'
              : ''}>
        </td>`

      ).join('') +

      `<td>${esc(r.reason)}</td>` +

      `<td>
        <button data-remove="${i}"
                title="Zeile entfernen"
                aria-label="Zeile entfernen">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>` +

      '</tr>'

    ).join('') +

    '</tbody>';

  output();

}


// Änderungen in der Tabelle übernehmen

$('edit').oninput = e => {

  let { i, k } = e.target.dataset;

  if (k) {

    rows[i][k] = e.target.value;

    output();

  }

};


// Ergebniszeile entfernen

$('edit').onclick = e => {

  const button = e.target.closest(
    'button[data-remove]'
  );

  if (button) {

    rows.splice(
      Number(button.dataset.remove),
      1
    );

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
    reason: 'Manuell'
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

    if (
      !['http:', 'https:'].includes(url.protocol)
    ) {
      return [];
    }

    return [{
      label: 'Ergebnisse',
      url: url.href
    }];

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

    ...['Wer', 'Was', 'Zeit', 'AK'].map(h =>
      `      <td style="padding:7px">${h}</td>`
    ),

    '      <td colspan="3" style="padding:7px">Platz: AK/M-F/GES</td>',

    '    </tr>',
    '  </thead>',

    '',
    '  <tbody>'

  ];


  // Ergebniszeilen

  rows.forEach((r, i) => {

    const style =
      'background:' +
      (i % 2 ? '#fff' : '#ececec') +
      (
        $('podium').checked &&
        [1, 2, 3].includes(Number(r.akrank))
          ? ';font-weight:bold'
          : ''
      );

    html.push(
      `    <tr style="${style}">`
    );

    fields.forEach(k => {

      html.push(
        `      <td style="padding:7px">${esc(r[k] || '–')}</td>`
      );

    });

    html.push('    </tr>');

    // Leerzeile zwischen den Ergebniszeilen

    if (i < rows.length - 1) {

      html.push('');

    }

  });


  // Tabelle abschließen

  html.push(
    '  </tbody>',
    '</table>'
  );


  // Wettkampf-Tags

  const tags = $('tags').value
    .split(',')
    .map(x => x.trim())
    .filter(Boolean);


  // Ergebnislink

  const links = readLinks();


  // Tags und Ergebnislink unter der Tabelle

  if (tags.length || links.length) {

    html.push(
      '',
      '<p>'
    );


    // Tags einfügen

    tags.forEach(tag => {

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

    (
      $('title').value.trim()
        ? '<h4>' + esc($('title').value) + '</h4>'
        : ''
    ) +

    formattedHTML;


  // Formatierten HTML-Code zum Kopieren anzeigen

  $('code').value = formattedHTML;

}


// ==================================================
// VORSCHAU AUTOMATISCH AKTUALISIEREN
// ==================================================

for (
  const id of [
    'title',
    'tags',
    'links',
    'podium'
  ]
) {

  $(id).oninput = output;

}


// Hinweis bei Änderungen von Distanz und Höhenmetern

for (
  const id of [
    'distance',
    'elevation'
  ]
) {

  $(id).oninput = () => {

    $('supplement-status').textContent =
      'Zum Ergänzen der Tabelle bitte ' +
      '„Fehlende Angaben ergänzen“ wählen.';

  };

}


// ==================================================
// HTML-CODE KOPIEREN
// ==================================================

$('copy').onclick = async () => {

  try {

    await navigator.clipboard.writeText(
      $('code').value
    );

    $('copy').innerHTML =
      '<i class="fa-solid fa-check"></i> HTML kopiert';

    clearTimeout(copyTimer);

    copyTimer = setTimeout(() => {

      $('copy').innerHTML =
        '<i class="fa-solid fa-copy"></i> HTML kopieren';

    }, 1500);

  } catch {

    $('code').focus();

    $('code').select();

    log(
      'Bitte markierten HTML-Code manuell kopieren.'
    );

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

  for (
    const id of [
      'title',
      'distance',
      'elevation',
      'tags',
      'links'
    ]
  ) {

    $(id).value = '';

  }

  $('podium').checked = true;

  $('supplement-status').textContent = '';


  // Kopier-Button zurücksetzen

  clearTimeout(copyTimer);

  $('copy').innerHTML =
    '<i class="fa-solid fa-copy"></i> HTML kopieren';


  // Tabellen und HTML-Code aktualisieren

  render();


  // Aktivitätsprotokoll zurücksetzen

  log('Bereit.');

};


// ==================================================
// INITIALISIERUNG
// ==================================================

render();
