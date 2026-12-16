import { html, ymd, uid, fmtDate, round, addDays } from '../../util.js';
import { S, upsert, remove, activeCycle, ensureWeekPlan, priorities, logChange } from '../../store.js';
import { ACTIVITIES, INTENSITY, INTENSITY_ORDER, activityInfo } from '../../data/activities.js';
import { MUSCLES } from '../../data/muscles.js';
import { completeActivity, sessionLoad, learnedResponse } from '../../engine/estimate.js';
import { activityKcal } from '../../engine/energy.js';
import { whatToday } from '../../engine/planner.js';
import { parseGPX, parseTCX, parseCSV, parseAppleHealth, findOverlaps } from '../../engine/importers.js';
import * as db from '../../db.js';
import { confBadge, srcBadge } from '../components.js';
import { rerender, go, toast, openModal, closeModal, confirmDialog } from '../../app.js';

let draft = null; let imported = null;
const DURS = [30, 45, 60, 75, 90, 120];

function newDraft(q) {
  return { type: q.type || null, date: q.date || ymd(), time: q.planned ? '18:00' : new Date().toTimeString().slice(0, 5), planned: !!q.planned || (q.date && q.date > ymd()), durationMin: null, durKnown: null, intensity: null, answers: {}, notes: '', localFatigue: [], lumbarDiscomfort: false, competition: false };
}

