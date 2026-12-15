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

const clean = (s) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim();

const log = (s) => ($('log').textContent = s);

// ==================================================
// VEREINS- UND NAMENSLISTEN
// ==================================================

try {
  $('clubs').value = localStorage.getItem('runtix-clubs-custom') || '';

  $('names').value = localStorage.getItem('runtix-names-custom') || '';
} catch {}

$('save').onclick = () => {
  try {
    localStorage.setItem('runtix-clubs-custom', $('clubs').value);

    localStorage.setItem('runtix-names-custom', $('names').value);

    log('Listen lokal im Browser gespeichert.');
  } catch (e) {
    log('Listen konnten nicht gespeichert werden: ' + e.message);
  }
};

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

const heads = ['Wer', 'Was', 'Zeit', 'AK', 'Pl. AK', 'M-F', 'GES'];

function match(name, club) {
  const n = norm(club);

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
// ZEIT- UND NAMENSFORMATIERUNG
// ==================================================

function time(s) {
  s = clean(s);

  if (!/^\d+:\d{2}(?::\d{2})?(?:[,.]\d+)?$/.test(s)) {
    return s;
  }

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
  let p = clean(s).split(/,+/);

  return p.length === 2 ? p[1].trim() + ' ' + p[0].trim() : clean(s);
}

function rank(s) {
  const value = clean(s);

  return /^\d+\.?$/.test(value) ? value.replace(/\.$/, '') : '';
}

function extractDistance(s) {
  s = clean(s);

  const km = s.match(/(\d+(?:[,.]\d+)?)\s*km\b/i);

  if (km) {
    return km[1].replace('.', ',') + ' km';
  }

  const m = s.match(/(\d+(?:[,.]\d+)?)\s*m\b/i);

  if (m) {
    return (
      String(Number(m[1].replace(',', '.')) / 1000).replace('.', ',') + ' km'
    );
  }

  return '';
}

// ==================================================
// VERANSTALTUNGSTITEL
// ==================================================

function formatEventTitle(rawTitle) {
  let title = clean(rawTitle);

  if (!title) {
    return '';
  }

  title = title.replace(/^.*?Ergebnislisten\s*[-–]\s*/i, '');

  const dateMatch = title.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/);

  let date = '';

  if (dateMatch) {
    date = [
      dateMatch[1].padStart(2, '0'),
      dateMatch[2].padStart(2, '0'),
      dateMatch[3],
    ].join('.');

    title = title.replace(dateMatch[0], '');
  }

  title = title
    .replace(/^[\s.,;|–—-]+/, '')
    .replace(/[\s.,;|–—-]+$/, '')
    .trim();

  const parts = title
    .split(/\.{2,}|[|;]/)
    .map((x) => x.trim())
    .filter(Boolean);

  let eventName = parts[0] || '';

  for (const part of parts.slice(1)) {
    const normalizedPart = norm(part);
    const normalizedName = norm(eventName);

    if (!normalizedPart) {
      continue;
    }

    const alreadyIncluded = (' ' + normalizedName + ' ').includes(
      ' ' + normalizedPart + ' '
    );

    if (!alreadyIncluded) {
      eventName += ', ' + part;
    }
  }

  if (date && eventName) {
    return date + ' – ' + eventName;
  }

  return eventName || date;
}

// ==================================================
// FEHLENDE DISTANZEN UND HÖHENMETER ERGÄNZEN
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

    if (!d || d === '–') {
      d = standard;
    }

    if (
      d &&
      standard &&
      validHM &&
      !/\b(?:HM|Höhenmeter)\b/i.test(d) &&
      distanceKey(d) === distanceKey(standard)
    ) {
      d += ', ' + hm + ' HM';
    }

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
    : 'Keine fehlenden passenden Angaben ergänzt. Bitte Standarddistanz und Höhenmeter prüfen.';
};

// ==================================================
// RUNTIX HTML IMPORT
// ==================================================

