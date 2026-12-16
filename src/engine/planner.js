// Motor de planificación por reglas verificables: semana dinámica, reprogramación y
// "¿Qué entreno hoy?". No usa IA: cada decisión lista sus motivos.
// Reglas en docs/REGLAS.md §Planificación.

import { addDays, diffDays, dowIndex, weekStart, ymd, DOW, deepClone, round } from '../util.js';
import { getExercise, primaryMuscle, EX_BY_ID } from '../data/exercises.js';
import { MUSCLES, DEFAULT_PRIORITIES } from '../data/muscles.js';
import { activityInfo, INTENSITY } from '../data/activities.js';
import { weekSessions, adaptToTime, estimateMinutes, phasedSession } from './sessions.js';
import { sessionsVolume } from './volume.js';
import { muscleFatigue, readiness, dailyLoads } from './load.js';
import { currentLumbarState } from './symptoms.js';
import { MOBILITY_SESSION, phaseFor } from '../data/program.js';

// ---------------- Ciclo ----------------
export function cycleWeek(cycle, dateStr) {
  if (!cycle) return null;
  const paused = cycle.pausedDays || 0;
  const d = diffDays(cycle.startDate, dateStr) - paused;
  return Math.max(1, Math.floor(d / 7) + 1);
}
export function cycleLength(cycle) { return (cycle?.weeks || 8) + (cycle?.extraWeeks || 0); }
export function isCycleOver(cycle, dateStr) { return cycle && cycleWeek(cycle, dateStr) > cycleLength(cycle); }
/** Semana de programa (1-8) usada para la fase: las semanas extendidas repiten la fase 7. */
export function programWeek(cycle, dateStr) {
  let w = cycleWeek(cycle, dateStr);
  let L = cycleLength(cycle);
  if (cycle?.forceDeload) return 8;
  if (cycle?.forceDeloadWeek && dateStr && weekStart(dateStr) === cycle.forceDeloadWeek) return 8; // descarga reactiva elegida por el usuario
  if (cycle?.deloadFirst) { if (w === 1) return 8; w -= 1; L -= 1; }
  if (w >= L) return 8;
  if (w > 7) return 7;
  return Math.min(w, 8);
}

// ---------------- Perfil de sesiones ----------------
export function sessionProfile(session) {
  const p = { lower: 0, upperPull: 0, upperPush: 0, shoulders: 0, core: 0, muscles: {} };
  for (const s of session.slots || []) {
    const ex = getExercise(s.ex); if (!ex) continue;
    for (const [m, k] of Object.entries(ex.muscles || {})) p.muscles[m] = (p.muscles[m] || 0) + s.sets * k;
    const pm = primaryMuscle(ex);
    const r = MUSCLES[pm]?.region, g = MUSCLES[pm]?.group;
    if (r === 'pierna') p.lower += s.sets;
    else if (g === 'traccion') p.upperPull += s.sets;
    else if (g === 'empuje') p.upperPush += s.sets;
    else if (g === 'hombro') p.shoulders += s.sets;
    else if (r === 'core') p.core += s.sets;
  }
  return p;
}

function overlap(pa, pb) {
  let o = 0;
  for (const [m, v] of Object.entries(pa.muscles)) if (pb.muscles[m]) o += Math.min(v, pb.muscles[m]);
  return o;
}

const isImportantLegEvent = (a) => {
  const info = activityInfo(a.type);
  const intense = (a.rpe ?? INTENSITY[a.intensity]?.rpe ?? info.rpe) >= 7 || a.competition;
  return !!info.legDay && intense;
};
const isUpperEvent = (a) => ['surf', 'boxeo', 'natacion'].includes(a.type);

function eventsOn(date, activities) { return activities.filter((a) => ymd(new Date(a.start || a.date)) === date); }

