// Estimación de datos faltantes con origen y nivel de confianza.
// Orden: dato registrado > dispositivo > historial personal > valor de referencia > desconocido.

import { ACTIVITIES, INTENSITY, INTENSITY_ORDER, activityInfo } from '../data/activities.js';
import { median, round, mean } from '../util.js';

/** Duración: mediana de tus registros de esa actividad; si no hay, referencia. */
export function estimateDuration(type, history, custom) {
  const own = history.filter((a) => a.type === type && !a.planned && a.durationMin && a.durationSrc !== 'reference' && a.durationSrc !== 'history').map((a) => a.durationMin);
  if (own.length >= 1) {
    return { value: Math.round(median(own.slice(-10))), source: 'history', confidence: own.length >= 3 ? 'media' : 'baja', basis: `Mediana de tus últimas ${Math.min(own.length, 10)} sesiones de ${activityInfo(type, custom).name.toLowerCase()}` };
  }
  return { value: activityInfo(type, custom).dur, source: 'reference', confidence: 'baja', basis: 'Duración típica de referencia (no tenemos registros tuyos todavía)' };
}

/** Intensidad a partir de preguntas simples. answers: {talk, breathless, breaks, exhausted, context} (true/false/null) */
export function intensityFromAnswers(a = {}) {
  let idx = 2; // moderada
  if (a.talk === true) idx = 1;
  if (a.talk === false) idx = 3;
  if (a.breathless === true) idx = Math.max(idx, 3);
  if (a.exhausted === true) idx = Math.max(idx, 4);
  if (a.breathless === false && a.talk === true) idx = Math.min(idx, 1);
  if (a.context === 'competencia') idx = Math.min(5, idx + 1);
  if (a.context === 'recreativa') idx = Math.max(0, idx - 1);
  // descansos frecuentes = intermitente: no sube ni baja por sí solo
  return INTENSITY_ORDER[idx];
}

export function estimateIntensity(type, history, custom) {
  const own = history.filter((a) => a.type === type && !a.planned && a.intensity && a.intensitySrc === 'manual').map((a) => INTENSITY_ORDER.indexOf(a.intensity));
  if (own.length >= 1) {
    const idx = Math.round(median(own.slice(-10)));
    return { value: INTENSITY_ORDER[idx], source: 'history', confidence: own.length >= 3 ? 'media' : 'baja', basis: 'Tu intensidad habitual en esta actividad' };
  }
  const rpe = activityInfo(type, custom).rpe;
  const k = INTENSITY_ORDER.reduce((b, x) => (Math.abs(INTENSITY[x].rpe - rpe) < Math.abs(INTENSITY[b].rpe - rpe) ? x : b), 'moderada');
  return { value: k, source: 'reference', confidence: 'baja', basis: 'Intensidad típica de referencia' };
}

/**
 * Completa un registro de actividad. input: {type, durationMin|null, intensity|'no_se'|null, answers?}
 * Devuelve el registro con durationSrc/intensitySrc/confidence y explicación.
 */
export function completeActivity(input, history = [], custom) {
  const a = { ...input };
  const notes = [];
  if (a.durationMin == null || a.durationMin === '' || Number.isNaN(a.durationMin)) {
    const d = estimateDuration(a.type, history, custom);
    a.durationMin = d.value; a.durationSrc = d.source; a.durationConf = d.confidence; notes.push(`Duración estimada: ${d.value} min (${d.basis}).`);
  } else { a.durationMin = Number(a.durationMin); a.durationSrc ??= 'manual'; a.durationConf = 'alta'; }
  if (!a.intensity || a.intensity === 'no_se') {
    if (a.answers && Object.values(a.answers).some((v) => v != null)) {
      a.intensity = intensityFromAnswers(a.answers); a.intensitySrc = 'manual'; a.intensityConf = 'media';
      notes.push(`Intensidad deducida de tus respuestas: ${INTENSITY[a.intensity].label.toLowerCase()}.`);
    } else {
      const i = estimateIntensity(a.type, history, custom);
      a.intensity = i.value; a.intensitySrc = i.source; a.intensityConf = i.confidence; notes.push(`Intensidad estimada: ${INTENSITY[i.value].label.toLowerCase()} (${i.basis}).`);
    }
  } else { a.intensitySrc ??= 'manual'; a.intensityConf = 'alta'; }
  a.rpe ??= INTENSITY[a.intensity].rpe;
  const confs = [a.durationConf, a.intensityConf];
  a.confidence = confs.includes('baja') ? 'baja' : confs.includes('media') ? 'media' : 'alta';
  a.estimationNotes = notes;
  return a;
}

/** Carga interna (sRPE = duración × RPE, Foster 2001). Unidades arbitrarias. */
export function sessionLoad(a) { return round((a.durationMin || 0) * (a.rpe ?? INTENSITY[a.intensity]?.rpe ?? 5), 0); }

/**
 * Aprendizaje personal: tendencias de respuesta a una actividad a partir de tus registros.
 * - % de veces con molestias lumbares registradas en las 36 h posteriores.
 * - fatiga localizada que solés reportar.
 */
export function learnedResponse(type, activities, symptoms) {
  const own = activities.filter((a) => a.type === type && !a.planned);
  if (!own.length) return null;
  let lumbarHits = 0;
  for (const a of own) {
    const t0 = new Date(a.start || a.date).getTime();
    const after = symptoms.filter((s) => { const t = new Date(s.date).getTime(); return t > t0 && t - t0 <= 36 * 3600000; });
    if (after.some((s) => (s.pain ?? 0) >= 3 || (s.radiation && s.radiation !== 'no'))) lumbarHits++;
  }
  const fat = {};
  for (const a of own) for (const m of a.localFatigue || []) fat[m] = (fat[m] || 0) + 1;
  const reportedLumbar = own.filter((a) => a.lumbarDiscomfort).length;
  return {
    sessions: own.length,
    avgDuration: Math.round(mean(own.map((a) => a.durationMin || 0))),
    lumbarRate: own.length ? (lumbarHits + reportedLumbar) / own.length : 0,
    usualFatigue: Object.entries(fat).sort((a, b) => b[1] - a[1]).map(([m, n]) => ({ muscle: m, rate: n / own.length })),
    caveat: 'Es una tendencia de tus registros: una experiencia anterior no garantiza la misma respuesta.',
  };
}

export { ACTIVITIES };
