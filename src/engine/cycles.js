// Ciclos ilimitados: informe de ciclo, 4 opciones de continuidad y creación del siguiente ciclo.
// Nunca se borran registros; las cargas se continúan desde el historial.

import { addDays, ymd, deepClone, round, mean, uid } from '../util.js';
import { exerciseHistory, analyzeStagnation, trend, personalRecords } from './progression.js';
import { exerciseTolerance } from './symptoms.js';
import { completedVolume, evaluateVolume } from './volume.js';
import { getExercise, EX_BY_ID } from '../data/exercises.js';
import { activityInfo } from '../data/activities.js';
import { defaultTemplate } from '../data/program.js';
import { cycleLength } from './planner.js';

export function newCycle({ number = 1, startDate, template, name, createdFrom = null, decision = null, priorities }) {
  return {
    id: uid('c'), number, name: name || `Ciclo ${number}`, startDate, weeks: 8, extraWeeks: 0, pausedDays: 0,
    status: 'activo', template: template || defaultTemplate(), createdFrom, decision, priorities: priorities || null,
    created: new Date().toISOString(), modifications: [],
  };
}

export function cycleRange(cycle, today) {
  const end = cycle.endDate || addDays(cycle.startDate, cycleLength(cycle) * 7 + (cycle.pausedDays || 0) - 1);
  return { start: cycle.startDate, end: end < today ? end : today };
}