/** Penalización de colocar una sesión en una fecha dada respecto de actividades. */
function sportConflict(prof, date, activities) {
  let pen = 0; const why = [];
  for (const a of eventsOn(addDays(date, 1), activities)) {
    if (isImportantLegEvent(a) && prof.lower > 4) { pen += prof.lower * 3; why.push(`Piernas pesadas el día antes de ${activityInfo(a.type).name.toLowerCase()} intenso`); }
    if (isUpperEvent(a) && prof.upperPull + prof.shoulders >= 6) { pen += (prof.upperPull + prof.shoulders); why.push(`Mucha espalda/hombros antes de ${activityInfo(a.type).name.toLowerCase()}`); }
  }
  for (const a of eventsOn(addDays(date, -1), activities)) {
    if (isImportantLegEvent(a) && prof.lower > 4) { pen += prof.lower * 2; why.push(`Piernas el día después de ${activityInfo(a.type).name.toLowerCase()}`); }
    if (isUpperEvent(a) && (a.durationMin || 0) >= 60 && prof.upperPull > 4) { pen += prof.upperPull * 1.5; why.push(`Tracción pesada el día después de ${activityInfo(a.type).name.toLowerCase()} largo`); }
  }
  for (const a of eventsOn(date, activities)) {
    const info = activityInfo(a.type);
    if (info.legDay && prof.lower > 4) { pen += prof.lower * 1.5; why.push(`${info.name} el mismo día que piernas`); }
    else pen += 2;
  }
  return { pen, why };
}

function permutations(arr) {
  if (arr.length <= 1) return [arr];
  const out = [];
  arr.forEach((x, i) => { for (const p of permutations([...arr.slice(0, i), ...arr.slice(i + 1)])) out.push([x, ...p]); });
  return out;
}

/** Elige días automáticamente para n sesiones (espaciadas, evitando conflictos). */
export function autoDays(weekStartDate, n, activities, blocked = []) {
  if (n <= 0) return [];
  const all = [0, 1, 2, 3, 4, 5, 6].filter((d) => !blocked.includes(d));
  const combos = [];
  const rec = (start, cur) => { if (cur.length === n) { combos.push([...cur]); return; } for (let i = start; i < all.length; i++) { cur.push(all[i]); rec(i + 1, cur); cur.pop(); } };
  rec(0, []);
  let best = null, bestScore = Infinity;
  for (const c of combos) {
    let score = 0;
    for (let i = 1; i < c.length; i++) { const gap = c[i] - c[i - 1]; if (gap === 1) score += n <= 3 ? 6 : 2; }
    if (n <= 4 && c.length > 1 && 7 - c[c.length - 1] + c[0] === 1) score += 2; // domingo→lunes
    for (const d of c) {
      const date = addDays(weekStartDate, d);
      for (const a of eventsOn(date, activities)) score += isImportantLegEvent(a) ? 8 : 3;
      for (const a of eventsOn(addDays(date, 1), activities)) if (isImportantLegEvent(a)) score += 3;
    }
    score += c.reduce((a, d) => a + Math.abs(d - 2) * 0.05, 0); // leve preferencia por días de semana
    if (score < bestScore) { bestScore = score; best = c; }
  }
  return best;
}

/**
 * Plan semanal.
 * availability: {n, days?:[dowIdx], minutes?:{dowIdx:min}, mobility?:bool}
 * ctx: {cycle, workouts, activities, priorities}
 */
