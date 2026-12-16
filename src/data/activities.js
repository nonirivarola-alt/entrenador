// Catálogo de deportes/actividades.
// met: MET de referencia para intensidad "moderada" de esa actividad, tomado como orden de
//      magnitud de valores del Compendium of Physical Activities (Ainsworth 2011 / Herrmann 2024).
//      Son valores de referencia poblacionales, NO mediciones tuyas: confianza baja-media.
// rpe: RPE (CR-10) típico cuando no se conoce la intensidad.
// dur: duración típica (min) cuando no se conoce.
// fatigue: perfil orientativo de fatiga localizada (0-1) por grupo muscular.
// impact: impacto articular/contacto (0-3); lumbar: exigencia lumbar orientativa (0-3).
// cardio: exigencia cardiovascular típica (0-3).

export const INTENSITY = {
  muy_suave: { label: 'Muy suave', rpe: 2, metF: 0.6 },
  suave: { label: 'Suave', rpe: 3, metF: 0.8 },
  moderada: { label: 'Moderada', rpe: 5, metF: 1.0 },
  intensa: { label: 'Intensa', rpe: 7, metF: 1.2 },
  muy_intensa: { label: 'Muy intensa', rpe: 8, metF: 1.35 },
  maxima: { label: 'Máximo esfuerzo', rpe: 10, metF: 1.5 },
};
export const INTENSITY_ORDER = ['muy_suave', 'suave', 'moderada', 'intensa', 'muy_intensa', 'maxima'];

export function intensityFromRpe(rpe) {
  let best = 'moderada', d = 99;
  for (const k of INTENSITY_ORDER) { const dd = Math.abs(INTENSITY[k].rpe - rpe); if (dd < d) { d = dd; best = k; } }
  return best;
}

