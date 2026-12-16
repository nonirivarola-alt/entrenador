// Programa inicial de 8 semanas: full body con énfasis diferenciado, 3 días/semana.
// Justificación completa en docs/PROGRAMA.md.
//
// slot = { ex, sets, reps:[min,max], rir, rest (s), warm (series de aproximación), prio (bool:
//          recibe +1 serie en el bloque de acumulación), role: 'principal'|'complementario'|'core' }
// Para ejercicios por tiempo, reps = segundos; para carries, reps = metros.

export const PROGRAM_ID = 'fb-enfasis-v1';

const s = (ex, sets, reps, rir, rest, o = {}) => ({ ex, sets, reps, rir, rest, warm: 0, prio: false, role: 'complementario', ...o });

export const BASE_SESSIONS = {
  A: {
    key: 'A', name: 'A · Glúteo, pecho superior y oblicuos',
    focus: ['gluteo_mayor', 'gluteo_medio', 'pecho', 'oblicuos', 'deltoide_post'],
    slots: [
      s('hip_thrust', 3, [6, 10], 2, 150, { warm: 2, prio: true, role: 'principal' }),
      s('press_inclinado_mancuernas', 3, [6, 10], 2, 150, { warm: 2, prio: true, role: 'principal' }),
      s('prensa_45', 3, [8, 12], 2, 120, { warm: 1, role: 'principal' }),
      s('pullover_polea', 3, [10, 15], 1, 90, { prio: true, _pair: 'A1' }),
      s('abduccion_maquina', 3, [12, 20], 1, 60, { prio: true, _pair: 'A1' }),
      s('aperturas_polea', 3, [10, 15], 1, 75, { _pair: 'A2' }),
      s('curl_femoral_sentado', 3, [8, 12], 1, 90, { _pair: 'A2' }),
      s('laterales_mancuerna', 3, [12, 20], 1, 60, { prio: true, _pair: 'A3' }),
      s('talones_sentado', 2, [10, 15], 1, 60, { _pair: 'A3' }),
      s('vuelos_posteriores_polea', 2, [12, 20], 1, 60, { _pair: 'A4' }),
      s('pallof_press', 3, [10, 12], 2, 60, { role: 'core', _pair: 'A4' }),
      s('plancha_lateral', 2, [20, 40], 2, 45, { role: 'core' }),
    ],
  },
  B: {
    key: 'B', name: 'B · Dorsales, deltoides y espalda baja',
    focus: ['dorsales', 'espalda_alta', 'deltoide_post', 'deltoide_lat', 'pecho', 'lumbar', 'biceps'],
    slots: [
      s('jalon_pecho', 3, [6, 10], 2, 120, { warm: 2, prio: true, role: 'principal' }),
      s('remo_apoyo_pecho', 3, [8, 12], 2, 120, { warm: 1, role: 'principal' }),
      s('press_pecho_maquina', 3, [6, 10], 2, 120, { warm: 1, prio: true, role: 'principal' }),
      s('laterales_polea', 4, [10, 15], 1, 60, { prio: true, _pair: 'B1' }),
      s('curl_inclinado', 3, [8, 12], 1, 75, { _pair: 'B1' }),
      s('vuelos_posteriores_maquina', 3, [12, 20], 1, 60, { prio: true, _pair: 'B2' }),
      s('triceps_overhead_polea', 2, [10, 15], 1, 60, { _pair: 'B2' }),
      s('hiperextension_45', 2, [10, 15], 3, 90, { role: 'core', prio: true }),
      s('dead_bug', 2, [8, 10], 2, 45, { role: 'core' }),
    ],
  },
  C: {
    key: 'C', name: 'C · Full body: glúteo, pecho, dorsal y oblicuos',
    focus: ['gluteo_mayor', 'cuadriceps', 'pecho', 'dorsales', 'deltoide_lat', 'deltoide_post', 'oblicuos'],
    slots: [
      s('sentadilla_bulgara', 3, [8, 12], 2, 120, { warm: 1, prio: true, role: 'principal' }),
      s('press_plano_mancuernas', 3, [6, 10], 2, 120, { warm: 1, prio: true, role: 'principal' }),
      s('jalon_unilateral_polea', 3, [10, 12], 1, 90, { prio: true, _pair: 'C4' }),
      s('pull_through', 3, [10, 15], 2, 90, { _pair: 'C1' }),
      s('laterales_mancuerna', 3, [12, 20], 1, 60, { prio: true, _pair: 'C1' }),
      s('face_pull', 3, [12, 15], 1, 60, { _pair: 'C2' }),
      s('extension_cuadriceps', 2, [10, 15], 1, 75, { _pair: 'C2' }),
      s('abduccion_polea', 3, [12, 20], 1, 45, { prio: true, _pair: 'C3' }),
      s('curl_polea', 2, [10, 15], 1, 60, { _pair: 'C3' }),
      s('lenador_polea', 3, [10, 12], 2, 60, { role: 'core', _pair: 'C4' }),
      s('suitcase_carry', 2, [20, 30], 2, 60, { role: 'core' }),
    ],
  },
};