export function buildWeekPlan(ws, availability, ctx) {
  const { cycle, activities = [], workouts = [] } = ctx;
  const n = Math.max(0, Math.min(6, availability.n ?? availability.days?.length ?? 3));
  const week = programWeek(cycle, ws);
  const sessions = cycle ? weekSessions(cycle.template, n, week) : [];
  const gymSessions = sessions.filter((s) => s.key !== 'M' && s.key !== 'M2');
  const mobSessions = sessions.filter((s) => s.key === 'M' || s.key === 'M2');
  // Días ya pasados (o anteriores al inicio del ciclo) no se usan al elegir automáticamente.
  const minDate = [cycle?.startDate, ctx.today].filter(Boolean).sort().pop() || ws;
  const blocked = [0, 1, 2, 3, 4, 5, 6].filter((d) => addDays(ws, d) < minDate);
  const free = 7 - blocked.length;
  const reasons = [];
  if (!availability.days?.length && n > free) reasons.push(`Quedan ${free} día(s) disponibles esta semana: se planifican ${free} sesión(es); la rotación continúa la semana siguiente sin acumular series.`);
  const days = (availability.days?.length ? [...availability.days].sort((a, b) => a - b) : autoDays(ws, Math.min(n, free), activities, blocked) || []).slice(0, n);
  reasons.push(`Semana ${cycleWeek(cycle, ws) ?? '—'} del ciclo · fase: ${phaseFor(week).phase}.`);
  if (n === 0) reasons.push('Sin días de gimnasio: se proponen rutinas breves de movilidad/lumbar en casa y se mantiene la continuidad para la próxima semana (no se acumulan series).');
  if (n === 1) reasons.push('1 día: sesión única priorizada en puntos débiles (glúteo, pecho, dorsales, deltoides, oblicuos, lumbar).');
  if (n === 2) reasons.push('2 días: dos full body que concentran el volumen de puntos débiles; se quita volumen de mantenimiento.');
  if (n >= 4) reasons.push(`${n} días: el volumen semanal NO aumenta; se redistribuye 1 serie de cada aislamiento prioritario en la sesión D${n >= 5 ? ' y se agregan sesiones de movilidad/estabilidad' : ''}. Sesiones más cortas, más frecuencia.`);

  // Rotación: continuar desde la última sesión hecha (períodos móviles entre semanas).
  const order = gymSessions.map((s) => s.key);
  const lastKey = lastSessionKey(workouts, cycle, order);
  const startIdx = lastKey != null ? (order.indexOf(lastKey) + 1) % Math.max(1, order.length) : 0;
  const rotated = order.length ? [...order.slice(startIdx), ...order.slice(0, startIdx)] : [];
  if (lastKey && n === 3) reasons.push(`Continuidad: la última sesión hecha fue ${lastKey}, la semana arranca con ${rotated[0]}.`);

  // Asignación: los días de gimnasio se llenan primero con sesiones de fuerza; M al final.
  const gymDayIdx = days.slice(0, gymSessions.length);
  const mobDayIdx = days.slice(gymSessions.length);
  const byKey = Object.fromEntries(gymSessions.map((s) => [s.key, s]));
  const profiles = Object.fromEntries(gymSessions.map((s) => [s.key, sessionProfile(s)]));
  let best = rotated, bestPen = Infinity, bestWhy = [];
  const perms = rotated.length <= 5 ? permutations(rotated) : [rotated];
  // previo inmediato: entrenamiento del día anterior al inicio de semana
  const prevW = workouts.filter((w) => w.status === 'completado' && ymd(new Date(w.date)) === addDays(ws, -1))[0];
  for (const perm of perms) {
    let pen = 0; const why = [];
    perm.forEach((k, i) => {
      const date = addDays(ws, gymDayIdx[i]);
      const c = sportConflict(profiles[k], date, activities); pen += c.pen; why.push(...c.why);
      if (i > 0 && gymDayIdx[i] - gymDayIdx[i - 1] === 1) pen += overlap(profiles[k], profiles[perm[i - 1]]) * 0.5;
      if (i === 0 && prevW && gymDayIdx[0] === 0) pen += 3;
      const rotPos = rotated.indexOf(k); pen += Math.abs(rotPos - i) * 1.5; // preferir mantener el orden
    });
    if (pen < bestPen) { bestPen = pen; best = perm; bestWhy = why; }
  }
  if (best.join() !== rotated.join() && rotated.length) reasons.push(`Orden ajustado a ${best.join(' → ')} para separar sesiones exigentes de tus actividades deportivas.`);
  for (const w of [...new Set(bestWhy)]) reasons.push(`Atención: ${w.toLowerCase()} (no hubo una opción mejor con los días elegidos).`);

  const planDays = [];
  for (let d = 0; d < 7; d++) {
    const date = addDays(ws, d);
    const items = [];
    const gi = gymDayIdx.indexOf(d);
    if (gi >= 0 && best[gi]) {
      const ses = byKey[best[gi]];
      const minutes = availability.minutes?.[d] ?? null;
      items.push({ kind: 'gym', key: ses.key, name: ses.name, minutes, estMin: estimateMinutes(ses.slots), status: 'planificado' });
    }
    const mi = mobDayIdx.indexOf(d);
    if (mi >= 0) { const m = mobSessions[mi] || MOBILITY_SESSION; items.push({ kind: 'mobility', key: m.key, name: m.name, status: 'planificado' }); }
    for (const a of eventsOn(date, activities)) items.push({ kind: 'sport', activityId: a.id, type: a.type, name: activityInfo(a.type).name, planned: !!a.planned, status: a.planned ? 'planificado' : 'hecho' });
    if (!items.length) items.push({ kind: 'rest', name: n === 0 && availability.mobility !== false && d % 2 === 1 ? 'Descanso · movilidad lumbar 10-15 min opcional' : 'Descanso', status: 'planificado' });
    planDays.push({ date, items });
  }
  return { weekStart: ws, availability: { ...availability, n, days }, days: planDays, reasons, sessions: sessions.map((s) => s.key), programWeek: week, deload: !!phaseFor(week).deload, created: new Date().toISOString() };
}