export default {
  title: 'Registrar actividad',
  render(p) {
    if (p.args[0] === 'result') return resultView(p.args[1]);
    if (p.query.edit) { const a = S.activities.find((x) => x.id === p.query.edit); if (a && (!draft || draft.id !== a.id)) draft = { ...a, date: ymd(new Date(a.start || a.date)), time: new Date(a.start || a.date).toTimeString().slice(0, 5), durKnown: true }; }
    if (!draft || (p.query.type && draft.type !== p.query.type && !draft.id) || p.query.reset) draft = newDraft(p.query);
    const d = draft;
    const info = d.type ? activityInfo(d.type) : null;
    const learn = d.type ? learnedResponse(d.type, S.activities, S.symptoms) : null;
    return html`
    <div class="card">
      <h3>1 · ¿Qué actividad?</h3>
      <div class="actgrid">${Object.entries(ACTIVITIES).map(([k, a]) => html`<button class="act ${d.type === k ? 'on' : ''}" data-act="type" data-v="${k}"><span>${a.icon}</span>${a.name}</button>`)}</div>
      <div class="row gap"><button class="chip ${!d.planned ? 'on' : ''}" data-act="when" data-v="0">Ya la hice</button><button class="chip ${d.planned ? 'on' : ''}" data-act="when" data-v="1">Planificada (futura)</button></div>
      <div class="grid2"><label>Fecha<input type="date" value="${d.date}" data-change="field" data-f="date"></label><label>Hora<input type="time" value="${d.time}" data-change="field" data-f="time"></label></div>
      ${info?.legDay || d.type === 'rugby' || d.type === 'futbol' ? html`<label class="check"><input type="checkbox" ${d.competition ? 'checked' : ''} data-change="field" data-f="competition"> Es partido / competencia</label>` : ''}
    </div>
    ${d.type ? html`
    <div class="card">
      <h3>2 · ¿Cuánto duró?</h3>
      <div class="chips">${DURS.map((m) => html`<button class="chip ${d.durationMin === m ? 'on' : ''}" data-act="dur" data-v="${m}">${m}'</button>`)}<button class="chip ${d.durKnown === false ? 'on' : ''}" data-act="dur" data-v="">No sé</button></div>
      <input type="number" inputmode="numeric" placeholder="Otro (min)" value="${d.durationMin && !DURS.includes(d.durationMin) ? d.durationMin : ''}" data-change="field" data-f="durationMin">
      ${d.durKnown === false ? html`<p class="small muted">Se estimará con ${learn ? `tu historial (${learn.sessions} registros, ~${learn.avgDuration} min)` : 'una duración típica de referencia'}.</p>` : ''}
    </div>
    <div class="card">
      <h3>3 · ¿Qué tan intensa fue?</h3>
      <div class="chips">${INTENSITY_ORDER.map((k) => html`<button class="chip ${d.intensity === k ? 'on' : ''}" data-act="int" data-v="${k}">${INTENSITY[k].label}</button>`)}<button class="chip ${d.intensity === 'no_se' ? 'on' : ''}" data-act="int" data-v="no_se">No sé</button></div>
      ${d.intensity === 'no_se' ? html`<div class="qs small">
        ${q('talk', '¿Podías mantener una conversación?', d)}${q('breathless', '¿Terminaste muy agitado?', d)}${q('breaks', '¿Hiciste descansos frecuentes?', d)}${q('exhausted', '¿Terminaste físicamente agotado?', d)}
        <div class="row gap wrap"><span>Fue:</span>${[['recreativa', 'Recreativa'], ['entrenamiento', 'Entrenamiento'], ['competencia', 'Competencia']].map(([v, l]) => html`<button class="chip ${d.answers.context === v ? 'on' : ''}" data-act="ans" data-k="context" data-v="${v}">${l}</button>`)}</div>
        <p class="muted">Respondé solo lo que sepas; si no, se usa tu historial o un valor de referencia.</p></div>` : ''}
    </div>
    <details class="card"><summary>Opcional: observaciones, fatiga localizada, espalda</summary>
      <textarea rows="2" placeholder="Observaciones" data-change="field" data-f="notes">${d.notes}</textarea>
      <p class="small">Fatiga localizada:</p><div class="chips">${Object.entries(MUSCLES).map(([k, m]) => html`<button class="chip ${d.localFatigue.includes(k) ? 'on' : ''}" data-act="lf" data-v="${k}">${m.short}</button>`)}</div>
      <label class="check"><input type="checkbox" ${d.lumbarDiscomfort ? 'checked' : ''} data-change="field" data-f="lumbarDiscomfort"> Molestias lumbares durante/después</label>
    </details>
    ${learn && learn.lumbarRate >= 0.3 && !d.planned ? html`<div class="callout small">En tus registros, ${Math.round(learn.lumbarRate * 100)} % de las veces hubo molestias lumbares después de ${info.name.toLowerCase()}. <a href="#/back?new=1">¿Cómo está tu espalda ahora?</a> ${learn.caveat}</div>` : ''}
    <button class="btn big" data-act="save">${d.id ? 'Guardar cambios' : 'Guardar'}</button>
    ${d.id ? html`<button class="btn ghost danger sm" data-act="del">Eliminar registro</button>` : ''}` : ''}
    <details class="card"><summary><b>Importar desde dispositivo / archivo</b></summary>
      <p class="small">No hay conexión directa con Apple Health, WHOOP o Strava desde una web app (ver Perfil → Integraciones). Podés importar exportaciones: <b>GPX</b>, <b>TCX</b>, <b>CSV</b> (p. ej. «activities.csv» de la exportación de Strava) o <b>export.xml</b> de Apple Health.</p>
      <input type="file" accept=".gpx,.tcx,.csv,.xml,application/xml,text/csv" data-change="import">
      ${imported ? importPreview() : ''}
    </details>`;
  },
  actions: {
    type(el) { draft.type = el.dataset.v; rerender(); },
    when(el) { draft.planned = el.dataset.v === '1'; if (draft.planned && draft.date <= ymd()) draft.date = addDays(ymd(), 1); rerender(); },
    field(el) { const f = el.dataset.f; draft[f] = el.type === 'checkbox' ? el.checked : f === 'durationMin' ? (el.value ? Number(el.value) : null) : el.value; if (f === 'durationMin') draft.durKnown = !!el.value; if (f === 'date') draft.planned = el.value > ymd(); rerender(); },
    dur(el) { draft.durationMin = el.dataset.v ? Number(el.dataset.v) : null; draft.durKnown = !!el.dataset.v; rerender(); },
    int(el) { draft.intensity = el.dataset.v; rerender(); },
    ans(el) { const k = el.dataset.k; const v = el.dataset.v; draft.answers[k] = k === 'context' ? v : v === 'si' ? (draft.answers[k] === true ? null : true) : (draft.answers[k] === false ? null : false); rerender(); },
    lf(el) { const v = el.dataset.v; draft.localFatigue = draft.localFatigue.includes(v) ? draft.localFatigue.filter((x) => x !== v) : [...draft.localFatigue, v]; rerender(); },
    async save() {
      const d = draft;
      const start = new Date(`${d.date}T${d.time || '12:00'}:00`).toISOString();
      const hist = S.activities.filter((a) => a.id !== d.id);
      const a = completeActivity({ type: d.type, durationMin: d.durKnown === false ? null : d.durationMin, intensity: d.intensity, answers: d.answers, competition: d.competition }, hist);
      const rec = { ...(d.id ? S.activities.find((x) => x.id === d.id) : {}), ...a, id: d.id || uid('a'), start, date: start, planned: d.planned, source: d.planned ? 'planificado' : (d.source || 'manual'), notes: d.notes, localFatigue: d.localFatigue, lumbarDiscomfort: d.lumbarDiscomfort, competition: d.competition, created: d.created || new Date().toISOString() };
      if (d.durKnown == null && !d.durationMin) { rec.durationMin = a.durationMin; }
      await upsert('activities', rec);
      draft = null;
      go('#/log/result/' + rec.id);
    },
    async del() { if (!(await confirmDialog('¿Eliminar este registro de actividad?', { danger: true, ok: 'Eliminar' }))) return; await remove('activities', draft.id); draft = null; go('#/home'); },
    async import(el) {
      const file = el.files[0]; if (!file) return;
      try {
        const name = file.name.toLowerCase();
        let res;
        if (name.endsWith('.gpx')) res = { activities: parseGPX(await file.text()), warnings: [] };
        else if (name.endsWith('.tcx')) res = { activities: parseTCX(await file.text()), warnings: [] };
        else if (name.endsWith('.csv')) res = parseCSV(await file.text());
        else if (name.endsWith('.xml')) { toast('Procesando export.xml (puede tardar)…'); res = await parseAppleHealth(file); }
        else throw new Error('Formato no soportado');
        const overlaps = findOverlaps(res.activities, S.activities);
        imported = { ...res, file: file.name, overlaps };
        rerender();
      } catch (err) { toast('No se pudo importar: ' + err.message, 'danger'); }
    },
    async 'import-confirm'() {
      const ov = new Set(imported.overlaps.map((o) => o.imported.id));
      const keepDup = document.getElementById('imp-dup')?.checked;
      let n = 0;
      for (const a of imported.activities) {
        if (ov.has(a.id) && !keepDup) continue;
        const exists = S.activities.some((x) => x.source === 'importado' && x.start === a.start && x.type === a.type);
        if (exists) continue;
        const c = completeActivity({ ...a, intensity: a.intensity || null }, S.activities);
        await upsert('activities', { ...c, durationSrc: a.durationMin ? 'device' : c.durationSrc });
        n++;
      }
      if (imported.daily?.length) {
        const dd = { ...S.deviceDaily };
        for (const x of imported.daily) dd[x.date] = { activeKcal: x.activeKcal || null, restingKcal: x.restingKcal || null, steps: x.steps || null, source: 'Apple Health' };
        S.deviceDaily = dd; await db.kvSet('deviceDaily', dd);
      }
      await logChange(`Importación ${imported.file}`, `${n} actividades${imported.daily?.length ? `, ${imported.daily.length} días de pasos/energía` : ''}`);
      toast(`Importadas ${n} actividades`); imported = null; rerender();
    },
    'import-cancel'() { imported = null; rerender(); },
  },
};

