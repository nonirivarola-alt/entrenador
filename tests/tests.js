// Pruebas de los motores (funciones puras) + los 40 escenarios reales a nivel de lógica.
// Los escenarios que dependen del navegador (cierre accidental, sin conexión, exportar/importar real)
// se verifican además manualmente; ver docs/AUDITORIA.md.

import { addDays, ymd, weekStart, deepClone, round } from '../src/util.js';
import { EXERCISES, EX_BY_ID, getExercise, videoUrl, LUMBAR_TIERS } from '../src/data/exercises.js';
import { MUSCLES, DEFAULT_PRIORITIES, targetFor } from '../src/data/muscles.js';
import { BASE_SESSIONS, defaultTemplate, phaseFor, applyPhase, WEEK_PHASES } from '../src/data/program.js';
import { e1rm, suggestNext, exerciseHistory, detectPRs, nextSetAdvice, analyzeStagnation } from '../src/engine/progression.js';
import { slotsVolume, sessionsVolume, evaluateVolume, completedVolume } from '../src/engine/volume.js';
import { weekSessions, adaptToTime, estimateMinutes, adaptRemaining } from '../src/engine/sessions.js';
import { classifySymptoms, currentLumbarState } from '../src/engine/symptoms.js';
import { bmr, dayEnergy, activityKcal, dedupe } from '../src/engine/energy.js';
import { completeActivity, sessionLoad } from '../src/engine/estimate.js';
import { muscleFatigue, readiness } from '../src/engine/load.js';
import { cycleWeek, programWeek, isCycleOver, buildWeekPlan, reconcilePlan, proposeMove, proposeCancel, whatToday, sessionByKey, splitSession, mergeSessions, adaptForLumbar } from '../src/engine/planner.js';
import { newCycle, cycleReport, nextCycle, recommendOption } from '../src/engine/cycles.js';
import { parse, respond } from '../src/engine/assistant.js';
import { findOverlaps, parseCSV, parseGPX } from '../src/engine/importers.js';
import { validateDump, migrateDump, DATA_VERSION } from '../src/db.js';

// ---------- mini runner ----------
const results = [];
let group = 'General';
const G = (name) => { group = name; };
function test(name, fn) {
  try { fn(); results.push({ group, name, ok: true }); }
  catch (e) { results.push({ group, name, ok: false, err: e.message }); }
}
function assert(c, msg = 'falló la condición') { if (!c) throw new Error(msg); }
const eq = (a, b, msg) => assert(a === b, `${msg || ''} esperado ${JSON.stringify(b)}, obtenido ${JSON.stringify(a)}`);
const near = (a, b, tol, msg) => assert(Math.abs(a - b) <= tol, `${msg || ''} esperado ≈${b} ±${tol}, obtenido ${a}`);

// ---------- datos sintéticos ----------
const PROFILE = { name: 'Test', sex: 'm', age: 20, heightCm: 170, weightKg: 74, neatLevel: 'moderado', wakeHour: 7, sleepHour: 23, gymDaysIdeal: 3 };
const START = '2026-03-02'; // lunes
const cyc = (o = {}) => ({ ...newCycle({ number: 1, startDate: START, priorities: DEFAULT_PRIORITIES }), id: 'c1', ...o });
const at = (date, hh = 18) => `${date}T${String(hh).padStart(2, '0')}:00:00`;
let wid = 0;
function workout(date, key, cycleId, exs, extra = {}) {
  return { id: 'w' + (++wid), date: new Date(at(date)).toISOString(), end: new Date(at(date, 19)).toISOString(), durationMin: 60, sessionKey: key, cycleId, status: 'completado', sessionRpe: 7,
    exercises: exs.map(([ex, sets]) => ({ ex, slot: { reps: [8, 12], rir: 2, sets: sets.length }, sets: sets.map(([w, reps, rir, o]) => ({ w, reps, rir, done: true, ...(o || {}) })) })), ...extra };
}
function sessionWorkout(date, cycle, key, week = 3, w = 40, reps = 10, rir = 2) {
  const ses = sessionByKey(cycle, key, week);
  return workout(date, key, cycle.id, ses.slots.map((s) => [s.ex, Array.from({ length: s.sets }, () => [w, reps, rir])]));
}
const act = (type, date, durationMin, intensity, o = {}) => ({ id: 'a' + (++wid), type, start: new Date(at(date, o.hh ?? 10)).toISOString(), durationMin, intensity, durationSrc: 'manual', intensitySrc: 'manual', ...o });
const ctxFor = (cycle, today, o = {}) => ({ now: new Date(at(today, 9)), today, cycle, workouts: [], activities: [], symptoms: [], priorities: DEFAULT_PRIORITIES, profile: PROFILE, ...o });