export function lastSessionKey(workouts, cycle, order) {
  const ws = workouts.filter((w) => w.status === 'completado' && (!cycle || w.cycleId === cycle.id) && order.includes(w.sessionKey))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return ws[0]?.sessionKey ?? null;
}

/** Marca estado real: hecho, perdido (fecha pasada sin entrenamiento) o planificado. */
export function reconcilePlan(plan, workouts, todayStr) {
  const p = deepClone(plan);
  const weekW = workouts.filter((w) => w.status === 'completado' && ymd(new Date(w.date)) >= p.weekStart && ymd(new Date(w.date)) <= addDays(p.weekStart, 6));
  const used = new Set();
  for (const day of p.days) for (const it of day.items) {
    if (it.kind !== 'gym') continue;
    const sameDay = weekW.find((w) => !used.has(w.id) && ymd(new Date(w.date)) === day.date);
    const sameKey = weekW.find((w) => !used.has(w.id) && w.sessionKey === it.key);
    const match = sameDay;
    if (match) { used.add(match.id); it.status = 'hecho'; it.workoutId = match.id; it.doneKey = match.sessionKey; continue; }
    if (it.status === 'cancelado' || it.status === 'movido') continue;
    if (day.date < todayStr) {
      if (sameKey && ymd(new Date(sameKey.date)) !== day.date) { used.add(sameKey.id); it.status = 'movido_hecho'; it.workoutId = sameKey.id; }
      else it.status = 'perdido';
    }
  }
  // entrenamientos hechos fuera del plan
  p.extraWorkouts = weekW.filter((w) => !used.has(w.id)).map((w) => ({ id: w.id, date: ymd(new Date(w.date)), key: w.sessionKey }));
  return p;
}

// ---------------- Propuestas (reprogramación) ----------------
function gymItems(plan) {
  const out = [];
  for (const d of plan.days) for (const it of d.items) if (it.kind === 'gym' && !['cancelado', 'movido'].includes(it.status)) out.push({ date: d.date, ...it });
  return out;
}

function planVolume(plan, cycle) {
  const week = plan.programWeek || 3;
  const all = weekSessions(cycle.template, plan.availability.n, week);
  const keys = gymItems(plan).filter((i) => i.status !== 'perdido').map((i) => i.key);
  const sess = keys.map((k) => all.find((s) => s.key === k) || sessionByKey(cycle, k, week)).filter(Boolean);
  return sessionsVolume(sess);
}

export function sessionByKey(cycle, key, week) {
  if (!cycle) return null;
  if (cycle.template.sessions[key]) return phasedSession(cycle.template.sessions[key], week);
  for (const n of [1, 2, 4]) { const s = weekSessions(cycle.template, n, week).find((x) => x.key === key); if (s) return s; }
  if (key === 'M' || key === 'M2') return phasedSession(MOBILITY_SESSION, week);
  return null;
}

function volumeDiff(before, after) {
  const out = [];
  for (const m of Object.keys(MUSCLES)) {
    const b = round(before[m]?.total || 0, 1), a = round(after[m]?.total || 0, 1);
    if (Math.abs(a - b) >= 0.5) out.push({ muscle: m, name: MUSCLES[m].name, before: b, after: a });
  }
  return out;
}

function proposal(kind, title, before, after, cycle, extra) {
  const vb = planVolume(before, cycle), va = planVolume(after, cycle);
  const bi = gymItems(before), ai = gymItems(after);
  const kept = ai.filter((x) => bi.some((y) => y.key === x.key && y.date === x.date)).map((x) => `${x.name} (${x.date})`);
  const added = ai.filter((x) => !bi.some((y) => y.key === x.key && y.date === x.date)).map((x) => `${x.name} → ${x.date}`);
  const removed = bi.filter((x) => !ai.some((y) => y.key === x.key)).map((x) => `${x.name}`);
  const next = ai.filter((x) => x.status === 'planificado').sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  return {
    id: 'prop-' + Date.now().toString(36), kind, title, created: new Date().toISOString(),
    before, after, kept, added, removed, volume: volumeDiff(vb, va),
    nextSession: next ? `${next.name} el ${next.date}` : 'Sin sesiones de gimnasio pendientes esta semana',
    ...extra,
  };
}

