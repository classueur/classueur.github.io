// Browser storage is separate from the Chrome extension's storage.

const websiteStorage = {
  async get(keys) {
    const result = {};

    for (const key of keys) {
      try {
        const value = localStorage.getItem('parkrun-public-v1-' + key);

        if (value !== null) {
          result[key] = JSON.parse(value);
        }
      } catch (error) {
        console.warn('Speichern nicht verfügbar:', error);
      }
    }

    return result;
  },

  async set(values) {
    for (const [key, value] of Object.entries(values)) {
      localStorage.setItem('parkrun-public-v1-' + key, JSON.stringify(value));
    }
  },
};

const $ = (id) => document.getElementById(id);

const group = 'https://www.parkrun.com.de/seewoog/groups/28497/';

const baseline = [];

const norm = (s) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('de');

const esc = (s) =>
  String(s).replace(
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

const pct = (n) => (n == null ? '–' : n.toFixed(2).replace('.', ',') + '%');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function page(url) {
  const response = await fetch(url, {
    credentials: 'omit',
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw Error('HTTP ' + response.status);
  }

  const doc = new DOMParser().parseFromString(
    await response.text(),
    'text/html'
  );

  if (
    !doc.querySelector('#content') &&
    /verify you are human|checking your browser|just a moment|captcha|mensch.*bestätigen/i.test(
      doc.body?.textContent || doc.title
    )
  ) {
    throw Error('HTTP 403 – mögliche Sicherheitsprüfung');
  }

  return doc;
}

function parse(doc) {
  const heading = doc.querySelector('#content h2, #content h1');

  const table = [...doc.querySelectorAll('table')].find((t) =>
    /Zusammenfassung der Statistiken|summary of statistics|summary statistics|statistics summary|summary stats|stats summary|summary of stats/i.test(
      t.caption?.textContent || ''
    )
  );

  if (!heading || !table) {
    throw Error('Name oder Statistiktabelle fehlt');
  }

  let name = heading.textContent.replace(/\(A\d+\)/g, '').trim();

  name =
    baseline.find((r) => norm(r.name) === norm(name))?.name ||
    name
      .toLocaleLowerCase('de')
      .replace(/(^|[\s-])\p{L}/gu, (s) => s.toLocaleUpperCase('de'));

  const stats = {};

  for (const row of table.querySelectorAll('tbody tr')) {
    const cells = row.cells;

    if (cells.length < 2) {
      continue;
    }

    const label = cells[0].textContent.replace(/\s+/g, '').toLowerCase();

    stats[label] = cells[1].textContent.trim();
  }

  let pb = stats.zeit || stats.time || '';

  if (/^\d{1,2}:\d{2}$/.test(pb)) {
    pb = '00:' + pb.padStart(5, '0');
  }

  const age = parseFloat(
    (
      stats.alterskorrigierteleistung ||
      stats.agegrade ||
      stats.agegrading ||
      stats.agegradedscore ||
      ''
    ).replace(',', '.')
  );

  const gender = Number(
    stats.positionnachgeschlecht ||
      stats.genderposition ||
      stats.genderpos ||
      stats.positiongender
  );

  const overall = Number(
    stats.positioninsgesamt ||
      stats.overallposition ||
      stats.positionoverall ||
      stats.position
  );

  if (
    !/^\d{2}:\d{2}:\d{2}$/.test(pb) ||
    !Number.isFinite(age) ||
    !Number.isInteger(gender) ||
    gender < 1 ||
    !Number.isInteger(overall) ||
    overall < 1
  ) {
    throw Error('Ungültige Statistik: ' + name);
  }

  return { name, pb, age, gender, overall };
}

let current = [];
let extras = [];
let excluded = [];
let busy = false;

let interrupted = false;
let activityDone = 0;
let activityTotal = 0;
let activityWarnings = 0;

function activityLog(message, kind = '') {
  const el = document.createElement('div');

  el.className = kind;

  el.textContent =
    new Date().toLocaleTimeString('de-DE') +
    '  ' +
    (kind === 'ok' ? '✓ ' : kind === 'warning' ? '⚠ ' : '› ') +
    message;

  $('activityLog').append(el);
  $('activityLog').scrollTop = $('activityLog').scrollHeight;

  if (kind === 'warning') {
    activityWarnings++;
  }
}

function activityProgress() {
  $('activityCount').textContent = activityTotal
    ? activityDone + ' / ' + activityTotal + ' bearbeitet'
    : '';

  if (activityTotal) {
    $('activityProgress').max = activityTotal;
    $('activityProgress').value = activityDone;
  } else {
    $('activityProgress').removeAttribute('value');
  }
}

function activityStart() {
  interrupted = false;
  activityDone = 0;
  activityTotal = 0;
  activityWarnings = 0;

  $('activity').dataset.state = 'running';
  $('activityTitle').textContent = 'Aktualisierung läuft …';
  $('activityLog').replaceChildren();
  $('run').textContent = 'Aktualisierung läuft …';

  activityProgress();
  activityLog('Aktualisierung gestartet');
}

function activityFinish() {
  const incomplete = activityWarnings > 0 || activityDone < activityTotal;

  $('activity').dataset.state = incomplete ? 'warning' : 'done';

  $('activityTitle').textContent = interrupted
    ? 'Aktualisierung unterbrochen'
    : incomplete
    ? 'Beendet – Hinweise prüfen'
    : 'Aktualisierung abgeschlossen';

  $('run').textContent = 'Ergebnisse aktualisieren';

  if (!activityTotal) {
    $('activityProgress').value = 0;
  }

  activityLog(
    'Abfrage beendet: ' +
      activityDone +
      ' von ' +
      activityTotal +
      ' bearbeitet, ' +
      activityWarnings +
      ' Warnungen.',
    incomplete ? '' : 'ok'
  );
}

const profile = (id) => new URL('/seewoog/parkrunner/' + id + '/', group).href;

function runnerId(value) {
  const v = value.trim();

  if (/^A?\d+$/i.test(v)) {
    return v.replace(/^A/i, '');
  }

  try {
    const u = new URL(v);

    if (
      u.protocol === 'https:' &&
      /(^|\.)parkrun\.(com\.de|org\.uk|co\.at|com|us|ca|com\.au|co\.nz|fr|pl|ie|it|dk|se|no|fi|nl|jp|co\.za)$/.test(
        u.hostname
      )
    ) {
      const match = u.pathname.match(/\/parkrunner\/(\d+)(?:\/all)?\/?$/);

      if (match) {
        return match[1];
      }
    }
  } catch {}

  throw Error('Bitte eine gültige parkrun-ID oder Profil-URL eingeben.');
}

function nameCell(r) {
  return r.url
    ? '<a class="parkruns-link" href="' +
        esc(r.url) +
        '" target="_blank" rel="noopener noreferrer">' +
        esc(r.name) +
        '</a>'
    : esc(r.name);
}

function showExtras() {
  const list = $('extraList');

  list.replaceChildren();

  for (const e of extras) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    const b = document.createElement('button');

    a.href = profile(e.id);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = (e.name ? e.name + ' · ' : '') + 'A' + e.id;

    b.textContent = 'Entfernen';
    b.disabled = busy;

    b.onclick = async () => {
      if (busy) {
        return;
      }

      extras = extras.filter((x) => x.id !== e.id);

      excluded = [...new Set([...excluded, e.id])];

      await websiteStorage.set({ extras, excluded });

      showExtras();

      $('copy').disabled = true;
      $('csv').disabled = true;

      disableOther();

      $('extraStatus').textContent =
        'Entfernt. Bitte Ergebnisse aktualisieren.';
    };

    li.append(a, ' ', b);
    list.append(li);
  }
}

const ready = websiteStorage.get(['extras', 'excluded']).then(async (data) => {
  excluded = data.excluded || [];

  extras = [
    ...new Map(
      [
        ...baseline.map((r) => ({
          id: r.id,
          name: r.name,
        })),
        ...(data.extras || []),
      ].map((e) => [e.id, e])
    ).values(),
  ].filter((e) => !excluded.includes(e.id));

  await websiteStorage.set({ extras, excluded });

  showExtras();
});

$('extraForm').onsubmit = async (event) => {
  event.preventDefault();

  await ready;

  if (busy) {
    return;
  }

  try {
    const id = runnerId($('extraInput').value);

    if (extras.some((e) => e.id === id)) {
      throw Error('Bereits hinzugefügt.');
    }

    excluded = excluded.filter((x) => x !== id);

    extras.push({
      id,
      name: baseline.find((r) => r.id === id)?.name,
    });

    await websiteStorage.set({ extras, excluded });

    showExtras();

    $('copy').disabled = true;
    $('csv').disabled = true;

    disableOther();

    $('extraInput').value = '';

    $('extraStatus').textContent =
      'Gespeichert. Bitte Ergebnisse aktualisieren.';
  } catch (error) {
    $('extraStatus').textContent = error.message;
  }
};

function render(rows) {
  current = rows;

  $('rows').innerHTML = rows
    .map(
      (r) =>
        '<tr>' +
        [
          '<td>' + nameCell(r) + '</td>',
          ...[r.count ?? '–', r.pb, pct(r.age), r.gender, r.overall].map(
            (v) => '<td>' + esc(v) + '</td>'
          ),
        ].join('') +
        '</tr>'
    )
    .join('');

  $('html').value =
    '<table class="parkruns-table">\n' +
    '<thead>\n' +
    '<tr class="parkruns-header">\n' +
    '  <td>Wer</td>\n' +
    '  <td>Anzahl parkruns</td>\n' +
    '  <td>PB</td>\n' +
    '  <td>alterskorrigierte Leistung</td>\n' +
    '  <td colspan="2">Beste Platzierung: M-F/GES</td>\n' +
    '</tr>\n' +
    '</thead>\n' +
    '<tbody>\n' +
    rows
      .map(
        (r) =>
          '<tr>\n' +
          [
            '  <td>' + nameCell(r) + '</td>',
            ...[r.count ?? '–', r.pb, pct(r.age), r.gender, r.overall].map(
              (v) => '  <td>' + esc(v) + '</td>'
            ),
          ].join('\n') +
          '\n</tr>'
      )
      .join('\n') +
    '\n</tbody>\n' +
    '</table>';
}

$('run').onclick = async () => {
  await ready;

  if (busy) {
    return;
  }

  busy = true;

  activityStart();

  $('add').disabled = true;
  $('run').disabled = true;

  showExtras();

  $('copy').disabled = true;
  $('csv').disabled = true;

  disableOther();

  try {
    await refreshAll();
  } catch (error) {
    $('status').textContent = 'Fehler: ' + error.message;
    activityLog(error.message, 'warning');
  } finally {
    activityFinish();

    busy = false;

    $('add').disabled = false;
    $('run').disabled = false;

    showExtras();
  }
};

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('html').value);

    $('copy').textContent = 'HTML kopiert';

    setTimeout(() => {
      $('copy').textContent = 'HTML kopieren';
    }, 1800);
  } catch {
    $('html').focus();
    $('html').select();

    $('copy').textContent = 'Bitte markierten Code kopieren';

    setTimeout(() => {
      $('copy').textContent = 'HTML kopieren';
    }, 3500);
  }
};

