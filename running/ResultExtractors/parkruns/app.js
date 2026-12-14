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
      localStorage.setItem(
        'parkrun-public-v1-' + key,
        JSON.stringify(value)
      );
    }
  }
};

const $ = id => document.getElementById(id);

const group = 'https://www.parkrun.com.de/seewoog/groups/28497/';

const baseline = [];

const norm = s =>
  s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('de');

const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

const pct = n =>
  n == null ? '–' : n.toFixed(2).replace('.', ',') + '%';

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

async function page(url) {
  const response = await fetch(url, {
    credentials: 'omit',
    signal: AbortSignal.timeout(30000)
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
    /verify you are human|checking your browser|just a moment|captcha|mensch.*bestätigen/i
      .test(doc.body?.textContent || doc.title)
  ) {
    throw Error('HTTP 403 – mögliche Sicherheitsprüfung');
  }

  return doc;
}

function parse(doc) {
  const heading = doc.querySelector('#content h2, #content h1');

  const table = [...doc.querySelectorAll('table')].find(t =>
    /Zusammenfassung der Statistiken|summary of statistics|summary statistics|statistics summary|summary stats|stats summary|summary of stats/i
      .test(t.caption?.textContent || '')
  );

  if (!heading || !table) {
    throw Error('Name oder Statistiktabelle fehlt');
  }

  let name = heading.textContent.replace(/\(A\d+\)/g, '').trim();

  name =
    baseline.find(r => norm(r.name) === norm(name))?.name ||
    name.toLocaleLowerCase('de').replace(
      /(^|[\s-])\p{L}/gu,
      s => s.toLocaleUpperCase('de')
    );

  const stats = {};

  for (const row of table.querySelectorAll('tbody tr')) {
    const cells = row.cells;

    if (cells.length < 2) {
      continue;
    }

    const label = cells[0].textContent
      .replace(/\s+/g, '')
      .toLowerCase();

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
  const incomplete =
    activityWarnings > 0 || activityDone < activityTotal;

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

const profile = id =>
  new URL('/seewoog/parkrunner/' + id + '/', group).href;

function runnerId(value) {
  const v = value.trim();

  if (/^A?\d+$/i.test(v)) {
    return v.replace(/^A/i, '');
  }

  try {
    const u = new URL(v);

    if (
      u.protocol === 'https:' &&
      /(^|\.)parkrun\.(com\.de|org\.uk|co\.at|com|us|ca|com\.au|co\.nz|fr|pl|ie|it|dk|se|no|fi|nl|jp|co\.za)$/
        .test(u.hostname)
    ) {
      const match = u.pathname.match(
        /\/parkrunner\/(\d+)(?:\/all)?\/?$/
      );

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