/** Mover una sesión de gimnasio de una fecha a otra. */
export function proposeMove(plan, fromDate, toDate, ctx) {
  const after = deepClone(plan);
  const from = after.days.find((d) => d.date === fromDate);
  const to = after.days.find((d) => d.date === toDate);
  const it = from?.items.find((i) => i.kind === 'gym' && i.status === 'planificado');
  if (!it || !to) return { error: 'No hay una sesión planificada para mover en esa fecha (o la fecha destino está fuera de la semana).' };
  from.items = from.items.filter((i) => i !== it);
  if (!from.items.length) from.items.push({ kind: 'rest', name: 'Descanso', status: 'planificado' });
  to.items = to.items.filter((i) => i.kind !== 'rest');
  const clash = to.items.find((i) => i.kind === 'gym');
  const reasons = [`${it.name} pasa del ${DOW[dowIndex(fromDate)]} al ${DOW[dowIndex(toDate)]}.`];
  const recovery = [];
  if (clash) reasons.push(`Ese día ya tenía ${clash.name}: se proponen ambas el mismo día solo si tenés tiempo; si no, conviene combinarlas (usá "Combinar").`);
  to.items.unshift({ ...it, moved: true });
  const prof = sessionProfile(sessionByKey(ctx.cycle, it.key, plan.programWeek) || { slots: [] });
  const c = sportConflict(prof, toDate, ctx.activities || []);
  if (c.why.length) recovery.push(...c.why.map((w) => `Atención: ${w.toLowerCase()}.`));
  const prevDay = after.days.find((d) => d.date === addDays(toDate, -1));
  const nextDay = after.days.find((d) => d.date === addDays(toDate, 1));
  if (prevDay?.items.some((i) => i.kind === 'gym') || nextDay?.items.some((i) => i.kind === 'gym')) recovery.push('Queda pegada a otra sesión de gimnasio: revisá que no se repitan los mismos grupos (el plan alterna énfasis).');
  if (!recovery.length) recovery.push('Recuperación adecuada con la nueva fecha.');
  return proposal('mover', `Mover ${it.name}`, plan, after, ctx.cycle, { reasons, recovery });
}

/** Cancelar una sesión sin acumular todo el volumen perdido. */
export function proposeCancel(plan, date, ctx, todayStr) {
  const after = deepClone(plan);
  const day = after.days.find((d) => d.date === date);
  const it = day?.items.find((i) => i.kind === 'gym' && i.status === 'planificado');
  if (!it) return { error: 'No hay sesión planificada ese día.' };
  it.status = 'cancelado';
  const reasons = [`Se cancela ${it.name}.`, 'No se acumulan automáticamente las series perdidas.'];
  // ¿Hay otro día libre esta semana después de hoy (no pegado a otra sesión)?
  const free = after.days.filter((d) => d.date > (todayStr || date) && d.date !== date && !d.items.some((i) => i.kind === 'gym'));
  const ok = free.find((d) => {
    const p = after.days.find((x) => x.date === addDays(d.date, -1)); const n = after.days.find((x) => x.date === addDays(d.date, 1));
    return !(p?.items.some((i) => i.kind === 'gym') && n?.items.some((i) => i.kind === 'gym'));
  });
  let recovery = [];
  if (ok) {
    reasons.push(`Opción: hay un día libre (${DOW[dowIndex(ok.date)]}) para recuperarla; la propuesta la reubica ahí.`);
    ok.items = ok.items.filter((i) => i.kind !== 'rest'); ok.items.unshift({ ...it, status: 'planificado', moved: true });
    recovery.push('La sesión se reubica sin perder el orden de prioridades.');
  } else {
    const pending = gymItems(after).filter((x) => x.status === 'planificado');
    if (pending.length) {
      reasons.push(`No hay un día libre adecuado: en la próxima sesión (${pending[0].name}) se agregan 1-2 ejercicios prioritarios de la sesión cancelada si el tiempo lo permite (versión "combinada"), sin compensar todo.`);
      const tgt = after.days.find((d) => d.date === pending[0].date).items.find((i) => i.kind === 'gym');
      tgt.mergeFrom = it.key;
    } else reasons.push('La semana continúa; la rotación sigue desde la próxima sesión (períodos móviles), sin "deuda" de volumen.');
    recovery.push('Al no recuperar todo el volumen, la fatiga se mantiene controlada.');
  }
  return proposal('cancelar', `Cancelar ${it.name}`, plan, after, ctx.cycle, { reasons, recovery });
}

