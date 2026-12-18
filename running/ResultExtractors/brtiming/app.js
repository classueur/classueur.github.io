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

const t = (key) => window.RaceLang ? window.RaceLang.t(key) : key;
let lastLog = 'Bereit.';
let lastSupplement = '';

// Keep the original message so it can be re-rendered after a language change.
function message(text) {
  if (window.RaceLang?.language !== 'en') return text;
  const phrases = [
    ['Bereit.', 'Ready.'],
    ['Listen lokal im Browser gespeichert.', 'Lists saved locally in your browser.'],
    ['Listen konnten nicht gespeichert werden:', 'Could not save lists:'],
    ['Bitte mindestens einen Vereinsnamen oder Namen eingeben.', 'Please enter at least one club name or one person’s name.'],
    ['Bitte HTML- oder PDF-Dateien auswählen.', 'Please select HTML or PDF files.'],
    ['Nicht unterstütztes Dateiformat.', 'Unsupported file format.'],
    ['Keine Ergebniszeilen erkannt. Bitte den Wettbewerb und den Listentyp „Gesamt“ auswählen und die vollständige Ergebnisliste speichern.', 'No result rows recognised. Please select the race and the “Gesamt” (overall) list and save the complete results.'],
    ['Bitte Listentyp „Gesamt“ wählen.', 'Please select the “Gesamt” (overall) list.'],
    ['Andere Veranstaltung – übersprungen.', 'Different event – skipped.'],
    ['Listentyp nicht eindeutig als „Gesamt“ erkannt. Platzierungen bitte prüfen.', 'The list type was not clearly identified as “Gesamt” (overall). Please check the placings.'],
    ['PDF-Daten und Platzierungen bitte sorgfältig prüfen.', 'Please check PDF data and placings carefully.'],
    ['Keine Daten übernommen; vorhandene Tabelle bleibt erhalten.', 'No data imported; the existing table has been retained.'],
    ['Import fehlgeschlagen:', 'Import failed:'],
    ['Bitte markierten HTML-Code manuell kopieren.', 'Please copy the selected HTML code manually.'],
    ['Keine fehlenden passenden Angaben ergänzt. Bitte Standarddistanz und Höhenmeter prüfen.', 'No matching missing details were added. Please check the default distance and elevation gain.'],
    ['Zum Ergänzen der Tabelle bitte „Fehlende Angaben ergänzen“ wählen.', 'To update the table, select “Fill in missing details”.'],
  ];
  for (const [de, en] of phrases) text = text.replaceAll(de, en);
  return text
    .replace(/Lese Datei (\d+) von (\d+):/g, 'Reading file $1 of $2:')
    .replace(/(\d+) Ergebniszeile\(n\) ergänzt\./g, '$1 result row(s) updated.')
    .replace(/(\d+) erkannte Ergebniszeilen insgesamt\./g, '$1 result rows recognised in total.')
    .replace(/(\d+) erkannte Ergebniszeilen\./g, '$1 result rows recognised.')
    .replace(/(\d+) Treffer\./g, '$1 matches.');
}
const log = (text) => { lastLog = text; $('log').textContent = message(text); };
const supplementStatus = (text) => { lastSupplement = text; $('supplement-status').textContent = message(text); };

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

const heads = ['who', 'what', 'time', 'age', 'age_place', 'mf', 'overall'];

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

  supplementStatus(n
    ? `${n} Ergebniszeile(n) ergänzt.`
    : 'Keine fehlenden passenden Angaben ergänzt. Bitte Standarddistanz und Höhenmeter prüfen.');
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

// PDF.js liefert einzelne Textbestandteile mit ihren Koordinaten.
// Im PDF sind insbesondere die Zeitangaben rechtsbündig ausgerichtet.

