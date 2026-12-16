// Construcción de sesiones: fase de la semana, sesiones según días disponibles,
// estimación de duración y adaptación al tiempo disponible.

import { applyPhase, phaseFor, CONDENSED, MOBILITY_SESSION, WARMUP, COOLDOWN } from '../data/program.js';
import { getExercise, primaryMuscle } from '../data/exercises.js';
import { MUSCLES, DEFAULT_PRIORITIES } from '../data/muscles.js';
import { deepClone, round } from '../util.js';

// Ejercicios unilaterales (el tiempo de trabajo se duplica).
export const UNILATERAL = new Set(['sentadilla_bulgara', 'zancada_smith', 'jalon_unilateral_polea', 'pallof_press', 'plancha_lateral',
  'suitcase_carry', 'lenador_polea', 'remo_unilateral_apoyo', 'abduccion_polea', 'bird_dog', 'flexor_cadera', 'rotacion_toracica']);

/** Sesión con la fase de la semana aplicada. */
export function phasedSession(session, week) {
  const ses = deepClone(session);
  ses.slots = ses.slots.map((s) => applyPhase(s, week, getExercise(s.ex)?.kind === 'core'));
  ses.week = week; ses.phase = phaseFor(week).phase;
  reindexSupersets(ses.slots); // superseries fijas de la plantilla (marca _pair)
  return ses;
}

/**
 * Sesiones de la semana según los días de gimnasio disponibles.
 * Entrenar más días NO agrega volumen: se redistribuye (sesión D) o se suma movilidad (M).
 */
export function weekSessions(template, nDays, week) {
  const base = (template.order || Object.keys(template.sessions)).map((k) => template.sessions[k]);
  let list;
  if (nDays <= 0) list = [];
  else if (nDays === 1) list = deepClone(CONDENSED[1]);
  else if (nDays === 2) list = deepClone(CONDENSED[2]);
  else if (nDays === 3) list = deepClone(base);
  else {
    const { sessions, d } = redistribute(deepClone(base));
    list = [...sessions, d];
    for (let i = 4; i < Math.min(nDays, 6) + 0; i++) list.push({ ...deepClone(MOBILITY_SESSION), key: i === 4 ? 'M' : 'M2' });
  }
  return list.map((s) => phasedSession(s, week));
}

/** Mueve 1 serie de cada aislamiento prioritario (con 3+ series) a una sesión D agrupada por músculo. */
export function redistribute(sessions) {
  const moved = {};
  for (const ses of sessions) {
    for (const s of ses.slots) {
      if (s.prio && s.role !== 'principal' && s.role !== 'core' && s.sets >= 3) {
        s.sets -= 1;
        const m = primaryMuscle(getExercise(s.ex));
        (moved[m] ||= []).push(s);
      }
    }
  }
  const d = { key: 'D', name: 'D · Puntos débiles (volumen redistribuido)', focus: Object.keys(moved), slots: [] };
  for (const [m, slots] of Object.entries(moved)) {
    const first = slots[0];
    d.slots.push({ ...first, sets: slots.length + (slots.length === 1 ? 1 : 0), warm: 0, prio: false, note: `Series trasladadas desde ${slots.length} sesión(es) para ${MUSCLES[m]?.name || m}.` });
  }
  // Mantener una pieza de core en D
  d.slots.push({ ex: 'plancha_lateral', sets: 2, reps: [20, 40], rir: 2, rest: 45, warm: 0, prio: false, role: 'core' });
  return { sessions, d };
}

// ---------------- Duración ----------------
export function workSeconds(slot) {
  const ex = getExercise(slot.ex) || {};
  const avg = (slot.reps[0] + slot.reps[1]) / 2;
  let w;
  if (ex.log === 'tiempo') w = avg;
  else if (ex.log === 'peso_distancia') w = avg * 1.2 + 10;
  else w = avg * 3.5 + 5;
  if (UNILATERAL.has(slot.ex)) w *= 2;
  return w;
}

export function slotSeconds(slot) {
  const w = workSeconds(slot);
  const warm = (slot.warm || 0) * (35 + 60);
  const rest = slot.superset ? 0 : slot.rest;
  return warm + slot.sets * w + Math.max(0, slot.sets - 1) * rest + 60; // +60 s de transición/ajuste
}

function pairSeconds(a, b) {
  const sets = Math.max(a.sets, b.sets);
  return (a.warm || 0) * 95 + (b.warm || 0) * 95 + sets * (workSeconds(a) + workSeconds(b)) + Math.max(0, sets - 1) * Math.max(a.rest, b.rest) * 0.8 + 90;
}

export function warmupMinutes(compact) { return compact ? 5 : WARMUP.general.min + WARMUP.mobility.min + WARMUP.activation.min; }

