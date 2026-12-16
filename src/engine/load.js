// Fatiga localizada orientativa, carga interna y estado de recuperación (readiness).
// Son modelos simples y transparentes, no mediciones fisiológicas.

import { getExercise } from '../data/exercises.js';
import { MUSCLES } from '../data/muscles.js';
import { INTENSITY, activityInfo } from '../data/activities.js';
import { sessionLoad } from './estimate.js';
import { round, ymd, addDays } from '../util.js';

const H = 3600000;
const decay = (hours, window = 72) => Math.max(0, 1 - hours / window);

/** Fatiga localizada (0 = fresco, ~1 = muy fatigado) por músculo. */
export function muscleFatigue(now, workouts, activities, custom) {
  const f = Object.fromEntries(Object.keys(MUSCLES).map((m) => [m, 0]));
  const src = Object.fromEntries(Object.keys(MUSCLES).map((m) => [m, []]));
  for (const w of workouts) {
    if (w.status === 'abandonado') continue;
    const hours = (now - new Date(w.end || w.date)) / H;
    if (hours < 0 || hours > 72) continue;
    for (const e of w.exercises || []) {
      const ex = getExercise(e.ex, custom); if (!ex) continue;
      for (const s of e.sets || []) {
        if (!s.done || s.warm) continue;
        const rf = (s.rir ?? 2) <= 1 ? 1.2 : (s.rir ?? 2) >= 3 ? 0.8 : 1;
        for (const [m, k] of Object.entries(ex.muscles || {})) {
          const v = 0.1 * k * rf * decay(hours);
          f[m] += v;
        }
      }
    }
    for (const m of Object.keys(f)) if (f[m] > 0 && !src[m].includes('Gimnasio')) src[m].push('Gimnasio');
  }
  for (const a of activities) {
    if (a.planned) continue;
    const hours = (now - (new Date(a.start || a.date).getTime() + (a.durationMin || 0) * 60000)) / H;
    if (hours < 0 || hours > 72) continue;
    const info = activityInfo(a.type, custom);
    const iF = (a.rpe ?? INTENSITY[a.intensity]?.rpe ?? 5) / 6;
    const dF = Math.min(2, (a.durationMin || 0) / 60);
    for (const [m, k] of Object.entries(info.fatigue || {})) {
      const v = k * iF * dF * decay(hours) * 0.6;
      if (v > 0.02) { f[m] += v; src[m].push(info.name); }
    }
    for (const m of a.localFatigue || []) if (f[m] != null) { f[m] += 0.3 * decay(hours); src[m].push(`${info.name} (reportado)`); }
  }
  return Object.fromEntries(Object.entries(f).map(([m, v]) => [m, { value: round(Math.min(1.5, v), 2), level: v < 0.3 ? 'bajo' : v < 0.7 ? 'moderado' : 'alto', sources: [...new Set(src[m])] }]));
}

/** Carga interna diaria (sRPE): deportes + gimnasio (RPE de sesión registrado o 6 por defecto). */
export function dailyLoads(endDate, days, workouts, activities) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(endDate, -i);
    let sport = 0, gym = 0;
    for (const a of activities) if (!a.planned && ymd(new Date(a.start || a.date)) === d) sport += sessionLoad(a);
    for (const w of workouts) if (w.status === 'completado' && ymd(new Date(w.date)) === d) gym += Math.round((w.durationMin || 60) * (w.sessionRpe ?? 6));
    out.push({ date: d, sport, gym, total: sport + gym });
  }
  return out;
}

/** Comparación carga de 7 días vs promedio semanal de 28 días (tendencia, NO predicción de lesión). */
export function loadTrend(endDate, workouts, activities) {
  const d28 = dailyLoads(endDate, 28, workouts, activities);
  const acute = d28.slice(-7).reduce((a, x) => a + x.total, 0);
  const chronic = d28.reduce((a, x) => a + x.total, 0) / 4;
  const ratio = chronic > 0 ? acute / chronic : null;
  let label = 'Sin historial suficiente';
  if (ratio != null) label = ratio > 1.3 ? 'Semana bastante más cargada que tu promedio' : ratio < 0.7 ? 'Semana más liviana que tu promedio' : 'Carga similar a tu promedio';
  return { acute, chronic: round(chronic, 0), ratio: ratio != null ? round(ratio, 2) : null, label, caveat: 'Indicador de tendencia. La relación agudo:crónico tiene limitaciones conceptuales importantes (Impellizzeri 2020) y no predice lesiones.' };
}

/**
 * Estado de recuperación orientativo (0-100) con factores explicados.
 * checkin: {sleepH, sleepQ(1-5), energy(1-5), fatigue(1-5), soreness:{muscle:true}}
 */
export function readiness({ checkin, lumbar, fatigue, recentSportLoad48 }) {
  let score = 80; const factors = []; let known = 0;
  if (checkin) {
    if (checkin.sleepH != null) { known++; if (checkin.sleepH < 6) { score -= 20; factors.push(['Dormiste menos de 6 h', -20]); } else if (checkin.sleepH < 7) { score -= 10; factors.push(['Sueño de 6-7 h', -10]); } else { score += 5; factors.push(['Sueño ≥ 7 h', +5]); } }
    if (checkin.sleepQ != null) { known++; if (checkin.sleepQ <= 2) { score -= 10; factors.push(['Calidad de sueño baja', -10]); } }
    if (checkin.energy != null) { known++; const d = (checkin.energy - 3) * 7; score += d; if (d) factors.push([`Energía ${checkin.energy}/5`, d]); }
    if (checkin.fatigue != null) { known++; if (checkin.fatigue > 2) { const d = -(checkin.fatigue - 2) * 7; score += d; factors.push([`Cansancio general ${checkin.fatigue}/5`, d]); } }
    const sore = Object.values(checkin.soreness || {}).filter(Boolean).length;
    if (sore) { const d = -Math.min(15, sore * 5); score += d; factors.push([`Dolor muscular en ${sore} grupo(s)`, d]); }
  }
  if (recentSportLoad48 > 600) { score -= 15; factors.push(['Mucha carga deportiva en 48 h', -15]); }
  else if (recentSportLoad48 > 300) { score -= 8; factors.push(['Carga deportiva moderada en 48 h', -8]); }
  const highM = Object.entries(fatigue || {}).filter(([, v]) => v.level === 'alto').length;
  if (highM >= 4) { score -= 10; factors.push([`${highM} grupos musculares con fatiga alta`, -10]); }
  let rec = 'entrenar';
  if (lumbar?.light === 'amarillo') { score -= 15; factors.push(['Estado lumbar amarillo', -15]); }
  if (lumbar?.light === 'rojo') { score = Math.min(score, 20); factors.push(['Estado lumbar ROJO', -60]); rec = 'no_entrenar'; }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const level = score >= 75 ? 'alto' : score >= 55 ? 'normal' : score >= 40 ? 'reducido' : 'bajo';
  if (rec !== 'no_entrenar') rec = level === 'bajo' ? 'descanso' : level === 'reducido' ? 'reducida' : 'entrenar';
  return { score, level, factors, recommendation: rec, confidence: known >= 3 ? 'media' : 'baja', note: known < 2 ? 'Pocos datos de hoy: el cálculo es conservador. Completá el check-in para afinarlo.' : '' };
}
