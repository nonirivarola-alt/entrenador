// Gasto energético: TMB (Mifflin-St Jeor) + NEAT + EAT (MET netos) + TEF.
// Evita doble conteo: las actividades suman solo el gasto POR ENCIMA del reposo (MET-1),
// porque el reposo ya está en la TMB. Si un dispositivo da calorías, se usan esas y no se
// recalculan; si hay registros superpuestos se conserva uno solo.
// Detalle en docs/REGLAS.md §Energía.

import { ACTIVITIES, INTENSITY, GYM_MET, activityInfo } from '../data/activities.js';
import { round, ymd } from '../util.js';

export const SOURCES = {
  device_measured: { label: 'Medido por dispositivo', rank: 4 },
  device_estimated: { label: 'Estimado por dispositivo', rank: 3 },
  manual: { label: 'Registrado manualmente', rank: 2 },
  history: { label: 'Estimado con tu historial', rank: 1 },
  reference: { label: 'Estimado con valores de referencia', rank: 1 },
  unknown: { label: 'Desconocido', rank: 0 },
};
export const CONF = { alta: 'Alta', media: 'Media', baja: 'Baja' };

export function age(profile, on = new Date()) {
  if (profile.birthYear) return on.getFullYear() - profile.birthYear;
  return profile.age ?? 30;
}

/** Mifflin-St Jeor (1990). kcal/día. */
export function bmr(profile, on) {
  const a = age(profile, on);
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * a;
  return round(base + (profile.sex === 'f' ? -161 : 5), 0);
}

export const NEAT_LEVELS = {
  bajo: { label: 'Bajo (mucho tiempo sentado, < 5.000 pasos)', f: 0.15 },
  moderado: { label: 'Moderado (5.000-8.000 pasos)', f: 0.25 },
  alto: { label: 'Alto (8.000-12.000 pasos o trabajo de pie)', f: 0.35 },
  muy_alto: { label: 'Muy alto (> 12.000 pasos o trabajo físico)', f: 0.45 },
};

export function stepLengthKm(profile) { return (0.415 * profile.heightCm) / 100000; }

/** kcal netas por pasos: ~0,55 kcal/kg/km por encima del reposo (orden de magnitud, confianza media-baja). */
export function stepsKcal(steps, profile) {
  return round(steps * stepLengthKm(profile) * profile.weightKg * 0.55, 0);
}

/** NEAT diario (kcal netas). steps opcional. */
export function neat(profile, { steps = null, level = null } = {}) {
  if (steps != null && steps >= 0) {
    return { kcal: stepsKcal(steps, profile), source: 'reference', confidence: 'media', basis: `${steps} pasos` };
  }
  const l = NEAT_LEVELS[level || profile.neatLevel || 'moderado'];
  return { kcal: round(bmr(profile) * l.f, 0), source: 'reference', confidence: 'baja', basis: `Nivel de actividad cotidiana: ${l.label}` };
}

/** MET efectivo de una actividad según intensidad. */
export function effectiveMet(activity, custom) {
  if (activity.kind === 'gym') return GYM_MET * (INTENSITY[activity.intensity]?.metF ?? 1);
  const info = activityInfo(activity.type, custom);
  if (activity.type === 'running' && activity.distanceKm && activity.durationMin) {
    const kmh = activity.distanceKm / (activity.durationMin / 60);
    return Math.max(6, 1.0 * kmh); // aproximación: ~1 MET por km/h en carrera
  }
  return (info.met || 5) * (INTENSITY[activity.intensity]?.metF ?? 1);
}

/**
 * kcal NETAS (sobre reposo) de una actividad.
 * Si trae kcal de dispositivo: kcalKind 'active' (netas) o 'total' (brutas → se descuenta el reposo).
 */
export function activityKcal(activity, profile, custom) {
  const min = activity.durationMin || 0;
  const restPerMin = bmr(profile) / 1440;
  if (activity.kcalDevice != null && activity.kcalDevice > 0) {
    const net = activity.kcalKind === 'total' ? activity.kcalDevice - restPerMin * min : activity.kcalDevice;
    return { kcal: round(Math.max(0, net), 0), source: activity.hrAvg ? 'device_measured' : 'device_estimated', confidence: 'media', basis: 'Calorías del dispositivo (también son estimaciones)' };
  }
  if (!min) return { kcal: 0, source: 'unknown', confidence: 'baja', basis: 'Duración desconocida' };
  const met = effectiveMet(activity, custom);
  // 1 MET ≈ gasto de reposo individual (corrige el 3,5 ml/kg/min estándar; Kozey 2010)
  const kcal = (met - 1) * restPerMin * min;
  const conf = activity.durationSrc === 'manual' && activity.intensitySrc === 'manual' ? 'media' : 'baja';
  return { kcal: round(Math.max(0, kcal), 0), source: 'reference', confidence: conf, basis: `MET ${round(met, 1)} × ${Math.round(min)} min (neto sobre reposo)` };
}

