// ==================================================
// Hilfsfunktionen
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
  s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

// ==================================================
// TSG-Vereinsnamen
// ==================================================

const defaults = `TSG Kaiserslautern
TSG 1861 Kaiserslautern
TSG 1861 KL
TSG KL
TSG Kaiserslautern Laufabteilung
TSG 1861 Kaiserslautern e.V.`;

$('clubs').value = localStorage.getItem('rr-clubs') || defaults;

// ==================================================
// TSG-Läufer*innen
// ==================================================

const defaultNames = `Alois Berg
Andrea Scheck
Caroline Lassueur
Chiara Schwarz
Gunter Malle
Manfred Stülpner
Markus Däuwel
Marvin Schulte
Matthias Göttel
Maximilian Schmitt
Sascha Henninger
Sascha Jeric
Thorsten Weber
Udo Kaiser
Ute Hodapp-Malle
Werner Nesseler`;

const savedNames = localStorage.getItem('rr-names');

const oldNames = `Andrea Scheck
Caroline Lassueur
Chiara Schwarz
Gunter Malle
Markus Däuwel
Maximilian Schmitt
Sascha Henninger
Sascha Jeric
Udo Kaiser
Ute Hodapp-Malle`;

$('names').value =
  savedNames === null || savedNames.trim() === oldNames
    ? defaultNames
    : savedNames
        .split(/\r?\n/)
        .filter(
          (name) =>
            ![
              'Marius Wendland',
              'Marina Amico',
              'Helene Bauer',
              'Oliver Griebel',
            ].includes(name.trim())
        )
        .join('\n');

$('save').onclick = () => {
  localStorage.setItem('rr-clubs', $('clubs').value);
  localStorage.setItem('rr-names', $('names').value);
  log('Liste gespeichert.');
};

// ==================================================
// Ergebnisspeicher und Tabellenstruktur
// ==================================================

let rows = [];

const log = (s) => ($('log').textContent = s);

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

// ==================================================
// Identifikation der TSG-Läufer*innen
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
// Formatierung von Zeiten und Namen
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
// Erkennung von Ergebniszeilen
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
      !/^\d+\.?\s/.test(line) &&
      /\b(?:km|\d{3,5}\s*m)\b/i.test(line) &&
      !line.includes('Zeit')
    ) {
      contest = line;
      counts = {};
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
        time: time(m[7]),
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
          time: time(m[6]),
        };
      }
    }

    if (!r) continue;

    // Geschlechterplatzierung berechnen

    let g = r.ak.startsWith('M') ? 'M' : 'W';

    r.gender = String((counts[g] = (counts[g] || 0) + 1));

    // Distanz erkennen

    r.distance =
      contest.match(/(\d+(?:[,.]\d+)?)\s*km/i)?.[0] ||
      (contest.match(/(\d{3,5})\s*m\b/i)
        ? String(Number(contest.match(/(\d{3,5})\s*m\b/i)[1]) / 1000).replace(
            '.',
            ','
          ) + ' km'
        : $('distance').value);

    // TSG-Zugehörigkeit prüfen

    r.reason = match(r.name, r.club);

    all.push(r);
  }

  return all;
}

// ==================================================
// PDF-Dateien lesen (PDF.js)
// ==================================================

async function pdfLines(data) {
  const pdfjs = await import(
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs'
  );

  pdfjs.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

  const doc = await pdfjs.getDocument({ data }).promise;

  let lines = [];

  for (let i = 1; i <= doc.numPages; i++) {
    let p = await doc.getPage(i);
    let c = await p.getTextContent();

    let groups = [];

    for (let item of c.items) {
      if (!item.str?.trim()) continue;

      let y = item.transform[5];

      let g = groups.find((g) => Math.abs(g.y - y) < 2);

      if (!g) {
        groups.push((g = { y, items: [] }));
      }

      g.items.push(item);
    }

    for (let g of groups.sort((a, b) => b.y - a.y)) {
      let end = null;
      let s = '';

      for (let t of g.items.sort((a, b) => a.transform[4] - b.transform[4])) {
        let x = t.transform[4];

        s += (end === null ? '' : x - end > 8 ? '  ' : ' ') + t.str.trim();

        end = x + t.width;
      }

      lines.push(s);
    }
  }

  return lines;
}

async function loadPDF(data) {
  let lines = await pdfLines(data);
  let all = parseLines(lines);

  if (!$('title').value) {
    $('title').value = lines[0] || '';
  }

  return {
    all,
    matched: all.filter((r) => r.reason),
  };
}

// ==================================================
// Lokaler PDF-Import
// ==================================================

$('import').onclick = async () => {
  try {
    let files = [...$('pdf').files];

    if (!files.length) {
      throw Error('Bitte PDF auswählen.');
    }

    let out = [];
    let total = 0;

    for (let f of files) {
      log('Lese ' + f.name);

      let a = await loadPDF(new Uint8Array(await f.arrayBuffer()));

      total += a.all.length;

      out.push(...a.matched);
    }

    rows = out;

    render();

    log(
      `${total} erkannte Ergebniszeilen; ` +
        `${rows.length} TSG-Treffer. ` +
        `PDF-Format und berechnete M-F-Plätze prüfen. ` +
        `Nicht erkannte Zeilen können fehlen.`
    );
  } catch (e) {
    log('Import fehlgeschlagen: ' + e.message);
  }
};