// =====================================================================
G('Integridad de datos');
test('Todos los ejercicios de la plantilla existen', () => {
  for (const s of Object.values(BASE_SESSIONS)) for (const sl of s.slots) assert(EX_BY_ID[sl.ex], `falta ${sl.ex}`);
});
test('Todas las alternativas referencian ejercicios existentes', () => {
  for (const e of EXERCISES) for (const a of e.alts || []) assert(EX_BY_ID[a], `${e.id} → ${a} no existe`);
});
test('La plantilla no incluye sentadilla ni peso muerto con peso libre (restricción médica)', () => {
  const ids = Object.values(BASE_SESSIONS).flatMap((s) => s.slots.map((x) => x.ex));
  for (const bad of ['sentadilla_barra', 'peso_muerto_barra', 'rdl_mancuernas', 'buenos_dias', 'remo_barra', 'abdominales_situp']) assert(!ids.includes(bad), bad);
});
test('Todo ejercicio usable tiene ficha técnica mínima (pasos, cues, errores, nota lumbar, nivel lumbar)', () => {
  // Los niveles «evitar» y «evaluar» tienen ficha reducida a propósito: no se enseña técnica sin aval profesional.
  for (const e of EXERCISES.filter((x) => !['evitar', 'evaluar'].includes(x.lumbar))) {
    assert(e.steps?.length && e.cues?.length && e.errors?.length, `ficha incompleta: ${e.id}`);
    assert(e.lumbarNote, `sin nota lumbar: ${e.id}`); assert(LUMBAR_TIERS[e.lumbar], `nivel lumbar inválido: ${e.id}`);
  }
});
test('Los videos son búsquedas (no se inventan enlaces a videos específicos)', () => {
  for (const e of EXERCISES) { const u = videoUrl(e); assert(u.startsWith('https://www.youtube.com/results?search_query='), u); }
});

G('Cálculos básicos');
test('Mifflin-St Jeor: hombre 20 a, 170 cm, 74 kg = 1708 kcal', () => near(bmr(PROFILE), 1708, 1));
test('1RM estimado (Epley con RIR): 100 kg × 8 @ RIR 2 ≈ 133 kg', () => near(e1rm(100, 8, 2), 133.3, 0.6));
test('Series fraccionadas: press inclinado cuenta pecho 1 y tríceps 0,5', () => {
  const v = slotsVolume([{ ex: 'press_inclinado_mancuernas', sets: 4 }]);
  eq(v.pecho.direct, 4); eq(v.triceps.indirect, 4); near(v.triceps.total, 2, 0.01);
});
test('Fases: semana 8 es descarga y semana 7 intensificación', () => {
  assert(phaseFor(8).deload, 'semana 8 sin descarga'); assert(/ntensific/i.test(phaseFor(7).phase), phaseFor(7).phase);
});
test('Volumen semanal (semana 3): todos los músculos prioritarios dentro o cerca del objetivo', () => {
  const t = defaultTemplate(); const c = cyc({ template: t });
  const vol = evaluateVolume(sessionsVolume(weekSessions(c.template, 3, 3)), DEFAULT_PRIORITIES);
  const low = vol.filter((v) => v.priority === 3 && v.total < v.target[0] - 1).map((v) => `${v.name} ${v.total}`);
  assert(!low.length, 'bajos: ' + low.join(', '));
});

test('Duración estimada de A, B y C en la semana pico (5) entre 50 y 100 min (incluye calentamiento y vuelta a la calma)', () => {
  const c = cyc(); const d = weekSessions(c.template, 3, 5).map((s) => [s.key, estimateMinutes(s.slots)]);
  assert(d.every(([, m]) => m >= 50 && m <= 100), JSON.stringify(d));
});
test('Grupos en mantenimiento no superan su máximo (tríceps, gemelos, deltoides anterior)', () => {
  const vol = evaluateVolume(sessionsVolume(weekSessions(cyc().template, 3, 5)), DEFAULT_PRIORITIES);
  const hi = vol.filter((v) => v.priority === 1 && v.total > v.target[1] + 2).map((v) => `${v.name} ${v.total}`);
  assert(!hi.length, hi.join(', '));
});

// =====================================================================
G('Escenarios reales');
const c0 = cyc();

test('01 Primer entrenamiento: sin historial → sesión A y carga «primera vez»', () => {
  const r = whatToday({ minutes: null }, ctxFor(c0, START));
  eq(r.sessionKey, 'A');
  const s = suggestNext('hip_thrust', { reps: [6, 10], rir: 2 }, []);
  eq(s.action, 'primera_vez'); assert(/Primera vez/.test(s.reason));
});