export function estimateMinutes(slots, opts = {}) {
  let sec = 0;
  const seen = new Set();
  slots.forEach((s, i) => {
    if (seen.has(i)) return;
    if (s.supersetWith != null) {
      const j = s.supersetWith; seen.add(j);
      sec += pairSeconds(s, slots[j]);
    } else sec += slotSeconds(s);
    seen.add(i);
  });
  const warm = opts.noWarmup ? 0 : warmupMinutes(opts.compactWarmup);
  const cool = opts.noCooldown ? 0 : COOLDOWN.min;
  return round(sec / 60 + warm + cool, 0);
}

// ---------------- Adaptación al tiempo ----------------
function slotValue(slot, priorities) {
  const ex = getExercise(slot.ex) || {};
  const pm = primaryMuscle(ex);
  let v = (priorities[pm] ?? 2) * 2;
  if (slot.role === 'principal') v += 2;
  if (slot.prio) v += 1;
  if (ex.kind === 'core') v += pm === 'lumbar' ? 2 : 1; // la salud lumbar se protege
  return v;
}

function region(slot) { const m = primaryMuscle(getExercise(slot.ex) || {}); return MUSCLES[m]?.region || 'core'; }

/**
 * Adapta una sesión a los minutos disponibles.
 * minutes: número o null/Infinity (sin límite). ctx: {priorities, allowExtra}
 * Devuelve {slots, changes[], estMin, compactWarmup, noCooldown, extraMobility}
 */
export function adaptToTime(session, minutes, ctx = {}) {
  const priorities = ctx.priorities || DEFAULT_PRIORITIES;
  let slots = reindexSupersets(deepClone(session.slots).map((s, i) => ({ ...s, _i: i, supersetWith: null })));
  const changes = [];
  const unlimited = minutes == null || minutes === Infinity || minutes <= 0;
  let compactWarmup = !unlimited && minutes <= 30;
  let noCooldown = !unlimited && minutes < 45;
  const est = () => estimateMinutes(reindexSupersets(slots), { compactWarmup, noCooldown });
  const full = estimateMinutes(slots, {});

  if (unlimited || est() <= minutes) {
    const out = { slots, changes, estMin: est(), fullMin: full, compactWarmup, noCooldown, extraMobility: 0 };
    if (!unlimited && minutes - out.estMin >= 15) {
      out.extraMobility = Math.min(20, minutes - out.estMin - 5);
      changes.push(`Te sobran ~${minutes - out.estMin} min: se agrega un bloque de movilidad/estabilidad de ${out.extraMobility} min en lugar de más volumen.`);
      if (ctx.allowExtra) {
        const cands = slots.filter((s) => s.prio && s.role !== 'principal').slice(0, 2);
        for (const c of cands) { c.sets += 1; changes.push(`+1 serie en ${getExercise(c.ex)?.name} (recuperación buena y volumen semanal por debajo del máximo).`); }
        out.estMin = est();
      }
    }
    if (compactWarmup) changes.push('Calentamiento compacto (5 min): general breve + activación. No se elimina.');
    return out;
  }
  if (compactWarmup) changes.push('Calentamiento compacto (5 min): general breve + activación. No se elimina.');
  if (noCooldown) changes.push('Vuelta a la calma reducida a 1 min de respiración (abrigate al terminar).');

  const byValue = () => [...slots].sort((a, b) => slotValue(a, priorities) - slotValue(b, priorities));
  const name = (s) => getExercise(s.ex)?.name || s.ex;
  const fits = () => est() <= minutes;

  // 1. Quitar mantenimiento
  for (const s of byValue()) {
    if (fits()) break;
    const pm = primaryMuscle(getExercise(s.ex) || {});
    if ((priorities[pm] ?? 2) <= 1 && getExercise(s.ex)?.kind !== 'core') { slots = slots.filter((x) => x !== s); changes.push(`Se quita ${name(s)} (grupo en mantenimiento).`); }
  }
  // 2. Superseries compatibles (no compuestos principales; regiones o grupos distintos)
  if (!fits()) {
    const free = slots.filter((s) => s.role !== 'principal' && s.supersetWith == null);
    for (let i = 0; i < free.length; i++) {
      const a = free[i]; if (a.supersetWith != null) continue;
      const b = free.slice(i + 1).find((x) => x.supersetWith == null && (region(x) !== region(a) || primaryMuscle(getExercise(x.ex)) !== primaryMuscle(getExercise(a.ex))) && !(region(x) === 'pierna' && region(a) === 'pierna'));
      if (!b) continue;
      a._pair = b._pair = 'p' + i;
      reindexSupersets(slots);
      changes.push(`Superserie: ${name(a)} + ${name(b)} (no compiten entre sí; el descanso se comparte).`);
      if (fits()) break;
    }
  }
  // 3. Prioridad normal a 2 series
  for (const s of byValue()) { if (fits()) break; const pm = primaryMuscle(getExercise(s.ex) || {}); if ((priorities[pm] ?? 2) === 2 && s.sets > 2 && s.role !== 'principal') { s.sets = 2; changes.push(`${name(s)}: 2 series.`); } }
  // 4. Core a un solo ejercicio (se conserva el de mayor valor lumbar)
  if (!fits()) {
    const cores = slots.filter((s) => getExercise(s.ex)?.kind === 'core' || s.role === 'core');
    if (cores.length > 1) {
      const keep = cores.sort((a, b) => slotValue(b, priorities) - slotValue(a, priorities))[0];
      for (const c of cores) if (c !== keep) { slots = slots.filter((x) => x !== c); changes.push(`Se quita ${name(c)} (se conserva ${name(keep)} como trabajo de zona media/lumbar).`); }
      keep.sets = Math.min(keep.sets, 2);
    }
  }
  // 5. Aislamientos prioritarios a 2 series
  for (const s of byValue()) { if (fits()) break; if (s.role !== 'principal' && s.role !== 'core' && s.sets > 2) { s.sets = 2; changes.push(`${name(s)}: 2 series.`); } }
  // 6. Quitar prioridad normal
  for (const s of byValue()) { if (fits()) break; const pm = primaryMuscle(getExercise(s.ex) || {}); if ((priorities[pm] ?? 2) <= 2 && s.role !== 'principal' && getExercise(s.ex)?.kind !== 'core') { slots = slots.filter((x) => x !== s); changes.push(`Se quita ${name(s)} (prioridad normal; se protegen tus puntos débiles).`); } }
  // 7. Principales a 2 series
  for (const s of byValue()) { if (fits()) break; if (s.role === 'principal' && s.sets > 2) { s.sets = 2; s.warm = Math.min(s.warm, 1); changes.push(`${name(s)}: 2 series efectivas.`); } }
  // 8. Quitar lo de menor valor, conservando al menos 2 ejercicios + 1 de core
  for (const s of byValue()) {
    if (fits()) break;
    const isCore = getExercise(s.ex)?.kind === 'core' || s.role === 'core';
    const nonCore = slots.filter((x) => !(getExercise(x.ex)?.kind === 'core' || x.role === 'core'));
    if (isCore && slots.filter((x) => getExercise(x.ex)?.kind === 'core' || x.role === 'core').length <= 1) continue;
    if (!isCore && nonCore.length <= 2) continue;
    slots = slots.filter((x) => x !== s); changes.push(`Se quita ${name(s)} por tiempo.`);
  }
  // Reindexar superseries tras eliminar y deshacer las que quedaron sin pareja
  reindexSupersets(slots);
  for (const s of slots) if (s._pair != null && s.supersetWith == null) delete s._pair;
  // Limpiar mensajes intermedios que ya no describen el resultado final (superseries o ajustes de ejercicios luego quitados)
  const kept = new Set(slots.map(name));
  const removed = session.slots.map(name).filter((n) => !kept.has(n));
  const finalChanges = changes.filter((c) => {
    if (c.startsWith('Se quita')) return true;
    return !removed.some((n) => c.includes(n));
  });
  changes.length = 0; changes.push(...finalChanges);
  const out = { slots, changes, estMin: est(), fullMin: full, compactWarmup, noCooldown, extraMobility: 0 };
  if (out.estMin > minutes) changes.push(`Aun reducida, la sesión estimada (${out.estMin} min) supera tu tiempo: hacé lo que llegues en orden; está priorizada.`);
  return out;
}

