// Asistente conversacional por reglas locales (funciona sin conexión, sin IA externa).
// parse(): interpreta el mensaje. respond(): consulta tus registros y propone acciones
// que SIEMPRE requieren tu confirmación en la interfaz.

import { addDays, ymd, dowIndex, DOW, weekStart, fmtDate, round } from '../util.js';
import { ACTIVITIES, INTENSITY, activityInfo } from '../data/activities.js';
import { MUSCLES } from '../data/muscles.js';
import { whatToday, programWeek } from './planner.js';
import { dayEnergy } from './energy.js';
import { completeActivity, learnedResponse } from './estimate.js';
import { muscleFatigue } from './load.js';
import { exerciseHistory } from './progression.js';
import { getExercise } from '../data/exercises.js';

const NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, noventa: 90, ningun: 0, ninguno: 0, cero: 0 };

export function norm(t) {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[¿?¡!.,;]/g, ' ').replace(/\s+/g, ' ').trim();
}
function wordNum(w) { return /^\d+$/.test(w) ? Number(w) : NUM[w]; }

const SPORT_WORDS = {
  rugby: ['rugby', 'partido de rugby'], boxeo: ['boxeo', 'box', 'boxie', 'sparring'], surf: ['surf', 'surfee', 'surfie', 'surfear'],
  futbol: ['futbol', 'fulbo', 'futbol 5', 'picado'], running: ['running', 'corri', 'correr', 'trote', 'trotar', 'corrida', 'sali a correr'],
  caminata: ['camine', 'caminata', 'caminar'], ciclismo: ['bici', 'ciclismo', 'pedalee'], natacion: ['nade', 'natacion', 'nadar', 'pileta'],
  padel: ['padel'], tenis: ['tenis'], funcional: ['funcional', 'crossfit'], movilidad: ['yoga', 'movilidad', 'estiramientos'],
};
const MUSCLE_WORDS = {
  deltoide_ant: ['hombro', 'hombros'], pecho: ['pecho', 'pectoral'], dorsales: ['dorsal', 'dorsales', 'espalda alta'], cuadriceps: ['cuadriceps', 'piernas', 'muslos'],
  isquios: ['isquio', 'isquios', 'femoral'], gluteo_mayor: ['gluteo', 'gluteos', 'cola'], gemelos: ['gemelo', 'gemelos', 'pantorrilla'], biceps: ['biceps', 'brazos'], triceps: ['triceps'], oblicuos: ['oblicuos', 'abdomen', 'core'],
};

export function parseDuration(t) {
  let m;
  if (/hora y media/.test(t)) { const h = t.match(/(\w+) hora y media/); return ((h && wordNum(h[1])) || 1) * 60 + 30; }
  if (/media hora/.test(t)) return 30;
  if ((m = t.match(/(\d+)\s*h(?:s|oras?)?\s*(\d+)\s*(?:m|min|minutos)?\b/))) return Number(m[1]) * 60 + Number(m[2]);
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:h|hs|hora|horas)\b/))) return Math.round(parseFloat(m[1]) * 60);
  if ((m = t.match(/\b(\w+)\s+horas?\b/)) && wordNum(m[1]) != null) return wordNum(m[1]) * 60;
  if ((m = t.match(/(\d+)\s*(?:m|min|mins|minutos)\b/))) return Number(m[1]);
  if ((m = t.match(/\b(\w+(?: y cinco)?)\s+minutos\b/))) { const w = m[1].split(' '); const v = wordNum(w[0]); if (v != null) return v + (w[2] === 'cinco' ? 5 : 0); }
  return null;
}

/** Fecha mencionada. past: tiempo verbal pasado */
export function parseDate(t, today, past) {
  if (/\banteayer\b/.test(t)) return addDays(today, -2);
  if (/\bayer\b/.test(t)) return addDays(today, -1);
  if (/pasado manana/.test(t)) return addDays(today, 2);
  if (/\bmanana\b/.test(t) && !/de manana|a la manana|esta manana/.test(t)) return addDays(today, 1);
  const days = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
  for (let i = 0; i < 7; i++) {
    if (new RegExp('\\b' + days[i] + '\\b').test(t)) {
      const cur = dowIndex(today);
      let delta = i - cur;
      if (past) { if (delta > 0) delta -= 7; } else if (delta < 0) delta += 7;
      return addDays(today, delta);
    }
  }
  if (/\bhoy\b/.test(t)) return today;
  return null;
}

