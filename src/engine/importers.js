// Importación de archivos de dispositivos/plataformas (sin conexión directa ni credenciales):
// GPX, TCX, CSV (p. ej. exportación de Strava "activities.csv") y Apple Health export.xml.
// Todo se procesa localmente en el navegador.

import { ymd, round } from '../util.js';

const TYPE_MAP = [
  [/rugby/i, 'rugby'], [/box/i, 'boxeo'], [/surf/i, 'surf'], [/soccer|football|futbol|fútbol/i, 'futbol'],
  [/run|carrera|running/i, 'running'], [/walk|hik|camin/i, 'caminata'], [/cycl|bik|ride|ciclis/i, 'ciclismo'],
  [/swim|nata/i, 'natacion'], [/padel|pádel/i, 'padel'], [/tennis|tenis/i, 'tenis'],
  [/strength|weight|fuerza|traditionalstrength|functional|crossfit|hiit/i, 'funcional'], [/yoga|mobility|flexib/i, 'movilidad'],
];
export function mapType(s) { for (const [re, t] of TYPE_MAP) if (re.test(s || '')) return t; return 'otro'; }

function base(o) {
  return { id: 'imp-' + Math.random().toString(36).slice(2, 10), source: 'importado', planned: false, durationSrc: 'device', intensitySrc: o.hrAvg ? 'device' : 'reference', ...o, date: o.start };
}