// ---------- Deduplicación ----------
function interval(a) {
  const s = new Date(a.start || a.date).getTime();
  return [s, s + (a.durationMin || 0) * 60000];
}
const COMPATIBLE = (a, b) => a === b || [a, b].includes('otro') || [a, b].includes('funcional') && [a, b].includes('gym');

/** Marca duplicados entre registros superpuestos (>50 % del más corto) de tipo compatible. */
export function dedupe(items) {
  const list = items.map((x) => ({ ...x, duplicateOf: null }));
  const rank = (x) => (SOURCES[x.srcKind]?.rank ?? 1) + (x.kind === 'gym' ? 0.5 : 0);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (a.duplicateOf || b.duplicateOf) continue;
    const ta = a.kind === 'gym' ? 'gym' : a.type, tb = b.kind === 'gym' ? 'gym' : b.type;
    if (!COMPATIBLE(ta, tb)) continue;
    const [as, ae] = interval(a), [bs, be] = interval(b);
    const ov = Math.min(ae, be) - Math.max(as, bs);
    const shorter = Math.min(ae - as, be - bs);
    if (shorter > 0 && ov / shorter > 0.5) {
      if (rank(a) >= rank(b)) b.duplicateOf = a.id; else a.duplicateOf = b.id;
    }
  }
  return list;
}

/**
 * Gasto de un día.
 * data: {profile, activities[], workouts[], steps, plannedGymMin, custom, deviceDaily:{activeKcal, restingKcal}}
 * now: Date (para separar acumulado vs proyección). Para días pasados usar fin del día.
 */