function allDates(t, today) {
  const days = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
  const out = [];
  const re = /\b(manana|hoy|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/g;
  let m;
  while ((m = re.exec(t))) {
    if (m[1] === 'hoy') out.push(today);
    else if (m[1] === 'manana') out.push(addDays(today, 1));
    else { const i = days.indexOf(m[1]); let d = i - dowIndex(today); if (d < 0) d += 7; out.push(addDays(today, d)); }
  }
  return out;
}

const PAST = /\b(jugue|hice|corri|fui|entrene|nade|surfee|surfie|camine|pedalee|tuve|estuve|sali|termine|boxee|meti)\b|\bayer\b|\banteayer\b/;

export function parse(text, today = ymd()) {
  const t = norm(text);
  const out = { raw: text, t, intent: 'desconocido' };
  const past = PAST.test(t);
  let sport = null;
  for (const [k, words] of Object.entries(SPORT_WORDS)) if (words.some((w) => new RegExp('\\b' + w + '\\b').test(t))) { sport = k; break; }
  const minutes = parseDuration(t);
  const date = parseDate(t, today, past);

  if (/(sangre|orina|esfinter|no controlo|perineal|genital|entrepierna).*?(adormec|hormigue|no siento|perd)|(adormec|hormigue|no siento).*(entrepierna|genital|perineal)|perdi(da)? (de )?fuerza/.test(t)) return { ...out, intent: 'alarma' };
  if (/(duele|dolor|molest|rigid|contractur|ciatic|tirante).*(espalda|lumbar|cintura|ciatic|pierna)|(espalda baja|lumbar|ciatica).*(duele|dolor|molest|rigid)/.test(t)) return { ...out, intent: 'dolor_lumbar' };
  if (/(viaje|vacaciones|me voy)/.test(t) && !sport) {
    const w = t.match(/(\w+)\s+semanas?/); const weeks = w ? wordNum(w[1]) || 1 : 1;
    return { ...out, intent: 'viaje', weeks, start: date || today };
  }
  if (/(pasa|pasame|move|movela|movelo|cambia|cambiame|mueve)\b.*\b(rutina|sesion|entreno|entrenamiento|gimnasio|gym)?/.test(t) && allDates(t, today).length >= 2) {
    const [from, to] = allDates(t, today); return { ...out, intent: 'mover_sesion', from, to };
  }
  if (/(no puedo ir|no voy a poder|cancel|suspend)/.test(t)) return { ...out, intent: 'cancelar', date: date || today };
  const daysM = t.match(/(\w+)\s+dias?/);
  if (daysM && /(semana|puedo|voy a poder|entrenar|ir)/.test(t) && wordNum(daysM[1]) != null && !sport) return { ...out, intent: 'dias_semana', n: wordNum(daysM[1]), nextWeek: /proxima semana|semana que viene/.test(t) };
  if (/(cuantas calorias|calorias|kcal|gaste|gasto)/.test(t)) return { ...out, intent: 'calorias', date: date || today };
  if (/(como (estoy|voy) progresando|mi progreso|como vengo|estoy progresando)/.test(t)) return { ...out, intent: 'progreso' };
  if (/(repetir|repito|otro ciclo|nuevo ciclo|volver a empezar).*(programa|ciclo|plan|rutina)|(programa|ciclo).*(repetir|termin)/.test(t)) return { ...out, intent: 'repetir_programa' };
  if (/cuando (me conviene )?(volver|vuelvo|entreno|deberia entrenar)/.test(t)) return { ...out, intent: 'cuando_volver' };
  if (/puedo (hacer|entrenar) (\w+).*(despues|luego).*(correr|corrido|running|rugby|boxeo|surf|futbol|partido)/.test(t)) {
    return { ...out, intent: 'compatibilidad', sport: sport || (/corr/.test(t) ? 'running' : null), target: t.match(/puedo (?:hacer|entrenar) (\w+)/)[1] };
  }
  if (/(que (me conviene )?entreno|que entrenar|que hago hoy|que me conviene entrenar)/.test(t)) return { ...out, intent: 'que_entreno', minutes };
  if (/(muy cansad|agotad|fundid|reventad|sin energia|sin pila|dormi mal|cansad)/.test(t)) return { ...out, intent: 'cansado', level: /(muy|agotad|fundid|reventad)/.test(t) ? 5 : 4 };
  for (const [m, words] of Object.entries(MUSCLE_WORDS)) {
    if (words.some((w) => new RegExp('\\b' + w + '\\b').test(t)) && /(fatigad|cargad|doloridos?|me duelen|me duele|agujeta|destruid|cansad)/.test(t)) {
      return { ...out, intent: 'fatiga_muscular', muscles: m === 'deltoide_ant' ? ['deltoide_ant', 'deltoide_lat', 'deltoide_post'] : [m] };
    }
  }
  if (/(quiero entrenar mas|tengo mas tiempo|mas tiempo|sin limite)/.test(t)) return { ...out, intent: 'tiempo_hoy', minutes: minutes || null, more: true };
  if (sport) {
    let intensity = null;
    if (/(muy suave|re tranqui|muy tranqui)/.test(t)) intensity = 'muy_suave';
    else if (/(suave|tranqui|liviano|recreativ)/.test(t)) intensity = 'suave';
    else if (/(moderad|normal)/.test(t)) intensity = 'moderada';
    else if (/(muy intens|a full|al palo|durisim)/.test(t)) intensity = 'muy_intensa';
    else if (/(intens|fuerte|duro|exigente)/.test(t)) intensity = 'intensa';
    else if (/(maximo|competencia|final)/.test(t)) intensity = 'maxima';
    const competition = /(partido|competencia|torneo|final)/.test(t);
    const unknownDur = /no se cuanto|no recuerdo|ni idea/.test(t);
    const future = !past && (/\b(tengo|voy a|vamos a|el proximo|juego|hay)\b/.test(t) || (date && date > today));
    return { ...out, intent: future ? 'planificar_actividad' : 'registrar_actividad', sport, minutes: unknownDur ? null : minutes, intensity, competition, date: date || today };
  }
  if (minutes && /(tengo|solo|solamente|dispongo|hoy)/.test(t)) return { ...out, intent: 'tiempo_hoy', minutes };
  return out;
}

export const EXAMPLES = [
  'Hoy solamente tengo 30 minutos', 'Ayer jugué dos horas al rugby', 'Mañana tengo boxeo', 'Esta semana solamente puedo entrenar dos días',
  'Hoy me siento muy cansado', 'Me duele la espalda baja', 'Tengo los hombros fatigados', 'Pasame la rutina de mañana al viernes',
  'Me voy de viaje durante una semana', '¿Qué me conviene entrenar hoy?', '¿Puedo hacer piernas después de haber corrido?',
  'Hice surf, pero no sé cuánto duró', '¿Cuántas calorías quemé hoy?', '¿Cómo estoy progresando?', 'Quiero repetir el programa',
];

/**
 * Genera respuesta + acciones propuestas (la UI pide confirmación antes de aplicar).
 * ctx: {now, today, profile, cycle, workouts, activities, symptoms, checkins, weekplan, priorities}
 */
export function respond(p, ctx) {
  const today = ctx.today; const now = ctx.now;
  const A = (label, kind, payload = {}) => ({ label, kind, payload });
  switch (p.intent) {
    case 'alarma':
      return { reply: '⚠️ Lo que describís puede ser una señal de alarma (pérdida de fuerza, alteraciones de sensibilidad en la zona genital/perineal o del control de esfínteres). Buscá atención médica URGENTE hoy. No entrenes.', urgent: true, actions: [A('Registrar síntomas', 'go', { route: '#/back' })] };
    case 'dolor_lumbar':
      return { reply: 'Registremos cómo estás para darte una recomendación segura. El semáforo tiene en cuenta dolor, rigidez, irradiación, hormigueo y fuerza, no solo el número de dolor.', actions: [A('Registrar síntomas ahora', 'go', { route: '#/back?new=1' })] };
    case 'tiempo_hoy': {
      const w = whatToday({ minutes: p.more ? null : p.minutes, checkin: ctx.checkins.find((c) => c.date === today) }, ctx);
      const txt = p.more ? 'Sin límite de tiempo: se mantiene el programa completo; si sobra tiempo se suma movilidad/estabilidad, no volumen innecesario.' : `Con ${p.minutes} min: ${w.title}${w.estMin ? ` (≈${w.estMin} min)` : ''}.`;
      return { reply: txt + (w.changes?.length ? '\n• ' + w.changes.slice(0, 5).join('\n• ') : ''), actions: [A('Ver y empezar', 'go', { route: `#/today?min=${p.more ? 0 : p.minutes}` })] };
    }
    case 'registrar_actividad': case 'planificar_actividad': {
      const planned = p.intent === 'planificar_actividad';
      const act = completeActivity({ type: p.sport, durationMin: p.minutes, intensity: p.intensity || (p.competition ? 'intensa' : null), competition: p.competition }, ctx.activities);
      const start = (p.date || today) + (planned ? 'T18:00:00' : 'T10:00:00');
      const info = activityInfo(p.sport);
      const learn = learnedResponse(p.sport, ctx.activities, ctx.symptoms);
      let reply = `${planned ? 'Planificar' : 'Registrar'}: ${info.name} el ${fmtDate(p.date || today)} · ${act.durationMin} min · ${INTENSITY[act.intensity].label.toLowerCase()}.`;
      if (act.estimationNotes.length) reply += '\n' + act.estimationNotes.join(' ') + ` (confianza ${act.confidence}).`;
      if (learn && learn.lumbarRate >= 0.3) reply += `\nEn tus registros, ${Math.round(learn.lumbarRate * 100)} % de las veces hubo molestias lumbares después de ${info.name.toLowerCase()}. ¿Cómo está tu espalda hoy?`;
      return { reply, actions: [A(planned ? 'Confirmar planificación' : 'Confirmar registro', 'log_activity', { ...act, start, date: start, planned, source: planned ? 'planificado' : 'manual' }), A('Editar antes', 'go', { route: `#/log?type=${p.sport}` })] };
    }
    case 'dias_semana': {
      const ws = p.nextWeek ? addDays(weekStart(today), 7) : weekStart(today);
      return { reply: `Planificar ${p.n} día(s) de gimnasio para la semana del ${fmtDate(ws)}. ${p.n >= 4 ? 'Más días no implica más volumen: se redistribuye.' : p.n <= 2 ? 'Se priorizan tus puntos débiles.' : ''}`, actions: [A('Ver propuesta de semana', 'go', { route: `#/calendar?ws=${ws}&n=${p.n}` })] };
    }
    case 'cansado':
      return { reply: 'Registro tu cansancio en el check-in de hoy y recalculo la recomendación (sesión reducida o descanso si corresponde).', actions: [A('Registrar y recalcular', 'checkin', { fatigue: p.level, energy: 6 - p.level }), A('Abrir check-in completo', 'go', { route: '#/body?checkin=1' })] };
    case 'fatiga_muscular': {
      const names = p.muscles.map((m) => MUSCLES[m].name).join(', ');
      return { reply: `Anoto fatiga en ${names}. La recomendación de hoy evitará cargar esos grupos si hay alternativa.`, actions: [A('Registrar y ver recomendación', 'soreness', { muscles: p.muscles })] };
    }
    case 'mover_sesion':
      return { reply: `Propuesta: mover la sesión del ${fmtDate(p.from)} al ${fmtDate(p.to)}. Te muestro el análisis antes de aplicar.`, actions: [A('Ver análisis', 'go', { route: `#/calendar?move=${p.from}&to=${p.to}` })] };
    case 'cancelar':
      return { reply: `Cancelar la sesión del ${fmtDate(p.date)}: no se acumulan las series perdidas; te propongo cómo reubicarla.`, actions: [A('Ver propuesta', 'go', { route: `#/calendar?cancel=${p.date}` })] };
    case 'viaje': {
      const ws = weekStart(p.start);
      return { reply: `Viaje de ${p.weeks} semana(s): marco 0 días de gimnasio desde la semana del ${fmtDate(ws)}, con rutinas breves de movilidad/lumbar opcionales. El ciclo se puede pausar para que esas semanas no cuenten.`, actions: [A('Pausar ciclo y marcar semanas', 'travel', { weekStart: ws, weeks: p.weeks }), A('Solo marcar 0 días', 'go', { route: `#/calendar?ws=${ws}&n=0` })] };
    }
    case 'que_entreno':
      return { reply: 'Abro el asistente «¿Qué entreno hoy?» con tus datos actuales.', actions: [A('Abrir', 'go', { route: '#/today' + (p.minutes ? `?min=${p.minutes}` : '') })] };
    case 'compatibilidad': {
      const fat = muscleFatigue(now, ctx.workouts, ctx.activities);
      const legsF = Math.max(fat.cuadriceps.value, fat.isquios.value, fat.gemelos.value);
      const target = /pierna|gluteo/.test(p.target) ? 'piernas' : p.target;
      let reply = `Sí, se puede, con criterio: la interferencia del trabajo aeróbico sobre la hipertrofia es pequeña cuando se separan las sesiones (Schumann 2022). `;
      if (target === 'piernas') reply += legsF >= 0.7 ? `Hoy tus piernas tienen fatiga alta (${round(legsF, 2)}): hacé la sesión de piernas con -1 serie y RIR +1, o esperá 24 h.` : `Tu fatiga de piernas estimada es ${legsF < 0.3 ? 'baja' : 'moderada'}: podés hacerla; si la carrera fue larga o intensa, idealmente separalas 6 h o más.`;
      return { reply, actions: [A('Ver «¿Qué entreno hoy?»', 'go', { route: '#/today' })] };
    }
    case 'cuando_volver': {
      const w = whatToday({ minutes: null, checkin: ctx.checkins.find((c) => c.date === today) }, ctx);
      const next = ctx.weekplan?.days.find((d) => d.date >= today && d.items.some((i) => i.kind === 'gym' && i.status === 'planificado'));
      let reply = w.type === 'gym' || w.type === 'reducida' ? `Hoy ya podés entrenar: ${w.title}.` : `Hoy: ${w.title}. ${w.justification.slice(0, 2).join(' ')}`;
      if (next) reply += ` Próxima sesión planificada: ${next.items.find((i) => i.kind === 'gym').name} (${fmtDate(next.date)}).`;
      return { reply, actions: [A('Ver detalle', 'go', { route: '#/today' })] };
    }
    case 'calorias': {
      const ci = ctx.checkins.find((c) => c.date === p.date);
      const e = dayEnergy(p.date, now, { profile: ctx.profile, activities: ctx.activities, workouts: ctx.workouts, steps: ci?.steps ?? null });
      const isToday = p.date === today;
      return { reply: `${isToday ? 'Hasta ahora' : 'Ese día'}: ${e.accrued.total} kcal totales (${e.accrued.active} activas).${isToday ? ` Proyección al final del día: ${e.projected.total} kcal (rango ${e.range[0]}-${e.range[1]}).` : ''} Confianza ${e.confidence}: son estimaciones, no mediciones.`, actions: [A('Ver desglose', 'go', { route: '#/energy' })] };
    }
    case 'progreso': {
      const main = ['hip_thrust', 'press_inclinado_mancuernas', 'jalon_pecho', 'vuelos_posteriores_maquina'];
      const lines = main.map((id) => { const h = exerciseHistory(ctx.workouts, id); if (h.length < 2) return null; const a = h[0], b = h[h.length - 1]; return `${getExercise(id).name}: ${a.e1rm} → ${b.e1rm} kg 1RM est. (${b.e1rm >= a.e1rm ? '+' : ''}${round(((b.e1rm - a.e1rm) / a.e1rm) * 100, 1)} %)`; }).filter(Boolean);
      return { reply: lines.length ? lines.join('\n') : 'Todavía no hay suficiente historial (2+ sesiones por ejercicio).', actions: [A('Ver estadísticas', 'go', { route: '#/stats' })] };
    }
    case 'repetir_programa':
      return { reply: 'Te muestro el informe del ciclo y las 4 opciones (repetir, optimizar, nuevo programa o descarga) con mi recomendación. La decisión es tuya.', actions: [A('Ver ciclos', 'go', { route: '#/cycles' })] };
    default:
      return { reply: 'No entendí del todo. Probá con frases como:\n• ' + EXAMPLES.slice(0, 6).join('\n• '), actions: [] };
  }
}

export { ACTIVITIES, programWeek, DOW };