export const ACTIVITIES = {
  rugby: { name: 'Rugby', icon: '🏉', met: 7.5, rpe: 7, dur: 80, cardio: 3, impact: 3, lumbar: 3, legDay: true,
    fatigue: { cuadriceps: 0.8, isquios: 0.8, gluteo_mayor: 0.8, gemelos: 0.6, oblicuos: 0.6, abdomen: 0.5, lumbar: 0.7, dorsales: 0.4, espalda_alta: 0.5, deltoide_ant: 0.3, pecho: 0.3 },
    notes: 'Contacto, sprints y cambios de dirección: fatiga de piernas, glúteos, zona media y espalda; impactos. Evitar tren inferior pesado 24-48 h antes de un partido y el día siguiente.' },
  boxeo: { name: 'Boxeo', icon: '🥊', met: 7.0, rpe: 7, dur: 60, cardio: 3, impact: 1, lumbar: 1,
    fatigue: { deltoide_ant: 0.7, deltoide_lat: 0.5, deltoide_post: 0.4, triceps: 0.6, pecho: 0.4, espalda_alta: 0.4, dorsales: 0.3, oblicuos: 0.6, abdomen: 0.4, gemelos: 0.4 },
    notes: 'Hombros, tríceps, pecho, espalda y zona media; alta exigencia cardiovascular.' },
  surf: { name: 'Surf', icon: '🏄', met: 4.0, rpe: 5, dur: 90, cardio: 2, impact: 1, lumbar: 2,
    fatigue: { dorsales: 0.8, deltoide_post: 0.5, deltoide_lat: 0.4, deltoide_ant: 0.4, triceps: 0.5, espalda_alta: 0.6, lumbar: 0.6, oblicuos: 0.3, cuadriceps: 0.2 },
    notes: 'La remada carga dorsales, hombros y tríceps y mantiene la zona lumbar en extensión sostenida (tolerancia lumbar). Evitá tracción pesada inmediatamente después de una sesión larga.' },
  futbol: { name: 'Fútbol', icon: '⚽', met: 7.0, rpe: 7, dur: 75, cardio: 3, impact: 2, lumbar: 1, legDay: true,
    fatigue: { cuadriceps: 0.7, isquios: 0.7, gluteo_mayor: 0.5, gluteo_medio: 0.5, gemelos: 0.6, oblicuos: 0.3 },
    notes: 'Sprints, cambios de dirección y patadas: piernas e isquios.' },
  running: { name: 'Running', icon: '🏃', met: 9.0, rpe: 6, dur: 40, cardio: 3, impact: 2, lumbar: 1, legDay: true,
    fatigue: { cuadriceps: 0.5, isquios: 0.4, gluteo_mayor: 0.4, gluteo_medio: 0.4, gemelos: 0.7 },
    notes: 'Fatiga de piernas, glúteos y gemelos; impacto repetitivo. Si es largo o intenso, conviene separar de la sesión de piernas.' },
  caminata: { name: 'Caminata', icon: '🚶', met: 3.5, rpe: 2, dur: 40, cardio: 1, impact: 1, lumbar: 0,
    fatigue: { gemelos: 0.1 }, notes: 'Recuperación activa; suele mejorar la tolerancia lumbar.' },
  ciclismo: { name: 'Ciclismo', icon: '🚴', met: 7.0, rpe: 5, dur: 60, cardio: 3, impact: 0, lumbar: 1, legDay: true,
    fatigue: { cuadriceps: 0.6, gluteo_mayor: 0.3, gemelos: 0.3 }, notes: 'Cuádriceps; bajo impacto. Posición flexionada prolongada: observá la zona lumbar.' },
  natacion: { name: 'Natación', icon: '🏊', met: 6.0, rpe: 5, dur: 45, cardio: 3, impact: 0, lumbar: 1,
    fatigue: { dorsales: 0.6, deltoide_ant: 0.4, deltoide_post: 0.3, triceps: 0.4, pecho: 0.3 }, notes: 'Dorsales y hombros; bajo impacto.' },
  padel: { name: 'Pádel', icon: '🎾', met: 6.0, rpe: 5, dur: 75, cardio: 2, impact: 1, lumbar: 2,
    fatigue: { deltoide_ant: 0.4, oblicuos: 0.5, cuadriceps: 0.3, gemelos: 0.4 }, notes: 'Rotación del tronco frecuente.' },
  tenis: { name: 'Tenis', icon: '🎾', met: 7.0, rpe: 6, dur: 75, cardio: 2, impact: 2, lumbar: 2,
    fatigue: { deltoide_ant: 0.4, oblicuos: 0.5, cuadriceps: 0.4, gemelos: 0.5 }, notes: 'Rotación y desplazamientos laterales.' },
  funcional: { name: 'Entrenamiento funcional', icon: '🔥', met: 6.0, rpe: 7, dur: 50, cardio: 3, impact: 2, lumbar: 2,
    fatigue: { cuadriceps: 0.5, gluteo_mayor: 0.5, pecho: 0.3, dorsales: 0.3, abdomen: 0.5, oblicuos: 0.4, deltoide_ant: 0.3 }, notes: 'Muy variable: registrá observaciones.' },
  movilidad: { name: 'Movilidad / yoga suave', icon: '🧘', met: 2.5, rpe: 2, dur: 25, cardio: 0, impact: 0, lumbar: 0,
    fatigue: {}, notes: 'Recuperación.' },
  otro: { name: 'Otra actividad', icon: '➕', met: 5.0, rpe: 5, dur: 45, cardio: 2, impact: 1, lumbar: 1, fatigue: {}, notes: 'Estimación genérica: confianza baja.' },
};

// Gimnasio (para estimación calórica de sesiones de fuerza).
export const GYM_MET = 5.0; // entrenamiento de fuerza tipo hipertrofia con pausas (referencia Compendium, confianza baja)

export function activityInfo(type, custom = []) {
  const c = custom.find((x) => x.id === type);
  if (c) return c;
  return ACTIVITIES[type] || { ...ACTIVITIES.otro, name: type };
}