$('csv').onclick = () => {
  const data =
    '\ufeffWer;Anzahl parkruns;PB;Alterskorrigierte Leistung;M-F;GES\r\n' +
    current
      .map((r) =>
        [r.name, r.count ?? '–', r.pb, pct(r.age), r.gender, r.overall]
          .map((v) => '"' + String(v).replace(/"/g, '""') + '"')
          .join(';')
      )
      .join('\r\n');

  const url = URL.createObjectURL(
    new Blob([data], {
      type: 'text/csv;charset=utf-8',
    })
  );

  const a = document.createElement('a');

  a.href = url;
  a.download = 'seewoog.csv';
  a.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
// Other venues: discover links on each runner's overall statistics page.

const allowedHost = (h) =>
  /^www\.parkrun\.(com\.de|org\.uk|co\.at|com|us|ca|com\.au|co\.nz|fr|pl|ie|it|dk|se|no|fi|nl|jp|co\.za|my|sg|lt)$/.test(
    h
  );

const distances = {
  alstervorland: '5 km',
  traumschleifebaerenbachpfad: '5,2 km',
  dietenbach: '5,2 km',
  donauradweg: '5 km',
  dreilaendergarten: '5,3 km',
  ebenberg: '5 km',
  heslington: '5 km',
  westpark: '5 km',
};

const venueNames = {
  alstervorland: 'Alstervorland Parkrun',
  traumschleifebaerenbachpfad: 'Parkrun in Baumholder',
  dietenbach: 'Dietenbach Parkrun',
  donauradweg: 'Donauradweg Parkrun',
  dreilaendergarten: 'Dreiländergarten Parkrun',
  ebenberg: 'Ebenberg Parkrun',
  heslington: 'Heslington Parkrun',
  westpark: 'Westpark Parkrun',
};

function disableOther() {
  $('otherOverride').hidden = true;

  $('otherCopy').disabled = true;
  $('otherCsv').disabled = true;

  $('otherStatus').textContent = 'Bitte Ergebnisse aktualisieren.';
}

function discoverVenues(doc, base, id) {
  const found = new Map();

  for (const a of doc.querySelectorAll('#content a[href]')) {
    let u;

    try {
      u = new URL(a.getAttribute('href'), base);
    } catch {
      continue;
    }

    if (u.protocol !== 'https:' || !allowedHost(u.hostname)) {
      continue;
    }

    const m = u.pathname.match(/^\/([a-z0-9-]+)\/parkrunner\/(\d+)\/?$/i);

    const event = u.pathname.match(/^\/([a-z0-9-]+)\/results(?:\/\d+)?\/?$/i);

    if (m && m[2] !== id) {
      continue;
    }

    const slug = (m || event)?.[1];

    if (!slug) {
      continue;
    }

    const key = u.hostname + '/' + slug;

    const name = a.textContent.trim().replace(/\s+/g, ' ');

    const old = found.get(key);

    found.set(key, {
      slug,

      venueUrl: u.origin + '/' + slug + '/',

      url: u.origin + '/' + slug + '/parkrunner/' + id + '/',

      venue:
        venueNames[slug] ||
        (name && !/^\d+$/.test(name) ? name : old?.venue || slug),
    });
  }

  return [...found.values()];
}

const otherKey = (r) => r.id + '|' + r.slug;

function knownVenue(slug, id) {
  const host =
    slug === 'heslington'
      ? 'www.parkrun.org.uk'
      : slug === 'donauradweg'
      ? 'www.parkrun.co.at'
      : 'www.parkrun.com.de';

  const venueUrl = 'https://' + host + '/' + slug + '/';

  return {
    slug,
    venueUrl,
    url: venueUrl + 'parkrunner/' + id + '/',
    venue: venueNames[slug] || slug,
  };
}

const otherBaseline = [];

const sortVenue = (r) =>
  r.slug === 'traumschleifebaerenbachpfad' ? 'Baumholder' : r.venue;

const otherPct = (n) => (n == null ? '–' : pct(n));

let otherCurrent = [];

function otherCells(r) {
  return [
    nameCell(r),

    '<a class="parkruns-link" href="' +
      esc(r.venueUrl) +
      '" target="_blank" rel="noopener noreferrer">' +
      esc(r.venue) +
      '</a>' +
      (r.distance ? ', ' + esc(r.distance) : ''),

    esc(r.count ?? '–'),
    esc(r.pb),
    esc(otherPct(r.age)),
    esc(r.gender),
    esc(r.overall),
  ];
}

function renderOther(rows) {
  otherCurrent = rows;

  const groups = new Map();

  for (const r of rows) {
    if (!groups.has(r.venueUrl)) {
      groups.set(r.venueUrl, []);
    }

    groups.get(r.venueUrl).push(r);
  }

  const header =
    '<tr class="parkruns-header">' +
    '<td>Wer</td>' +
    '<td>Wo</td>' +
    '<td>Anzahl parkruns</td>' +
    '<td>PB</td>' +
    '<td>alterskorrigierte Leistung</td>' +
    '<td colspan="2">Beste Platzierung: M-F/GES</td>' +
    '</tr>';

  const body = (rs) =>
    rs
      .map(
        (r) =>
          '<tr>' +
          otherCells(r)
            .map((c) => '<td>' + c + '</td>')
            .join('') +
          '</tr>'
      )
      .join('\n');

  $('otherTable').innerHTML = [...groups.values()]
    .map((rs) => '<tbody>' + header + body(rs) + '</tbody>')
    .join('');

  $('otherHtml').value =
    '<table class="parkruns-table">\n' +
    [...groups.values()]
      .map((rs) => '<tbody>\n' + header + '\n' + body(rs) + '\n</tbody>')
      .join('\n') +
    '\n</table>';
}

function normalizeTime(raw) {
  const m = raw.trim().match(/^(?:(\d+):)?(\d{1,3}):(\d{2})$/);

  if (!m) {
    return null;
  }

  const h = Number(m[1] || 0);
  const min = Number(m[2]);
  const sec = Number(m[3]);

  if (sec >= 60 || (m[1] && min >= 60)) {
    return null;
  }

  const total = h * 3600 + min * 60 + sec;

  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

function parseHistory(doc, id) {
  const heading = [...doc.querySelectorAll('#content h2')].find((h) =>
    h.textContent.includes('(A' + id + ')')
  );

  const table = [...doc.querySelectorAll('table')].find((t) => {
    const headings = [...t.querySelectorAll('thead th')].map((x) =>
      norm(x.textContent)
    );

    return (
      headings.length === 7 &&
      /standort|event/.test(headings[0]) &&
      /laufdatum|run date|event date/.test(headings[1]) &&
      /zeit|time/.test(headings[4])
    );
  });

  if (!heading || !table) {
    throw Error('Vollständige Ergebnistabelle fehlt');
  }

  const name =
    baseline.find((r) => r.id === id)?.name ||
    heading.textContent.replace(/\(A\d+\)/g, '').trim();

  const venues = new Map();

  let count = 0;

  for (const row of table.querySelectorAll('tbody tr')) {
    const cells = row.cells;

    if (cells.length !== 7) {
      throw Error('Ungültige Ergebniszeile');
    }

    const link = cells[0].querySelector('a[href]');

    if (!link) {
      throw Error('Standortlink fehlt');
    }

    const u = new URL(link.getAttribute('href'), group);

    const match = u.pathname.match(/^\/([a-z0-9-]+)\/results\/?$/i);

    if (!match || u.protocol !== 'https:' || !allowedHost(u.hostname)) {
      throw Error('Unbekannter Standort: ' + u.href);
    }

    const slug = match[1];
    const venueUrl = u.origin + '/' + slug + '/';

    const raw = cells[4].textContent.trim();
    const pb = normalizeTime(raw);

    const age = parseFloat(cells[5].textContent.trim().replace(',', '.'));

    const overall = Number(cells[3].textContent.trim());

    if (!pb || !Number.isInteger(overall) || overall < 1) {
      throw Error(
        'Ungültiges Ergebnis: ' +
          link.textContent.trim() +
          ' | ' +
          cells[1].textContent.trim() +
          ' | Zeit=' +
          JSON.stringify(raw) +
          ' | AK=' +
          JSON.stringify(cells[5].textContent.trim()) +
          ' | Platz=' +
          JSON.stringify(cells[3].textContent.trim())
      );
    }

    const old = venues.get(venueUrl);

    if (old) {
      old.pb = pb < old.pb ? pb : old.pb;

      if (Number.isFinite(age)) {
        old.age = old.age == null ? age : Math.max(age, old.age);
      }

      old.overall = Math.min(overall, old.overall);
      old.count++;
    } else {
      venues.set(venueUrl, {
        id,
        name,
        slug,
        venueUrl,

        url: venueUrl + 'parkrunner/' + id + '/',

        venue: venueNames[slug] || link.textContent.trim() + ' Parkrun',

        distance: distances[slug] || '',

        pb,

        age: Number.isFinite(age) ? age : null,

        overall,

        count: 1,
      });
    }

    count++;
  }

  const total = [...doc.querySelectorAll('#content h3')]
    .map((h) =>
      h.textContent.match(
        /(\d+)\s+parkruns?\s+insgesamt|(?:total\s+)?(\d+)\s+parkruns?\s+total/i
      )
    )
    .find(Boolean);

  if (total && Number(total[1] || total[2]) !== count) {
    throw Error('Anzahl Ergebnisse stimmt nicht überein');
  }

  if (!count) {
    throw Error('Keine Ergebnisse');
  }

  return [...venues.values()];
}

function genderOnly(doc) {
  for (const table of doc.querySelectorAll('table')) {
    if (
      !/Zusammenfassung der Statistiken|summary of statistics|summary statistics|statistics summary|summary stats|stats summary|summary of stats/i.test(
        table.caption?.textContent || ''
      )
    ) {
      continue;
    }

    for (const row of table.querySelectorAll('tbody tr')) {
      const cells = row.cells;

      const label = cells[0]?.textContent.replace(/\s+/g, '').toLowerCase();

      if (
        /^(positionnachgeschlecht|genderposition|genderpos|positiongender)$/.test(
          label
        )
      ) {
        const n = Number(cells[1]?.textContent.trim());

        if (Number.isInteger(n) && n > 0) {
          return n;
        }
      }
    }
  }

  throw Error('Geschlechterplatzierung fehlt');
}

async function refreshAll() {
  const { previous, previousOther } = await websiteStorage.get([
    'previous',
    'previousOther',
  ]);

  const oldSea = [
    ...new Map(
      [...baseline, ...(previous || [])].map((r) => [r.id, r])
    ).values(),
  ];

  const oldOther = new Map(
    [...otherBaseline, ...(previousOther || [])].map((r) => [otherKey(r), r])
  );

  const sea = new Map(
    oldSea
      .filter((r) => !excluded.includes(r.id))
      .map((r) => [
        r.id,
        {
          ...r,
          url: profile(r.id),
        },
      ])
  );

  const other = new Map(
    [...oldOther].filter(([, r]) => !excluded.includes(r.id))
  );

  const errors = [];
  const otherErrors = [];
  const changes = [];
  const otherChanges = [];

  let stopped = false;

  const ids = new Set(extras.map((e) => e.id));

  activityLog('Ausgewählte Läufer*innen zur Abfrage');

  activityTotal = ids.size;
  activityProgress();

  activityLog(activityTotal + ' Läufer*innen zur Abfrage');

  for (const id of ids) {
    if (stopped) {
      break;
    }

    const url = new URL('/parkrunner/' + id + '/all/', group).href;

    const name = extras.find((e) => e.id === id)?.name || id;

    activityLog(name + ' – Gesamtprofil abrufen');

    let venues;

    try {
      await sleep(1000);

      venues = parseHistory(await page(url), id);

      activityLog(name + ' – ' + venues.length + ' Standort(e) gefunden', 'ok');
    } catch (error) {
      const message = name + ' – ' + error.message + ' | ' + url;

      activityLog(message, 'warning');

      errors.push(message);
      otherErrors.push(message);

      activityDone++;
      activityProgress();

      if (/HTTP (401|403|405|429|503)/.test(error.message)) {
        stopped = true;
      }

      continue;
    }

    for (const r of venues) {
      const isSea = r.slug === 'seewoog';

      const old = isSea ? sea.get(id) : other.get(otherKey(r));

      const log = isSea ? errors : otherErrors;
      const delta = isSea ? changes : otherChanges;

      if (r.age == null) {
        activityLog(
          r.name + ' – ' + r.venue + ': AK-Leistung fehlt',
          'warning'
        );

        r.age = old?.age ?? null;

        log.push(
          r.name +
            ' – ' +
            r.venue +
            ': Alterskorrigierte Leistung fehlt; ' +
            'bisheriger Wert oder –'
        );
      }

      r.gender = old?.gender ?? '–';

      if (!stopped) {
        try {
          activityLog(r.name + ' – ' + r.venue + ': M-F abrufen');

          await sleep(1000);

          r.gender = genderOnly(await page(r.url));

          activityLog(r.name + ' – ' + r.venue + ': verarbeitet', 'ok');
        } catch (error) {
          activityLog(
            r.name + ' – ' + r.venue + ': ' + error.message,
            'warning'
          );

          log.push(
            r.name +
              ' – ' +
              r.venue +
              ': ' +
              error.message +
              ' | ' +
              r.url +
              ' (M-F: bisheriger Wert oder –)'
          );

          if (/HTTP (401|403|405|429|503)/.test(error.message)) {
            stopped = true;
          }
        }
      } else {
        log.push(r.name + ' – ' + r.venue + ': M-F nicht abgerufen');
      }

      if (!old) {
        delta.push('Neu: ' + r.name + ' – ' + r.venue);
      } else {
        for (const key of ['pb', 'age', 'gender', 'overall']) {
          if (old[key] !== r[key]) {
            delta.push(
              r.name +
                ' – ' +
                r.venue +
                ' – ' +
                key +
                ': ' +
                old[key] +
                ' → ' +
                r[key]
            );
          }
        }
      }

      if (isSea) {
        sea.set(id, r);
      } else {
        other.set(otherKey(r), r);
      }
    }

    activityDone++;
    activityProgress();
  }

  if (stopped) {
    interrupted = true;

    activityLog(
      'Zugriff verweigert. Keine weiteren Anfragen. ' +
        'Bisherige Ergebnisse bleiben erhalten. HTML-Import möglich.',
      'warning'
    );

    errors.push('Abfrage wegen Zugriffsbeschränkung beendet.');

    otherErrors.push('Abfrage wegen Zugriffsbeschränkung beendet.');
  }

  activityLog('Tabellen sortieren und HTML/CSV vorbereiten');

  const rows = [...sea.values()].sort(
    (a, b) => b.age - a.age || a.name.localeCompare(b.name, 'de')
  );

  const others = [...other.values()].sort(
    (a, b) =>
      sortVenue(a).localeCompare(sortVenue(b), 'de') ||
      (b.age ?? -1) - (a.age ?? -1) ||
      a.name.localeCompare(b.name, 'de')
  );

  render(rows);
  renderOther(others);

  $('changes').textContent =
    [...changes, ...errors].join('\n') || 'Keine Änderungen.';

  $('otherChanges').textContent =
    [...otherChanges, ...otherErrors].join('\n') || 'Keine Änderungen.';

  $('copy').disabled = false;
  $('csv').disabled = false;

  $('otherCopy').disabled = false;
  $('otherCsv').disabled = false;

  $('status').textContent = errors.length
    ? 'Teilweise aktualisiert – bitte Hinweise vor Export prüfen.'
    : '';

  $('otherStatus').textContent = otherErrors.length
    ? 'Teilweise aktualisiert – bitte Hinweise vor Export prüfen.'
    : '';

  await websiteStorage.set({
    previous: rows,
    previousOther: others,
  });
}

$('otherOverride').onclick = () => {
  if (busy) {
    return;
  }

  if (
    confirm(
      'Unvollständige Abfrage: bisherige Werte können veraltet sein. ' +
        'Trotzdem exportieren?'
    )
  ) {
    $('otherCopy').disabled = false;
    $('otherCsv').disabled = false;

    $('otherStatus').textContent =
      'Unvollständiger Export freigegeben; bitte Fehler prüfen.';
  }
};

$('otherCopy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('otherHtml').value);

    $('otherCopy').textContent = 'HTML kopiert';

    setTimeout(() => {
      $('otherCopy').textContent = 'HTML kopieren';
    }, 1800);
  } catch {
    $('otherHtml').focus();
    $('otherHtml').select();

    $('otherCopy').textContent = 'Bitte markierten Code kopieren';

    setTimeout(() => {
      $('otherCopy').textContent = 'HTML kopieren';
    }, 3500);
  }
};

$('otherCsv').onclick = () => {
  const data =
    '\ufeffWer;Wo;Strecke;Anzahl parkruns;PB;' +
    'Alterskorrigierte Leistung;M-F;GES;Profil\r\n' +
    otherCurrent
      .map((r) =>
        [
          r.name,
          r.venue,
          r.distance,
          r.count ?? '–',
          r.pb,
          otherPct(r.age),
          r.gender,
          r.overall,
          r.url,
        ]
          .map((v) => '"' + String(v).replace(/"/g, '""') + '"')
          .join(';')
      )
      .join('\r\n');

  const url = URL.createObjectURL(
    new Blob([data], {
      type: 'text/csv;charset=utf-8',
    })
  );

  const a = document.createElement('a');

  a.href = url;
  a.download = 'andere-parkruns.csv';
  a.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Local import: identify the runner and venue from the saved page.
// No network request is made during the import.

async function savedTables() {
  const { previous, previousOther } = await websiteStorage.get([
    'previous',
    'previousOther',
  ]);

  const sea = new Map(
    [...baseline, ...(previous || [])]
      .filter((r) => !excluded.includes(r.id))
      .map((r) => [
        r.id,
        {
          ...r,
          url: profile(r.id),
        },
      ])
  );

  const other = new Map(
    [...otherBaseline, ...(previousOther || [])]
      .filter((r) => !excluded.includes(r.id))
      .map((r) => [otherKey(r), r])
  );

  return { sea, other };
}

function showSaved(sea, other) {
  const rows = [...sea.values()].sort(
    (a, b) =>
      (b.age ?? -1) - (a.age ?? -1) || a.name.localeCompare(b.name, 'de')
  );

  const others = [...other.values()].sort(
    (a, b) =>
      sortVenue(a).localeCompare(sortVenue(b), 'de') ||
      (b.age ?? -1) - (a.age ?? -1) ||
      a.name.localeCompare(b.name, 'de')
  );

  render(rows);
  renderOther(others);

  $('copy').disabled = false;
  $('csv').disabled = false;
  $('otherCopy').disabled = false;
  $('otherCsv').disabled = false;

  return {
    previous: rows,
    previousOther: others,
  };
}

ready.then(async () => {
  if (busy) {
    return;
  }

  const { sea, other } = await savedTables();

  if (!busy) {
    showSaved(sea, other);

    $('status').textContent =
      'Gespeicherte Ergebnisse – noch nicht aktuell geprüft.';

    $('otherStatus').textContent =
      'Gespeicherte Ergebnisse – noch nicht aktuell geprüft.';
  }
});

function parseVenueSummary(doc, id) {
  const heading = [...doc.querySelectorAll('#content h1, #content h2')].find(
    (h) => h.textContent.includes('(A' + id + ')')
  );

  const table = [...doc.querySelectorAll('table')].find((t) => {
    const headings = [...t.querySelectorAll('thead th')].map((h) =>
      norm(h.textContent)
    );

    return (
      /standort|event/.test(headings[0] || '') &&
      /parkruns|runs/.test(headings[1] || '') &&
      /geschlecht|gender/.test(headings[2] || '') &&
      /zeit|time/.test(headings[4] || '')
    );
  });

  if (!heading || !table) {
    throw Error('Standortzusammenfassung fehlt');
  }

  const name = heading.textContent.replace(/\(A\d+\)/g, '').trim();

  const results = [];

  for (const row of table.querySelectorAll('tbody tr')) {
    const cells = row.cells;

    const link = cells[0]?.querySelector('a[href]');

    if (!link || cells.length < 5) {
      throw Error('Ungültige Standortzeile');
    }

    const url = new URL(link.getAttribute('href'), group);

    const match = url.pathname.match(/^\/([a-z0-9-]+)\/results\/?$/i);

    if (!match || url.protocol !== 'https:' || !allowedHost(url.hostname)) {
      throw Error('Unbekannter Standort: ' + url.href);
    }

    const slug = match[1];
    const venueUrl = url.origin + '/' + slug + '/';

    const count = Number(cells[1].textContent.trim());
    const gender = Number(cells[2].textContent.trim());
    const overall = Number(cells[3].textContent.trim());
    const pb = normalizeTime(cells[4].textContent);

    if (
      !Number.isInteger(count) ||
      count < 1 ||
      !Number.isInteger(gender) ||
      gender < 1 ||
      !Number.isInteger(overall) ||
      overall < 1 ||
      !pb
    ) {
      throw Error('Ungültige Standortstatistik: ' + link.textContent.trim());
    }

    results.push({
      id,
      name,
      slug,
      venueUrl,

      url: venueUrl + 'parkrunner/' + id + '/',

      venue: venueNames[slug] || link.textContent.trim(),

      distance: distances[slug] || '',

      count,
      gender,
      overall,
      pb,

      // The summary does not contain the best age grading.
      age: null,
    });
  }

  if (!results.length) {
    throw Error('Keine Standortzusammenfassungen gefunden');
  }

  return results;
}

$('importRun').onclick = async () => {
  await ready;

  if (busy) {
    return;
  }

  const files = [...$('importFiles').files];

  if (!files.length) {
    $('importStatus').textContent = 'Bitte HTML-Dateien auswählen.';

    return;
  }

  busy = true;

  activityStart();

  $('run').disabled = true;
  $('add').disabled = true;
  $('importRun').disabled = true;

  showExtras();

  const messages = [];

  try {
    const { sea, other } = await savedTables();

    const inputs = [];

    for (const file of files) {
      try {
        const doc = new DOMParser().parseFromString(
          await file.text(),
          'text/html'
        );

        const heading = [
          ...doc.querySelectorAll('#content h2, #content h1'),
        ].find((element) => /\(A\d+\)/.test(element.textContent));

        const id = heading?.textContent.match(/\(A(\d+)\)/)?.[1];

        if (!id) {
          throw Error('parkrun-ID im Profil nicht erkannt');
        }

        const canonical =
          doc.querySelector('link[rel="canonical"]')?.getAttribute('href') ||
          doc.querySelector('meta[property="og:url"]')?.content ||
          '';

        const match = (canonical + ' ' + file.name).match(
          /(?:\/|_)([a-z0-9-]+)(?:\/|_)parkrunner(?:\/|_)\d+/i
        );

        const history = [...doc.querySelectorAll('table thead')].some(
          (tableHead) =>
            /standort|event/i.test(tableHead.textContent) &&
            /laufdatum|run date|event date/i.test(tableHead.textContent)
        );

        inputs.push({
          file,
          doc,
          id,
          slug: match?.[1],
          history,
        });
      } catch (error) {
        const message = file.name + ': ' + error.message;

        messages.push(message);
        activityLog(message, 'warning');
      }
    }

    activityTotal = files.length;
    activityDone = files.length - inputs.length;

    activityProgress();

    // Complete profiles are processed before location-specific profiles.
    inputs.sort((a, b) => Number(b.history) - Number(a.history));

    for (const input of inputs) {
      try {
        if (input.history) {
          const results = parseHistory(input.doc, input.id);

          for (const result of results) {
            const map = result.slug === 'seewoog' ? sea : other;

            const key =
              result.slug === 'seewoog' ? result.id : otherKey(result);

            const old = map.get(key);

            result.gender = old?.gender ?? '–';
            result.age = result.age ?? old?.age ?? null;

            map.set(key, result);
          }
        } else if (input.doc.querySelector('#event-summary')) {
          const results = parseVenueSummary(input.doc, input.id);

          for (const result of results) {
            const map = result.slug === 'seewoog' ? sea : other;

            const key =
              result.slug === 'seewoog' ? result.id : otherKey(result);

            const old = map.get(key);

            // Keep the age grading from the complete history,
            // if that history has already been imported.
            result.age = old?.age ?? null;

            map.set(key, result);
          }
                } else if (input.doc.querySelector('#event-summary')) {
          const results = parseVenueSummary(input.doc, input.id);

          for (const result of results) {
            const map =
              result.slug === 'seewoog' ? sea : other;

            const key =
              result.slug === 'seewoog'
                ? result.id
                : otherKey(result);

            const old = map.get(key);

            // Keep the age grading from the complete history,
            // if that history has already been imported.
            result.age = old?.age ?? null;

            map.set(key, result);
          }

        } else {
          if (!input.slug) {
            throw Error(
              'Standort nicht erkannt; ' + 'Dateiname muss Standort enthalten'
            );
          }

          const map = input.slug === 'seewoog' ? sea : other;

          const key =
            input.slug === 'seewoog' ? input.id : input.id + '|' + input.slug;

          const old = map.get(key);

          if (!old) {
            throw Error('Bitte zuerst Gesamtprofil importieren');
          }

          map.set(key, {
            ...old,
            gender: genderOnly(input.doc),
          });
        }

        if (!extras.some((e) => e.id === input.id)) {
          const heading = [
            ...input.doc.querySelectorAll('#content h2, #content h1'),
          ].find((h) => h.textContent.includes('(A' + input.id + ')'));

          const name = heading?.textContent.replace(/\(A\d+\)/g, '').trim();

          extras.push({
            id: input.id,
            name: name || undefined,
          });

          excluded = excluded.filter((id) => id !== input.id);

          await websiteStorage.set({
            extras,
            excluded,
          });
        }

        activityLog(input.file.name + ' importiert', 'ok');
      } catch (error) {
        const message = input.file.name + ': ' + error.message;

        messages.push(message);
        activityLog(message, 'warning');
      }

      activityDone++;
      activityProgress();
    }

    await websiteStorage.set(showSaved(sea, other));

    $('status').textContent =
      'Lokaler Import – nicht importierte Werte bleiben unverändert.';

    $('otherStatus').textContent =
      'Lokaler Import – nicht importierte Werte bleiben unverändert.';

    $('importStatus').textContent = messages.length
      ? messages.join(' | ')
      : 'Import abgeschlossen. M-F aus Gesamtprofilen ' +
        'bleibt bisheriger Wert oder –.';

    $('changes').textContent = $('importStatus').textContent;
    $('otherChanges').textContent = $('importStatus').textContent;
  } catch (error) {
    activityLog(error.message, 'warning');
    $('importStatus').textContent = error.message;
  } finally {
    activityFinish();

    busy = false;

    $('run').disabled = false;
    $('add').disabled = false;
    $('importRun').disabled = false;

    showExtras();
  }
};