// ==================================================
// Online-Import von my.raceresult.com
// ==================================================

$('online').onclick = async () => {
  try {
    let u = new URL($('url').value);

    if (u.protocol !== 'https:' || u.hostname !== 'my.raceresult.com') {
      throw Error('Bitte eine HTTPS-URL von my.raceresult.com eingeben.');
    }

    log('Prüfe direkten Zugriff …');

    let res = await fetch(u, {
      credentials: 'omit',
    });

    if (!res.ok) {
      throw Error('HTTP ' + res.status);
    }

    let type = res.headers.get('content-type') || '';

    if (!type.includes('pdf')) {
      throw Error(
        'Diese URL liefert keine direkt lesbare PDF-Ergebnisliste. ' +
          'Dynamische Ergebnislisten sind noch nicht unterstützt.'
      );
    }

    let a = await loadPDF(new Uint8Array(await res.arrayBuffer()));

    rows = a.matched;

    render();

    log(`${rows.length} Treffer. Bitte prüfen.`);
  } catch (e) {
    log(
      'URL-Import nicht möglich: ' +
        e.message +
        ' Bitte PDF-Ergebnisliste herunterladen und importieren.'
    );
  }
};

// ==================================================
// Bearbeitbare Ergebnistabelle
// ==================================================

function render() {
  $('edit').innerHTML =
    '<thead><tr>' +
    heads.map((h) => `<th>${h}</th>`).join('') +
    '<th>Treffer</th><th></th></tr></thead>' +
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
            value="${esc(r[k])}">
        </td>`
            )
            .join('') +
          `<td>${esc(r.reason)}</td>` +
          `<td>
        <button data-remove="${i}">×</button>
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
  if (e.target.dataset.remove !== undefined) {
    rows.splice(Number(e.target.dataset.remove), 1);

    render();
  }
};

// Ergebniszeile hinzufügen

$('add').onclick = () => {
  rows.push({
    distance: $('distance').value,
    reason: 'Manuell',
  });

  render();
};

// ==================================================
// WordPress-HTML generieren
// ==================================================

function output() {
  let html =
    '<table class="race-results-table" ' +
    'style="width:100%;border-collapse:collapse;font-size:14px">' +
    '<thead>' +
    '<tr style="background:#333;color:#fff">' +
    ['Wer', 'Was', 'Zeit', 'AK']
      .map((h) => `<td style="padding:7px">${h}</td>`)
      .join('') +
    '<td colspan="3" style="padding:7px">' +
    'Platz: AK/M-F/GES' +
    '</td>' +
    '</tr>' +
    '</thead>' +
    '<tbody>' +
    rows
      .map(
        (r, i) =>
          `<tr style="background:${i % 2 ? '#fff' : '#ececec'};${
            $('podium').checked && [1, 2, 3].includes(Number(r.akrank))
              ? 'font-weight:bold'
              : ''
          }">` +
          fields
            .map(
              (k) =>
                `<td style="padding:7px">${esc(
                  r[k] || (k === 'distance' ? $('distance').value : '–')
                )}</td>`
            )
            .join('') +
          '</tr>'
      )
      .join('') +
    '</tbody>' +
    '</table>' +
    '<p>' +
    // Wettkampf-Tags

    $('tags')
      .value.split(',')
      .filter((x) => x.trim())
      .map(
        (x) =>
          `<span class="race-tag"
          style="display:inline-block;
                 background:#f5f5f5;
                 border:1px solid #ccc;
                 border-radius:4px;
                 padding:6px 10px;
                 text-transform:uppercase;
                 font-size:12px;
                 font-weight:bold;
                 margin-right:8px">${esc(x.trim())}</span>`
      )
      .join('') +
    // Ergebnislinks mit Font Awesome

    $('links')
      .value.split('\n')
      .map((l) => {
        let [label, url] = l.split('|').map((x) => x.trim());

        if (!url || !/^https?:\/\//i.test(url)) {
          return '';
        }

        return `<a class="race-link"
          style="font-weight:bold;color:inherit"
          href="${esc(url)}"
          target="_blank"
          rel="noopener noreferrer"><i class="fa-solid fa-link"></i> ${esc(
            label
          )}</a>`;
      })
      .filter(Boolean)
      .join(' · ') +
    '</p>';

  // WordPress-Vorschau

  $('preview').innerHTML = '<h4>' + esc($('title').value) + '</h4>' + html;

  // HTML-Code zum Kopieren

  $('code').value = html;
}

// ==================================================
// Vorschau automatisch aktualisieren
// ==================================================

for (let id of ['title', 'distance', 'tags', 'links', 'podium']) {
  $(id).oninput = output;
}

// ==================================================
// HTML-Code kopieren
// ==================================================

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('code').value);

    $('copy').textContent = 'HTML kopiert';

    setTimeout(() => ($('copy').textContent = 'HTML kopieren'), 1500);
  } catch {
    $('code').select();

    log('Bitte markierten HTML-Code manuell kopieren.');
  }
};

// ==================================================
// Initialisierung
// ==================================================

render();
