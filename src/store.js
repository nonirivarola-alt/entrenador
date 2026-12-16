// Estado en memoria + escritura en IndexedDB. Cada cambio se guarda inmediatamente.

import * as db from './db.js';
import { DEFAULT_PRIORITIES } from './data/muscles.js';
import { registerCustom } from './data/exercises.js';
import { uid, ymd, weekStart } from './util.js';
import { newCycle } from './engine/cycles.js';
import { classifySymptoms } from './engine/symptoms.js';
import { buildWeekPlan, reconcilePlan, isCycleOver } from './engine/planner.js';

export const S = {
  ready: false, profile: null, settings: null, cycles: [], workouts: [], activities: [], symptoms: [], checkins: [],
  body: [], photos: [], weekplans: [], changelog: [], reports: [], customExercises: [], deviceDaily: {},
};

export const DEFAULT_PROFILE = {
  name: 'Noni', sex: 'm', age: 20, birthYear: null, heightCm: 170, weightKg: 74, experience: 'intermedio',
  neatLevel: 'moderado', wakeHour: 7, sleepHour: 23, gymDaysIdeal: 3,
  lumbarHistory: 'Hernia discal L5-S1 resuelta. Indicación: sin sentadilla ni peso muerto con peso libre. Antecedente de dolor irradiado a pierna izquierda.',
  restrictions: ['sentadilla_barra', 'peso_muerto_barra', 'rdl_mancuernas'],
  equipment: { maquina: true, polea: true, mancuernas: true, barra: true, smith: true, banco: true, banda: true, peso_corporal: true },
  goals: ['Hipertrofia', 'Recomposición corporal', 'Fuerza', 'Rendimiento deportivo', 'Salud lumbar', 'Postura y movilidad'],
  sports: ['surf', 'rugby', 'boxeo', 'futbol'],
};
export const DEFAULT_SETTINGS = { theme: 'dark', units: 'kg', restAuto: true, restSound: true, restVibrate: true, aiOptIn: false, priorities: DEFAULT_PRIORITIES, onboarded: false };

export async function load() {
  await db.openDb();
  await db.runMigrations();
  S.profile = await db.kvGet('profile', null);
  S.settings = { ...DEFAULT_SETTINGS, ...(await db.kvGet('settings', {})) };
  S.settings.priorities = { ...DEFAULT_PRIORITIES, ...(S.settings.priorities || {}) };
  S.deviceDaily = await db.kvGet('deviceDaily', {});
  for (const k of ['cycles', 'workouts', 'activities', 'symptoms', 'checkins', 'body', 'weekplans', 'changelog', 'reports', 'customExercises']) S[k] = await db.all(k);
  S.photos = (await db.all('photos')).map((p) => ({ id: p.id, date: p.date, note: p.note }));
  registerCustom(S.customExercises);
  S.workouts.sort((a, b) => (a.date < b.date ? -1 : 1));
  S.ready = true;
  return S;
}

export const activeCycle = () => S.cycles.filter((c) => c.status === 'activo' || c.status === 'pausado').sort((a, b) => (a.startDate < b.startDate ? 1 : -1))[0] || null;
export const priorities = () => S.settings.priorities;

export async function saveProfile(p) { S.profile = p; await db.kvSet('profile', p); }
export async function saveSettings(s) { S.settings = s; await db.kvSet('settings', s); }

export async function upsert(store, obj) {
  await db.put(store, obj);
  const arr = S[store];
  const key = db.STORES[store].keyPath;
  const i = arr.findIndex((x) => x[key] === obj[key]);
  if (i >= 0) arr[i] = obj; else arr.push(obj);
  return obj;
}
export async function remove(store, key) {
  await db.del(store, key);
  const kp = db.STORES[store].keyPath;
  S[store] = S[store].filter((x) => x[kp] !== key);
}

export async function logChange(summary, reason = '', details = null) {
  return upsert('changelog', { id: uid('ch'), date: new Date().toISOString(), summary, reason, details });
}

export async function createFirstCycle(startDate) {
  const c = newCycle({ number: 1, startDate, priorities: S.settings.priorities });
  await upsert('cycles', c);
  await logChange('Inicio del Ciclo 1', 'Programa inicial de 8 semanas');
  return c;
}

export async function saveSymptom(entry) {
  const prev = S.symptoms.filter((s) => s.date < entry.date).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const pre = entry.workoutId ? S.symptoms.find((s) => s.workoutId === entry.workoutId && s.moment === 'pre') : S.symptoms.filter((s) => s.moment === 'pre' && s.date.slice(0, 10) === ymd(new Date(entry.date))).pop();
  const c = classifySymptoms(entry, { previous: prev, pre });
  const rec = { id: entry.id || uid('s'), ...entry, light: c.light, urgent: c.urgent, reasons: c.reasons, actions: c.actions };
  await upsert('symptoms', rec);
  return rec;
}

export async function saveCheckin(date, patch) {
  const cur = S.checkins.find((c) => c.date === date) || { date };
  return upsert('checkins', { ...cur, ...patch, date });
}

export function dataBundle() {
  return { profile: S.profile, priorities: S.settings.priorities, workouts: S.workouts, activities: S.activities, symptoms: S.symptoms, checkins: S.checkins, body: S.body, weekplans: S.weekplans, changelog: S.changelog };
}

/** Devuelve el plan de la semana (creándolo con la disponibilidad ideal si no existe) ya reconciliado. */
export async function ensureWeekPlan(ws, todayStr) {
  let plan = S.weekplans.find((p) => p.weekStart === ws);
  const cycle = activeCycle();
  if (!plan && cycle && cycle.status === 'activo' && !isCycleOver(cycle, ws)) {
    const prev = S.weekplans.filter((p) => p.weekStart < ws).sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1))[0];
    const avail = prev?.availability?.keepNext ? { ...prev.availability } : { n: S.profile?.gymDaysIdeal ?? 3 };
    delete avail.days; // los días se reeligen según actividades de esa semana
    plan = buildWeekPlan(ws, avail, { cycle, workouts: S.workouts, activities: S.activities, priorities: priorities(), today: todayStr });
    plan.auto = true;
    await upsert('weekplans', plan);
  }
  return plan ? reconcilePlan(plan, S.workouts, todayStr) : null;
}

export function currentWeekStart() { return weekStart(ymd()); }