function parseHTML(source) {
  // HTML-Datei in einem inaktiven Template auswerten.
  // Keine Skripte der importierten Webseite ausführen.

  const template = document.createElement('template');

  template.innerHTML = source;

  const doc = template.content;

  const title = formatEventTitle(doc.querySelector('title')?.textContent || '');

  const link =
    [...doc.querySelectorAll('a[href]')]
      .find(
        (a) =>
          clean(a.textContent) === 'Ergebnisse' &&
          /^https:\/\/runtix\.com\/sts\/10050\//.test(
            a.getAttribute('href') || ''
          )
      )
      ?.getAttribute('href') || '';

  const contest = clean(
    doc.querySelector('#contest option[selected]')?.textContent || ''
  );

  const listType = clean(
    doc.querySelector('#rlt option[selected]')?.textContent || ''
  );

  const all = [];

  for (const table of doc.querySelectorAll('table.results')) {
    if (!table.querySelector('th.col-competitor')) {
      continue;
    }

    for (const tr of table.querySelectorAll('tbody tr')) {
      const get = (k) =>
        clean(tr.querySelector('td.col-' + k)?.textContent || '');

      if (!get('competitor')) {
        continue;
      }

      const rowContest = get('contest') || contest;

      const r = {
        name: nameFix(get('competitor')),

        club: get('team'),

        distance: extractDistance(rowContest),

        time: time(get('time')),

        ak: get('ageclass'),

        akrank: rank(get('place-ageclass')),

        gender: rank(get('place-sex')),

        overall: rank(get('place-total')),

        number: get('number'),

        contest: rowContest,
      };

      r.reason = match(r.name, r.club);

      all.push(r);
    }
  }

  return {
    title,
    link,
    all,
    listType,
    format: 'HTML',
  };
}

// ==================================================
// RUNTIX PDF IMPORT
// ==================================================

