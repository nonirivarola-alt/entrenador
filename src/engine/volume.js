// Volumen semanal por grupo muscular (series fraccionadas: directa 1, indirecta 0,5).

import { getExercise } from '../data/exercises.js';
import { MUSCLES, targetFor } from '../data/muscles.js';
import { round } from '../util.js';

export function exerciseMuscles(exId, custom) {
  return getExercise(exId, custom)?.muscles || {};
}

export function addSets(acc, exId, sets, custom) {
  for (const [m, f] of Object.entries(exerciseMuscles(exId, custom))) {
    acc[m] ??= { direct: 0, indirect: 0, total: 0 };
    if (f >= 1) acc[m].direct += sets; else acc[m].indirect += sets;
    acc[m].total += sets * f;
  }
  return acc;
}

/** Volumen planificado de una lista de slots */
export function slotsVolume(slots, custom) {
  const acc = {};
  for (const s of slots) addSets(acc, s.ex, s.sets, custom);
  return acc;
}

export function sessionsVolume(sessions, custom) {
  const acc = {};
  for (const ses of sessions) for (const s of ses.slots) addSets(acc, s.ex, s.sets, custom);
  return acc;
}

/** Volumen completado en entrenamientos (solo series efectivas hechas). */
export function completedVolume(workouts, custom) {
  const acc = {};
  for (const w of workouts) for (const e of w.exercises || []) {
    const n = (e.sets || []).filter((s) => s.done && !s.warm).length;
    if (n) addSets(acc, e.ex, n, custom);
  }
  return acc;
}

/** Frecuencia: en cuántas sesiones distintas se estimula directamente cada músculo. */
export function frequency(sessions, custom) {
  const f = {};
  for (const ses of sessions) {
    const hit = new Set();
    for (const s of ses.slots) for (const [m, k] of Object.entries(exerciseMuscles(s.ex, custom))) if (k >= 1) hit.add(m);
    for (const m of hit) f[m] = (f[m] || 0) + 1;
  }
  return f;
}

export function evaluateVolume(vol, priorities) {
  return Object.keys(MUSCLES).map((m) => {
    const v = vol[m] || { direct: 0, indirect: 0, total: 0 };
    const lvl = priorities[m] ?? 2;
    const [lo, hi] = targetFor(m, lvl);
    const status = v.total < lo ? 'bajo' : v.total > hi ? 'alto' : 'ok';
    return { muscle: m, name: MUSCLES[m].name, priority: lvl, ...v, total: round(v.total, 1), target: [lo, hi], status };
  });
}