export function dayEnergy(dateStr, now, data) {
  const { profile } = data;
  const B = bmr(profile);
  const dayStart = new Date(dateStr + 'T00:00:00');
  const dayEnd = new Date(dayStart.getTime() + 86400000);
  const t = Math.min(Math.max(now.getTime(), dayStart.getTime()), dayEnd.getTime());
  const fracDay = (t - dayStart) / 86400000;
  const wake = profile.wakeHour ?? 7, sleep = profile.sleepHour ?? 23;
  const hNow = (t - dayStart) / 3600000;
  const fracWake = Math.min(1, Math.max(0, (hNow - wake) / (sleep - wake)));

  // Ítems de actividad: deportes + gimnasio
  const items = [];
  for (const a of data.activities || []) {
    if (ymd(new Date(a.start || a.date)) !== dateStr) continue;
    items.push({ ...a, kind: 'sport', srcKind: a.source === 'importado' ? (a.hrAvg ? 'device_measured' : 'device_estimated') : a.planned ? 'reference' : 'manual' });
  }
  for (const w of data.workouts || []) {
    if (ymd(new Date(w.date)) !== dateStr || w.status === 'abandonado') continue;
    const dur = w.durationMin ?? (w.end ? (new Date(w.end) - new Date(w.date)) / 60000 : null);
    items.push({ id: w.id, kind: 'gym', type: 'gym', start: w.date, durationMin: dur || 0, intensity: 'moderada', srcKind: 'manual', name: 'Gimnasio' });
  }
  const deduped = dedupe(items);
  const counted = deduped.filter((x) => !x.duplicateOf);
  const duplicates = deduped.filter((x) => x.duplicateOf);

  // Pasos: descontar los de caminatas/running registrados (para no contarlos dos veces)
  let steps = data.steps ?? null;
  let stepsAdj = null;
  if (steps != null) {
    const walkSteps = counted.filter((x) => ['caminata', 'running'].includes(x.type)).reduce((acc, x) => {
      if (x.distanceKm) return acc + x.distanceKm / stepLengthKm(profile);
      return acc + (x.durationMin || 0) * (x.type === 'running' ? 160 : 100);
    }, 0);
    stepsAdj = Math.max(0, Math.round(steps - walkSteps));
  }
  const N = neat(profile, { steps: stepsAdj, level: profile.neatLevel });

  let eatAcc = 0, eatProj = 0;
  const breakdown = [];
  for (const x of counted) {
    const k = activityKcal(x, profile, data.custom);
    const [s, e] = interval(x);
    const done = !x.planned && e <= t;
    const partial = !x.planned && s < t && e > t ? (t - s) / (e - s) : 0;
    const acc = done ? k.kcal : round(k.kcal * partial, 0);
    eatAcc += acc; eatProj += k.kcal;
    breakdown.push({ id: x.id, label: x.kind === 'gym' ? 'Gimnasio' : (activityInfo(x.type, data.custom).name), kcal: k.kcal, accrued: acc, planned: !!x.planned, source: x.srcKind === 'manual' ? k.source : x.srcKind, confidence: k.confidence, basis: k.basis, kind: x.kind });
  }
  if (data.plannedGymMin && !counted.some((x) => x.kind === 'gym')) {
    const k = activityKcal({ kind: 'gym', durationMin: data.plannedGymMin, intensity: 'moderada' }, profile);
    eatProj += k.kcal;
    breakdown.push({ id: 'plan-gym', label: 'Gimnasio (planificado)', kcal: k.kcal, accrued: 0, planned: true, source: 'reference', confidence: 'baja', basis: k.basis, kind: 'gym' });
  }

  let restingProj = B, restingAcc = round(B * fracDay, 0);
  let neatProj = N.kcal, neatAcc = round(N.kcal * fracWake, 0);
  let usedDevice = false;
  if (data.deviceDaily && data.deviceDaily.activeKcal != null) {
    // Total activo del dispositivo: ya incluye NEAT + entrenamientos registrados por el dispositivo.
    usedDevice = true;
    // NEAT = activo del dispositivo − actividades que el propio dispositivo registró (ya incluidas).
    // Las actividades manuales se asumen NO medidas por el dispositivo y se suman aparte.
    const devActive = data.deviceDaily.activeKcal;
    const deviceActs = breakdown.filter((b) => !b.planned && String(b.source).startsWith('device')).reduce((a, b) => a + b.kcal, 0);
    neatProj = neatAcc = Math.max(0, round(devActive - deviceActs, 0));
    if (data.deviceDaily.restingKcal) { restingProj = data.deviceDaily.restingKcal; restingAcc = round(restingProj * fracDay, 0); }
  }

  const accSum = restingAcc + neatAcc + eatAcc;
  const projSum = restingProj + neatProj + eatProj;
  const tefAcc = round(accSum / 0.9 - accSum, 0), tefProj = round(projSum / 0.9 - projSum, 0);
  const lowConf = breakdown.some((b) => b.confidence === 'baja') || N.confidence === 'baja';
  return {
    date: dateStr, bmr: B,
    accrued: { resting: restingAcc, neat: neatAcc, eat: round(eatAcc, 0), tef: tefAcc, active: round(neatAcc + eatAcc, 0), total: round(accSum + tefAcc, 0) },
    projected: { resting: restingProj, neat: neatProj, eat: round(eatProj, 0), tef: tefProj, active: round(neatProj + eatProj, 0), total: round(projSum + tefProj, 0) },
    neatInfo: N, breakdown, duplicates, usedDevice,
    confidence: usedDevice ? 'media' : lowConf ? 'baja' : 'media',
    range: [round((projSum + tefProj) * 0.85, 0), round((projSum + tefProj) * 1.15, 0)],
  };
}

/** Estimación del mantenimiento a partir de ingesta y evolución de peso (≥ 3 semanas de datos). */
export function adaptiveMaintenance(intakeByDay, weights) {
  // intakeByDay: [{date, kcal}], weights: [{date, weight}]
  if (intakeByDay.length < 21 || weights.length < 8) return { ok: false, reason: 'Hacen falta al menos 3 semanas de ingesta registrada y 8 pesajes.' };
  const sorted = [...weights].sort((a, b) => (a.date < b.date ? -1 : 1));
  const first = sorted.slice(0, 4), last = sorted.slice(-4);
  const avg = (a) => a.reduce((s, x) => s + x.weight, 0) / a.length;
  const days = (new Date(last[last.length - 1].date) - new Date(first[0].date)) / 86400000;
  const dW = avg(last) - avg(first);
  const meanIntake = intakeByDay.reduce((s, x) => s + x.kcal, 0) / intakeByDay.length;
  const kcalPerKg = 7700; // aproximación clásica; incierta en el corto plazo (agua/glucógeno)
  const maintenance = meanIntake - (dW * kcalPerKg) / days;
  return { ok: true, maintenance: round(maintenance, 0), deltaKg: round(dW, 2), days: round(days, 0), note: 'Promedios de 4 pesajes al inicio y al final para amortiguar fluctuaciones de líquidos y glucógeno. Es orientativo.' };
}

export { ACTIVITIES };