async function parsePDF(file) {
  // PDF.js wird nur beim PDF-Import geladen.

  const pdfjs = await import(
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs'
  );

  pdfjs.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  }).promise;

  let title = '';
  let contest = '';
  let columns = [];
  let all = [];
  let listType = '';

  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);

      const content = await page.getTextContent();

      const lines = [];

      // Textbestandteile zu Zeilen gruppieren.

      for (const t of content.items) {
        if (!t.str?.trim()) {
          continue;
        }

        const y = t.transform[5];

        let l = lines.find((l) => Math.abs(l.y - y) < 2);

        if (!l) {
          lines.push(
            (l = {
              y,
              items: [],
            })
          );
        }

        l.items.push({
          x: t.transform[4],
          s: t.str.trim(),
        });
      }

      // Zeilen von oben nach unten auswerten.

      for (const l of lines.sort((a, b) => b.y - a.y)) {
        const items = l.items.sort((a, b) => a.x - b.x);

        const text = clean(items.map((t) => t.s).join(' '));

        // Veranstaltungsname

        const heading = text.match(
          /^(?:runtix\.com\s*[-–]\s*)?Ergebnislisten\s*[-–]\s*(.+)$/i
        );

        if (heading) {
          title = formatEventTitle(heading[1]);

          continue;
        }

        // Listentyp

        if (/\bGesamt\b/i.test(text) && !columns.length) {
          listType = 'Gesamt';
        }

        // Wettbewerb und Distanz

        if (
          extractDistance(text) &&
          !/^\d+\s+\d+\s/.test(text) &&
          !/\bTeilnehmer\b/i.test(text) &&
          !/\d+:\d{2}/.test(text)
        ) {
          contest = text;
        }

        // Tabellenüberschriften erkennen.

        if (
          /\bTeilnehmer\b/i.test(text) &&
          /\b(?:Nettozeit|Bruttozeit|Zeit)\b/i.test(text) &&
          /\bNr\./i.test(text)
        ) {
          columns = [];

          const labels = [
            ['overall', /^Pl\.$/i],

            ['gender', /^m\/w$/i],

            ['akrank', /^AK$/],

            ['number', /^Nr\.$/i],

            ['name', /^Teilnehmer$/i],

            ['club', /^Team(?:\s*\/\s*Verein)?$/i],

            ['ak', /^Altersklasse$/i],

            ['ignore', /^(Nat\.|Rd\/Zz|Wettbewerb)$/i],

            ['time', /^(Nettozeit|Bruttozeit|Zeit)$/i],
          ];

          for (const t of items) {
            const found = labels.find(([k, re]) => re.test(t.s));

            if (found) {
              columns.push({
                k: found[0],
                x: t.x,
              });
            }
          }

          continue;
        }

        // Nur erkannte Ergebniszeilen auswerten.

        if (
          !columns.some((c) => c.k === 'name') ||
          !columns.some((c) => c.k === 'time') ||
          !/^\d+\.?\s/.test(text)
        ) {
          continue;
        }

        const r = {
          contest,
        };

        // Textbestandteile anhand ihrer Position
        // den jeweiligen Spalten zuordnen.

        for (const t of items) {
          const c = columns.filter((c) => c.x <= t.x + 3).at(-1);

          if (c && c.k !== 'ignore') {
            r[c.k] = clean((r[c.k] || '') + ' ' + t.s);
          }
        }

        if (!r.name || !rank(r.overall) || !/^\d+:\d+/.test(r.time || '')) {
          continue;
        }

        r.name = nameFix(r.name);

        r.club = r.club || '';

        r.distance = extractDistance(contest);

        r.time = time(r.time);

        r.ak = r.ak || '';

        r.akrank = rank(r.akrank);

        r.gender = rank(r.gender);

        r.overall = rank(r.overall);

        // Geschlechtsspezifische Listen:
        // Platzierung nicht als Gesamtplatz übernehmen.

        const genderSpecific =
          /(?:^|\s)[-–]\s*[MW]\s*\(/i.test(contest) ||
          /\b(?:Männer|Frauen|männlich|weiblich)\b/i.test(contest);

        if (genderSpecific) {
          r.gender = r.gender || r.overall;

          r.overall = '';
        } else if (listType !== 'Gesamt') {
          // Ohne eindeutig erkannten Listentyp
          // keine Gesamtplatzierung annehmen.

          r.overall = '';
        }

        r.reason = match(r.name, r.club);

        all.push(r);
      }
    }
  } finally {
    await pdf.destroy();
  }

  return {
    title,
    link: '',
    all,
    listType,
    format: 'PDF',
  };
}

// ==================================================
// GEMEINSAMER DATEIIMPORT
// HTML / PDF
// ==================================================