function pdfLines(content) {
  const lines = [];

  for (const t of content.items) {
    if (!t.str?.trim() || !t.transform) continue;

    const y = t.transform[5];

    let l = lines.find((line) => Math.abs(line.y - y) < 2);

    if (!l) {
      l = { y, items: [] };
      lines.push(l);
    }

    const item = {
      x: t.transform[4],
      right: t.transform[4] + t.width,
      s: t.str,
    };

    // Manche Druck-PDFs enthalten mehrfach übereinander
    // gezeichneten Text (z. B. die Startnummer).

    if (
      !l.items.some(
        (old) =>
          old.s === item.s &&
          Math.abs(old.x - item.x) < 1 &&
          Math.abs(old.right - item.right) < 1
      )
    ) {
      l.items.push(item);
    }
  }

  return lines
    .sort((a, b) => b.y - a.y)
    .map((l) => ({
      ...l,
      items: l.items.sort((a, b) => a.x - b.x),
    }));
}

// Getrennte PDF-Textfragmente wieder zusammensetzen,
// ohne z. B. aus "Fran" + "ç" + "ois" drei Wörter zu machen.

function pdfJoin(items) {
  let s = '';
  let previous = null;

  for (const t of items) {
    if (
      previous &&
      t.x - previous.right > 0.8 &&
      !/\s$/.test(s) &&
      !/^\s/.test(t.s)
    ) {
      s += ' ';
    }

    s += t.s;

    previous = t;
  }

  return clean(s);
}

// ==================================================
// PDF-TABELLENSPALTEN ERKENNEN
// ==================================================

function pdfColumns(items) {
  const labels = [
    ['overall', /^Pl\.$/i],
    ['gender', /^m\s*\/\s*w$/i],
    ['akrank', /^AK$/i],
    ['number', /^Nr\.$/i],
    ['name', /^Teilnehmer$/i],
    ['club', /^Team(?:\s*\/\s*Verein)?$|^Verein$/i],
    ['ak', /^Altersklasse$/i],
    ['nation', /^Nat\.$/i],
    ['ignore', /^(Rd\s*\/\s*Zz|Wettbewerb)$/i],
    ['net', /^Nettozeit$/i],
    ['gross', /^Bruttozeit$/i],
    ['raceTime', /^Zeit$/i],
  ];

  const columns = [];

  // Auch aus mehreren PDF-Textbestandteilen bestehende
  // Überschriften (z. B. "Team / Verein") berücksichtigen.

  for (let i = 0; i < items.length; ) {
    let found = null;

    for (let count = Math.min(4, items.length - i); count >= 1; count--) {
      const group = items.slice(i, i + count);

      const label = clean(group.map((t) => t.s).join(' '));

      const hit = labels.find(([, re]) => re.test(label));

      if (hit) {
        found = {
          k: hit[0],
          x: group[0].x,
          right: group.at(-1).right,
          count,
        };

        break;
      }
    }

    if (found) {
      columns.push(found);
      i += found.count;
    } else {
      i++;
    }
  }

  // Wenn mehrere Zeitspalten vorhanden sind,
  // Nettozeit bevorzugen.

  const preferred = ['net', 'raceTime', 'gross'].find((k) =>
    columns.some((c) => c.k === k)
  );

  for (const c of columns) {
    if (['net', 'raceTime', 'gross'].includes(c.k)) {
      c.isTime = true;

      c.k = c.k === preferred ? 'time' : 'ignore';
    }
  }

  if (
    !['overall', 'number', 'name', 'time'].every((k) =>
      columns.some((c) => c.k === k)
    )
  ) {
    return [];
  }

  return columns;
}

// ==================================================
// PDF-TEXTBESTANDTEILE DEN SPALTEN ZUORDNEN
// ==================================================