test('02 Entrenamiento completado: queda en historial, marca el plan como hecho y la rotación sigue con B', () => {
  const w = sessionWorkout(START, c0, 'A');
  assert(exerciseHistory([w], 'hip_thrust').length === 1);
  const plan = buildWeekPlan(START, { n: 3, days: [0, 2, 4] }, { cycle: c0, workouts: [] });
  const rec = reconcilePlan(plan, [w], addDays(START, 1));
  eq(rec.days[0].items[0].status, 'hecho');
  const r = whatToday({ minutes: null }, ctxFor(c0, addDays(START, 2), { workouts: [w] }));
  eq(r.sessionKey, 'B');
});

test('03 Cierre accidental: la sesión en curso conserva series (modelo en_curso cuenta para historial)', () => {
  const w = { ...sessionWorkout(START, c0, 'A'), status: 'en_curso' };
  assert(exerciseHistory([w], 'hip_thrust').length === 1, 'la sesión en curso debería ser recuperable');
});

test('05 Reemplazo de ejercicio: con lumbar amarillo se sustituye por alternativa tolerable', () => {
  const ses = sessionByKey(c0, 'C', 3); // incluye búlgara / pull-through
  const m = adaptForLumbar(ses);
  assert(m.changes.length > 0, 'sin cambios');
  for (const s of m.session.slots) assert(getExercise(s.ex).lumbar === 'tolerable' || s.lumbarMod, `${s.ex} no tolerable sin modificación`);
});

test('06 Registro de molestias lumbares: dolor 4 → amarillo con acciones de modificación', () => {
  const c = classifySymptoms({ pain: 4, stiffness: 3, radiation: 'no' });
  eq(c.light, 'amarillo'); assert(c.actions.some((a) => /Modificá/.test(a)));
});

test('07 Aumento de cargas: techo del rango en todas las series con RIR objetivo → subir', () => {
  const h = exerciseHistory([workout(START, 'A', 'c1', [['hip_thrust', [[80, 10, 2], [80, 10, 2], [80, 10, 2]]]])], 'hip_thrust');
  const s = suggestNext('hip_thrust', { reps: [6, 10], rir: 2 }, h);
  eq(s.action, 'subir'); assert(s.weight > 80, `peso ${s.weight}`);
});

test('08 Fatiga acumulada: tras 2 días seguidos de gimnasio + rugby, se recomienda descanso o movilidad', () => {
  const d = addDays(START, 2);
  const ws = [sessionWorkout(addDays(d, -2), c0, 'A'), sessionWorkout(addDays(d, -1), c0, 'B')];
  const acts = [act('rugby', addDays(d, -1), 90, 'intensa', { hh: 8 })];
  const fat = muscleFatigue(new Date(at(d, 9)), ws, acts);
  assert(Object.values(fat).some((f) => f.level !== 'bajo'), 'sin fatiga detectada');
  const r = whatToday({ minutes: null }, ctxFor(c0, d, { workouts: ws, activities: acts }));
  assert(['movilidad', 'descanso', 'reducida'].includes(r.type), `tipo ${r.type}`);
});

test('09 Entrenamiento perdido: queda «perdido» y se retoma la rotación sin acumular volumen', () => {
  const plan = buildWeekPlan(START, { n: 3, days: [0, 2, 4] }, { cycle: c0, workouts: [] });
  const rec = reconcilePlan(plan, [], addDays(START, 1));
  eq(rec.days[0].items[0].status, 'perdido');
  const r = whatToday({ minutes: null }, ctxFor(c0, addDays(START, 2), { weekplan: rec }));
  eq(r.sessionKey, 'A', 'debe retomar A (la perdida), no saltearla');
  const normal = sessionByKey(c0, 'A', 1).slots.reduce((a, s) => a + s.sets, 0);
  const got = r.session.slots.reduce((a, s) => a + s.sets, 0);
  assert(got <= normal, `no debe sumar series perdidas (${got} > ${normal})`);
});

test('10 Semana normal de 3 días: 3 sesiones no consecutivas', () => {
  const p = buildWeekPlan(START, { n: 3 }, { cycle: c0, workouts: [], activities: [], today: START });
  const idx = p.days.map((d, i) => (d.items.some((x) => x.kind === 'gym') ? i : -1)).filter((i) => i >= 0);
  eq(idx.length, 3); assert(idx.every((d, i) => i === 0 || d - idx[i - 1] > 1), `días ${idx}`);
});