// ---------- GPX ----------
export function parseGPX(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('GPX inválido');
  const tracks = [...doc.getElementsByTagName('trk')];
  return tracks.map((trk) => {
    const pts = [...trk.getElementsByTagName('trkpt')];
    const times = pts.map((p) => p.getElementsByTagName('time')[0]?.textContent).filter(Boolean).map((t) => new Date(t));
    let dist = 0;
    for (let i = 1; i < pts.length; i++) dist += hav(pts[i - 1], pts[i]);
    const hrs = pts.map((p) => { const h = [...p.getElementsByTagName('*')].find((e) => /(^|:)hr$/.test(e.tagName)); return h ? Number(h.textContent) : null; }).filter((x) => x);
    const type = trk.getElementsByTagName('type')[0]?.textContent || trk.getElementsByTagName('name')[0]?.textContent || '';
    const start = times[0], end = times[times.length - 1];
    return base({ type: mapType(type), start: start?.toISOString(), durationMin: start && end ? round((end - start) / 60000, 0) : null, distanceKm: round(dist / 1000, 2), hrAvg: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null, importFormat: 'GPX' });
  }).filter((a) => a.start);
}
function hav(a, b) {
  const R = 6371000, rad = (x) => (x * Math.PI) / 180;
  const la1 = rad(+a.getAttribute('lat')), la2 = rad(+b.getAttribute('lat')), dLa = la2 - la1, dLo = rad(+b.getAttribute('lon') - +a.getAttribute('lon'));
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---------- TCX ----------
export function parseTCX(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('TCX inválido');
  return [...doc.getElementsByTagName('Activity')].map((act) => {
    const laps = [...act.getElementsByTagName('Lap')];
    const sec = laps.reduce((a, l) => a + Number(l.getElementsByTagName('TotalTimeSeconds')[0]?.textContent || 0), 0);
    const dist = laps.reduce((a, l) => a + Number(l.getElementsByTagName('DistanceMeters')[0]?.textContent || 0), 0);
    const kcal = laps.reduce((a, l) => a + Number(l.getElementsByTagName('Calories')[0]?.textContent || 0), 0);
    const hrEls = laps.map((l) => l.getElementsByTagName('AverageHeartRateBpm')[0]?.getElementsByTagName('Value')[0]?.textContent).filter(Boolean).map(Number);
    const start = laps[0]?.getAttribute('StartTime') || act.getElementsByTagName('Id')[0]?.textContent;
    return base({ type: mapType(act.getAttribute('Sport')), start: start ? new Date(start).toISOString() : null, durationMin: round(sec / 60, 0), distanceKm: round(dist / 1000, 2), kcalDevice: kcal || null, kcalKind: 'total', hrAvg: hrEls.length ? Math.round(hrEls.reduce((a, b) => a + b, 0) / hrEls.length) : null, importFormat: 'TCX' });
  }).filter((a) => a.start);
}

// ---------- CSV ----------
export function parseCSVText(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',' || c === ';') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
function findCol(header, patterns) { const h = header.map((x) => x.toLowerCase().trim()); for (const p of patterns) { const i = h.findIndex((x) => p.test(x)); if (i >= 0) return i; } return -1; }
function parseDur(v) {
  if (!v) return null;
  if (/^\d+:\d+(:\d+)?$/.test(v.trim())) { const p = v.trim().split(':').map(Number); return p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p[0] + p[1] / 60; }
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** CSV genérico con detección de columnas. Devuelve {activities, mapping, warnings}. */
export function parseCSV(text) {
  const rows = parseCSVText(text);
  if (rows.length < 2) throw new Error('CSV vacío');
  const h = rows[0];
  const col = {
    date: findCol(h, [/^activity date$/, /fecha/, /^date$/, /start/, /inicio/]),
    type: findCol(h, [/^activity type$/, /tipo/, /^type$/, /sport|deporte|actividad/]),
    elapsed: findCol(h, [/^elapsed time$/, /duraci/, /duration/, /moving time/, /tiempo/]),
    dist: findCol(h, [/^distance$/, /distan/]),
    kcal: findCol(h, [/^calories$/, /calor/, /kcal|energy/]),
    hr: findCol(h, [/average heart rate/, /fc media|frecuencia/, /avg hr|heart/]),
  };
  const warnings = [];
  if (col.date < 0 || col.type < 0) throw new Error('No encontré columnas de fecha y tipo de actividad.');
  const elapsedName = col.elapsed >= 0 ? h[col.elapsed].toLowerCase() : '';
  const isSeconds = /elapsed time|moving time|seg|sec/.test(elapsedName) && !/min/.test(elapsedName);
  if (col.elapsed >= 0) warnings.push(`Duración tomada de "${h[col.elapsed]}" (${isSeconds ? 'segundos' : 'minutos u hh:mm:ss'}).`);
  const acts = rows.slice(1).map((r) => {
    const d = new Date(r[col.date]);
    if (Number.isNaN(d.getTime())) return null;
    let dur = col.elapsed >= 0 ? parseDur(r[col.elapsed]) : null;
    if (dur != null && isSeconds && !/:/.test(r[col.elapsed])) dur = dur / 60;
    const kcal = col.kcal >= 0 ? Number(String(r[col.kcal]).replace(',', '.')) || null : null;
    return base({ type: mapType(r[col.type]), start: d.toISOString(), durationMin: dur != null ? round(dur, 0) : null, distanceKm: col.dist >= 0 ? Number(String(r[col.dist]).replace(',', '.')) || null : null, kcalDevice: kcal, kcalKind: 'total', hrAvg: col.hr >= 0 ? Number(r[col.hr]) || null : null, importFormat: 'CSV', rawType: r[col.type] });
  }).filter(Boolean);
  return { activities: acts, mapping: Object.fromEntries(Object.entries(col).map(([k, i]) => [k, i >= 0 ? h[i] : null])), warnings };
}

// ---------- Apple Health export.xml (procesado en streaming) ----------
/** Lee export.xml por partes: entrenamientos (Workout) y pasos/energía activa/reposo diarios. */
export async function parseAppleHealth(file, onProgress) {
  const reader = file.stream().getReader();
  const dec = new TextDecoder();
  let buf = ''; let read = 0;
  const workouts = []; const daily = {};
  const attr = (s, n) => { const m = s.match(new RegExp(n + '="([^"]*)"')); return m ? m[1] : null; };
  const addDaily = (date, field, v) => { daily[date] ??= { date, steps: 0, activeKcal: 0, restingKcal: 0 }; daily[date][field] += v; };
  const handle = (tag) => {
    if (tag.startsWith('<Workout ')) {
      const type = attr(tag, 'workoutActivityType') || '';
      const start = attr(tag, 'startDate'); const end = attr(tag, 'endDate');
      let dur = Number(attr(tag, 'duration')); const du = attr(tag, 'durationUnit');
      if (du === 'sec') dur /= 60; if (du === 'hr') dur *= 60;
      const kcal = Number(attr(tag, 'totalEnergyBurned')) || null;
      const dist = Number(attr(tag, 'totalDistance')) || null;
      if (start) workouts.push(base({ type: mapType(type.replace('HKWorkoutActivityType', '')), start: new Date(start.replace(' ', 'T').replace(/ ([+-]\d{4})$/, '$1')).toISOString(), durationMin: round(dur || (new Date(end) - new Date(start)) / 60000, 0), kcalDevice: kcal, kcalKind: 'active', distanceKm: dist, importFormat: 'Apple Health', rawType: type }));
    } else if (tag.startsWith('<Record ')) {
      const t = attr(tag, 'type');
      if (!t || !/StepCount|ActiveEnergyBurned|BasalEnergyBurned/.test(t)) return;
      const sd = attr(tag, 'startDate'); const v = Number(attr(tag, 'value')) || 0;
      const date = sd ? sd.slice(0, 10) : null; if (!date) return;
      if (/StepCount/.test(t)) addDaily(date, 'steps', v);
      else if (/ActiveEnergy/.test(t)) addDaily(date, 'activeKcal', v);
      else addDaily(date, 'restingKcal', v);
    }
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (value) { buf += dec.decode(value, { stream: true }); read += value.length; onProgress?.(read / file.size); }
    let i;
    while ((i = buf.search(/<(Workout|Record) /)) >= 0) {
      const endTag = buf.indexOf('>', i);
      if (endTag < 0) break;
      handle(buf.slice(i, endTag + 1));
      buf = buf.slice(endTag + 1);
    }
    if (buf.length > 1e6) buf = buf.slice(-2e5);
    if (done) break;
  }
  // Nota: pasos de varios dispositivos (iPhone + Watch) pueden superponerse en export.xml;
  // Apple Health deduplica en su app pero no en el archivo. Se informa como advertencia.
  return { activities: workouts, daily: Object.values(daily).map((d) => ({ ...d, steps: Math.round(d.steps), activeKcal: Math.round(d.activeKcal), restingKcal: Math.round(d.restingKcal) })), warnings: ['Los pasos y la energía de export.xml pueden incluir registros superpuestos de iPhone y Apple Watch: revisá los totales diarios.'] };
}

/** Detecta superposición de actividades importadas con las existentes (para avisar antes de guardar). */
export function findOverlaps(newActs, existing) {
  const out = [];
  for (const n of newActs) {
    const ns = new Date(n.start).getTime(), ne = ns + (n.durationMin || 0) * 60000;
    for (const e of existing) {
      if (e.planned) continue;
      const es = new Date(e.start || e.date).getTime(), ee = es + (e.durationMin || 0) * 60000;
      const ov = Math.min(ne, ee) - Math.max(ns, es);
      if (ov > 0 && ov / Math.max(1, Math.min(ne - ns, ee - es)) > 0.5) out.push({ imported: n, existing: e, sameDay: ymd(new Date(ns)) });
    }
  }
  return out;
}