function pdfCells(items, columns) {
  const cells = {};

  for (const t of items) {
    // Zeitspalten sind rechtsbündig:
    // Die rechte Kante des Werts stimmt mit der
    // rechten Kante der Überschrift überein.
    // Das gilt auch für Zeiten mit Nachkommastellen.

    const timeColumn = columns
      .filter((c) => c.isTime && Math.abs(c.right - t.right) <= 3)
      .sort(
        (a, b) => Math.abs(a.right - t.right) - Math.abs(b.right - t.right)
      )[0];

    let c =
      timeColumn &&
      /^(?:\d*[:.,]\d+|\d+:\d{2}(?::\d{2})?(?:[,.]\d+)?|\d+)$/.test(clean(t.s))
        ? timeColumn
        : null;

    // Die übrigen Spalten anhand ihrer linken
    // Kanten zuordnen.

    if (!c) {
      c = columns.filter((col) => col.x <= t.x + 3).at(-1);
    }

    if (c && c.k !== 'ignore' && c.k !== 'nation') {
      (cells[c.k] ||= []).push(t);
    }
  }

  return Object.fromEntries(
    Object.entries(cells).map(([k, parts]) => [k, pdfJoin(parts)])
  );
}

// ==================================================
// PDF-DATEI AUSWERTEN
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
  let pending = null;

  const timePattern = /^\d+:\d{2}(?::\d{2})?(?:[,.]\d+)?$/;

  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);

      const lines = pdfLines(await page.getTextContent());

      let previousRow = null;
      let previousY = null;

      for (const l of lines) {
        const { items } = l;

        const text = clean(items.map((t) => t.s).join(' '));

        // ------------------------------------------
        // Veranstaltungsname
        // ------------------------------------------

        const heading = text.match(
          /^(?:runtix\.com\s*[-–]\s*)?Ergebnislisten\s*[-–]\s*(.+)$/i
        );

        if (heading) {
          // Browser-Druckkopf kann Druckdatum
          // und Uhrzeit enthalten.
          // Die eigentliche Veranstaltungsüberschrift
          // hat Vorrang.

          if (!/^runtix\.com/i.test(text)) {
            title = formatEventTitle(heading[1]);
          } else if (!title) {
            title = formatEventTitle(
              heading[1].replace(
                /\s+\d{1,2}\.\d{1,2}\.\d{2,4},?\s+\d{1,2}\s*:\s*\d{2}\s*$/,
                ''
              )
            );
          }

          continue;
        }

        // ------------------------------------------
        // Listentyp
        // ------------------------------------------

        if (/\bGesamt\b/i.test(text) && !columns.length) {
          listType = 'Gesamt';
        }

        // ------------------------------------------
        // Tabellenüberschrift auf jeder PDF-Seite
        // neu lesen
        // ------------------------------------------

        const header = pdfColumns(items);

        if (header.length) {
          columns = header;
          previousRow = null;
          continue;
        }

        // ------------------------------------------
        // Wettbewerb und Distanz
        // ------------------------------------------

        if (
          extractDistance(text) &&
          !/^\d+\.?\s+\d+\s/.test(text) &&
          !/\bTeilnehmer\b/i.test(text) &&
          !/\d+:\d{2}/.test(text)
        ) {
          contest = text;
          previousRow = null;
        }

        if (!columns.length) continue;

        let cells = pdfCells(items, columns);

        // ------------------------------------------
        // Über zwei PDF-Seiten verteilte
        // Ergebniszeilen zusammenführen
        // ------------------------------------------

        if (pending) {
          if (rank(cells.overall)) {
            pending = null;
          } else if (pending.page < i && pending.page === i - 1) {
            if (cells.number && cells.number === pending.cells.number) {
              pending.confirmed = true;
            }

            if (
              pending.confirmed &&
              timePattern.test(cells.time || '') &&
              (!cells.number || cells.number === pending.cells.number) &&
              !cells.name &&
              !cells.club
            ) {
              cells = {
                ...pending.cells,
                ...cells,
              };

              pending = null;
            }
          }
        }

        // ------------------------------------------
        // Zeilenumbrüche innerhalb des Namens
        // oder Vereins berücksichtigen
        // ------------------------------------------

        if (!rank(cells.overall)) {
          const keys = Object.keys(cells);

          if (
            previousRow &&
            previousY - l.y <= 14 &&
            keys.length &&
            keys.every((k) => k === 'name' || k === 'club')
          ) {
            if (cells.name) {
              previousRow.name = clean(previousRow.name + ' ' + cells.name);
            }

            if (cells.club) {
              previousRow.club = clean(previousRow.club + ' ' + cells.club);
            }

            previousY = l.y;
          } else {
            previousRow = null;
          }

          continue;
        }

        // Unvollständige Ergebniszeile am Seitenende
        // für die nächste Seite zwischenspeichern.

        if (cells.name && rank(cells.number) && !cells.time && l.y < 100) {
          pending = {
            cells,
            page: i,
            confirmed: false,
          };
        }

        if (
          !cells.name ||
          !rank(cells.number) ||
          !timePattern.test(cells.time || '')
        ) {
          previousRow = null;
          continue;
        }

        // ------------------------------------------
        // Ergebniszeile erstellen
        // ------------------------------------------

        const r = {
          contest,

          name: cells.name,

          club: cells.club || '',

          distance: extractDistance(contest),

          time: time(cells.time),

          ak: (cells.ak || '').replace(/^([MW])\s+(\d+)$/i, '$1$2'),

          akrank: rank(cells.akrank),

          gender: rank(cells.gender),

          overall: rank(cells.overall),

          number: cells.number || '',
        };

        // ------------------------------------------
        // Geschlechtsspezifische Ergebnislisten
        // ------------------------------------------

        // "Pl." ist hier die Platzierung innerhalb
        // des jeweiligen Geschlechts.
        // Keine Gesamtplatzierung daraus ableiten.

        const genderSpecific =
          /(?:^|\s)[-–]\s*[MW]\s*(?:\(|$)/i.test(contest) ||
          /\b(?:Männer|Frauen|männlich|weiblich)\b/i.test(contest);

        if (genderSpecific) {
          r.gender = r.gender || r.overall;

          r.overall = '';
        } else if (listType !== 'Gesamt') {
          r.overall = '';
        }

        all.push(r);

        previousRow = r;
        previousY = l.y;
      }
    }

    // Namen erst nach dem Zusammensetzen
    // umgebrochener Zeilen formatieren und
    // mit den gespeicherten Listen abgleichen.

    for (const r of all) {
      r.name = nameFix(r.name);

      r.reason = match(r.name, r.club);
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

      supplementStatus('');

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
    heads.map((h) => `<th>${esc(t(h))}</th>`).join('') +
    `<th>${esc(t('match'))}</th><th></th></tr></thead><tbody>` +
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
            ${k === 'distance' ? `placeholder="${esc(t('distance_hint'))}"` : ''}
          >
        </td>`
            )
            .join('') +
          `<td>${esc(({Verein: t('club'), 'Name – prüfen': t('name_check'), Manuell: t('manual')})[r.reason] || r.reason)}</td>` +
          `<td>
        <button
          data-remove="${i}"
          title="${esc(t('remove'))}"
          aria-label="${esc(t('remove'))}"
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
        label: t('results'),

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

    if (i < rows.length - 1) {
      html.push('');
    }
  });

  html.push(
    '  </tbody>',

    '</table>'
  );

  // ----------------------------------------------
  // Tags
  // ----------------------------------------------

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

    // --------------------------------------------
    // Ergebnislink
    // --------------------------------------------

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
    supplementStatus('Zum Ergänzen der Tabelle bitte „Fehlende Angaben ergänzen“ wählen.');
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

  supplementStatus('');

  clearTimeout(copyTimer);

  $('copy').innerHTML = '<i class="fa-solid fa-copy"></i> ' + t('copy_button');

  render();

  log('Bereit.');
};

// ==================================================
// INITIALISIERUNG
// ==================================================

render();

// Refresh translated labels and output without losing imported or edited rows.
window.addEventListener('race-language-change', () => {
  log(lastLog);
  supplementStatus(lastSupplement);
  clearTimeout(copyTimer);
  $('copy').innerHTML = '<i class="fa-solid fa-copy"></i> ' + t('copy_button');
  render();
});
log(lastLog);