/** Informe de ciclo con los datos disponibles; señala lo que falta. */
export function cycleReport(cycle, data, today) {
  const { start, end } = cycleRange(cycle, today);
  const inR = (d) => { const x = ymd(new Date(d)); return x >= start && x <= end; };
  const workouts = data.workouts.filter((w) => w.status === 'completado' && (w.cycleId === cycle.id || inR(w.date)));
  const acts = data.activities.filter((a) => !a.planned && inR(a.start || a.date));
  const syms = data.symptoms.filter((s) => inR(s.date));
  const body = data.body.filter((b) => inR(b.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const checkins = data.checkins.filter((c) => c.date >= start && c.date <= end);
  const missing = [];

  // Progreso por ejercicio
  const exIds = [...new Set(workouts.flatMap((w) => w.exercises.map((e) => e.ex)))];
  const exercises = exIds.map((id) => {
    const h = exerciseHistory(workouts, id);
    if (!h.length) return null;
    const first = h[0], last = h[h.length - 1];
    const st = analyzeStagnation(h);
    return {
      ex: id, name: getExercise(id)?.name || id, sessions: h.length,
      firstE1rm: first.e1rm, lastE1rm: last.e1rm, change: first.e1rm ? round(((last.e1rm - first.e1rm) / first.e1rm) * 100, 1) : null,
      firstReps: first.totalReps, lastReps: last.totalReps, firstW: first.weight, lastW: last.weight,
      trendPerWeek: round(trend(h), 2), stagnant: st.stagnant, pr: personalRecords(h).e1rm,
    };
  }).filter(Boolean).sort((a, b) => (b.change ?? 0) - (a.change ?? 0));
  const improving = exercises.filter((e) => (e.change ?? 0) > 2).length;
  const stagnant = exercises.filter((e) => e.stagnant);

  // Cumplimiento
  const planned = (data.weekplans || []).filter((p) => p.weekStart >= start && p.weekStart <= end)
    .reduce((a, p) => a + p.days.reduce((b, d) => b + d.items.filter((i) => i.kind === 'gym' && i.status !== 'cancelado').length, 0), 0);
  const plannedOrDefault = planned || Math.max(1, Math.round(((new Date(end) - new Date(start)) / 86400000 + 1) / 7 * 3));
  const compliance = round(Math.min(1, workouts.length / plannedOrDefault) * 100, 0);
  if (!planned) missing.push('Sin planificaciones semanales guardadas: el cumplimiento se calcula sobre 3 sesiones/semana.');

  // Volumen promedio semanal por músculo
  const weeks = Math.max(1, ((new Date(end) - new Date(start)) / 86400000 + 1) / 7);
  const vol = completedVolume(workouts);
  for (const k of Object.keys(vol)) vol[k] = { ...vol[k], total: vol[k].total / weeks, direct: vol[k].direct / weeks, indirect: vol[k].indirect / weeks };
  const volEval = evaluateVolume(vol, data.priorities);

  // Cuerpo
  const bw = body.filter((b) => b.weight);
  const bodyChange = bw.length >= 2 ? { weight: round(bw[bw.length - 1].weight - bw[0].weight, 1), waist: diffField(body, 'waist'), chest: diffField(body, 'chest'), glutes: diffField(body, 'glutes'), arm: diffField(body, 'armR') } : null;
  if (bw.length < 2) missing.push('Faltan pesajes al inicio y al final del ciclo.');
  if (body.filter((b) => b.waist).length < 2) missing.push('Faltan medidas corporales para comparar.');

  // Lumbar
  const painVals = syms.map((s) => s.pain ?? 0);
  const half = Math.floor(syms.length / 2);
  const sorted = [...syms].sort((a, b) => (a.date < b.date ? -1 : 1));
  const lumbar = syms.length ? {
    entries: syms.length, avgPain: round(mean(painVals), 1),
    firstHalf: round(mean(sorted.slice(0, half).map((s) => s.pain ?? 0)) ?? 0, 1), secondHalf: round(mean(sorted.slice(half).map((s) => s.pain ?? 0)) ?? 0, 1),
    avgStiff: round(mean(syms.map((s) => s.stiffness ?? 0)), 1), yellow: syms.filter((s) => s.light === 'amarillo').length, red: syms.filter((s) => s.light === 'rojo').length,
  } : null;
  if (!syms.length) missing.push('Sin registros de síntomas lumbares en el ciclo.');

  const tol = exerciseTolerance(workouts);
  const tolerated = Object.entries(tol).filter(([, v]) => v.pain === 0 && v.sessions >= 2).map(([id]) => getExercise(id)?.name || id);
  const discomfort = Object.entries(tol).filter(([, v]) => v.pain > 0).map(([id, v]) => `${getExercise(id)?.name || id} (${v.pain}/${v.sessions})`);

  const sports = {};
  for (const a of acts) { const n = activityInfo(a.type).name; sports[n] ??= { count: 0, min: 0 }; sports[n].count++; sports[n].min += a.durationMin || 0; }

  const recovery = checkins.length ? { sleep: round(mean(checkins.filter((c) => c.sleepH != null).map((c) => c.sleepH)) ?? 0, 1), energy: round(mean(checkins.filter((c) => c.energy != null).map((c) => c.energy)) ?? 0, 1) } : null;
  if (!checkins.length) missing.push('Sin check-ins de sueño/energía.');

  const opportunities = [];
  for (const v of volEval) if (v.priority === 3 && v.status === 'bajo') opportunities.push(`${v.name}: volumen promedio ${v.total} series/sem, por debajo del objetivo (${v.target[0]}-${v.target[1]}).`);
  if (stagnant.length) opportunities.push(`Estancados: ${stagnant.map((s) => s.name).join(', ')}.`);
  if (compliance < 70) opportunities.push('Cumplimiento menor al 70 %: conviene ajustar la cantidad de días planificados a tu disponibilidad real.');

  const rec = recommendOption({ compliance, improving, total: exercises.length, stagnant: stagnant.length, lumbar, recovery });
  return {
    cycleId: cycle.id, name: cycle.name, start, end, weeks: round(weeks, 1), workouts: workouts.length, compliance,
    exercises, improving, stagnant: stagnant.map((s) => s.name), volume: volEval, bodyChange, lumbar, tolerated, discomfort,
    sports, recovery, opportunities, missing, recommendation: rec, created: new Date().toISOString(),
  };
}

function diffField(rows, f) {
  const r = rows.filter((x) => x[f] != null);
  return r.length >= 2 ? round(r[r.length - 1][f] - r[0][f], 1) : null;
}

export const OPTIONS = {
  repetir: { n: 1, title: 'Repetir el mismo plan', desc: 'Mismos ejercicios y estructura; las cargas parten de tu rendimiento actual.' },
  optimizar: { n: 2, title: 'Repetir el plan optimizado', desc: 'Se reemplazan ejercicios estancados o con molestias por alternativas, y se ajusta el volumen según tus resultados.' },
  nuevo: { n: 3, title: 'Iniciar un nuevo programa', desc: 'Nueva distribución según tus prioridades actuales (conserva todo el historial).' },
  descarga: { n: 4, title: 'Semana de descarga primero', desc: '1 semana con ~50 % de series y RIR 3-4 antes del siguiente ciclo.' },
};

export function recommendOption({ compliance, improving, total, stagnant, lumbar, recovery }) {
  const why = [];
  if (lumbar && (lumbar.red > 0 || lumbar.secondHalf > lumbar.firstHalf + 1)) { why.push('Los síntomas lumbares empeoraron o hubo registros rojos.'); return { option: 'descarga', why }; }
  if (recovery && (recovery.sleep < 6.5 || recovery.energy < 2.5)) { why.push('Recuperación baja durante el ciclo (sueño/energía).'); return { option: 'descarga', why }; }
  if (total && stagnant / total >= 0.3) { why.push(`${stagnant} de ${total} ejercicios estancados.`); return { option: 'optimizar', why }; }
  if (total && improving / total >= 0.6 && compliance >= 70) { why.push(`Progresaste en ${improving} de ${total} ejercicios con buen cumplimiento: la estrategia funciona.`); return { option: 'repetir', why }; }
  why.push('Progreso parcial: conviene mantener lo que funciona y ajustar lo que no.');
  return { option: 'optimizar', why };
}

/** Crea el siguiente ciclo según la opción elegida. Devuelve {cycle, changes[]} */
export function nextCycle(prev, option, report, today, opts = {}) {
  const tpl = deepClone(prev.template);
  const changes = [];
  if (option === 'optimizar' && report) {
    const swap = new Set([...(report.stagnantIds || []), ...report.exercises.filter((e) => e.stagnant).map((e) => e.ex)]);
    const painful = new Set(Object.keys(opts.painfulIds || {}));
    for (const ses of Object.values(tpl.sessions)) {
      ses.slots = ses.slots.map((s) => {
        if (!swap.has(s.ex) && !painful.has(s.ex)) return s;
        const ex = EX_BY_ID[s.ex];
        const alt = (ex?.alts || []).map((id) => EX_BY_ID[id]).find((a) => a && ['tolerable', 'modificar'].includes(a.lumbar) && a.kind !== 'movilidad');
        if (!alt) return s;
        changes.push(`${ex.name} → ${alt.name} (${painful.has(s.ex) ? 'molestias' : 'estancado'}).`);
        return { ...s, ex: alt.id };
      });
    }
    for (const v of report.volume || []) {
      if (v.priority === 3 && v.status === 'bajo') {
        for (const ses of Object.values(tpl.sessions)) {
          const slot = ses.slots.find((s) => getExercise(s.ex)?.muscles?.[v.muscle] >= 1 && s.role !== 'principal');
          if (slot && slot.sets < 4) { slot.sets += 1; changes.push(`+1 serie en ${getExercise(slot.ex).name} (${v.name} por debajo del objetivo).`); break; }
        }
      }
      if (v.priority === 1 && v.status === 'alto') changes.push(`${v.name}: volumen alto para mantenimiento; se puede reducir desde "Mi rutina".`);
    }
    if (!changes.length) changes.push('Sin cambios necesarios: los ejercicios progresaron sin molestias.');
  }
  if (option === 'nuevo') {
    // Nuevo estímulo: misma lógica de prioridades, pero los accesorios rotan a su primera alternativa tolerable
    // (los ejercicios principales se mantienen para seguir midiendo progreso).
    const fresh = defaultTemplate();
    for (const ses of Object.values(fresh.sessions)) {
      ses.slots = ses.slots.map((s) => {
        if (s.role === 'principal') return s;
        const ex = EX_BY_ID[s.ex];
        const alt = (ex?.alts || []).map((id) => EX_BY_ID[id]).find((a) => a && a.lumbar === 'tolerable' && a.kind !== 'movilidad' && a.id !== s.ex);
        if (!alt) return s;
        changes.push(`${ex.name} → ${alt.name} (variación de estímulo).`);
        return { ...s, ex: alt.id };
      });
    }
    changes.push('Nuevo programa: se conservan los ejercicios principales y se varían los accesorios. Podés ajustar prioridades en Perfil. Historial y récords se conservan.');
    Object.assign(tpl, fresh);
  }
  if (option === 'repetir') changes.push('Misma estructura; las cargas sugeridas parten de tu último rendimiento (no se reinician).');
  const c = newCycle({ number: (prev.number || 1) + 1, startDate: opts.startDate || today, template: tpl, createdFrom: prev.id, decision: option, priorities: prev.priorities });
  if (option === 'descarga') { c.name = `Descarga + Ciclo ${c.number}`; c.deloadFirst = true; c.weeks = 9; changes.push('La primera semana es de descarga (semana 8 del esquema); luego arranca la progresión normal.'); }
  return { cycle: c, changes };
}