/** Recalcula supersetWith (índices) a partir de la marca _pair, tras eliminar slots. */
export function reindexSupersets(slots) {
  slots.forEach((s) => { s.supersetWith = null; });
  slots.forEach((s, i) => {
    if (s._pair == null) return;
    const j = slots.findIndex((x, k) => k !== i && x._pair === s._pair);
    if (j >= 0) { s.supersetWith = j; s.superset = i > j; }
    else { s._pair = null; s.superset = false; }
  });
  return slots;
}

/**
 * Recalcula lo que queda de un entrenamiento en curso a los minutos restantes,
 * sin tocar las series ya registradas.
 */
export function adaptRemaining(workout, minutesLeft, ctx = {}) {
  const pending = [];
  workout.exercises.forEach((e, idx) => {
    const done = (e.sets || []).filter((s) => s.done && !s.warm).length;
    const remaining = (e.slot?.sets ?? e.sets.length) - done;
    if (remaining > 0 && !e.skipped) pending.push({ ...e.slot, ex: e.ex, sets: remaining, warm: done ? 0 : (e.slot?.warm || 0), _idx: idx });
  });
  const res = adaptToTime({ slots: pending }, minutesLeft, { ...ctx });
  // ya calentó: no contar calentamiento
  res.estMin = estimateMinutes(res.slots, { noWarmup: true, noCooldown: minutesLeft < 45 });
  return res;
}

/** Ordena slots de forma que superseries queden juntas. */
export function orderedForDisplay(slots) {
  const out = []; const used = new Set();
  slots.forEach((s, i) => {
    if (used.has(i)) return;
    out.push(s); used.add(i);
    if (s.supersetWith != null && !used.has(s.supersetWith)) { out.push(slots[s.supersetWith]); used.add(s.supersetWith); }
  });
  return out;
}