function q(k, label, d) {
  const v = d.answers[k];
  return html`<div class="row between"><span>${label}</span><span><button class="chip sm ${v === true ? 'on' : ''}" data-act="ans" data-k="${k}" data-v="si">Sí</button><button class="chip sm ${v === false ? 'on' : ''}" data-act="ans" data-k="${k}" data-v="no">No</button></span></div>`;
}

function importPreview() {
  const im = imported;
  return html`<div class="imp"><p><b>${im.file}</b>: ${im.activities.length} actividades${im.daily?.length ? `, ${im.daily.length} días con pasos/energía` : ''}.</p>
    ${(im.warnings || []).map((w) => html`<p class="small muted">${w}</p>`)}
    ${im.mapping ? html`<p class="small">Columnas detectadas: ${Object.entries(im.mapping).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(', ')}</p>` : ''}
    <ul class="small">${im.activities.slice(0, 8).map((a) => html`<li>${activityInfo(a.type).name} · ${a.start?.slice(0, 16).replace('T', ' ')} · ${a.durationMin ?? '?'} min${a.kcalDevice ? ` · ${a.kcalDevice} kcal disp.` : ''}${a.hrAvg ? ` · FC ${a.hrAvg}` : ''}</li>`)}${im.activities.length > 8 ? html`<li>… y ${im.activities.length - 8} más</li>` : ''}</ul>
    ${im.overlaps.length ? html`<div class="callout small"><b>${im.overlaps.length} actividad(es) se superponen</b> con registros existentes (p. ej. ${activityInfo(im.overlaps[0].existing.type).name} del ${im.overlaps[0].sameDay}). Por defecto NO se importan para evitar duplicar calorías y carga.<label class="check"><input type="checkbox" id="imp-dup"> Importarlas igual (se marcarán como duplicado y no sumarán calorías)</label></div>` : ''}
    <div class="row gap"><button class="btn ghost" data-act="import-cancel">Cancelar</button><button class="btn" data-act="import-confirm">Importar</button></div></div>`;
}