test('11 Semana de 1 día: sesión única priorizada (P1)', () => {
  const s = weekSessions(c0.template, 1, 3); eq(s.length, 1);
  const vol = sessionsVolume(s);
  for (const m of ['gluteo_mayor', 'pecho', 'dorsales']) assert((vol[m]?.total || 0) >= 3, `${m} ${vol[m]?.total}`);
});

test('12 Semana de 2 días: dos full body (X, Y)', () => {
  const s = weekSessions(c0.template, 2, 3); eq(s.map((x) => x.key).join(), 'X,Y');
});

test('13 Semana de 5 días: no aumenta el volumen de fuerza (±10 %), agrega D y movilidad', () => {
  const sum = (n) => Object.entries(sessionsVolume(weekSessions(c0.template, n, 3))).filter(([m]) => !['abdomen', 'lumbar', 'oblicuos'].includes(m)).reduce((a, [, v]) => a + v.direct, 0);
  const v3 = sum(3), v5 = sum(5);
  assert(Math.abs(v5 - v3) / v3 <= 0.1, `3 días ${v3} vs 5 días ${v5}`);
  const keys = weekSessions(c0.template, 5, 3).map((x) => x.key);
  assert(keys.includes('D') && keys.includes('M'), keys.join());
});

test('14 Semana sin gimnasio: 0 sesiones, descanso con movilidad opcional', () => {
  const p = buildWeekPlan(START, { n: 0 }, { cycle: c0, workouts: [] });
  assert(!p.days.some((d) => d.items.some((x) => x.kind === 'gym')));
  assert(p.reasons.some((r) => /no se acumulan/.test(r)));
});

test('15 Entrenamiento de 20 minutos: entra en el tiempo, conserva principal y core', () => {
  const r = adaptToTime(sessionByKey(c0, 'A', 3), 20, { priorities: DEFAULT_PRIORITIES });
  assert(r.estMin <= 23, `estimado ${r.estMin}`);
  assert(r.slots.some((s) => s.role === 'principal'), 'sin ejercicio principal');
  assert(r.slots.some((s) => getExercise(s.ex).kind === 'core' || s.role === 'core'), 'sin core');
  assert(r.compactWarmup, 'debe conservar calentamiento compacto');
});

test('16 Entrenamiento de 120 minutos: no agrega volumen innecesario; suma movilidad', () => {
  const ses = sessionByKey(c0, 'A', 3);
  const r = adaptToTime(ses, 120, { priorities: DEFAULT_PRIORITIES });
  eq(r.slots.reduce((a, s) => a + s.sets, 0), ses.slots.reduce((a, s) => a + s.sets, 0));
  assert(r.extraMobility > 0, 'sin bloque de movilidad');
});

test('17 Partido de rugby imprevisto: fatiga de piernas y ajuste de la sesión siguiente', () => {
  const d = addDays(START, 1);
  const acts = [act('rugby', START, 80, 'muy_intensa', { competition: true, hh: 16 })];
  const fat = muscleFatigue(new Date(at(d, 9)), [], acts);
  assert(fat.cuadriceps.value > 0.3 || fat.isquios.value > 0.3, 'sin fatiga de piernas');
  const r = whatToday({ minutes: null }, ctxFor(c0, d, { activities: acts }));
  assert(r.type !== 'gym' || r.justification.join(' ').length > 0);
});

test('18 Boxeo adicional mañana: se advierte o se evita la sesión de tracción/hombros', () => {
  const d = addDays(START, 2);
  const w = sessionWorkout(START, c0, 'A');
  const acts = [act('boxeo', addDays(d, 1), 90, 'intensa', { planned: true })];
  const r = whatToday({ minutes: null }, ctxFor(c0, d, { workouts: [w], activities: acts }));
  assert(r.sessionKey !== 'B' || r.justification.some((j) => /boxeo/i.test(j)), `eligió ${r.sessionKey} sin advertir`);
});

test('19 Sesión de surf: fatiga en dorsales/hombros y calorías estimadas', () => {
  const a = act('surf', START, 90, 'moderada');
  const fat = muscleFatigue(new Date(at(START, 20)), [], [a]);
  assert(fat.dorsales.value > 0 || fat.deltoide_post.value > 0);
  assert(activityKcal(a, PROFILE).kcal > 100);
});

test('20 Running antes de piernas: el asistente responde con criterio (compatibilidad)', () => {
  const p = parse('¿Puedo hacer piernas después de haber corrido?', START);
  eq(p.intent, 'compatibilidad');
  const r = respond(p, ctxFor(c0, START));
  assert(/Schumann/.test(r.reply), r.reply);
});

test('21 Cancelación de último momento: no acumula series y propone reubicar', () => {
  const plan = buildWeekPlan(START, { n: 3, days: [0, 2, 4] }, { cycle: c0, workouts: [] });
  const p = proposeCancel(plan, START, { cycle: c0, activities: [] }, START);
  assert(!p.error, p.error); assert(p.reasons.some((r) => /No se acumulan/.test(r)));
});

