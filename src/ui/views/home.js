import { html, ymd, weekStart, addDays, DOW_SHORT, fmtDate, round } from '../../util.js';
import { S, activeCycle, ensureWeekPlan, priorities } from '../../store.js';
import { whatToday, cycleWeek, programWeek, cycleLength, isCycleOver } from '../../engine/planner.js';
import { dayEnergy } from '../../engine/energy.js';
import { activityInfo } from '../../data/activities.js';
import { phaseFor } from '../../data/program.js';
import { activeWorkout } from '../../workoutService.js';
import { lightBadge, confBadge } from '../components.js';
import * as db from '../../db.js';
import { ring } from '../charts.js';

const KIND_ICON = { gym: '🏋️', sport: '🏅', mobility: '🧘', rest: '😴' };
const ST_CLS = { hecho: 'ok', perdido: 'bad', cancelado: 'muted', movido_hecho: 'ok', planificado: '' };

export default {
  title: 'Inicio',
  async render() {
    const today = ymd(); const now = new Date();
    const cycle = activeCycle();
    const plan = await ensureWeekPlan(weekStart(today), today);
    const ci = S.checkins.find((c) => c.date === today);
    const rec = whatToday({ minutes: undefined, checkin: ci }, { now, today, cycle, workouts: S.workouts, activities: S.activities, symptoms: S.symptoms, weekplan: plan, priorities: priorities(), profile: S.profile });
    const en = dayEnergy(today, now, { profile: S.profile, activities: S.activities, workouts: S.workouts, steps: ci?.steps ?? null, deviceDaily: S.deviceDaily[today] });
    const aw = activeWorkout();
    const hour = now.getHours();
    const greet = hour < 12 ? 'Buen día' : hour < 20 ? 'Buenas tardes' : 'Buenas noches';
    const recent = S.activities.filter((a) => !a.planned && new Date(a.start || a.date) <= now).sort((a, b) => (a.start < b.start ? 1 : -1)).slice(0, 3);
    const upcoming = S.activities.filter((a) => a.planned && ymd(new Date(a.start || a.date)) >= today).sort((a, b) => (a.start > b.start ? 1 : -1)).slice(0, 3);
    const gymItems = plan ? plan.days.flatMap((d) => d.items.filter((i) => i.kind === 'gym' && i.status !== 'cancelado')) : [];
    const doneW = gymItems.filter((i) => ['hecho', 'movido_hecho'].includes(i.status)).length + (plan?.extraWorkouts?.length || 0);
    const compliance = gymItems.length ? Math.round((Math.min(doneW, gymItems.length) / gymItems.length) * 100) : null;
    const prs = S.workouts.filter((w) => w.prs?.length && (now - new Date(w.date)) / 86400000 <= 21).flatMap((w) => w.prs.map((p) => ({ ...p, date: w.date }))).slice(-4).reverse();
    const nextGym = plan?.days.find((d) => d.date >= today && d.items.some((i) => i.kind === 'gym' && i.status === 'planificado'));
    const yW = S.workouts.find((w) => w.status === 'completado' && ymd(new Date(w.date)) === addDays(today, -1));
    const needNextDay = yW && !S.symptoms.some((s) => s.workoutId === yW.id && s.moment === 'dia_sig');
    const lastBackup = await db.kvGet('lastBackup', null);
    const backupDays = lastBackup ? Math.floor((now - new Date(lastBackup)) / 86400000) : null;
    const over = cycle && isCycleOver(cycle, today);

    return html`
    <section class="greet"><h1>${greet}, ${S.profile.name}</h1><p class="muted">${fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p></section>
    ${aw ? html`<a class="card resume" href="#/workout"><b>Entrenamiento en curso</b> · ${aw.sessionName}<br><span class="muted">Tocá para continuar. Nada se perdió.</span></a>` : ''}
    ${rec.lumbar?.urgent ? html`<div class="card danger"><b>⚠️ Atención médica urgente</b><p>${rec.lumbar.reasons.join(' ')}</p></div>` : ''}
    ${over ? html`<a class="card warnc" href="#/cycles"><b>Terminó tu ciclo de ${cycleLength(cycle)} semanas</b><br>Ver informe y elegir cómo continuar →</a>` : ''}
    ${!cycle ? html`<a class="card warnc" href="#/cycles"><b>No hay un ciclo activo</b><br>Crear o reanudar un ciclo →</a>` : ''}

    <div class="card today-card">
      <div class="row between"><span class="eyebrow">Recomendado para hoy</span>${lightBadge(rec.lumbar?.light)}</div>
      <h2>${rec.title}</h2>
      <p class="muted">${(rec.justification || []).slice(0, 2).join(' ')}</p>
      <div class="row gap wrap">
        <a class="btn big" href="#/today">¿Qué entreno hoy?</a>
        <a class="btn ghost" href="#/log">+ Deporte</a>
        <a class="btn ghost" href="#/assistant">💬</a>
      </div>
    </div>

    <div class="tiles">
      <a class="tile" href="#/today">${ring(rec.readiness.score, 100, 'recup.', rec.readiness.level === 'alto' ? 'var(--ok)' : rec.readiness.level === 'normal' ? 'var(--accent)' : 'var(--warn)')}<small>${rec.readiness.level} ${rec.readiness.confidence === 'baja' ? '· pocos datos' : ''}</small></a>
      <a class="tile" href="#/energy"><span class="eyebrow">Calorías hoy</span><b class="big">${en.accrued.total}</b><small>${en.accrued.active} activas · proyección ${en.projected.total}</small>${confBadge(en.confidence)}</a>
      <a class="tile" href="#/routine"><span class="eyebrow">Ciclo</span><b class="big">${cycle ? `S${Math.min(cycleWeek(cycle, today), cycleLength(cycle))}/${cycleLength(cycle)}` : '—'}</b><small>${cycle ? phaseFor(programWeek(cycle, today)).phase : ''}${cycle?.status === 'pausado' ? ' · pausado' : ''}</small></a>
      <a class="tile" href="#/calendar"><span class="eyebrow">Semana</span><b class="big">${compliance == null ? '—' : compliance + '%'}</b><small>${doneW}/${gymItems.length} sesiones</small></a>
    </div>

    ${plan ? html`<a class="card week-strip" href="#/calendar"><div class="row between"><span class="eyebrow">Esta semana</span>${plan.deload ? html`<span class="badge warn">Descarga</span>` : ''}</div><div class="strip">${plan.days.map((d, i) => html`<div class="sd ${d.date === today ? 'today' : ''}"><small>${DOW_SHORT[i]}</small>${d.items.map((it) => html`<span class="si ${ST_CLS[it.status] || ''}" title="${it.name}">${it.kind === 'gym' ? it.key : KIND_ICON[it.kind] || ''}</span>`)}</div>`)}</div>
      ${nextGym ? html`<p class="small">Próxima sesión: <b>${nextGym.items.find((i) => i.kind === 'gym').name}</b> · ${fmtDate(nextGym.date)}</p>` : ''}</a>` : ''}

    ${needNextDay ? html`<a class="card warnc" href="#/back?new=1&moment=dia_sig&workout=${yW.id}">¿Cómo amaneció tu espalda después del entrenamiento de ayer? Registrarlo ayuda a ajustar las cargas →</a>` : ''}
    ${!ci ? html`<a class="card" href="#/body?checkin=1"><b>Check-in de hoy</b> · sueño, energía y molestias (30 s) →</a>` : ''}
    ${(rec.missing || []).length ? '' : ''}

    ${prs.length ? html`<div class="card"><span class="eyebrow">Últimos récords</span>${prs.map((p) => html`<div class="row between small"><span>🏆 ${p.name}</span><b>${p.kind} ${p.value}</b></div>`)}</div>` : ''}

    <div class="card"><div class="row between"><span class="eyebrow">Actividades</span><a href="#/log" class="small">Registrar</a></div>
      ${recent.length ? recent.map((a) => html`<div class="row between small"><span>${activityInfo(a.type).icon} ${activityInfo(a.type).name}</span><span class="muted">${fmtDate(ymd(new Date(a.start || a.date)))} · ${a.durationMin} min</span></div>`) : html`<p class="muted small">Sin actividades recientes.</p>`}
      ${upcoming.length ? html`<hr><span class="eyebrow">Próximas</span>${upcoming.map((a) => html`<div class="row between small"><span>${activityInfo(a.type).icon} ${activityInfo(a.type).name}</span><span class="muted">${fmtDate(ymd(new Date(a.start || a.date)))}</span></div>`)}` : ''}
    </div>

    <div class="card"><span class="eyebrow">Recomendaciones</span><ul class="small">
      ${(rec.justification || []).slice(2, 5).map((j) => html`<li>${j}</li>`)}
      ${rec.missing?.length ? html`<li>Para afinar: ${rec.missing.join(', ').toLowerCase()}.</li>` : ''}
      ${backupDays == null || backupDays > 14 ? html`<li><a href="#/settings">Hacé una copia de seguridad</a> ${backupDays == null ? '(nunca hiciste una)' : `(última hace ${backupDays} días)`}.</li>` : ''}
    </ul></div>`;
  },
};
