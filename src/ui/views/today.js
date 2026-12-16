import { html, ymd, weekStart, fmtDate, fmtMin } from '../../util.js';
import { S, activeCycle, ensureWeekPlan, priorities, saveCheckin } from '../../store.js';
import { whatToday, sessionByKey, programWeek, adaptForLumbar } from '../../engine/planner.js';
import { adaptToTime } from '../../engine/sessions.js';
import { MUSCLES } from '../../data/muscles.js';
import { activityInfo } from '../../data/activities.js';
import { WARMUP, COOLDOWN } from '../../data/program.js';
import * as db from '../../db.js';
import { sessionList, lightBadge, LOAD_GUIDE, chips, minutesLabel } from '../components.js';
import { suggestionsFor, createWorkout, activeWorkout } from '../../workoutService.js';
import { go, rerender, toast, confirmDialog } from '../../app.js';

const MINS = [15, 20, 30, 45, 60, 75, 90, 120];
let lastResult = null;

async function state() {
  const st = (await db.kvGet('todayInput', null)) || {};
  return st.date === ymd() ? st : { date: ymd() };
}

export default {
  title: '¿Qué entreno hoy?',
  async render(p) {
    const today = ymd(); const now = new Date();
    const st = await state();
    if (p.query.min != null) { st.minutes = Number(p.query.min) || 0; await db.kvSet('todayInput', st); }
    const cycle = activeCycle();
    const plan = await ensureWeekPlan(weekStart(today), today);
    const ci = S.checkins.find((c) => c.date === today);
    const minutes = st.minutes === undefined ? undefined : st.minutes === 0 ? null : st.minutes;
    const ctx = { now, today, cycle, workouts: S.workouts, activities: S.activities, symptoms: S.symptoms, weekplan: plan, priorities: priorities(), profile: S.profile };
    let r = whatToday({ minutes, checkin: ci }, ctx);
    // Elección manual de otra sesión
    if (st.override && cycle) {
      const week = programWeek(cycle, today);
      let ses = sessionByKey(cycle, st.override, week);
      if (ses) {
        const ch = [`Elegiste manualmente ${ses.name} (la recomendación era ${r.sessionKey || r.type}).`];
        if (r.lumbar?.light === 'amarillo') { const m = adaptForLumbar(ses); ses = m.session; ch.push(...m.changes); }
        const ad = adaptToTime(ses, minutes ?? null, { priorities: priorities() });
        ses.slots = ad.slots;
        r = { ...r, type: 'gym', title: ses.name, session: ses, sessionKey: st.override, estMin: ad.estMin, fullMin: ad.fullMin, changes: [...ch, ...ad.changes], compactWarmup: ad.compactWarmup, extraMobility: ad.extraMobility };
      }
    }
    lastResult = r;
    const sug = r.session ? suggestionsFor(r.session.slots, r.week) : {};
    const aw = activeWorkout();
    const tomorrow = S.activities.filter((a) => ymd(new Date(a.start || a.date)) === addDay(today));
    const todayActs = S.activities.filter((a) => ymd(new Date(a.start || a.date)) === today);
    const sore = ci?.soreness || {};
    const keys = cycle ? [...Object.keys(cycle.template.sessions), 'M'] : [];

    return html`
    ${aw ? html`<a class="card resume" href="#/workout"><b>Tenés un entrenamiento en curso</b> · continuar →</a>` : ''}
    <div class="card">
      <h3>1 · Tiempo disponible</h3>
      ${chips('minutes', [...MINS.map((m) => [m, m + "'"]), [0, 'Sin límite']], st.minutes ?? '')}
      <div class="row gap"><input type="number" inputmode="numeric" placeholder="Personalizado (min)" data-change="custom-min" value="${st.minutes && !MINS.includes(st.minutes) ? st.minutes : ''}"></div>
    </div>
    <div class="card">
      <h3>2 · ¿Cómo estás?</h3>
      <p class="small muted">Solo lo necesario. Podés saltearlo: la app usa valores conservadores.</p>
      <label class="small">Horas de sueño</label>${chips('sleepH', [[5, '≤5'], [6, '6'], [7, '7'], [8, '8'], [9, '9+'], ['', 'No sé']], ci?.sleepH ?? '')}
      <label class="small">Energía</label>${chips('energy', [[1, '😫'], [2, '😕'], [3, '😐'], [4, '🙂'], [5, '💪']], ci?.energy ?? '')}
      <label class="small">Espalda baja ahora</label>
      <div class="row gap wrap">${lightBadge(r.lumbar?.light)} <button class="chip" data-act="lumbar-ok">Sin molestias</button><a class="chip" href="#/back?new=1&moment=pre">Tengo molestias…</a></div>
      <label class="small">Músculos cargados / doloridos</label>
      <div class="chips">${Object.entries(MUSCLES).filter(([k]) => !['abdomen', 'lumbar'].includes(k)).map(([k, m]) => html`<button class="chip ${sore[k] ? 'on' : ''}" data-act="sore" data-m="${k}">${m.short}</button>`)}</div>
      ${todayActs.length || tomorrow.length ? html`<p class="small">Actividades: ${[...todayActs.map((a) => `hoy ${activityInfo(a.type).name}`), ...tomorrow.map((a) => `mañana ${activityInfo(a.type).name}`)].join(' · ')}</p>` : html`<p class="small muted">¿Tenés deporte hoy o mañana? <a href="#/log?planned=1">Agregalo</a> y se tiene en cuenta.</p>`}
    </div>

    <div class="card result ${r.type}">
      <span class="eyebrow">Recomendación</span>
      <h2>${r.title}</h2>
      ${r.estMin ? html`<p><b>≈ ${fmtMin(r.estMin)}</b>${r.fullMin && r.fullMin !== r.estMin ? html` <span class="muted">(completa: ${fmtMin(r.fullMin)})</span>` : ''} · semana ${r.week} · ${r.phase || ''} · recuperación ${r.readiness.score}/100</p>` : ''}
      <ul class="small">${(r.justification || []).map((j) => html`<li>${j}</li>`)}</ul>
      ${r.changes?.length ? html`<details open><summary>Adaptaciones (${r.changes.length})</summary><ul class="small">${r.changes.map((c) => html`<li>${c}</li>`)}</ul></details>` : ''}
      ${r.readiness.note ? html`<p class="small muted">${r.readiness.note}</p>` : ''}
      ${r.session ? html`
        <details class="small"><summary>Calentamiento (${r.compactWarmup ? 5 : 12} min)</summary>
          <p>${r.compactWarmup ? 'Compacto: 2-3 min de bici/caminata + bird dog 4/lado + puente de glúteos 10.' : html`${WARMUP.general.text}<br>${WARMUP.mobility.text}<br>${WARMUP.activation.text}`}</p><p>${WARMUP.ramp}</p></details>
        ${sessionList(r.session.slots, { suggestions: sug })}
        ${r.extraMobility ? html`<p class="small">+ Bloque de movilidad/estabilidad: ${r.extraMobility} min (ver Salud lumbar).</p>` : ''}
        <details class="small"><summary>Vuelta a la calma</summary><p>${COOLDOWN.text}</p></details>
        ${LOAD_GUIDE}
        <button class="btn big" data-act="start">${r.type === 'movilidad' || r.type === 'descanso' ? 'Hacer esta rutina igual' : 'Empezar entrenamiento'}</button>` : ''}
      ${keys.length ? html`<div class="row gap wrap small"><span class="muted">Elegir otra sesión:</span>${keys.map((k) => html`<button class="chip ${st.override === k ? 'on' : ''}" data-act="override" data-k="${k}">${k}</button>`)}${st.override ? html`<button class="chip" data-act="override" data-k="">Volver a la recomendada</button>` : ''}</div>` : ''}
    </div>
    ${r.nextDays?.length ? html`<div class="card"><span class="eyebrow">Próximos días</span>${r.nextDays.map((d) => html`<div class="row between small"><span>${fmtDate(d.date)}</span><span>${d.items.join(' · ')}</span></div>`)}<a class="small" href="#/calendar">Cambiar disponibilidad →</a></div>` : ''}`;
  },
  actions: {
    async pick(el) {
      const name = el.dataset.name, v = el.dataset.v;
      if (name === 'minutes') { const st = await state(); st.minutes = Number(v); await db.kvSet('todayInput', st); }
      else await saveCheckin(ymd(), { [name]: v === '' ? null : Number(v) });
      rerender();
    },
    async 'custom-min'(el) { const st = await state(); st.minutes = Number(el.value) || 0; await db.kvSet('todayInput', st); rerender(); },
    async sore(el) {
      const ci = S.checkins.find((c) => c.date === ymd()) || {};
      const s = { ...(ci.soreness || {}) }; s[el.dataset.m] = !s[el.dataset.m];
      await saveCheckin(ymd(), { soreness: s }); rerender();
    },
    async 'lumbar-ok'() {
      const { saveSymptom } = await import('../../store.js');
      await saveSymptom({ date: new Date().toISOString(), moment: 'pre', pain: 0, stiffness: 0, radiation: 'no' });
      toast('Registrado: sin molestias'); rerender();
    },
    async override(el) { const st = await state(); st.override = el.dataset.k || undefined; await db.kvSet('todayInput', st); rerender(); },
    async start() {
      const r = lastResult; if (!r?.session) return;
      if (activeWorkout() && !(await confirmDialog('Ya hay un entrenamiento en curso. ¿Empezar uno nuevo? (El anterior queda guardado como en curso hasta que lo cierres.)'))) return;
      await createWorkout(r.session, { sessionKey: r.sessionKey || r.session.key, minutes: (await state()).minutes ?? null, estMin: r.estMin, week: r.week });
      go('#/workout');
    },
  },
};
function addDay(d) { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + 1); return ymd(x); }
