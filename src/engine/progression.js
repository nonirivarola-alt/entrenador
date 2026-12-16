// Motor de progresión: doble progresión autorregulada por RIR.
// Reglas documentadas en docs/REGLAS.md §Progresión.

import { roundLoad, round, mean } from '../util.js';
import { getExercise } from '../data/exercises.js';

/** 1RM estimado (Epley) usando repeticiones + RIR (repeticiones posibles). Fiable hasta ~15. */
export function e1rm(weight, reps, rir = 0) {
  if (!weight || !reps) return 0;
  const r = Math.min(reps + (rir ?? 0), 20);
  return weight * (1 + r / 30);
}

/** Carga para lograr `reps` dejando `rir` en reserva, a partir de un 1RM estimado. */
export function loadFor(e1, reps, rir, step = 2.5) {
  if (!e1) return 0;
  return roundLoad(e1 / (1 + Math.min(reps + rir, 20) / 30), step || 1);
}

/** Series efectivas completadas de un ejercicio en un entrenamiento. */
export function workSets(exEntry) {
  return (exEntry.sets || []).filter((s) => s.done && !s.warm);
}

/** Historial de un ejercicio: [{date, workoutId, sets:[...], best e1rm, weight, painFlag}] ordenado por fecha asc. */
export function exerciseHistory(workouts, exId) {
  const out = [];
  for (const w of workouts) {
    if (w.status !== 'completado' && w.status !== 'en_curso') continue;
    for (const e of w.exercises || []) {
      if (e.ex !== exId) continue;
      const sets = workSets(e);
      if (!sets.length) continue;
      const best = Math.max(...sets.map((s) => e1rm(s.w, s.reps, s.rir)));
      const topW = Math.max(...sets.map((s) => s.w || 0));
      out.push({
        date: w.date, workoutId: w.id, sets, e1rm: round(best, 1), weight: topW,
        reps: sets.map((s) => s.reps), rir: sets.map((s) => s.rir),
        totalReps: sets.reduce((a, s) => a + (s.reps || 0), 0),
        volumeLoad: sets.reduce((a, s) => a + (s.w || 0) * (s.reps || 0), 0),
        pain: !!(e.pain || sets.some((s) => s.pain)), tech: sets.some((s) => s.tech === 'dudosa') ? 'dudosa' : 'ok',
        target: e.slot ? { reps: e.slot.reps, rir: e.slot.rir } : null,
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Récords personales de un ejercicio. */
export function personalRecords(history) {
  const pr = { e1rm: null, weight: null, reps: null, volume: null };
  for (const h of history) {
    for (const s of h.sets) {
      const e = e1rm(s.w, s.reps, s.rir);
      if (!pr.e1rm || e > pr.e1rm.value) pr.e1rm = { value: round(e, 1), date: h.date, set: s };
      if (s.w && (!pr.weight || s.w > pr.weight.value)) pr.weight = { value: s.w, reps: s.reps, date: h.date };
      if (!pr.reps || s.reps > pr.reps.value) pr.reps = { value: s.reps, w: s.w, date: h.date };
    }
    if (!pr.volume || h.volumeLoad > pr.volume.value) pr.volume = { value: h.volumeLoad, date: h.date };
  }
  return pr;
}

/** Detecta récords nuevos de un entrenamiento comparando con el historial previo. */
export function detectPRs(workout, previousWorkouts) {
  const prs = [];
  for (const e of workout.exercises || []) {
    const sets = workSets(e);
    if (!sets.length) continue;
    const prev = personalRecords(exerciseHistory(previousWorkouts, e.ex));
    const ex = getExercise(e.ex);
    for (const s of sets) {
      const v = e1rm(s.w, s.reps, s.rir);
      if (s.w && prev.e1rm && v > prev.e1rm.value * 1.005) { prs.push({ ex: e.ex, name: ex?.name || e.ex, kind: '1RM estimado', value: round(v, 1), set: s }); break; }
      if (!s.w && prev.reps && s.reps > prev.reps.value) { prs.push({ ex: e.ex, name: ex?.name || e.ex, kind: 'Repeticiones', value: s.reps, set: s }); break; }
    }
  }
  return prs;
}

/**
 * Sugerencia para la próxima sesión de un ejercicio (doble progresión).
 * slot: {reps:[lo,hi], rir, sets}; ctx: {deload, lumbarLight, exerciseStep}
 * Devuelve {weight, reps, action, reason, confidence}
 */
export function suggestNext(exId, slot, history, ctx = {}) {
  const ex = getExercise(exId) || {};
  const step = ctx.exerciseStep || ex.step || 2.5;
  const [lo, hi] = slot.reps;
  const target = slot.rir ?? 2;
  const last = history[history.length - 1];
  const res = { weight: null, reps: lo, action: 'primera_vez', reason: '', confidence: 'baja' };

  if (!last) {
    res.reason = `Primera vez: con 1-2 series de prueba elegí un peso que te permita ${hi} repeticiones con ${target + 1}-${target + 2} de reserva. Registralo y desde ahí la app calcula.`;
    return applyCtx(res, ex, ctx, step);
  }
  const bodyweight = !last.weight;
  const sets = last.sets;
  const reps = sets.map((s) => s.reps || 0);
  const rirs = sets.map((s) => s.rir ?? target);
  const avgRir = mean(rirs);
  const allTop = reps.every((r) => r >= hi) && avgRir >= target - 0.5;
  const tooHard = reps[0] < lo || avgRir < target - 1.5;
  res.confidence = history.length >= 3 ? 'alta' : 'media';

  if (last.pain) {
    res.weight = bodyweight ? 0 : roundLoad(last.weight * 0.9, step);
    res.reps = lo; res.action = 'bajar';
    res.reason = 'La última vez registraste molestias en este ejercicio: -10 % de carga, rango cómodo y control. Si se repite, usá una alternativa o modificá el rango.';
  } else if (last.tech === 'dudosa') {
    res.weight = last.weight; res.reps = Math.min(hi, Math.max(lo, Math.round(mean(reps)))); res.action = 'mantener';
    res.reason = 'Técnica marcada como dudosa: mantené la carga y priorizá la ejecución antes de progresar.';
  } else if (allTop) {
    if (bodyweight) { res.reps = hi + 1; res.action = 'progresar_variante'; res.reason = `Completaste ${hi}+ en todas las series: sumá repeticiones/tiempo o pasá a una variante más difícil.`; }
    else {
      const inc = Math.max(step, roundLoad(last.weight * 0.025, step));
      res.weight = roundLoad(last.weight + inc, step); res.reps = lo; res.action = 'subir';
      res.reason = `Llegaste al techo del rango (${hi}) en todas las series con RIR ≥ ${target}: subí a ${res.weight} kg y volvé a ${lo}-${lo + 2} reps.`;
    }
  } else if (tooHard) {
    res.weight = bodyweight ? 0 : roundLoad(last.weight * 0.93, step); res.reps = lo; res.action = 'bajar';
    res.reason = bodyweight
      ? `Sin carga externa: no hay peso para bajar. Usá una variante más fácil, más tiempo de descanso o menos rango/tiempo bajo tensión hasta volver a ${lo}+ reps.`
      : reps[0] < lo
      ? `La primera serie quedó por debajo de ${lo} reps: bajá ~7 % para trabajar dentro del rango.`
      : `Quedaste más cerca del fallo que lo planificado (RIR medio ${round(avgRir, 1)} vs ${target}): bajá ~7 %.`;
  } else {
    res.weight = last.weight;
    const minR = Math.min(...reps);
    res.reps = Math.min(hi, minR + 1); res.action = 'reps';
    res.reason = `Mantené ${bodyweight ? 'la variante' : last.weight + ' kg'} y buscá +1 repetición en las series que no llegaron a ${hi}.`;
  }
  return applyCtx(res, ex, ctx, step);
}

function applyCtx(res, ex, ctx, step) {
  if (ctx.deload && res.weight) { res.weight = roundLoad(res.weight * 0.9, step); res.reason += ' Semana de descarga: -10 % y RIR 3-4.'; }
  if (ctx.lumbarLight === 'amarillo' && ex.lumbar && ex.lumbar !== 'tolerable') {
    if (res.weight) res.weight = roundLoad(res.weight * 0.8, step);
    res.reason += ' Estado lumbar amarillo: -20 % y rango reducido en este ejercicio.';
  }
  return res;
}

/** Recomendación tras una serie (durante el entrenamiento). */
export function nextSetAdvice(slot, set) {
  if (!set || !set.done || set.warm) return null;
  const [lo, hi] = slot.reps; const t = slot.rir ?? 2;
  const r = set.reps || 0, rir = set.rir ?? t;
  if (!set.w && !set.pain) {
    // Sin carga externa (peso corporal, tiempo, banda): se ajusta con reps/variante, no con kg.
    if (r > hi + 2 && rir >= t) return { action: 'mantener', text: `Superaste el rango (${r}): en la próxima serie usá una variante más difícil o más tiempo bajo tensión.` };
    if (r < lo) return { action: 'mantener', text: `Quedaste por debajo de ${lo}: descansá un poco más o usá una variante más fácil.` };
    return { action: 'mantener', text: 'En objetivo: seguí igual.' };
  }
  if (set.pain) return { action: 'bajar', text: 'Registraste molestia: bajá la carga ~20 % o cortá el ejercicio y usá una alternativa. Revisá el semáforo lumbar.' };
  if (r > hi + 2 && rir >= t) return { action: 'subir', text: `Muy liviano (${r} reps): subí ~5-10 % en la próxima serie.` };
  if (r >= hi && rir > t + 1) return { action: 'subir', text: `Te sobraron repeticiones (RIR ${rir}): subí ~5 % en la próxima serie.` };
  if (r < lo || rir < t - 1) return { action: 'bajar', text: r < lo ? `Quedaste por debajo de ${lo}: bajá ~5-10 % para mantener el rango.` : `Más cerca del fallo que lo previsto (RIR ${rir}): mantené o bajá ~5 %.` };
  return { action: 'mantener', text: 'En objetivo: mantené la carga.' };
}

/**
 * Análisis de estancamiento: sin mejora de e1RM ni repeticiones en las últimas 3+ sesiones.
 * ctx (opcional): {sleepAvg, sportLoadHigh, adherence, lumbarYellow}
 */
export function analyzeStagnation(history, ctx = {}) {
  if (history.length < 4) return { stagnant: false };
  const last4 = history.slice(-4);
  const ref = last4[0];
  const improved = last4.slice(1).some((h) => h.e1rm > ref.e1rm * 1.01 || (h.weight === ref.weight && h.totalReps > ref.totalReps));
  if (improved) return { stagnant: false };
  const causes = [];
  if (ctx.sleepAvg != null && ctx.sleepAvg < 7) causes.push(`Sueño promedio bajo (${round(ctx.sleepAvg, 1)} h).`);
  if (ctx.sportLoadHigh) causes.push('Carga deportiva reciente alta.');
  if (ctx.adherence != null && ctx.adherence < 0.7) causes.push('Frecuencia irregular del ejercicio.');
  if (ctx.lumbarYellow) causes.push('Síntomas lumbares recientes.');
  if (history.slice(-3).some((h) => h.tech === 'dudosa')) causes.push('Técnica marcada como dudosa.');
  const repDrop = last4.some((h) => h.reps.length > 1 && h.reps[h.reps.length - 1] < h.reps[0] * 0.6);
  const suggestions = [];
  if (causes.length) suggestions.push('Primero resolvé las causas probables (no agregues volumen todavía).');
  if (repDrop) suggestions.push('Las repeticiones caen mucho entre series: aumentá el descanso 30-60 s.');
  suggestions.push('Si persiste 2 sesiones más: cambiá el rango de repeticiones o usá una alternativa equivalente.');
  return { stagnant: true, sessions: 4, causes, suggestions, increaseRest: repDrop };
}

/** Tendencia simple (pendiente por semana) de e1RM. */
export function trend(history) {
  if (history.length < 2) return 0;
  const t0 = new Date(history[0].date).getTime();
  const xs = history.map((h) => (new Date(h.date).getTime() - t0) / (7 * 86400000));
  const ys = history.map((h) => h.e1rm || h.totalReps);
  const mx = mean(xs), my = mean(ys);
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  return den ? num / den : 0;
}
