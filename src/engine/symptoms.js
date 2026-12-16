// Semáforo lumbar orientativo. NO diagnostica ni reemplaza a un médico/kinesiólogo.
// Considera dolor, rigidez, irradiación, evolución, fuerza, sensibilidad y respuesta posterior.
// Reglas documentadas en docs/REGLAS.md §Semáforo lumbar.

export const RADIATION = {
  no: { label: 'No', level: 0 },
  gluteo: { label: 'Hasta el glúteo', level: 1 },
  muslo: { label: 'Hasta el muslo (arriba de la rodilla)', level: 2 },
  rodilla_abajo: { label: 'Debajo de la rodilla / pie', level: 3 },
};

export const MOMENTS = {
  general: 'Registro general', pre: 'Antes de entrenar', durante: 'Durante el entrenamiento',
  post: 'Al terminar', horas: 'Unas horas después', dia_sig: 'Al día siguiente',
};

/**
 * Clasifica un registro de síntomas.
 * entry: {pain, stiffness, radiation, numbness, weakness, saddle, sphincter, progressiveWeakness, moment}
 * ctx: {pre (registro pre-entreno del mismo día), previous (último registro anterior), baselinePain}
 * Devuelve {light: 'verde'|'amarillo'|'rojo', urgent, reasons[], actions[]}
 */
export function classifySymptoms(entry, ctx = {}) {
  const reasons = []; const actions = [];
  const pain = num(entry.pain), stiff = num(entry.stiffness);
  const rad = RADIATION[entry.radiation || 'no']?.level ?? 0;
  const base = ctx.baselinePain ?? 0;

  // ---------- Señales de alarma (urgente) ----------
  if (entry.saddle || entry.sphincter || entry.progressiveWeakness) {
    if (entry.saddle) reasons.push('Adormecimiento o pérdida de sensibilidad en la zona genital/perineal ("silla de montar").');
    if (entry.sphincter) reasons.push('Cambios en el control de la vejiga o el intestino.');
    if (entry.progressiveWeakness) reasons.push('Pérdida de fuerza progresiva en la pierna o el pie.');
    return {
      light: 'rojo', urgent: true, reasons,
      actions: ['BUSCÁ ATENCIÓN MÉDICA URGENTE (guardia/emergencias) hoy mismo. Estos signos pueden indicar compromiso neurológico que requiere evaluación inmediata.', 'No entrenes.'],
    };
  }

  let light = 'verde';
  const up = (l) => { if (l === 'rojo' || (l === 'amarillo' && light === 'verde')) light = l; };

  // ---------- Rojo (suspender y consultar) ----------
  if (entry.weakness) { up('rojo'); reasons.push('Debilidad nueva en la pierna.'); }
  if (entry.numbness && rad >= 2) { up('rojo'); reasons.push('Hormigueo/adormecimiento con dolor irradiado.'); }
  if (rad >= 3) { up('rojo'); reasons.push('Dolor irradiado por debajo de la rodilla.'); }
  if (pain >= 7) { up('rojo'); reasons.push(`Dolor lumbar alto (${pain}/10).`); }
  if (ctx.previous && radLevel(ctx.previous) >= 1 && rad > radLevel(ctx.previous)) { up('rojo'); reasons.push('La irradiación se extiende más lejos que en el registro anterior (empeoramiento).'); }
  if (entry.moment === 'dia_sig' && ctx.pre && pain >= num(ctx.pre.pain) + 3) { up('rojo'); reasons.push('Al día siguiente el dolor está 3+ puntos por encima del previo al entrenamiento.'); }

  // ---------- Amarillo (modificar) ----------
  if (pain >= 3 && pain < 7) { up('amarillo'); reasons.push(`Dolor lumbar moderado (${pain}/10).`); }
  if (rad >= 1 && rad < 3) { up('amarillo'); reasons.push(`Dolor irradiado (${RADIATION[entry.radiation].label.toLowerCase()}).`); }
  if (entry.numbness && rad < 2) { up('amarillo'); reasons.push('Hormigueo aislado.'); }
  if (stiff >= 6) { up('amarillo'); reasons.push(`Rigidez alta (${stiff}/10).`); }
  if (ctx.pre && (entry.moment === 'post' || entry.moment === 'durante') && pain >= num(ctx.pre.pain) + 2) { up('amarillo'); reasons.push('El dolor aumentó 2+ puntos durante la sesión.'); }
  if (entry.moment === 'dia_sig' && ctx.pre && pain > num(ctx.pre.pain) && pain >= base + 2) { up('amarillo'); reasons.push('Al día siguiente estás peor que antes de entrenar.'); }

  if (light === 'verde') {
    reasons.push(pain <= 2 ? `Dolor bajo (${pain}/10) sin irradiación ni empeoramiento.` : 'Sin signos de empeoramiento.');
    actions.push('Actividad tolerada: seguí con el plan.');
    if (stiff >= 3) actions.push('La rigidez al enfriarte es común: calentamiento completo, abrigarte al terminar y 5 min de caminata/gato-camello pueden ayudar.');
  } else if (light === 'amarillo') {
    actions.push('Modificá: reducí carga (~20 %) y/o volumen, quitá o adaptá ejercicios con demanda lumbar (prensa profunda, búlgara, extensión 45°, leñador) y reemplazalos por alternativas tolerables (bird dog, plancha lateral, puente).');
    actions.push('Mantené movimiento suave (caminar) y registrá cómo estás unas horas después y al día siguiente.');
    actions.push('Si se mantiene amarillo 3+ días o empeora, consultá con tu kinesiólogo/médico.');
  } else {
    actions.push('Suspendé el entrenamiento de fuerza de hoy (podés caminar suave si no aumenta los síntomas).');
    actions.push('Consultá con un médico o kinesiólogo antes de retomar cargas.');
  }
  return { light, urgent: false, reasons, actions };
}

function num(x) { return x == null || x === '' ? 0 : Number(x); }
function radLevel(e) { return RADIATION[e.radiation || 'no']?.level ?? 0; }

/** Estado lumbar actual: el registro más reciente de las últimas 72 h (si existe). */
export function currentLumbarState(symptoms, now = new Date()) {
  const recent = symptoms
    .filter((s) => (now - new Date(s.date)) / 3600000 <= 72)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  if (!recent.length) return { light: 'desconocido', entry: null, reasons: ['Sin registros recientes de síntomas.'] };
  const e = recent[0];
  const prev = symptoms.filter((s) => s.date < e.date).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const c = classifySymptoms(e, { previous: prev });
  // Si hubo un rojo en las últimas 48 h y no hay registro posterior verde, se mantiene la precaución.
  const red48 = recent.find((s) => s.light === 'rojo' && (now - new Date(s.date)) / 3600000 <= 48);
  if (red48 && c.light !== 'rojo' && !recent.some((s) => s.date > red48.date && s.light === 'verde')) {
    return { ...c, light: 'amarillo', entry: e, reasons: [...c.reasons, 'Hubo un registro rojo en las últimas 48 h: se mantiene precaución hasta registrar un estado verde.'] };
  }
  return { ...c, entry: e };
}

/** Ejercicios con molestias registradas (para informes y tolerancia individual). */
export function exerciseTolerance(workouts) {
  const t = {};
  for (const w of workouts) for (const e of w.exercises || []) {
    const done = (e.sets || []).filter((s) => s.done && !s.warm);
    if (!done.length) continue;
    t[e.ex] ??= { sessions: 0, pain: 0 };
    t[e.ex].sessions++;
    if (e.pain || done.some((s) => s.pain)) t[e.ex].pain++;
  }
  return t;
}
