// Creación, guardado automático y cierre de entrenamientos.

import { S, upsert, activeCycle, logChange } from './store.js';
import * as db from './db.js';
import { uid, ymd, roundLoad, round } from './util.js';
import { getExercise } from './data/exercises.js';
import { exerciseHistory, suggestNext, detectPRs } from './engine/progression.js';
import { programWeek } from './engine/planner.js';
import { phaseFor } from './data/program.js';
import { currentLumbarState } from './engine/symptoms.js';
import { activityKcal } from './engine/energy.js';

export function suggestionsFor(slots, week) {
  const deload = !!phaseFor(week || 3).deload;
  const lumbar = currentLumbarState(S.symptoms).light;
  const out = {};
  for (const s of slots) {
    const h = exerciseHistory(S.workouts.filter((w) => w.status === 'completado'), s.ex);
    out[s.ex] = suggestNext(s.ex, s, h, { deload, lumbarLight: lumbar });
  }
  return out;
}

export function warmupSets(slot, weight, ex) {
  if (!slot.warm || !weight) return Array.from({ length: slot.warm || 0 }, () => ({ w: null, reps: null, warm: true, done: false }));
  const pct = slot.warm >= 3 ? [0.5, 0.75, 0.9] : slot.warm === 2 ? [0.5, 0.75] : [0.6];
  const reps = slot.warm >= 3 ? [8, 4, 2] : slot.warm === 2 ? [8, 4] : [6];
  return pct.slice(0, slot.warm).map((p, i) => ({ w: roundLoad(weight * p, ex.step || 2.5), reps: reps[i], warm: true, done: false }));
}

export async function createWorkout(session, meta = {}) {
  const cycle = activeCycle();
  const week = meta.week || (cycle ? programWeek(cycle, ymd()) : 3);
  const sug = suggestionsFor(session.slots, week);
  const now = new Date().toISOString();
  const w = {
    id: uid('w'), date: now, start: now, status: 'en_curso', cycleId: cycle?.id || null, cycleWeek: week,
    sessionKey: meta.sessionKey || session.key, sessionName: session.name, minutes: meta.minutes ?? null, plannedEstMin: meta.estMin ?? null,
    exercises: session.slots.map((s) => {
      const ex = getExercise(s.ex) || {};
      const sg = sug[s.ex];
      const sets = [...warmupSets(s, sg?.weight, ex)];
      for (let i = 0; i < s.sets; i++) sets.push({ w: sg?.weight || null, reps: null, target: sg?.reps || s.reps[1], rir: null, done: false, warm: false });
      return { ex: s.ex, slot: { sets: s.sets, reps: s.reps, rir: s.rir, rest: s.rest, warm: s.warm, role: s.role, prio: s.prio }, sets, suggestion: sg, swappedFrom: s.swappedFrom || null, supersetWith: s.supersetWith ?? null, notes: '' };
    }),
    notes: '', pausedMs: 0, log: [{ t: now, ev: 'inicio' }],
  };
  await upsert('workouts', w);
  await db.kvSet('activeWorkoutId', w.id);
  return w;
}

export function activeWorkout() {
  return S.workouts.filter((w) => w.status === 'en_curso').sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
}

let saveT = null; let pending = null;
export function autosave(w) {
  pending = w;
  clearTimeout(saveT);
  saveT = setTimeout(flush, 250);
  try { localStorage.setItem('wo-mirror', JSON.stringify(w)); } catch { /* noop */ }
}
export async function flush() { if (pending) { const w = pending; pending = null; await upsert('workouts', w); } }
// Guardado inmediato si la app pasa a segundo plano o se cierra.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
window.addEventListener('pagehide', () => flush());

/** Recupera desde el espejo local si IndexedDB quedó desactualizado (cierre brusco). */
export async function recoverMirror() {
  try {
    const m = JSON.parse(localStorage.getItem('wo-mirror') || 'null');
    if (!m) return null;
    const cur = S.workouts.find((w) => w.id === m.id);
    const count = (w) => w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
    if (m.status === 'en_curso' && (!cur || (cur.status === 'en_curso' && count(m) > count(cur)))) { await upsert('workouts', m); return m; }
  } catch { /* noop */ }
  return null;
}

export function workoutStats(w) {
  let sets = 0, total = 0, vol = 0, reps = 0;
  for (const e of w.exercises) for (const s of e.sets) { if (s.warm) continue; total++; if (s.done) { sets++; vol += (s.w || 0) * (s.reps || 0); reps += s.reps || 0; } }
  const end = w.end ? new Date(w.end) : new Date();
  const min = Math.max(0, (end - new Date(w.start || w.date) - (w.pausedMs || 0)) / 60000);
  return { sets, total, volume: round(vol, 0), reps, minutes: round(min, 0) };
}

export function kcalFor(w) {
  const st = workoutStats(w);
  return activityKcal({ kind: 'gym', durationMin: st.minutes, intensity: 'moderada' }, S.profile);
}

export async function finishWorkout(w, { sessionRpe = null, abandon = false } = {}) {
  await flush();
  const prev = S.workouts.filter((x) => x.status === 'completado' && x.id !== w.id);
  w.end = new Date().toISOString();
  w.status = abandon ? 'abandonado' : 'completado';
  const st = workoutStats(w);
  w.durationMin = st.minutes; w.sessionRpe = sessionRpe;
  w.prs = abandon ? [] : detectPRs(w, prev).map((p) => ({ ex: p.ex, name: p.name, kind: p.kind, value: p.value }));
  w.kcal = kcalFor(w).kcal;
  await upsert('workouts', w);
  await db.kvSet('activeWorkoutId', null);
  localStorage.removeItem('wo-mirror');
  if (w.exercises.some((e) => e.swappedFrom)) await logChange(`Reemplazos en sesión ${w.sessionKey}`, 'Durante el entrenamiento', w.exercises.filter((e) => e.swappedFrom).map((e) => `${e.swappedFrom} → ${e.ex}`));
  return { stats: st, prs: w.prs };
}

export function nextTimeSuggestions(w) {
  const done = S.workouts.filter((x) => x.status === 'completado');
  return w.exercises.filter((e) => e.sets.some((s) => s.done && !s.warm)).map((e) => {
    const h = exerciseHistory(done, e.ex);
    return { ex: e.ex, name: getExercise(e.ex)?.name || e.ex, ...suggestNext(e.ex, e.slot, h, {}) };
  });
}