test('22 Semana de vacaciones: el asistente propone 0 días y pausar el ciclo', () => {
  const p = parse('Me voy de viaje durante una semana', START);
  eq(p.intent, 'viaje'); eq(p.weeks, 1);
  const r = respond(p, ctxFor(c0, START));
  assert(r.actions.some((a) => a.kind === 'travel'));
});

test('23 Cambio de calendario durante un ciclo: mover sesión y pausar no rompe la semana del ciclo', () => {
  const plan = buildWeekPlan(START, { n: 3, days: [0, 2, 4] }, { cycle: c0, workouts: [] });
  const p = proposeMove(plan, addDays(START, 2), addDays(START, 3), { cycle: c0, activities: [] });
  assert(!p.error, p.error);
  assert(p.after.days[3].items.some((i) => i.kind === 'gym'));
  eq(cycleWeek({ ...c0, pausedDays: 7 }, addDays(START, 14)), 2);
});

test('24 Registro de deporte sin dispositivo: datos manuales con confianza alta y kcal por MET', () => {
  const a = completeActivity({ type: 'boxeo', durationMin: 60, intensity: 'intensa' }, []);
  eq(a.durationSrc, 'manual'); eq(a.confidence, 'alta');
  eq(activityKcal({ ...a, start: at(START) }, PROFILE).source, 'reference');
});

test('25 Registro sin conocer la intensidad: se deduce de preguntas simples', () => {
  const a = completeActivity({ type: 'futbol', durationMin: 60, intensity: 'no_se', answers: { talk: false, breathless: true } }, []);
  eq(a.intensity, 'intensa'); assert(a.estimationNotes.length);
});

test('26 Registro sin conocer la duración: usa tu historial (mediana)', () => {
  const hist = [act('surf', '2026-02-01', 100, 'moderada'), act('surf', '2026-02-08', 120, 'moderada'), act('surf', '2026-02-15', 110, 'moderada')];
  const a = completeActivity({ type: 'surf', durationMin: null, intensity: 'moderada' }, hist);
  eq(a.durationMin, 110); eq(a.durationSrc, 'history');
});

test('27 Estimación con datos insuficientes: referencia con confianza baja y aviso', () => {
  const a = completeActivity({ type: 'padel', durationMin: null, intensity: null }, []);
  eq(a.confidence, 'baja'); eq(a.durationSrc, 'reference');
  const rd = readiness({ checkin: null, lumbar: { light: 'desconocido' }, fatigue: {}, recentSportLoad48: 0 });
  eq(rd.confidence, 'baja'); assert(rd.note);
});

test('28 Importación de actividades superpuestas: se detectan y no se duplican calorías', () => {
  const manual = act('running', START, 40, 'moderada', { hh: 7 });
  const imp = { ...act('running', START, 42, 'moderada', { hh: 7 }), source: 'importado', kcalDevice: 420, kcalKind: 'active' };
  eq(findOverlaps([imp], [manual]).length, 1);
  const e = dayEnergy(START, new Date(at(START, 23)), { profile: PROFILE, activities: [manual, imp], workouts: [] });
  eq(e.duplicates.length, 1); eq(e.breakdown.length, 1);
  eq(e.breakdown[0].kcal, 420, 'debe quedar el dato de dispositivo');
});

test('29 Calorías sin dispositivo: TDEE = (TMB + NEAT + EAT) / 0,9', () => {
  const g = sessionWorkout(START, c0, 'A');
  const e = dayEnergy(START, new Date(START + 'T23:59:59'), { profile: PROFILE, activities: [], workouts: [g] });
  const sum = e.projected.resting + e.projected.neat + e.projected.eat;
  near(e.projected.total, sum / 0.9, 2);
  assert(e.projected.eat > 100 && e.projected.eat < 600, `gimnasio ${e.projected.eat}`);
});

test('30 Calorías con datos importados: NEAT = activas del dispositivo − entrenamientos del dispositivo', () => {
  const imp = { ...act('ciclismo', START, 60, 'moderada'), source: 'importado', kcalDevice: 400, kcalKind: 'active', hrAvg: 130 };
  const e = dayEnergy(START, new Date(START + 'T23:59:59'), { profile: PROFILE, activities: [imp], workouts: [], deviceDaily: { activeKcal: 900 } });
  assert(e.usedDevice); eq(e.projected.neat, 500); eq(e.projected.eat, 400); eq(e.projected.active, 900);
});