function resultView(id) {
  const a = S.activities.find((x) => x.id === id);
  if (!a) return html`<p>No encontrado.</p>`;
  const info = activityInfo(a.type);
  const k = activityKcal(a, S.profile);
  const load = sessionLoad(a);
  const today = ymd(); const now = new Date();
  const fat = Object.entries(info.fatigue || {}).filter(([, v]) => v >= 0.4).sort((x, y) => y[1] - x[1]).map(([m]) => MUSCLES[m].name);
  const cycle = activeCycle();
  const plan = S.weekplans.find((p) => p.weekStart === weekStartOf(today));
  const rec = whatToday({ minutes: undefined, checkin: S.checkins.find((c) => c.date === today) }, { now, today, cycle, workouts: S.workouts, activities: S.activities, symptoms: S.symptoms, weekplan: plan, priorities: priorities() });
  const rpe = a.rpe ?? INTENSITY[a.intensity].rpe;
  const heavy = load >= 500 || (info.legDay && rpe >= 7);
  const recoverTxt = a.planned ? 'Se tendrá en cuenta al planificar los días anteriores y posteriores.' : heavy ? 'Carga alta: dormí bien, hidratate y evitá entrenar los mismos grupos con intensidad en las próximas 24-48 h.' : 'Carga moderada/baja: no requiere cambios especiales.';
  const affects = rec.justification?.filter((j) => /Atención|adelanta|Mañana|También/.test(j)) || [];
  return html`<div class="card"><span class="eyebrow">${a.planned ? 'Actividad planificada' : 'Actividad registrada'}</span><h2>${info.icon} ${info.name}</h2>
    <p>${fmtDate(ymd(new Date(a.start)))} · ${a.durationMin} min ${a.durationSrc !== 'manual' && a.durationSrc !== 'device' ? html`<span class="badge">estimada</span>` : ''} · ${INTENSITY[a.intensity].label} ${a.intensitySrc !== 'manual' && a.intensitySrc !== 'device' ? html`<span class="badge">estimada</span>` : ''} ${confBadge(a.confidence)}</p>
    ${a.estimationNotes?.length ? html`<p class="small muted">${a.estimationNotes.join(' ')}</p>` : ''}
    <div class="tiles"><div class="tile"><span class="eyebrow">Carga (sRPE)</span><b class="big">${load}</b><small>min × RPE ${rpe}</small></div>
    <div class="tile"><span class="eyebrow">Calorías activas</span><b class="big">${k.kcal}</b><small>${srcBadge(k.source)} ${confBadge(k.confidence)}</small></div></div>
    <h4>Posibles grupos fatigados</h4><p class="small">${fat.length ? fat.join(', ') : 'Sin fatiga localizada relevante.'}${a.localFatigue?.length ? ` · Reportaste: ${a.localFatigue.map((m) => MUSCLES[m].name).join(', ')}` : ''}</p>
    <h4>Recuperación</h4><p class="small">${recoverTxt} ${info.notes}</p>
    <h4>Impacto en tu próximo entrenamiento</h4>
    ${affects.length ? html`<ul class="small">${affects.map((x) => html`<li>${x}</li>`)}</ul>` : html`<p class="small">No es necesario modificar la rutina.</p>`}
    <p class="small">Hoy se recomienda: <b>${rec.title}</b>.</p>
    <div class="row gap wrap"><a class="btn" href="#/today">Ver recomendación</a><a class="btn ghost" href="#/calendar">Ver semana</a><a class="btn ghost" href="#/log?edit=${a.id}">Editar / corregir estimación</a></div>
    <p class="small muted">La carga sRPE (duración × esfuerzo percibido) es una estimación de carga interna útil para comparar tus semanas; no es una medición fisiológica y no se suma de forma directa con el volumen de series.</p></div>`;
}
function weekStartOf(d) { const x = new Date(d + 'T12:00:00'); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return ymd(x); }
void round; void openModal; void closeModal; void ensureWeekPlan;
