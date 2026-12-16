// Informes diario y semanal. Se generan al abrir la app o a pedido (no hay procesos en segundo plano).

import { addDays, ymd, round, mean, sum } from '../util.js';
import { dayEnergy } from './energy.js';
import { detectPRs } from './progression.js';
import { completedVolume, evaluateVolume } from './volume.js';
import { activityInfo } from '../data/activities.js';
import { muscleFatigue, readiness, loadTrend } from './load.js';
import { currentLumbarState } from './symptoms.js';

function onDay(d) { return (x) => ymd(new Date(x.start || x.date)) === d; }

export function dailyReport(date, data, now = new Date()) {
  const end = new Date(date + 'T23:59:59');
  const ref = end < now ? end : now;
  const acts = data.activities.filter((a) => !a.planned).filter(onDay(date));
  const wos = data.workouts.filter((w) => w.status === 'completado').filter(onDay(date));
  const prev = data.workouts.filter((w) => w.status === 'completado' && ymd(new Date(w.date)) < date);
  const prs = wos.flatMap((w) => detectPRs(w, prev));
  const ci = data.checkins.find((c) => c.date === date);
  const en = dayEnergy(date, ref, { profile: data.profile, activities: data.activities, workouts: data.workouts, steps: ci?.steps ?? null });
  const lumbar = currentLumbarState(data.symptoms.filter((s) => new Date(s.date) <= ref), ref);
  const fat = muscleFatigue(ref, data.workouts, data.activities);
  const rd = readiness({ checkin: ci, lumbar, fatigue: fat, recentSportLoad48: 0 });
  const missing = [];
  if (!ci) missing.push('Check-in de sueño/energía');
  if (!data.symptoms.some(onDay(date))) missing.push('Registro lumbar del día');
  const activeMin = sum(acts, (a) => a.durationMin) + sum(wos, (w) => w.durationMin || 0);
  let tomorrow = 'Seguí el plan de la semana.';
  if (lumbar.light === 'rojo') tomorrow = 'No entrenes fuerza; consultá a un profesional.';
  else if (rd.level === 'bajo') tomorrow = 'Priorizá descanso o movilidad suave mañana.';
  else if (lumbar.light === 'amarillo') tomorrow = 'Entrenamiento modificado (sin ejercicios con demanda lumbar alta) y registro de síntomas.';
  return {
    id: 'd-' + date, kind: 'diario', date, created: new Date().toISOString(),
    activities: acts.map((a) => ({ name: activityInfo(a.type).name, min: a.durationMin, intensity: a.intensity })),
    workouts: wos.map((w) => ({ key: w.sessionKey, min: w.durationMin, sets: w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done && !s.warm).length, 0) })),
    prs: prs.map((p) => `${p.name}: ${p.kind} ${p.value}`), activeMin: Math.round(activeMin),
    kcalActive: en.projected.active, kcalTotal: en.projected.total, energyConfidence: en.confidence,
    readiness: rd.score, readinessLevel: rd.level, lumbar: lumbar.light, tomorrow, missing,
  };
}

export function weeklyReport(weekStartDate, data, plan, now = new Date()) {
  const end = addDays(weekStartDate, 6);
  const inW = (x) => { const d = ymd(new Date(x.start || x.date)); return d >= weekStartDate && d <= end; };
  const wos = data.workouts.filter((w) => w.status === 'completado').filter(inW);
  const acts = data.activities.filter((a) => !a.planned).filter(inW);
  const syms = data.symptoms.filter(inW);
  const cis = data.checkins.filter((c) => c.date >= weekStartDate && c.date <= end);
  const vol = evaluateVolume(completedVolume(wos), data.priorities);
  const prioOk = vol.filter((v) => v.priority === 3);
  const plannedGym = plan ? plan.days.reduce((a, d) => a + d.items.filter((i) => i.kind === 'gym' && i.status !== 'cancelado').length, 0) : null;
  const kcal = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStartDate, i);
    if (new Date(d + 'T00:00:00') > now) break;
    const ci = data.checkins.find((c) => c.date === d);
    kcal.push(dayEnergy(d, new Date(Math.min(now, new Date(d + 'T23:59:59'))), { profile: data.profile, activities: data.activities, workouts: data.workouts, steps: ci?.steps ?? null }).projected.total);
  }
  const modifications = (data.changelog || []).filter((c) => c.date >= weekStartDate && c.date <= end + 'T23:59');
  const recs = [];
  for (const v of prioOk) if (v.status === 'bajo') recs.push(`${v.name}: ${v.total} series (objetivo ${v.target[0]}-${v.target[1]}). Priorizalo la próxima semana si tenés pocos días.`);
  if (syms.some((s) => s.light === 'amarillo' || s.light === 'rojo')) recs.push('Hubo síntomas lumbares amarillos/rojos: mantené las adaptaciones y registrá la evolución.');
  const lt = loadTrend(end, data.workouts, data.activities);
  if (lt.ratio && lt.ratio > 1.3) recs.push('Semana muy cargada respecto de tu promedio: la próxima, evitá sumar volumen extra.');
  if (plannedGym != null && wos.length < plannedGym) recs.push(`Hiciste ${wos.length} de ${plannedGym} sesiones planificadas: si fue por falta de tiempo, planificá menos días y la app prioriza.`);
  if (!recs.length) recs.push('Buena semana: mantené la estrategia.');
  const missing = [];
  if (!cis.length) missing.push('Check-ins de sueño/energía');
  if (!syms.length) missing.push('Registros lumbares');
  return {
    id: 'w-' + weekStartDate, kind: 'semanal', weekStart: weekStartDate, created: new Date().toISOString(),
    gymDays: wos.length, plannedGym, sports: acts.map((a) => `${activityInfo(a.type).name} ${a.durationMin} min`),
    activeMin: Math.round(sum(acts, (a) => a.durationMin) + sum(wos, (w) => w.durationMin || 0)),
    volume: vol, sleepAvg: round(mean(cis.filter((c) => c.sleepH != null).map((c) => c.sleepH)) ?? 0, 1) || null,
    energyAvg: round(mean(cis.filter((c) => c.energy != null).map((c) => c.energy)) ?? 0, 1) || null,
    painAvg: syms.length ? round(mean(syms.map((s) => s.pain ?? 0)), 1) : null,
    lumbarLights: syms.map((s) => s.light), kcalAvg: kcal.length ? Math.round(mean(kcal)) : null, load: lt,
    modifications: modifications.map((m) => `${m.summary}${m.reason ? ' — ' + m.reason : ''}`), recommendations: recs, missing,
  };
}