test('31 Acumulado vs proyección: al mediodía el reposo es ~50 % y lo planificado solo suma a la proyección', () => {
  const planned = act('boxeo', START, 60, 'intensa', { hh: 19, planned: true });
  const e = dayEnergy(START, new Date(at(START, 12)), { profile: PROFILE, activities: [planned], workouts: [] });
  near(e.accrued.resting, bmr(PROFILE) / 2, 2);
  eq(e.accrued.eat, 0); assert(e.projected.eat > 0); assert(e.projected.total > e.accrued.total);
});

test('32 Finalización de las 8 semanas: semana 8 = descarga y el ciclo termina', () => {
  eq(programWeek(c0, addDays(START, 7 * 7)), 8);
  assert(!isCycleOver(c0, addDays(START, 55)) && isCycleOver(c0, addDays(START, 56)));
});

const bundle = (workouts) => ({ workouts, activities: [], symptoms: [], body: [], checkins: [], weekplans: [], priorities: DEFAULT_PRIORITIES });
function fullCycleWorkouts(cycle, stagnantEx = null) {
  const ws = [];
  for (let wk = 0; wk < 8; wk++) ['A', 'B', 'C'].forEach((k, i) => {
    const d = addDays(cycle.startDate, wk * 7 + i * 2);
    const w = sessionWorkout(d, cycle, k, wk + 1, 40 + wk * 2.5);
    if (stagnantEx) for (const e of w.exercises) if (e.ex === stagnantEx) e.sets.forEach((s) => { s.w = 50; s.reps = 8; });
    ws.push(w);
  });
  return ws;
}

test('33 Repetición del mismo programa: nuevo ciclo con la misma plantilla y el historial intacto', () => {
  const ws = fullCycleWorkouts(c0);
  const r = cycleReport(c0, bundle(ws), addDays(START, 56));
  const { cycle } = nextCycle(c0, 'repetir', r, addDays(START, 56));
  eq(cycle.number, 2); eq(cycle.createdFrom, c0.id);
  eq(JSON.stringify(cycle.template), JSON.stringify(c0.template));
  assert(exerciseHistory(ws, 'hip_thrust').length === 8);
});

test('34 Programa optimizado: reemplaza el ejercicio estancado', () => {
  const ws = fullCycleWorkouts(c0, 'jalon_pecho');
  const r = cycleReport(c0, bundle(ws), addDays(START, 56));
  assert(r.stagnant.length >= 1, 'no detectó estancamiento');
  const { cycle, changes } = nextCycle(c0, 'optimizar', r, addDays(START, 56));
  const ids = Object.values(cycle.template.sessions).flatMap((s) => s.slots.map((x) => x.ex));
  assert(!ids.includes('jalon_pecho'), changes.join(' | '));
});

test('35 Múltiples ciclos consecutivos: numeración, vínculo y semanas correctas', () => {
  let prev = c0; const chain = [c0];
  for (let i = 0; i < 4; i++) { const s = addDays(prev.startDate, 56); prev = { ...nextCycle(prev, i % 2 ? 'repetir' : 'optimizar', null, s, { startDate: s }).cycle }; chain.push(prev); }
  eq(chain.map((c) => c.number).join(), '1,2,3,4,5');
  eq(cycleWeek(chain[4], addDays(chain[4].startDate, 10)), 2);
});

test('36 Exportación y recuperación: la copia válida pasa la validación; una inválida no', () => {
  const dump = { app: 'entrenador-noni', dataVersion: DATA_VERSION, stores: { workouts: [{ id: 'w1' }], kv: [{ k: 'profile', v: {} }] } };
  eq(validateDump(dump).length, 0);
  assert(validateDump({ app: 'otra' }).length > 0);
  assert(validateDump({ app: 'entrenador-noni', dataVersion: DATA_VERSION, stores: { workouts: [{ sinId: 1 }] } }).length > 0);
});

test('37 Actualización sin perder historial: la migración conserva los registros', () => {
  const dump = { app: 'entrenador-noni', stores: { workouts: [{ id: 'w1', date: '2025-01-01' }] } };
  const m = migrateDump(deepClone(dump));
  eq(m.dataVersion, DATA_VERSION); eq(m.stores.workouts.length, 1);
});

test('38 Descansar es más conveniente: mal sueño + energía baja + cansancio → descanso', () => {
  const r = whatToday({ minutes: 60, checkin: { sleepH: 4.5, sleepQ: 1, energy: 1, fatigue: 5 } }, ctxFor(c0, START));
  eq(r.type, 'descanso'); assert(r.justification.length);
});