/** Dividir una sesión en dos días (por región o mitades). */
export function splitSession(session) {
  const a = { key: session.key + '1', name: session.name + ' (parte 1)', slots: [] };
  const b = { key: session.key + '2', name: session.name + ' (parte 2)', slots: [] };
  session.slots.forEach((s, i) => {
    const r = MUSCLES[primaryMuscle(getExercise(s.ex) || {})]?.region;
    if (r === 'pierna') a.slots.push(s); else if (r === 'torso') b.slots.push(s); else (i % 2 ? a : b).slots.push(s);
  });
  if (!a.slots.length || !b.slots.length) { const half = Math.ceil(session.slots.length / 2); a.slots = session.slots.slice(0, half); b.slots = session.slots.slice(half); }
  return [a, b];
}

/** Combinar dos sesiones en una priorizada (limitando series totales). */
export function mergeSessions(sa, sb, priorities = DEFAULT_PRIORITIES, maxSets = 26) {
  const all = [...sa.slots.map((s) => ({ ...s, from: sa.key })), ...sb.slots.map((s) => ({ ...s, from: sb.key }))];
  const val = (s) => (priorities[primaryMuscle(getExercise(s.ex) || {})] ?? 2) * 2 + (s.role === 'principal' ? 2 : 0) + (s.prio ? 1 : 0);
  const seenMuscle = {};
  const chosen = []; let total = 0;
  for (const s of [...all].sort((a, b) => val(b) - val(a))) {
    const m = primaryMuscle(getExercise(s.ex) || {});
    if ((seenMuscle[m] || 0) >= 2) continue;
    const sets = Math.min(s.sets, s.role === 'core' ? 2 : 3);
    if (total + sets > maxSets) continue;
    chosen.push({ ...s, sets }); total += sets; seenMuscle[m] = (seenMuscle[m] || 0) + 1;
  }
  // mantener orden: principales primero, core al final
  chosen.sort((a, b) => (a.role === 'principal' ? 0 : a.role === 'core' ? 2 : 1) - (b.role === 'principal' ? 0 : b.role === 'core' ? 2 : 1));
  return { key: sa.key + '+' + sb.key, name: `Combinada ${sa.key}+${sb.key} (priorizada)`, slots: chosen };
}

// ---------------- ¿Qué entreno hoy? ----------------
/**
 * input: {minutes|null, checkin}
 * ctx: {now, today, cycle, workouts, activities, symptoms, weekplan, priorities, profile}
 */
