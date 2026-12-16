import { html, ymd, addDays, weekStart, round, mean, sum } from '../../util.js';
import { S, priorities } from '../../store.js';
import { exerciseHistory, personalRecords } from '../../engine/progression.js';
import { completedVolume, evaluateVolume } from '../../engine/volume.js';
import { dailyLoads } from '../../engine/load.js';
import { dayEnergy } from '../../engine/energy.js';
import { cycleReport } from '../../engine/cycles.js';
import { getExercise } from '../../data/exercises.js';
import { MUSCLES, targetFor } from '../../data/muscles.js';
import { activityInfo } from '../../data/activities.js';
import { lineChart, barChart } from '../charts.js';
import { toDisp, unit } from '../components.js';
import { rerender } from '../../app.js';

const F = { period: 8, ex: '', muscle: 'pecho' };

export default {
  title: 'Estadísticas',
  render() {
    const today = ymd();
    const done = S.workouts.filter((w) => w.status === 'completado');
    const from = F.period ? addDays(today, -7 * F.period) : '0000';
    const inP = (d) => ymd(new Date(d)) >= from;
    const wos = done.filter((w) => inP(w.date));
    const exIds = [...new Set(done.flatMap((w) => w.exercises.filter((e) => e.sets.some((s) => s.done && !s.warm)).map((e) => e.ex)))];
    if (!F.ex && exIds.length) F.ex = exIds[0];
    const h = F.ex ? exerciseHistory(wos, F.ex) : [];
    const nW = F.period || Math.max(1, Math.ceil((new Date() - new Date(done[0]?.date || new Date())) / (7 * 86400000)));
    const weeks = Array.from({ length: Math.min(nW, 26) }, (_, i) => addDays(weekStart(today), -7 * (Math.min(nW, 26) - 1 - i)));
    const inWeek = (ws) => (x) => { const d = ymd(new Date(x.start || x.date)); return d >= ws && d <= addDays(ws, 6); };
    const muscleWeeks = weeks.map((ws) => ({ x: ws.slice(5), y: round(completedVolume(done.filter(inWeek(ws)))[F.muscle]?.total || 0, 1) }));
    const tgt = targetFor(F.muscle, priorities()[F.muscle] ?? 2);
    const compliance = weeks.map((ws) => { const plan = S.weekplans.find((p) => p.weekStart === ws); const planned = plan ? plan.days.reduce((a, d) => a + d.items.filter((i) => i.kind === 'gym' && i.status !== 'cancelado').length, 0) : 3; const n = done.filter(inWeek(ws)).length; return { x: ws.slice(5), y: planned ? round(Math.min(1, n / planned) * 100, 0) : 0, note: `${n}/${planned}` }; });
    const sportW = weeks.map((ws) => { const acts = S.activities.filter((a) => !a.planned).filter(inWeek(ws)); const by = {}; for (const a of acts) by[a.type] = (by[a.type] || 0) + (a.durationMin || 0); return { x: ws.slice(5), y: sum(Object.values(by)), stack: Object.entries(by).map(([t, m], i) => ({ y: m, color: `var(--c${(i % 5) + 1})`, name: activityInfo(t).name })) }; });
    const loads = dailyLoads(today, Math.min(nW * 7, 182), S.workouts, S.activities);
    const loadW = weeks.map((ws) => ({ x: ws.slice(5), y: sum(loads.filter((l) => l.date >= ws && l.date <= addDays(ws, 6)), (l) => l.total) }));
    const syms = S.symptoms.filter((s) => inP(s.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const body = S.body.filter((b) => inP(b.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const cis = S.checkins.filter((c) => c.date >= from).sort((a, b) => (a.date < b.date ? -1 : 1));
    const kcalW = weeks.map((ws) => ({ x: ws.slice(5), y: round(mean(Array.from({ length: 7 }, (_, k) => addDays(ws, k)).filter((d) => d <= today).map((d) => dayEnergy(d, new Date(d + 'T23:59:59'), { profile: S.profile, activities: S.activities, workouts: S.workouts, steps: S.checkins.find((c) => c.date === d)?.steps ?? null }).projected.total)) || 0, 0) }));
    const prs = exIds.map((id) => ({ id, pr: personalRecords(exerciseHistory(done, id)) })).filter((x) => x.pr.e1rm);
    // Comparación de semanas
    const thisW = weekStart(today), lastW = addDays(thisW, -7);
    const cmp = (ws) => { const w = done.filter(inWeek(ws)); const v = completedVolume(w); return { sessions: w.length, sets: round(sum(Object.values(v), (x) => x.direct), 0), sport: sum(S.activities.filter((a) => !a.planned).filter(inWeek(ws)), (a) => a.durationMin), pain: round(mean(S.symptoms.filter(inWeek(ws)).map((s) => s.pain ?? 0)) ?? 0, 1) }; };
    const a = cmp(lastW), b = cmp(thisW);
    const cycles = [...S.cycles].sort((x, y) => (x.startDate < y.startDate ? -1 : 1));
    const cr = cycles.map((c) => cycleReport(c, { workouts: S.workouts, activities: S.activities, symptoms: S.symptoms, body: S.body, checkins: S.checkins, weekplans: S.weekplans, priorities: priorities() }, today));

    return html`
    <div class="filters"><select data-change="f" data-k="period">${[[4, '4 semanas'], [8, '8 semanas'], [26, '6 meses'], [0, 'Todo']].map(([v, l]) => html`<option value="${v}" ${F.period === v ? 'selected' : ''}>${l}</option>`)}</select></div>

    <h2 class="sec">Fuerza</h2>
    <div class="card"><select data-change="f" data-k="ex">${exIds.map((id) => html`<option value="${id}" ${F.ex === id ? 'selected' : ''}>${getExercise(id)?.name || id}</option>`)}</select>
      ${lineChart([{ name: '1RM estimado', color: 'var(--accent)', points: h.map((x) => ({ x: x.date.slice(5, 10), y: toDisp(x.e1rm) })) }, { name: 'Peso máximo', color: 'var(--ok)', points: h.map((x) => ({ x: x.date.slice(5, 10), y: toDisp(x.weight) || null })) }], { unit: ' ' + unit() })}
      <p class="small muted">Indicadores de fuerza: 1RM estimado (Epley con reps + RIR) y peso máximo. Útiles para progresión; no miden músculo directamente.</p></div>
    <div class="card"><h3>Récords personales</h3><table class="tbl small"><tr><th>Ejercicio</th><th>1RM est.</th><th>Mejor serie</th></tr>${prs.map((x) => html`<tr><td><a href="#/library/${x.id}">${getExercise(x.id)?.name}</a></td><td>${toDisp(x.pr.e1rm.value)}</td><td>${x.pr.weight ? `${toDisp(x.pr.weight.value)}×${x.pr.weight.reps}` : `${x.pr.reps?.value} reps`}</td></tr>`)}</table></div>

    <h2 class="sec">Hipertrofia</h2>
    <div class="card"><h3>Series efectivas por semana</h3><select data-change="f" data-k="muscle">${Object.entries(MUSCLES).map(([k, m]) => html`<option value="${k}" ${F.muscle === k ? 'selected' : ''}>${m.name}</option>`)}</select>
      ${barChart(muscleWeeks, { unit: ' series', refBand: tgt })}<p class="small muted">Banda: rango objetivo según tu prioridad (${tgt[0]}-${tgt[1]}). Indicadores de hipertrofia: series efectivas, repeticiones con la misma carga, volumen de carga y medidas corporales.</p></div>
    <div class="card"><h3>Volumen de carga y repeticiones (${getExercise(F.ex)?.name || '—'})</h3>${barChart(h.map((x) => ({ x: x.date.slice(5, 10), y: toDisp(x.volumeLoad) })), { unit: ' ' + unit() })}${lineChart([{ name: 'Repeticiones totales', color: 'var(--c2)', points: h.map((x) => ({ x: x.date.slice(5, 10), y: x.totalReps })) }])}</div>
    <div class="card"><h3>Medidas</h3>${lineChart([['waist', 'Cintura', 'var(--warn)'], ['chest', 'Pecho', 'var(--accent)'], ['glutes', 'Glúteos', 'var(--ok)'], ['armR', 'Brazo', 'var(--c2)']].map(([k, n, c]) => ({ name: n, color: c, points: body.map((x) => ({ x: x.date.slice(5, 10), y: x[k] ?? null })) })), { unit: ' cm' })}
      ${lineChart([{ name: 'Peso', color: 'var(--ok)', points: body.filter((x) => x.weight).map((x) => ({ x: x.date.slice(5, 10), y: toDisp(x.weight) })) }], { unit: ' ' + unit() })}</div>

    <h2 class="sec">Constancia y carga</h2>
    <div class="card"><h3>Cumplimiento semanal</h3>${barChart(compliance, { unit: ' %' })}</div>
    <div class="card"><h3>Deportes (minutos/semana)</h3>${barChart(sportW, { unit: ' min' })}</div>
    <div class="card"><h3>Carga interna (sRPE/semana)</h3>${barChart(loadW)}<p class="small muted">Duración × esfuerzo percibido (gimnasio + deportes). Indicador de tendencia, no medición.</p></div>
    <div class="card"><h3>Gasto calórico promedio por semana</h3>${barChart(kcalW, { unit: ' kcal/día' })}</div>

    <h2 class="sec">Salud y recuperación</h2>
    <div class="card"><h3>Dolor lumbar y rigidez</h3>${lineChart([{ name: 'Dolor', color: 'var(--bad)', points: syms.map((s) => ({ x: s.date.slice(5, 10), y: s.pain ?? null })) }, { name: 'Rigidez', color: 'var(--warn)', points: syms.map((s) => ({ x: s.date.slice(5, 10), y: s.stiffness ?? null })) }], { zeroBased: true })}</div>
    <div class="card"><h3>Recuperación (check-in)</h3>${lineChart([{ name: 'Sueño (h)', color: 'var(--accent)', points: cis.map((c) => ({ x: c.date.slice(5), y: c.sleepH ?? null })) }, { name: 'Recuperación (1-5)', color: 'var(--ok)', points: cis.map((c) => ({ x: c.date.slice(5), y: c.recovery ?? c.energy ?? null })) }])}</div>

    <h2 class="sec">Comparaciones</h2>
    <div class="card"><h3>Semana pasada vs actual</h3><table class="tbl small"><tr><th></th><th>Pasada</th><th>Actual</th></tr>
      <tr><td>Sesiones de gimnasio</td><td>${a.sessions}</td><td>${b.sessions}</td></tr><tr><td>Series directas</td><td>${a.sets}</td><td>${b.sets}</td></tr><tr><td>Minutos de deporte</td><td>${a.sport}</td><td>${b.sport}</td></tr><tr><td>Dolor lumbar medio</td><td>${a.pain}</td><td>${b.pain}</td></tr></table></div>
    <div class="card"><h3>Ciclos</h3><table class="tbl small"><tr><th>Ciclo</th><th>Sesiones</th><th>Cumpl.</th><th>Ejercicios que mejoraron</th><th>Dolor medio</th></tr>${cr.map((r) => html`<tr><td>${r.name}</td><td>${r.workouts}</td><td>${r.compliance}%</td><td>${r.improving}/${r.exercises.length}</td><td>${r.lumbar?.avgPain ?? '—'}</td></tr>`)}</table></div>`;
  },
  actions: { f(el) { const k = el.dataset.k; F[k] = k === 'period' ? Number(el.value) : el.value; rerender(); } },
};
void evaluateVolume;