// Sesión "D" (solo semanas de 4+ días): recibe 1 serie de cada ejercicio prioritario de A/B/C
// para repartir el MISMO volumen en más días (más frecuencia, sesiones más cortas).
// Sesión "M" (movilidad + lumbar + estabilidad) para días extra o días de descanso activo.
export const MOBILITY_SESSION = {
  key: 'M', name: 'M · Movilidad, estabilidad y salud lumbar (20-30 min)',
  focus: ['lumbar', 'oblicuos', 'abdomen'],
  slots: [
    s('caminata_suave', 1, [300, 600], 5, 0, { role: 'core' }),
    s('cat_camel', 1, [6, 8], 5, 0, { role: 'core' }),
    s('rotacion_toracica', 2, [6, 8], 5, 0, { role: 'core' }),
    s('movilidad_90_90', 2, [6, 8], 5, 0, { role: 'core' }),
    s('flexor_cadera', 2, [30, 45], 5, 0, { role: 'core' }),
    s('bird_dog', 2, [6, 8], 3, 30, { role: 'core' }),
    s('dead_bug', 2, [6, 8], 3, 30, { role: 'core' }),
    s('plancha_lateral', 2, [15, 30], 3, 30, { role: 'core' }),
    s('puente_gluteo', 2, [10, 15], 3, 45, { role: 'core' }),
  ],
};

// Variantes para semanas con menos días: priorizan puntos débiles (definición explícita y auditable).
export const CONDENSED = {
  1: [{
    key: 'P1', name: 'Sesión única priorizada (full body)',
    focus: ['gluteo_mayor', 'pecho', 'dorsales', 'deltoide_post', 'deltoide_lat', 'oblicuos', 'lumbar'],
    slots: [
      s('hip_thrust', 3, [6, 10], 2, 150, { warm: 2, role: 'principal' }),
      s('press_inclinado_mancuernas', 3, [6, 10], 2, 150, { warm: 2, role: 'principal' }),
      s('jalon_pecho', 3, [6, 10], 2, 120, { warm: 1, role: 'principal' }),
      s('sentadilla_bulgara', 2, [8, 12], 2, 120, { warm: 1 }),
      s('remo_apoyo_pecho', 2, [8, 12], 2, 90),
      s('laterales_polea', 3, [10, 15], 1, 60),
      s('vuelos_posteriores_maquina', 3, [12, 20], 1, 60),
      s('abduccion_maquina', 2, [12, 20], 1, 60),
      s('pallof_press', 2, [10, 12], 2, 45, { role: 'core' }),
      s('hiperextension_45', 2, [10, 15], 3, 60, { role: 'core' }),
    ],
  }],
  2: [
    {
      key: 'X', name: 'X · Full body 1 (glúteo, pecho, dorsal)',
      focus: ['gluteo_mayor', 'gluteo_medio', 'pecho', 'dorsales', 'deltoide_post', 'oblicuos'],
      slots: [
        s('hip_thrust', 4, [6, 10], 2, 150, { warm: 2, role: 'principal' }),
        s('press_inclinado_mancuernas', 4, [6, 10], 2, 150, { warm: 2, role: 'principal' }),
        s('jalon_pecho', 3, [6, 10], 2, 120, { warm: 1, role: 'principal' }),
        s('prensa_45', 2, [8, 12], 2, 120, { warm: 1 }),
        s('curl_femoral_sentado', 2, [8, 12], 1, 90),
        s('vuelos_posteriores_maquina', 3, [12, 20], 1, 60),
        s('abduccion_maquina', 3, [12, 20], 1, 60),
        s('pallof_press', 3, [10, 12], 2, 60, { role: 'core' }),
        s('plancha_lateral', 2, [20, 40], 2, 45, { role: 'core' }),
      ],
    },
    {
      key: 'Y', name: 'Y · Full body 2 (dorsal, hombro, glúteo, pecho)',
      focus: ['dorsales', 'espalda_alta', 'deltoide_lat', 'deltoide_post', 'gluteo_mayor', 'pecho', 'lumbar'],
      slots: [
        s('sentadilla_bulgara', 3, [8, 12], 2, 120, { warm: 1, role: 'principal' }),
        s('press_pecho_maquina', 3, [6, 10], 2, 120, { warm: 1, role: 'principal' }),
        s('remo_apoyo_pecho', 3, [8, 12], 2, 120, { warm: 1, role: 'principal' }),
        s('jalon_unilateral_polea', 3, [10, 12], 1, 90),
        s('laterales_polea', 4, [10, 15], 1, 60),
        s('face_pull', 3, [12, 15], 1, 60),
        s('curl_inclinado', 3, [8, 12], 1, 75),
        s('hiperextension_45', 2, [10, 15], 3, 90, { role: 'core' }),
        s('lenador_polea', 3, [10, 12], 2, 60, { role: 'core' }),
      ],
    },
  ],
};