export function whatToday(input, ctx) {
  const now = ctx.now || new Date();
  const today = ctx.today || ymd(now);
  const { cycle, workouts = [], activities = [], symptoms = [] } = ctx;
  const priorities = ctx.priorities || DEFAULT_PRIORITIES;
  const just = []; const missing = [];
  const lumbar = currentLumbarState(symptoms, now);
  const fatigue = muscleFatigue(now, workouts, activities);
  const loads = dailyLoads(today, 3, workouts, activities);
  const sport48 = loads.slice(-2).reduce((a, x) => a + x.sport, 0);
  const rd = readiness({ checkin: input.checkin, lumbar, fatigue, recentSportLoad48: sport48 });
  if (!input.checkin) missing.push('Cómo dormiste y tu nivel de energía');
  if (lumbar.light === 'desconocido') missing.push('Estado lumbar de hoy');
  if (input.minutes === undefined) missing.push('Tiempo disponible');

  const base = { readiness: rd, lumbar, fatigue, missing };
  if (!cycle) return { ...base, type: 'sin_ciclo', title: 'No hay un ciclo activo', justification: ['Creá o reanudá un ciclo para recibir recomendaciones.'] };

  if (lumbar.light === 'rojo') {
    return { ...base, type: 'no_entrenar', title: lumbar.urgent ? 'Atención médica urgente' : 'Hoy no entrenes fuerza', justification: [...lumbar.reasons, ...lumbar.actions], nextDays: [] };
  }

  const week = programWeek(cycle, today);
  const plan = ctx.weekplan;
  const n = plan?.availability?.n ?? 3;
  const sessions = weekSessions(cycle.template, n, week).filter((s) => !s.key.startsWith('M'));
  const lastGym = workouts.filter((w) => w.status === 'completado').sort((a, b) => (a.date < b.date ? 1 : -1));
  const doneToday = lastGym.find((w) => ymd(new Date(w.date)) === today);
  if (doneToday) just.push(`Ya entrenaste hoy (${doneToday.sessionKey}).`);
  const consecutive = [1, 2].every((k) => lastGym.some((w) => ymd(new Date(w.date)) === addDays(today, -k)));

  // Sesiones ya hechas esta semana (rotación móvil)
  const ws = weekStart(today);
  const doneThisWeek = new Set(lastGym.filter((w) => ymd(new Date(w.date)) >= ws).map((w) => w.sessionKey));
  const order = sessions.map((s) => s.key);
  const lastKey = lastSessionKey(workouts, cycle, order);
  const startIdx = lastKey != null ? (order.indexOf(lastKey) + 1) % order.length : 0;
  const rotated = [...order.slice(startIdx), ...order.slice(0, startIdx)];
  let candidates = rotated.filter((k) => !doneThisWeek.has(k));
  if (!candidates.length) { candidates = rotated; just.push('Ya completaste todas las sesiones de la semana: cualquier sesión extra debe ser liviana o de movilidad.'); }
  // Si vos moviste, dividiste o combinaste una sesión para hoy, va primera (respeta tus decisiones de calendario).
  // Un plan automático no pisa la rotación: si se perdió una sesión, se retoma en orden.
  const plannedToday = plan?.days?.find((d) => d.date === today)?.items.find((i) => i.kind === 'gym' && i.status === 'planificado' && (i.moved || i.split || i.mergeFrom));
  if (plannedToday && sessions.some((s) => s.key === plannedToday.key)) {
    candidates = [plannedToday.key, ...candidates.filter((k) => k !== plannedToday.key)];
  }

  const tomorrowEvents = activities.filter((a) => ymd(new Date(a.start || a.date)) === addDays(today, 1));
  const todayEvents = activities.filter((a) => ymd(new Date(a.start || a.date)) === today);

  const scored = candidates.map((k, i) => {
    const ses = sessions.find((s) => s.key === k);
    const prof = sessionProfile(ses);
    let pen = i * 2; const why = [];
    for (const [m, v] of Object.entries(prof.muscles)) {
      const f = fatigue[m]?.value || 0;
      if (f >= 0.7 && v >= 2) { pen += v * f * 2; why.push(`${MUSCLES[m].name} con fatiga alta`); }
    }
    const c = sportConflict(prof, today, activities); pen += c.pen; why.push(...c.why);
    return { key: k, ses, pen, why };
  }).sort((a, b) => a.pen - b.pen);

  const restWhy = [];
  if (doneToday) restWhy.push('Ya hiciste tu sesión de hoy.');
  if (consecutive) restWhy.push('Entrenaste los dos días anteriores: un día de descanso favorece la recuperación.');
  if (rd.recommendation === 'descanso') restWhy.push(`Recuperación baja (${rd.score}/100).`);
  const extraDone = candidates === rotated && doneThisWeek.size >= order.length;
  if (restWhy.length && (rd.recommendation === 'descanso' || doneToday || (consecutive && rd.level !== 'alto') || extraDone)) {
    return {
      ...base, type: rd.recommendation === 'descanso' ? 'descanso' : 'movilidad',
      title: rd.recommendation === 'descanso' ? 'Hoy conviene descansar' : 'Hoy: descanso activo o movilidad',
      session: phasedSession(MOBILITY_SESSION, week),
      justification: [...restWhy, ...rd.factors.filter((f) => f[1] < 0).map((f) => `${f[0]} (${f[1]})`), 'Descansar también es parte del programa: no se pierde progreso por un día.'],
      nextDays: planNextDays(today, plan),
    };
  }

  const pick = scored[0];
  let session = deepClone(pick.ses);
  const changes = [];
  if (plannedToday && plannedToday.key === pick.key) {
    if (plannedToday.split && plannedToday.splitSlots) {
      session.slots = session.slots.filter((s) => plannedToday.splitSlots.includes(s.ex));
      session.name = plannedToday.name; changes.push('Sesión dividida según tu calendario.');
    }
    if (plannedToday.mergeFrom) {
      const other = sessions.find((s) => s.key === plannedToday.mergeFrom);
      if (other) { const m = mergeSessions(session, other, priorities); session = { ...session, ...m }; changes.push(`Se combinan ejercicios prioritarios de ${plannedToday.mergeFrom} (sesión cancelada), sin compensar todo el volumen.`); }
    }
  }
  just.push(`Sesión recomendada: ${session.name}.`);
  if (pick.key !== rotated.find((k) => candidates.includes(k))) just.push(`Se adelanta ${pick.key} porque la siguiente en la rotación coincide con fatiga o actividades cercanas.`);
  else if (lastKey) just.push(`Sigue la rotación (última sesión hecha: ${lastKey}).`);
  for (const w of [...new Set(pick.why)]) just.push(`Atención: ${w.toLowerCase()}.`);
  if (todayEvents.length) just.push(`Hoy también tenés ${todayEvents.map((a) => activityInfo(a.type).name.toLowerCase()).join(', ')}: si es posible, hacé el gimnasio primero o separalos 6 h o más.`);
  if (tomorrowEvents.some(isImportantLegEvent)) just.push('Mañana tenés una actividad exigente de piernas: se baja la intensidad del tren inferior (RIR +1).');
  const upperTomorrow = tomorrowEvents.filter(isUpperEvent);
  if (upperTomorrow.length && !pick.why.length) just.push(`Mañana tenés ${upperTomorrow.map((a) => activityInfo(a.type).name.toLowerCase()).join(', ')}: la sesión elegida no carga en exceso hombros y espalda.`);

  let type = 'gym';
  if (rd.recommendation === 'reducida') {
    type = 'reducida';
    session.slots = session.slots.map((s) => ({ ...s, sets: Math.max(1, s.sets - 1), rir: Math.max(s.rir + 1, 2) }));
    changes.push('Versión reducida por recuperación: -1 serie por ejercicio y RIR +1.');
  }
  if (tomorrowEvents.some(isImportantLegEvent)) {
    session.slots = session.slots.map((s) => (MUSCLES[primaryMuscle(getExercise(s.ex) || {})]?.region === 'pierna' ? { ...s, rir: s.rir + 1, sets: Math.max(1, s.sets - 1) } : s));
    changes.push('Tren inferior: -1 serie y RIR +1 por la actividad de mañana.');
  }
  if (lumbar.light === 'amarillo') {
    const mod = adaptForLumbar(session);
    session = mod.session; changes.push(...mod.changes);
  }
  const adapted = adaptToTime(session, input.minutes ?? null, { priorities, allowExtra: rd.level === 'alto' && !phaseFor(week).deload });
  session.slots = adapted.slots;
  changes.push(...adapted.changes);
  return {
    ...base, type, title: type === 'reducida' ? `${session.name} · versión reducida` : session.name,
    session, sessionKey: pick.key, estMin: adapted.estMin, fullMin: adapted.fullMin, compactWarmup: adapted.compactWarmup, extraMobility: adapted.extraMobility,
    justification: just, changes, nextDays: planNextDays(today, plan), week, phase: phaseFor(week).phase,
  };
}

/** Sustituye ejercicios no tolerables por la primera alternativa tolerable y reduce carga lumbar. */
export function adaptForLumbar(session) {
  const changes = [];
  const s = deepClone(session);
  s.slots = s.slots.map((slot) => {
    const ex = getExercise(slot.ex);
    if (!ex || ex.lumbar === 'tolerable') return slot;
    const alt = (ex.alts || []).map((id) => EX_BY_ID[id]).find((a) => a && a.lumbar === 'tolerable');
    if (alt) { changes.push(`Lumbar amarillo: ${ex.name} → ${alt.name}.`); return { ...slot, ex: alt.id, swappedFrom: ex.id, rir: Math.max(slot.rir, 2) }; }
    changes.push(`Lumbar amarillo: ${ex.name} con -20 % de carga, rango reducido y RIR ≥ 3.`);
    return { ...slot, rir: Math.max(slot.rir, 3), lumbarMod: true };
  });
  return { session: s, changes };
}

function planNextDays(today, plan) {
  if (!plan) return [];
  return plan.days.filter((d) => d.date > today).slice(0, 4).map((d) => ({ date: d.date, items: d.items.map((i) => i.name) }));
}