async function runImport() {
  const current = ++importVersion;

  $('import').disabled = true;

  try {
    if (!$('clubs').value.trim() && !$('names').value.trim()) {
      throw Error('Bitte mindestens einen Vereinsnamen oder Namen eingeben.');
    }

    const files = [...$('html').files];

    if (!files.length) {
      throw Error('Bitte HTML- oder PDF-Dateien auswählen.');
    }

    const sources = [];

    // ----------------------------------------------
    // Dateien einzeln einlesen
    // ----------------------------------------------

    for (let i = 0; i < files.length; i++) {
      const f = files[i];

      log(`Lese Datei ${i + 1} von ${files.length}:\n` + f.name);

      try {
        let a;

        if (/\.pdf$/i.test(f.name)) {
          a = await parsePDF(f);
        } else if (/\.html?$/i.test(f.name)) {
          a = parseHTML(await f.text());
        } else {
          throw Error('Nicht unterstütztes Dateiformat.');
        }

        sources.push({
          name: f.name,
          a,
        });
      } catch (e) {
        sources.push({
          name: f.name,
          error: e.message,
        });
      }

      if (current !== importVersion) {
        return;
      }
    }

    // ----------------------------------------------
    // Ergebnisse zusammenführen
    // ----------------------------------------------

    const out = [];
    const messages = [];
    const seen = new Set();

    let title = '';
    let link = '';
    let total = 0;
    let containsPDF = false;

    for (const { name, a, error } of sources) {
      if (error) {
        messages.push(name + ': ' + error);

        continue;
      }

      if (!a.all.length) {
        messages.push(
          name +
            ': Keine Ergebniszeilen erkannt. ' +
            'Bitte den Wettbewerb und den Listentyp „Gesamt“ ' +
            'auswählen und die vollständige Ergebnisliste speichern.'
        );

        continue;
      }

      // HTML-Listen mit einem anderen Listentyp
      // werden nicht übernommen.

      if (a.format === 'HTML' && a.listType && norm(a.listType) !== 'gesamt') {
        messages.push(name + ': Bitte Listentyp „Gesamt“ wählen.');

        continue;
      }

      // Keine unterschiedlichen Veranstaltungen
      // in einer Ergebnistabelle vermischen.

      if (title && a.title && norm(a.title) !== norm(title)) {
        messages.push(name + ': Andere Veranstaltung – übersprungen.');

        continue;
      }

      title = title || a.title;

      link = link || a.link;

      total += a.all.length;

      if (a.format === 'PDF') {
        containsPDF = true;

        if (a.listType !== 'Gesamt') {
          messages.push(
            name +
              ': Listentyp nicht eindeutig als „Gesamt“ erkannt. ' +
              'Platzierungen bitte prüfen.'
          );
        }
      }

      // Treffer übernehmen und doppelte
      // Ergebniszeilen vermeiden.

      for (const r of a.all) {
        if (!r.reason) {
          continue;
        }

        const key = JSON.stringify([
          norm(r.name),

          norm(r.club),

          distanceKey(r.distance || ''),

          r.time,

          r.ak,

          r.akrank,

          r.gender,

          r.overall,
        ]);

        if (!seen.has(key)) {
          seen.add(key);

          out.push(r);
        }
      }

      messages.push(name + ': ' + a.all.length + ' erkannte Ergebniszeilen.');
    }

    if (current !== importVersion) {
      return;
    }

    // ----------------------------------------------
    // Veranstaltungsdaten und Tabelle aktualisieren
    // ----------------------------------------------

    if (total) {
      if (!$('title').value.trim()) {
        $('title').value = title;
      }

      if (!$('links').value.trim()) {
        $('links').value = link;
      }

      rows = out;

      supplementRows();

      $('supplement-status').textContent = '';

      render();
    }

    // ----------------------------------------------
    // Importprotokoll
    // ----------------------------------------------

    let summary = messages.join('\n\n');

    if (total) {
      summary +=
        '\n\n' +
        total +
        ' erkannte Ergebniszeilen insgesamt.\n' +
        out.length +
        ' Treffer.';

      if (containsPDF) {
        summary += '\n\nPDF-Daten und Platzierungen bitte sorgfältig prüfen.';
      }
    } else {
      summary +=
        '\n\nKeine Daten übernommen; ' + 'vorhandene Tabelle bleibt erhalten.';
    }

    log(summary);
  } catch (e) {
    if (current === importVersion) {
      log('Import fehlgeschlagen: ' + e.message);
    }
  } finally {
    if (current === importVersion) {
      $('import').disabled = false;
    }
  }
}

$('import').onclick = runImport;

// ==================================================
// BEARBEITBARE ERGEBNISTABELLE
// ==================================================