test('39 Síntomas que requieren suspender: irradiación bajo la rodilla → rojo; silla de montar → urgente', () => {
  eq(classifySymptoms({ pain: 5, radiation: 'rodilla_abajo' }).light, 'rojo');
  const u = classifySymptoms({ pain: 2, saddle: true }); assert(u.urgent);
  const sym = [{ date: new Date(at(START, 8)).toISOString(), pain: 8, radiation: 'no', light: 'rojo' }];
  eq(whatToday({ minutes: null }, ctxFor(c0, START, { symptoms: sym })).type, 'no_entrenar');
});

test('40 Rechazo manual de una recomendación: las propuestas no modifican el plan original', () => {
  const plan = buildWeekPlan(START, { n: 3, days: [0, 2, 4] }, { cycle: c0, workouts: [] });
  const before = JSON.stringify(plan);
  proposeMove(plan, addDays(START, 2), addDays(START, 3), { cycle: c0, activities: [] });
  proposeCancel(plan, addDays(START, 4), { cycle: c0, activities: [] }, START);
  eq(JSON.stringify(plan), before, 'el plan cambió sin aceptar');
});

// =====================================================================
G('Reglas adicionales');
test('Progresión: molestia registrada → bajar 10 %', () => {
  const h = exerciseHistory([workout(START, 'A', 'c1', [['prensa_45', [[100, 10, 2, { pain: true }]]]])], 'prensa_45');
  const s = suggestNext('prensa_45', { reps: [8, 12], rir: 2 }, h); eq(s.action, 'bajar'); near(s.weight, 90, 2.5);
});
test('Consejo entre series: muy liviano → subir', () => eq(nextSetAdvice({ reps: [8, 12], rir: 2 }, { done: true, w: 40, reps: 16, rir: 4 }).action, 'subir'));
test('Ejercicio sin carga (0 kg): nunca sugiere «bajar %»', () => {
  const a = nextSetAdvice({ reps: [10, 12], rir: 2 }, { done: true, w: 0, reps: 6, rir: 0 });
  assert(a.action !== 'bajar' && !/%/.test(a.text), a.text);
  const h = exerciseHistory([workout(START, 'A', 'c1', [['pallof_press', [[0, 6, 0], [0, 6, 0]]]])], 'pallof_press');
  const s = suggestNext('pallof_press', { reps: [10, 12], rir: 2 }, h); assert(!/%/.test(s.reason), s.reason);
});
test('Estancamiento: 4 sesiones sin mejora se detectan', () => {
  const ws = [0, 7, 14, 21].map((d) => workout(addDays(START, d), 'A', 'c1', [['jalon_pecho', [[50, 8, 2], [50, 8, 2]]]]));
  assert(analyzeStagnation(exerciseHistory(ws, 'jalon_pecho')).stagnant);
});
test('Récord: un e1RM mayor se detecta como PR', () => {
  const a = workout(START, 'A', 'c1', [['hip_thrust', [[80, 8, 2]]]]); const b = workout(addDays(START, 7), 'A', 'c1', [['hip_thrust', [[85, 8, 2]]]]);
  eq(detectPRs(b, [a]).length, 1);
});
test('Lumbar: rojo en 48 h mantiene precaución (amarillo) hasta un verde', () => {
  const now = new Date(at(START, 20));
  const s = [{ date: new Date(at(START, 8)).toISOString(), pain: 8, light: 'rojo' }, { date: new Date(at(START, 18)).toISOString(), pain: 2, light: 'verde' }];
  eq(currentLumbarState(s, now).light, 'verde');
  eq(currentLumbarState([s[0], { ...s[1], light: undefined, pain: 3 }], now).light, 'amarillo');
});
test('Dividir y combinar sesiones conserva ejercicios / limita series', () => {
  const a = sessionByKey(c0, 'A', 3), b = sessionByKey(c0, 'B', 3);
  const [p1, p2] = splitSession(a); eq(p1.slots.length + p2.slots.length, a.slots.length);
  const m = mergeSessions(a, b); assert(m.slots.reduce((x, s) => x + s.sets, 0) <= 26);
});
test('Recalcular a mitad de sesión con 15 min restantes reduce lo pendiente', () => {
  const ses = sessionByKey(c0, 'A', 3);
  const w = { exercises: ses.slots.map((s, i) => ({ ex: s.ex, slot: s, sets: Array.from({ length: s.sets }, () => ({ done: i < 2 })) })) };
  const r = adaptRemaining(w, 15);
  assert(r.estMin <= 18, `estimado ${r.estMin}`);
});
test('Asistente: «Ayer jugué dos horas al rugby» → registrar rugby 120 min ayer', () => {
  const p = parse('Ayer jugué dos horas al rugby', START);
  eq(p.intent, 'registrar_actividad'); eq(p.sport, 'rugby'); eq(p.minutes, 120); eq(p.date, addDays(START, -1));
});
test('Asistente: «Hice surf, pero no sé cuánto duró» → duración estimada', () => {
  const p = parse('Hice surf, pero no sé cuánto duró', START); eq(p.sport, 'surf'); eq(p.minutes, null);
  const r = respond(p, ctxFor(c0, START)); assert(/estimada/i.test(r.reply), r.reply);
});
test('Asistente: frases del pedido se interpretan', () => {
  const cases = { 'Hoy solamente tengo 30 minutos': 'tiempo_hoy', 'Mañana tengo boxeo': 'planificar_actividad', 'Esta semana solamente puedo entrenar dos días': 'dias_semana',
    'Hoy me siento muy cansado': 'cansado', 'Me duele la espalda baja': 'dolor_lumbar', 'Tengo los hombros fatigados': 'fatiga_muscular', 'Hoy quiero entrenar más tiempo': 'tiempo_hoy',
    'Esta semana puedo ir cinco días': 'dias_semana', 'Pasame la rutina de mañana al viernes': 'mover_sesion', '¿Qué me conviene entrenar hoy?': 'que_entreno',
    '¿Cuándo me conviene volver a entrenar?': 'cuando_volver', '¿Cuántas calorías quemé hoy?': 'calorias', '¿Cómo estoy progresando?': 'progreso', 'Quiero repetir el programa': 'repetir_programa' };
  const bad = Object.entries(cases).map(([t, i]) => [t, i, parse(t, START).intent]).filter(([, i, g]) => i !== g);
  assert(!bad.length, bad.map(([t, i, g]) => `«${t}»: ${g} ≠ ${i}`).join(' | '));
});
test('Importación CSV estilo Strava (segundos) y GPX', () => {
  const csv = 'Activity Date,Activity Type,Elapsed Time,Distance,Calories\n"Mar 2, 2026, 7:00:00 AM",Run,2400,6.5,480\n';
  const r = parseCSV(csv); eq(r.activities.length, 1); eq(r.activities[0].type, 'running'); eq(r.activities[0].durationMin, 40);
  const gpx = '<gpx><trk><type>running</type><trkseg><trkpt lat="0" lon="0"><time>2026-03-02T07:00:00Z</time></trkpt><trkpt lat="0.01" lon="0"><time>2026-03-02T07:30:00Z</time></trkpt></trkseg></trk></gpx>';
  const g = parseGPX(gpx); eq(g.length, 1); eq(g[0].durationMin, 30); assert(g[0].distanceKm > 1);
});
test('sRPE: 60 min × RPE 7 = 420', () => eq(sessionLoad({ durationMin: 60, rpe: 7 }), 420));
test('Dedupe: gimnasio + «funcional» superpuestos se cuentan una vez', () => {
  const l = dedupe([{ id: 'g', kind: 'gym', start: at(START), durationMin: 60, srcKind: 'manual' }, { id: 'f', type: 'funcional', start: at(START), durationMin: 55, srcKind: 'manual' }]);
  eq(l.filter((x) => x.duplicateOf).length, 1);
});
test('Recomendación de ciclo: rojo lumbar → descarga; buen progreso → repetir', () => {
  eq(recommendOption({ compliance: 90, improving: 8, total: 10, stagnant: 0, lumbar: { red: 1, firstHalf: 1, secondHalf: 1 } }).option, 'descarga');
  eq(recommendOption({ compliance: 90, improving: 8, total: 10, stagnant: 0, lumbar: null }).option, 'repetir');
});
test('Descarga reactiva solo en la semana elegida', () => {
  const c = { ...c0, forceDeloadWeek: addDays(START, 14) };
  eq(programWeek(c, addDays(START, 15)), 8); eq(programWeek(c, addDays(START, 22)), 4);
});

// ---------- salida ----------
const out = document.getElementById('out');
const groups = [...new Set(results.map((r) => r.group))];
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
out.innerHTML = groups.map((g) => `<h2>${esc(g)}</h2><ul>${results.filter((r) => r.group === g).map((r) => `<li class="${r.ok ? 'ok' : 'fail'}">${r.ok ? '✔' : '✘'} ${esc(r.name)}${r.err ? `<pre>${esc(r.err)}</pre>` : ''}</li>`).join('')}</ul>`).join('');
const pass = results.filter((r) => r.ok).length;
document.getElementById('sum').textContent = `${pass} de ${results.length} pruebas superadas${pass === results.length ? ' ✔' : ` · ${results.length - pass} fallidas`}`;
document.getElementById('sum').className = pass === results.length ? 'ok' : 'fail';
window.__results = results;