// Calentamiento estándar (se adapta al tiempo disponible).
export const WARMUP = {
  general: { min: 5, text: 'Caminata inclinada, bici o remo suave: 5-8 min a ritmo de conversación.' },
  mobility: { min: 4, items: ['cat_camel', 'rotacion_toracica', 'movilidad_90_90', 'flexor_cadera'], text: 'Gato-camello 6-8 ciclos, rotación torácica 6/lado, 90/90 6 transiciones, flexor de cadera 30 s/lado (este último sobre todo antes de A y C).' },
  activation: { min: 3, items: ['bird_dog', 'puente_gluteo'], text: 'Bird dog 4-6/lado con 6-8 s de pausa + puente de glúteos 10 reps.' },
  ramp: 'Series de aproximación del primer ejercicio de cada patrón: ~50 % × 8, ~75 % × 4 (y ~90 % × 1-2 si hay 3) del peso de trabajo, con 60-90 s de pausa. No cuentan como series efectivas.',
};
export const COOLDOWN = { min: 4, text: 'Caminata suave 2-3 min + respiración diafragmática boca arriba con piernas elevadas 1-2 min. Si hubo rigidez lumbar: gato-camello 6 ciclos. Abrigate al terminar: tu rigidez aparece cuando el cuerpo se enfría.' };

// Progresión del ciclo (8 semanas). setsDelta se aplica a todos los ejercicios; prioDelta solo a prio:true.
export const WEEK_PHASES = [
  { week: 1, phase: 'Adaptación', setsDelta: -1, prioDelta: 0, rirDelta: 1, note: 'Aprendizaje técnico y elección de cargas. Una serie menos en ejercicios de 3+ series. RIR +1.' },
  { week: 2, phase: 'Adaptación', setsDelta: 0, prioDelta: 0, rirDelta: 1, note: 'Volumen base con RIR +1. Afiná las cargas.' },
  { week: 3, phase: 'Desarrollo', setsDelta: 0, prioDelta: 0, rirDelta: 0, note: 'RIR objetivo. Doble progresión.' },
  { week: 4, phase: 'Desarrollo', setsDelta: 0, prioDelta: 0, rirDelta: 0, note: 'RIR objetivo. Doble progresión.' },
  { week: 5, phase: 'Acumulación', setsDelta: 0, prioDelta: 1, rirDelta: 0, note: '+1 serie en ejercicios de puntos débiles (si la recuperación y los síntomas lo permiten).' },
  { week: 6, phase: 'Acumulación', setsDelta: 0, prioDelta: 1, rirDelta: 0, note: 'Igual que la semana 5.' },
  { week: 7, phase: 'Intensificación', setsDelta: 0, prioDelta: 1, rirDelta: -1, note: 'Aislamientos: última serie a RIR 0-1. Compuestos: RIR 1-2. Nunca fallo en ejercicios con demanda lumbar.' },
  { week: 8, phase: 'Descarga y evaluación', setsDelta: -99, prioDelta: 0, rirDelta: 2, deload: true, note: '≈50 % de las series, RIR 3-4, cargas -10 %. Tests de evaluación e informe del ciclo.' },
];

export function phaseFor(week) {
  return WEEK_PHASES[Math.min(Math.max(week, 1), WEEK_PHASES.length) - 1];
}

/** Aplica la fase de la semana a un slot (devuelve copia). minRir 0. */
export function applyPhase(slot, week, isCore = false) {
  const p = phaseFor(week);
  let sets = slot.sets;
  if (p.deload) sets = Math.max(1, Math.round(slot.sets / 2));
  else {
    if (slot.sets >= 3) sets += p.setsDelta;
    if (slot.prio) sets += p.prioDelta;
  }
  let rir = slot.rir + p.rirDelta;
  // Ejercicios con demanda lumbar o core nunca bajan de RIR 2.
  if (isCore || slot.role === 'core') rir = Math.max(rir, 2);
  rir = Math.max(0, Math.min(5, rir));
  return { ...slot, sets: Math.max(1, sets), rir, phase: p.phase };
}

// Tests de evaluación (semana 8 y al comenzar el primer ciclo).
export const ASSESSMENTS = [
  { id: 't_plancha_lat_d', name: 'Plancha lateral derecha (s, hasta fallo técnico)', unit: 's' },
  { id: 't_plancha_lat_i', name: 'Plancha lateral izquierda (s)', unit: 's' },
  { id: 't_ext_45_iso', name: 'Isométrico de extensión en banco 45° (s, sin dolor)', unit: 's' },
  { id: 't_sentado', name: 'Tiempo sentado sin molestias (min, estimado)', unit: 'min' },
  { id: 't_caminata', name: 'Tiempo caminando sin molestias (min, estimado)', unit: 'min' },
];

export function defaultTemplate() {
  return JSON.parse(JSON.stringify({ programId: PROGRAM_ID, order: ['A', 'B', 'C'], sessions: BASE_SESSIONS }));
}