function render() {
  $('edit').innerHTML =
    '<thead><tr>' +
    heads.map((h) => `<th>${h}</th>`).join('') +
    '<th>Treffer</th><th></th></tr></thead><tbody>' +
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
            ${k === 'distance' ? 'placeholder="Distanz, HM"' : ''}
          >
        </td>`
            )
            .join('') +
          `<td>${esc(r.reason)}</td>` +
          `<td>
        <button
          data-remove="${i}"
          title="Zeile entfernen"
          aria-label="Zeile entfernen"
        >
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>` +
          '</tr>'
      )
      .join('') +
    '</tbody>';

  output();
}

// Einzelne Angaben bearbeiten

$('edit').oninput = (e) => {
  const { i, k } = e.target.dataset;

  if (k && rows[i]) {
    rows[i][k] = e.target.value;

    output();
  }
};

// Zeile entfernen

$('edit').onclick = (e) => {
  const b = e.target.closest('button[data-remove]');

  if (b) {
    rows.splice(Number(b.dataset.remove), 1);

    render();
  }
};

// Zeile hinzufügen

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

function readLinks() {
  const raw = $('links').value.trim();

  if (!raw) {
    return [];
  }

  try {
    const url = new URL(raw);

    if (!['http:', 'https:'].includes(url.protocol)) {
      return [];
    }

    return [
      {
        label: 'Ergebnisse',

        url: url.href,
      },
    ];
  } catch {
    return [];
  }
}

// Eigenständiges Linksymbol ohne
// Font-Awesome-Abhängigkeit.

const linkIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" ' +
  'width="15" height="15" viewBox="0 0 24 24" ' +
  'fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" ' +
  'style="vertical-align:-2px;margin-right:4px" ' +
  'aria-hidden="true">' +
  '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>' +
  '<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>' +
  '</svg>';

// ==================================================
// VORSCHAU UND HTML-CODE
// ==================================================

function output() {
  let html = [
    '<table class="race-results-table"',

    '       style="width:100%;border-collapse:collapse;font-size:14px">',

    '  <thead>',

    '    <tr style="background:#333;color:#fff">',

    ...['Wer', 'Was', 'Zeit', 'AK'].map(
      (h) => `      <td style="padding:7px">${h}</td>`
    ),

    '      <td colspan="3" style="padding:7px">Platz: AK/M-F/GES</td>',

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

    if (i < rows.length - 1) {
      html.push('');
    }
  });

  html.push(
    '  </tbody>',

    '</table>'
  );

  // Tags

  const tags = $('tags')
    .value.split(',')

    .map((x) => x.trim())

    .filter(Boolean);

  const links = readLinks();

  if (tags.length || links.length) {
    html.push('', '<p>');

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

    // Ergebnislink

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

  const formattedHTML = html.join('\n');

  // Vorschau mit Veranstaltungstitel

  $('preview').innerHTML =
    ($('title').value.trim() ? '<h4>' + esc($('title').value) + '</h4>' : '') +
    formattedHTML;

  // HTML-Code ohne Veranstaltungstitel

  $('code').value = formattedHTML;
}

// Vorschau automatisch aktualisieren.

for (const id of ['title', 'tags', 'links', 'podium']) {
  $(id).oninput = output;
}

for (const id of ['distance', 'elevation']) {
  $(id).oninput = () => {
    $('supplement-status').textContent =
      'Zum Ergänzen der Tabelle bitte „Fehlende Angaben ergänzen“ wählen.';
  };
}

// ==================================================
// HTML-CODE KOPIEREN
// ==================================================

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('code').value);

    $('copy').innerHTML = '<i class="fa-solid fa-check"></i> HTML kopiert';

    clearTimeout(copyTimer);

    copyTimer = setTimeout(() => {
      $('copy').innerHTML = '<i class="fa-solid fa-copy"></i> HTML kopieren';
    }, 1500);
  } catch {
    $('code').focus();

    $('code').select();

    log('Bitte markierten HTML-Code manuell kopieren.');
  }
};

// ==================================================
// ZURÜCKSETZEN
// ==================================================

$('reset').onclick = () => {
  importVersion++;

  $('import').disabled = false;

  rows = [];

  $('html').value = '';

  for (const id of ['title', 'distance', 'elevation', 'tags', 'links']) {
    $(id).value = '';
  }

  $('podium').checked = true;

  $('supplement-status').textContent = '';

  clearTimeout(copyTimer);

  $('copy').innerHTML = '<i class="fa-solid fa-copy"></i> HTML kopieren';

  render();

  log('Bereit.');
};

// ==================================================
// INITIALISIERUNG
// ==================================================

render();
