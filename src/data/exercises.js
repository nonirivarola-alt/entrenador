// Biblioteca de ejercicios con ficha técnica completa.
// muscles: 1 = trabajo directo (motor principal), 0.5 = indirecto (sinergista relevante).
// lumbar (tolerancia orientativa para antecedente de hernia L5-S1 resuelta):
//   tolerable  -> actualmente tolerable con buena técnica
//   modificar  -> tolerable con modificaciones indicadas
//   progresivo -> incorporar progresivamente (empezar liviano, controlar respuesta)
//   evitar     -> conviene evitar temporalmente
//   evaluar    -> requiere evaluación profesional previa (tu indicación actual: sin sentadilla
//                 ni peso muerto con peso libre)
// log: cómo se registra -> peso_reps | reps | tiempo | peso_distancia
// Los videos NO son enlaces a videos concretos inventados: se genera una búsqueda en YouTube
// con el nombre técnico del ejercicio para que elijas una fuente confiable.

export const LUMBAR_TIERS = {
  tolerable: { label: 'Tolerable', color: 'green', desc: 'Actualmente tolerable con buena técnica.' },
  modificar: { label: 'Con modificaciones', color: 'yellow', desc: 'Tolerable aplicando las modificaciones indicadas.' },
  progresivo: { label: 'Incorporar progresivamente', color: 'blue', desc: 'Empezar con poca carga y aumentar según respuesta.' },
  evitar: { label: 'Evitar temporalmente', color: 'orange', desc: 'Relación beneficio/riesgo desfavorable por ahora.' },
  evaluar: { label: 'Requiere evaluación profesional', color: 'red', desc: 'Reincorporar solo con aval de médico o kinesiólogo.' },
};

export const EQUIPMENT = {
  maquina: 'Máquina', polea: 'Polea', mancuernas: 'Mancuernas', barra: 'Barra', smith: 'Smith',
  banco: 'Banco', peso_corporal: 'Peso corporal', banda: 'Banda elástica',
};

export const PATTERNS = {
  extension_cadera: 'Extensión de cadera', bisagra: 'Bisagra de cadera', rodilla: 'Dominante de rodilla',
  empuje_h: 'Empuje horizontal', empuje_inc: 'Empuje inclinado', traccion_v: 'Tracción vertical',
  traccion_h: 'Tracción horizontal', aislamiento: 'Aislamiento', anti_rotacion: 'Anti-rotación',
  anti_flexion_lat: 'Anti-flexión lateral', anti_extension: 'Anti-extensión', rotacion: 'Rotación controlada',
  extension_lumbar: 'Extensión lumbar', carga: 'Acarreo', movilidad: 'Movilidad',
};

const BREATH_STD = 'Inhalá y bloqueá suavemente el abdomen (bracing ~30-50%) antes de la repetición; exhalá de forma controlada al final de la fase concéntrica. No contengas el aire durante series largas.';
const BREATH_CORE = 'Respiración continua y nasal si podés; mantené la tensión abdominal mientras respirás (no bloquees el aire).';
const SPINE_NEUTRAL = 'Columna neutra: pelvis y costillas "apiladas", sin arquear ni redondear la zona lumbar durante el movimiento.';

const E = [];
function ex(o) { E.push({ eq: [], diff: 2, kind: 'fuerza', log: 'peso_reps', step: 2.5, breath: BREATH_STD, spine: SPINE_NEUTRAL, alts: [], adapt: [], cues: [], errors: [], steps: [], ...o }); }

// ======================= TREN INFERIOR / GLÚTEO =======================
ex({
  id: 'hip_thrust', name: 'Hip thrust (máquina o barra con banco)', eq: ['maquina', 'barra', 'banco'], pattern: 'extension_cadera', diff: 2,
  muscles: { gluteo_mayor: 1, isquios: 0.5, gluteo_medio: 0.5, cuadriceps: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Hipertrofia y fuerza del glúteo mayor con mínima carga axial sobre la columna.',
  why: 'Permite cargar mucho la extensión de cadera sin compresión axial ni flexión lumbar; perfil de resistencia máximo en la posición acortada del glúteo, complementario a ejercicios con estiramiento (búlgara, pull-through). Fácil de progresar.',
  tempo: '2-1-1-1', ecc: 'Bajá en 2 s controlando la cadera, sin dejar caer el peso.', con: 'Subí con intención pero sin hiperextender la zona lumbar; pausa de 1 s arriba apretando glúteos.',
  rom: 'Desde cadera flexionada (~90°) hasta cadera neutra (tronco y muslos en línea). No pasar de la línea arqueando la espalda.',
  start: 'Escápulas apoyadas en el borde del banco/respaldo, pies al ancho de cadera, tibias verticales en la posición alta, barra o almohadilla sobre la cadera.',
  steps: ['Ajustá la almohadilla sobre la cadera y apoyá la parte media de la espalda en el respaldo.', 'Llevá el mentón levemente al pecho y las costillas hacia abajo.', 'Empujá el piso con todo el pie (sobre todo el talón) extendiendo la cadera.', 'Arriba: pelvis en leve retroversión, glúteos apretados, rodillas sobre los tobillos.', 'Bajá controlando hasta que la cadera quede por debajo de la línea del banco.'],
  spine: 'Neutra a levemente en retroversión pélvica arriba. La extensión termina en la cadera, no en la zona lumbar.',
  cues: ['"Mirá hacia adelante, no al techo" para evitar hiperextender.', 'Imaginá que acercás el pubis al ombligo al final.', 'Rodillas apuntando a las puntas de los pies (activa glúteo medio).'],
  errors: ['Arquear la espalda baja para "terminar" el movimiento.', 'Pies muy adelante (pasa a isquios) o muy atrás (pasa a cuádriceps).', 'Rebotar abajo.'],
  techFail: 'Cuando ya no podés llegar a cadera neutra sin arquear la zona lumbar o sin perder la pausa arriba.',
  lumbarNote: 'Muy compatible con L5-S1: sin carga axial. Si aparece molestia lumbar, revisá que no estés hiperextendiendo arriba y reducí el rango superior.',
  alts: ['hip_thrust_smith', 'puente_gluteo', 'pull_through'],
  adapt: ['Molestia lumbar: reducí carga 20-30 %, pausa de 2 s arriba con retroversión pélvica.', 'Molestia en cadera: pies algo más separados y puntas abiertas.'],
  video: 'hip thrust técnica correcta',
});
ex({
  id: 'hip_thrust_smith', name: 'Hip thrust en Smith', eq: ['smith', 'banco'], pattern: 'extension_cadera', diff: 2,
  muscles: { gluteo_mayor: 1, isquios: 0.5, gluteo_medio: 0.5, cuadriceps: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Variante estable del hip thrust.', why: 'Mismo estímulo que el hip thrust con barra, con menos estabilización y montaje más rápido.',
  tempo: '2-1-1-1', ecc: 'Bajada en 2 s.', con: 'Subida firme con pausa de 1 s arriba.', rom: 'Cadera flexionada a neutra.',
  start: 'Banco perpendicular al Smith, barra con almohadilla sobre la cadera.', steps: ['Ubicá la barra sobre la cadera.', 'Destrabá la barra extendiendo la cadera.', 'Repetí como el hip thrust.', 'Trabá la barra al terminar.'],
  cues: ['Mentón al pecho, costillas abajo.'], errors: ['Hiperextensión lumbar arriba.'], techFail: 'Pérdida de la extensión completa de cadera sin compensar con la espalda.',
  lumbarNote: 'Igual que hip thrust: muy compatible.', alts: ['hip_thrust', 'puente_gluteo'], adapt: ['Reducí rango superior si molesta la zona lumbar.'], video: 'hip thrust smith machine técnica',
});
ex({
  id: 'puente_gluteo', name: 'Puente de glúteos (piso)', eq: ['peso_corporal', 'barra', 'mancuernas'], pattern: 'extension_cadera', diff: 1,
  muscles: { gluteo_mayor: 1, isquios: 0.5 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Activación y control lumbopélvico; alternativa liviana al hip thrust.', why: 'Rango más corto y menos carga posible: útil en calentamiento, días de molestias o en casa.',
  tempo: '2-2-1-0', ecc: 'Bajada lenta en 2 s.', con: 'Subida controlada, pausa de 2 s arriba.', rom: 'Desde el piso hasta cadera neutra.',
  start: 'Boca arriba, rodillas flexionadas, pies al ancho de cadera.', steps: ['Retroversión pélvica suave (zona lumbar cerca del piso).', 'Empujá con talones y elevá la cadera.', 'Pausa arriba sin arquear.', 'Bajá vértebra por vértebra.'],
  breath: BREATH_CORE, cues: ['Apretá glúteos antes de subir.'], errors: ['Subir arqueando la espalda.', 'Empujar con la punta de los pies.'], techFail: 'Calambre de isquios o pérdida de la retroversión.',
  lumbarNote: 'Muy seguro; ideal para días con síntomas amarillos.', alts: ['hip_thrust'], adapt: ['Versión unilateral para más dificultad sin carga externa.'], video: 'glute bridge técnica',
});
ex({
  id: 'prensa_45', name: 'Prensa de piernas 45°', eq: ['maquina'], pattern: 'rodilla', diff: 2,
  muscles: { cuadriceps: 1, gluteo_mayor: 0.5 }, lumbar: 'modificar', step: 10,
  obj: 'Hipertrofia de cuádriceps y glúteo con la espalda apoyada.', why: 'Alternativa a la sentadilla libre sin carga axial; alto estímulo y fácil de progresar. La modificación clave es limitar el rango para que la pelvis no se despegue del respaldo.',
  tempo: '3-0-1-0', ecc: 'Bajá en 3 s hasta tu rango sin retroversión pélvica.', con: 'Empujá de forma continua sin bloquear las rodillas de golpe.',
  rom: 'Profundidad máxima en la que la zona lumbar y el sacro siguen pegados al respaldo (para la mayoría, rodillas ~90-100°). Pies más altos = más glúteo.',
  start: 'Espalda y glúteos completamente apoyados, pies a la mitad/alto de la plataforma al ancho de hombros.',
  steps: ['Ajustá el respaldo y apoyá toda la espalda.', 'Destrabá los seguros con las piernas extendidas (sin bloquear).', 'Bajá la plataforma controlando hasta tu límite de rango.', 'Empujá con todo el pie hasta casi extender.', 'Volvé a trabar los seguros al final.'],
  spine: 'Sacro y zona lumbar SIEMPRE apoyados. Si la pelvis rota y se despega ("butt wink"), reducí la profundidad.',
  cues: ['Rodillas siguiendo la dirección de los pies.', 'Agarrá las manijas para fijar la cadera.'],
  errors: ['Bajar tanto que la pelvis se despega del respaldo (flexión lumbar bajo carga).', 'Bloquear las rodillas de golpe.', 'Rebotar abajo.'],
  techFail: 'Cuando la pelvis empieza a despegarse, la velocidad cae mucho o las rodillas colapsan hacia adentro.',
  lumbarNote: 'La flexión lumbar con carga al final del rango es el principal riesgo. Marcá tu profundidad segura con una referencia visual y respetala.',
  alts: ['hack_sentadilla', 'sentadilla_bulgara', 'extension_cuadriceps'],
  adapt: ['Molestia lumbar: reducí profundidad y carga, pies más altos.', 'Molestia en rodilla: pies más altos, menos profundidad.'], video: 'leg press 45 técnica correcta espalda apoyada',
});
ex({
  id: 'hack_sentadilla', name: 'Sentadilla hack o péndulo (máquina)', eq: ['maquina'], pattern: 'rodilla', diff: 2,
  muscles: { cuadriceps: 1, gluteo_mayor: 0.5 }, lumbar: 'modificar', step: 10,
  obj: 'Cuádriceps y glúteo con espalda guiada.', why: 'Mucho estímulo en estiramiento para cuádriceps con espalda apoyada. Hay carga axial moderada a través de los hombros: requiere control de rango.',
  tempo: '3-1-1-0', ecc: 'Bajada en 3 s.', con: 'Subida continua.', rom: 'Profundidad sin que la pelvis se despegue del respaldo.',
  start: 'Espalda pegada al respaldo, pies al ancho de cadera en la mitad de la plataforma.', steps: ['Destrabá la máquina.', 'Bajá flexionando rodillas y cadera.', 'Pausa breve abajo sin rebotar.', 'Subí empujando con todo el pie.'],
  cues: ['Mantené la cabeza y la espalda pegadas.'], errors: ['Despegar la pelvis.', 'Talones que se levantan.'], techFail: 'Pérdida del contacto lumbar o colapso de rodillas.',
  lumbarNote: 'Hay compresión vía hombreras; empezá liviano y observá la respuesta 24 h después. Preferí péndulo o prensa si genera rigidez.',
  alts: ['prensa_45', 'sentadilla_bulgara'], adapt: ['Reducí profundidad.', 'Cambiá a prensa.'], video: 'hack squat machine técnica',
});
ex({
  id: 'sentadilla_bulgara', name: 'Sentadilla búlgara con mancuernas', eq: ['mancuernas', 'banco'], pattern: 'rodilla', diff: 3,
  muscles: { gluteo_mayor: 1, cuadriceps: 1, gluteo_medio: 0.5, isquios: 0.5 }, lumbar: 'modificar', step: 2,
  obj: 'Glúteo en estiramiento, cuádriceps y estabilidad pélvica unilateral.', why: 'Gran estímulo del glúteo en posición elongada con cargas externas bajas (mancuernas a los costados = poca carga axial). Desafía el control lumbopélvico y corrige asimetrías.',
  tempo: '3-1-1-0', ecc: 'Bajada en 3 s con el torso levemente inclinado hacia adelante.', con: 'Subí empujando con el pie delantero completo.',
  rom: 'Hasta que la rodilla trasera casi toque el piso o el muslo delantero quede paralelo, sin que la pelvis rote o se incline.',
  start: 'Empeine trasero sobre el banco, pie delantero a ~60-90 cm, mancuernas a los costados.',
  steps: ['Encontrá la distancia: abajo, la tibia delantera levemente inclinada hacia adelante.', 'Inclinate unos 15-30° desde la cadera (más glúteo).', 'Bajá controlando con el peso en el pie delantero.', 'Subí sin empujar con la pierna de atrás.', 'Completá todas las reps de un lado y cambiá.'],
  spine: 'Columna neutra con inclinación desde la cadera, no redondeando la zona lumbar. Pelvis nivelada.',
  cues: ['Pelvis "de frente" y nivelada.', 'Rodilla delantera sobre el pie.'], errors: ['Arquear la zona lumbar con la pierna trasera tirando.', 'Rodilla que colapsa hacia adentro.', 'Paso demasiado corto.'],
  techFail: 'Pérdida de equilibrio, rotación de pelvis o compensación con la pierna trasera.',
  lumbarNote: 'Tolerable con mancuernas a los costados. Evitá la versión con barra en la espalda por ahora. Si la pierna trasera tira de la zona lumbar (flexor de cadera tenso), elevá menos el pie trasero.',
  alts: ['prensa_45', 'hack_sentadilla', 'zancada_smith'], adapt: ['Molestia lumbar: sin carga o con una sola mancuerna del lado opuesto.', 'Equilibrio: apoyate en un soporte con una mano.'], video: 'bulgarian split squat glúteo técnica',
});
ex({
  id: 'zancada_smith', name: 'Zancada estática en Smith', eq: ['smith'], pattern: 'rodilla', diff: 2,
  muscles: { gluteo_mayor: 1, cuadriceps: 1, gluteo_medio: 0.5 }, lumbar: 'modificar', step: 5,
  obj: 'Variante más estable de la búlgara.', why: 'Menos demanda de equilibrio; útil si la búlgara limita por estabilidad.',
  tempo: '3-0-1-0', ecc: 'Bajada controlada 3 s.', con: 'Subida continua.', rom: 'Rodilla trasera cerca del piso.',
  start: 'Barra sobre trapecios en Smith, posición de zancada.', steps: ['Destrabá la barra.', 'Bajá vertical.', 'Subí con la pierna delantera.'],
  cues: ['Torso levemente inclinado.'], errors: ['Paso corto.'], techFail: 'Rodilla colapsa o pelvis rota.',
  lumbarNote: 'Hay carga axial moderada (barra en la espalda): empezar liviano. Preferí la búlgara con mancuernas.', alts: ['sentadilla_bulgara'], adapt: ['Cambiar a búlgara con mancuernas.'], video: 'smith machine split squat',
});
ex({
  id: 'curl_femoral_sentado', name: 'Curl femoral sentado', eq: ['maquina'], pattern: 'aislamiento', diff: 1,
  muscles: { isquios: 1, gemelos: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Hipertrofia de isquiosurales en posición elongada.', why: 'La posición sentada (cadera flexionada) entrena los isquios biarticulares más estirados y produjo más hipertrofia que el curl tumbado en un ensayo controlado (Maeo et al., 2021). Sin carga lumbar.',
  tempo: '3-0-1-1', ecc: 'Devolvé el peso en 3 s.', con: 'Flexioná con fuerza, pausa de 1 s con la rodilla flexionada.', rom: 'Completo: extensión casi total a flexión máxima.',
  start: 'Rodilla alineada con el eje de la máquina, almohadilla de muslo ajustada firme, espalda apoyada.', steps: ['Ajustá el eje y el rodillo sobre el tobillo.', 'Inclinate levemente hacia adelante (más estiramiento).', 'Flexioná las rodillas.', 'Volvé lento hasta casi extender.'],
  cues: ['Puntas de pie hacia vos (dorsiflexión) para más fuerza.'], errors: ['Rango parcial arriba.', 'Levantar la cadera del asiento.'], techFail: 'No completar la flexión o mover la cadera para ayudarte.',
  lumbarNote: 'Sin carga lumbar; muy recomendable.', alts: ['curl_femoral_tumbado'], adapt: ['Calambres: menos carga, más reps.'], video: 'seated leg curl técnica',
});
ex({
  id: 'curl_femoral_tumbado', name: 'Curl femoral tumbado', eq: ['maquina'], pattern: 'aislamiento', diff: 1,
  muscles: { isquios: 1, gemelos: 0.5 }, lumbar: 'modificar', step: 5,
  obj: 'Isquios cuando no hay máquina sentada.', why: 'Buena alternativa; menor estiramiento que la versión sentada.',
  tempo: '3-0-1-1', ecc: '3 s.', con: 'Controlada con pausa.', rom: 'Completo.', start: 'Boca abajo, rodilla en el eje.', steps: ['Ajustá el rodillo.', 'Flexioná.', 'Volvé lento.'],
  cues: ['Cadera pegada al banco.'], errors: ['Levantar la cadera arqueando la espalda.'], techFail: 'La cadera se despega para completar.',
  lumbarNote: 'Si la posición boca abajo extiende la zona lumbar, poné una toalla bajo la cadera.', alts: ['curl_femoral_sentado'], adapt: ['Toalla bajo la pelvis.'], video: 'lying leg curl técnica',
});
ex({
  id: 'extension_cuadriceps', name: 'Extensión de cuádriceps', eq: ['maquina'], pattern: 'aislamiento', diff: 1,
  muscles: { cuadriceps: 1 }, lumbar: 'tolerable', step: 5,
  obj: 'Cuádriceps (especialmente recto femoral) sin carga axial.', why: 'Aislamiento sin carga lumbar; inclinar el respaldo hacia atrás alarga el recto femoral.',
  tempo: '2-0-1-1', ecc: '2-3 s.', con: 'Extendé y sostené 1 s.', rom: 'Desde rodilla ~90-100° a extensión completa.',
  start: 'Rodilla alineada con el eje, espalda apoyada.', steps: ['Ajustá eje y rodillo.', 'Extendé.', 'Pausa arriba.', 'Bajá controlando.'],
  cues: ['Agarrá las manijas y fijá la pelvis.'], errors: ['Balancear.'], techFail: 'No llegar a extensión completa.',
  lumbarNote: 'Sin carga lumbar.', alts: ['prensa_45'], adapt: ['Dolor de rodilla: rango parcial sin dolor.'], video: 'leg extension técnica',
});
ex({
  id: 'abduccion_maquina', name: 'Abducción de cadera en máquina', eq: ['maquina'], pattern: 'aislamiento', diff: 1,
  muscles: { gluteo_medio: 1, gluteo_mayor: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Glúteo medio y menor: hipertrofia y estabilidad pélvica.', why: 'Trabajo directo del glúteo medio/menor con buena relación estímulo-fatiga y sin carga lumbar. Inclinarse hacia adelante sesga hacia fibras superiores del glúteo mayor.',
  tempo: '2-0-1-1', ecc: '2-3 s.', con: 'Abrí con pausa de 1 s.', rom: 'Desde la máxima aducción cómoda hasta la máxima apertura.',
  start: 'Sentado, espalda apoyada o torso inclinado hacia adelante, almohadillas por fuera de las rodillas.', steps: ['Ajustá la apertura inicial para tener estiramiento.', 'Abrí las rodillas.', 'Pausa.', 'Cerrá lento.'],
  cues: ['Probá series con el torso inclinado hacia adelante.'], errors: ['Rebotar.', 'Rango corto.'], techFail: 'No mantener la pausa abierta.',
  lumbarNote: 'Sin carga lumbar.', alts: ['abduccion_polea'], adapt: [], video: 'hip abduction machine glúteo medio',
});
ex({
  id: 'abduccion_polea', name: 'Abducción de cadera en polea (de pie)', eq: ['polea'], pattern: 'aislamiento', diff: 2,
  muscles: { gluteo_medio: 1 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Glúteo medio unilateral.', why: 'Alternativa sin máquina; tensión constante.', tempo: '2-0-1-1', ecc: '2 s.', con: 'Controlada.', rom: 'Hasta ~30-40° de abducción sin inclinar el tronco.',
  start: 'Tobillera en polea baja, de lado a la máquina.', steps: ['Sostenete del soporte.', 'Llevá la pierna hacia afuera.', 'Volvé lento.'], cues: ['Tronco quieto.'], errors: ['Inclinarse lateralmente.'], techFail: 'El tronco se inclina para seguir abriendo.',
  lumbarNote: 'Sin carga lumbar.', alts: ['abduccion_maquina'], adapt: [], video: 'cable hip abduction técnica',
});
ex({
  id: 'pull_through', name: 'Pull-through en polea', eq: ['polea'], pattern: 'bisagra', diff: 2,
  muscles: { gluteo_mayor: 1, isquios: 0.5, lumbar: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Reaprender y fortalecer la bisagra de cadera sin carga axial; glúteo e isquios en estiramiento.', why: 'Patrón de bisagra (base del peso muerto) con la carga tirando desde atrás: muy baja compresión y fácil de controlar. Prepara un eventual regreso a bisagras con peso libre.',
  tempo: '3-0-1-1', ecc: 'Llevá la cadera atrás en 3 s.', con: 'Extendé la cadera apretando glúteos.', rom: 'Hasta sentir estiramiento en isquios con espalda neutra (tronco ~45°).',
  start: 'De espaldas a la polea baja con cuerda entre las piernas, pies algo más anchos que la cadera.', steps: ['Alejate 1-2 pasos para tener tensión.', 'Cadera atrás con rodillas levemente flexionadas.', 'Columna neutra durante toda la bajada.', 'Extendé la cadera hasta quedar erguido.'],
  cues: ['"Cerrá una puerta con la cola".', 'Los brazos solo sostienen.'], errors: ['Tirar con los brazos.', 'Redondear la espalda abajo.', 'Hiperextender arriba.'], techFail: 'Pérdida de la columna neutra o la extensión se hace con la espalda.',
  lumbarNote: 'Excelente para la reeducación de la bisagra. Rango limitado por tu capacidad de mantener neutro.', alts: ['hiperextension_45', 'hip_thrust'], adapt: ['Molestia: rango más corto y más liviano.'], video: 'cable pull through técnica',
});
ex({
  id: 'talones_sentado', name: 'Elevación de talones (sentado o en prensa)', eq: ['maquina'], pattern: 'aislamiento', diff: 1,
  muscles: { gemelos: 1 }, lumbar: 'tolerable', step: 5,
  obj: 'Mantenimiento de gemelos (grupo fuerte).', why: 'Volumen mínimo de mantenimiento sin carga axial; el running y los deportes ya los estimulan.',
  tempo: '2-2-1-1', ecc: '2 s.', con: 'Controlada.', rom: 'Estiramiento completo con pausa de 2 s abajo.', start: 'Pies con el antepié en el borde.', steps: ['Bajá al máximo estiramiento.', 'Pausa 2 s.', 'Subí al máximo.'],
  cues: ['Pausa abajo sin rebote.'], errors: ['Rebote.'], techFail: 'Pérdida del rango.', lumbarNote: 'Elegí sentado o en prensa (sin carga sobre la espalda).', alts: [], adapt: [], video: 'seated calf raise técnica',
});

// ======================= PECHO =======================
ex({
  id: 'press_inclinado_mancuernas', name: 'Press inclinado con mancuernas (30°)', eq: ['mancuernas', 'banco'], pattern: 'empuje_inc', diff: 2,
  muscles: { pecho: 1, deltoide_ant: 0.5, triceps: 0.5 }, lumbar: 'tolerable', step: 2,
  obj: 'Pectoral, con énfasis en la porción clavicular (superior), habitualmente la menos desarrollada.', why: 'La inclinación moderada (~30°) sesga hacia la porción clavicular manteniendo buen estímulo global; las mancuernas permiten mayor estiramiento que la barra. Espalda apoyada.',
  tempo: '3-1-1-0', ecc: 'Bajá en 3 s hasta sentir el estiramiento del pecho.', con: 'Empujá hacia arriba y levemente hacia adentro.', rom: 'Mancuernas a la altura del pecho o algo más abajo si el hombro lo tolera.',
  start: 'Banco a 30°, escápulas retraídas y deprimidas, pies firmes, glúteos apoyados.', steps: ['Subí las mancuernas apoyándolas en los muslos.', 'Retraé escápulas.', 'Bajá con codos a ~45-60° del torso.', 'Empujá hasta casi extender.'],
  spine: 'Arco torácico leve y natural; NO hagas un arco lumbar exagerado ni despegues los glúteos.',
  cues: ['Pecho alto.', 'Antebrazos verticales.'], errors: ['Codos a 90° (estrés de hombro).', 'Arco lumbar excesivo.', 'Rango corto.'], techFail: 'Las mancuernas se desalinean, se pierde la retracción o los glúteos se despegan.',
  lumbarNote: 'Si te molesta la zona lumbar, apoyá los pies sobre el banco o en un step para reducir el arco.', alts: ['press_inclinado_smith', 'press_pecho_maquina'], adapt: ['Molestia de hombro: agarre neutro y menor profundidad.'], video: 'incline dumbbell press 30 grados técnica',
});
ex({
  id: 'press_inclinado_smith', name: 'Press inclinado en Smith', eq: ['smith', 'banco'], pattern: 'empuje_inc', diff: 2,
  muscles: { pecho: 1, deltoide_ant: 0.5, triceps: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Pecho superior con máxima estabilidad.', why: 'Más fácil de progresar y llevar cerca del fallo con seguridad.', tempo: '3-0-1-0', ecc: '3 s.', con: 'Continua.', rom: 'Barra a la parte alta del pecho.',
  start: 'Banco a 30° bajo la barra.', steps: ['Destrabá.', 'Bajá a la parte alta del pecho.', 'Empujá.'], cues: ['Escápulas atrás.'], errors: ['Rebote.'], techFail: 'Pérdida de trayectoria.',
  lumbarNote: 'Sin carga lumbar.', alts: ['press_inclinado_mancuernas'], adapt: [], video: 'smith machine incline press técnica',
});
ex({
  id: 'press_plano_mancuernas', name: 'Press plano con mancuernas', eq: ['mancuernas', 'banco'], pattern: 'empuje_h', diff: 2,
  muscles: { pecho: 1, deltoide_ant: 0.5, triceps: 0.5 }, lumbar: 'tolerable', step: 2,
  obj: 'Desarrollo general del pectoral (porción esternal).', why: 'Gran rango y estiramiento; fácil de ajustar al hombro.', tempo: '3-1-1-0', ecc: '3 s.', con: 'Empuje continuo.', rom: 'Estiramiento cómodo abajo.',
  start: 'Banco plano, escápulas retraídas, pies firmes.', steps: ['Subí las mancuernas.', 'Bajá con codos a ~45-60°.', 'Empujá.'], cues: ['Pecho alto.'], errors: ['Arco lumbar excesivo.', 'Rango corto.'], techFail: 'Desalineación o pérdida de escápulas.',
  lumbarNote: 'Pies en el banco si molesta el arco.', alts: ['press_pecho_maquina', 'press_inclinado_mancuernas'], adapt: ['Hombro: agarre neutro.'], video: 'dumbbell bench press técnica',
});
ex({
  id: 'press_pecho_maquina', name: 'Press de pecho en máquina', eq: ['maquina'], pattern: 'empuje_h', diff: 1,
  muscles: { pecho: 1, deltoide_ant: 0.5, triceps: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Pectoral con alta estabilidad: permite acercarse al fallo con seguridad.', why: 'Baja demanda de estabilización, excelente relación estímulo-fatiga y progresión simple.', tempo: '3-0-1-0', ecc: '3 s.', con: 'Continua.', rom: 'Máximo estiramiento cómodo.',
  start: 'Asiento con las manijas a la altura media del pecho.', steps: ['Ajustá el asiento.', 'Escápulas atrás.', 'Empujá.', 'Volvé lento hasta estirar.'], cues: ['No despegues la espalda.'], errors: ['Hombros que se adelantan.'], techFail: 'Los hombros se elevan o adelantan.',
  lumbarNote: 'Sin carga lumbar.', alts: ['press_plano_mancuernas'], adapt: [], video: 'chest press machine técnica',
});
ex({
  id: 'aperturas_polea', name: 'Aperturas en polea (de abajo hacia arriba)', eq: ['polea'], pattern: 'aislamiento', diff: 1,
  muscles: { pecho: 1, deltoide_ant: 0.5 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Pectoral superior con tensión en estiramiento.', why: 'La polea mantiene tensión en la posición elongada, donde la evidencia sugiere un estímulo hipertrófico relevante; la trayectoria ascendente sesga la porción clavicular.', tempo: '3-1-1-0', ecc: '3 s abriendo.', con: 'Cerrá hacia la altura de los ojos/mentón.', rom: 'Estiramiento amplio sin dolor de hombro.',
  start: 'Poleas bajas, un paso adelante, codos levemente flexionados.', steps: ['Tomá las manijas.', 'Abrí los brazos atrás.', 'Cerrá en arco ascendente.', 'Pausa breve.'], cues: ['Codo fijo, se mueve el hombro.'], errors: ['Convertirlo en press.'], techFail: 'Los codos se flexionan para completar.',
  lumbarNote: 'De pie: abdomen firme, sin arquear. Podés hacerlo sentado en banco inclinado.', alts: ['pec_deck'], adapt: [], video: 'low to high cable fly técnica',
});
ex({
  id: 'pec_deck', name: 'Pec deck (contractor de pecho)', eq: ['maquina'], pattern: 'aislamiento', diff: 1,
  muscles: { pecho: 1 }, lumbar: 'tolerable', step: 5,
  obj: 'Aislamiento estable de pectoral.', why: 'Muy estable; buena alternativa a las aperturas.', tempo: '3-1-1-0', ecc: '3 s.', con: 'Controlada.', rom: 'Estiramiento amplio.',
  start: 'Manijas a la altura del pecho.', steps: ['Ajustá el asiento.', 'Cerrá.', 'Abrí lento.'], cues: ['Pecho alto.'], errors: ['Hombros adelante.'], techFail: 'Pérdida de rango.', lumbarNote: 'Sin carga lumbar.', alts: ['aperturas_polea'], adapt: [], video: 'pec deck técnica',
});

// ======================= ESPALDA =======================
ex({
  id: 'jalon_pecho', name: 'Jalón al pecho (agarre neutro o prono)', eq: ['polea', 'maquina'], pattern: 'traccion_v', diff: 1,
  muscles: { dorsales: 1, biceps: 0.5, espalda_alta: 0.5, deltoide_post: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Amplitud de dorsales y fuerza de tracción vertical.', why: 'Tracción vertical estable con la cadera fijada, sin carga lumbar; permite progresar más fácil que las dominadas.',
  tempo: '3-1-1-0', ecc: 'Subí en 3 s dejando que los dorsales se estiren arriba.', con: 'Tirá llevando los codos hacia abajo y hacia los costados.', rom: 'Desde brazos casi extendidos (estiramiento) hasta la barra a la parte alta del pecho.',
  start: 'Muslos fijos bajo los rodillos, agarre algo más ancho que los hombros, torso levemente inclinado atrás (~10-15°).', steps: ['Tomá la barra y sentate.', 'Iniciá bajando las escápulas.', 'Llevá los codos hacia las costillas.', 'Subí lento hasta el estiramiento completo.'],
  spine: 'Neutra; evitá balancear el tronco o arquear la zona lumbar para bajar el peso.',
  cues: ['"Codos al bolsillo".', 'Pecho hacia la barra.'], errors: ['Balanceo.', 'Tirar con los brazos.', 'Cortar el estiramiento arriba.'], techFail: 'Necesitás balancear el torso o no llegás al pecho.',
  lumbarNote: 'Muy compatible. Evitá el balanceo con extensión lumbar.', alts: ['dominadas', 'jalon_unilateral_polea'], adapt: [], video: 'lat pulldown técnica correcta',
});
ex({
  id: 'jalon_unilateral_polea', name: 'Jalón unilateral en polea (arrodillado o sentado)', eq: ['polea'], pattern: 'traccion_v', diff: 2,
  muscles: { dorsales: 1, biceps: 0.5 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Dorsales con gran estiramiento y conexión mente-músculo.', why: 'El trabajo unilateral permite mayor rango y estiramiento del dorsal; buena relación estímulo-fatiga.', tempo: '3-1-1-0', ecc: '3 s estirando arriba.', con: 'Codo hacia la cadera.', rom: 'Máximo estiramiento arriba a codo junto al torso.',
  start: 'Polea alta, manija simple, arrodillado de costado o sentado.', steps: ['Estirá el brazo arriba y levemente adelante.', 'Tirá el codo hacia la cadera.', 'Volvé lento.'], cues: ['Pensá en el codo, no en la mano.'], errors: ['Rotar el tronco.'], techFail: 'Rotación de tronco para completar.',
  lumbarNote: 'Sin carga lumbar.', alts: ['jalon_pecho', 'pullover_polea'], adapt: [], video: 'single arm lat pulldown técnica',
});
ex({
  id: 'dominadas', name: 'Dominadas (asistidas si hace falta)', eq: ['peso_corporal', 'maquina'], pattern: 'traccion_v', diff: 3,
  muscles: { dorsales: 1, biceps: 0.5, espalda_alta: 0.5 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Tracción vertical con peso corporal.', why: 'Excelente estímulo; la colgada descomprime. Asistidas para controlar RIR.', tempo: '3-0-1-0', ecc: '3 s.', con: 'Continua.', rom: 'Completo.',
  start: 'Colgado, agarre al ancho de hombros.', steps: ['Deprimí escápulas.', 'Subí el pecho a la barra.', 'Bajá lento.'], cues: ['Piernas quietas.'], errors: ['Kipping.'], techFail: 'Balanceo.', lumbarNote: 'Evitá arquear la zona lumbar; abdomen firme.', alts: ['jalon_pecho'], adapt: [], video: 'pull up técnica',
});
ex({
  id: 'pullover_polea', name: 'Pullover en polea alta', eq: ['polea'], pattern: 'aislamiento', diff: 2,
  muscles: { dorsales: 1, triceps: 0.5 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Dorsal en estiramiento sin participación del bíceps.', why: 'Agrega volumen de dorsales con poca fatiga sistémica y sin limitar por bíceps o agarre.', tempo: '3-1-1-0', ecc: '3 s subiendo los brazos.', con: 'Arco hasta las caderas.', rom: 'Desde brazos arriba (estiramiento) a manos en la cadera.',
  start: 'Polea alta, cuerda o barra recta, cadera atrás y torso inclinado ~30°.', steps: ['Brazos casi extendidos.', 'Llevá las manos en arco a la cadera.', 'Volvé lento estirando.'], cues: ['Codos fijos.'], errors: ['Flexionar codos.', 'Arquear la zona lumbar.'], techFail: 'Usás el tronco para iniciar.',
  lumbarNote: 'Mantené el abdomen firme; la inclinación es desde la cadera.', alts: ['jalon_unilateral_polea'], adapt: ['Hacelo arrodillado si molesta la zona lumbar.'], video: 'cable pullover lats técnica',
});
ex({
  id: 'remo_apoyo_pecho', name: 'Remo con apoyo de pecho (máquina o banco inclinado)', eq: ['maquina', 'mancuernas', 'banco'], pattern: 'traccion_h', diff: 1,
  muscles: { espalda_alta: 1, dorsales: 0.5, deltoide_post: 0.5, biceps: 0.5 }, lumbar: 'tolerable', step: 5,
  obj: 'Grosor de espalda (dorsales, trapecio medio, romboides) y control escapular.', why: 'El apoyo de pecho elimina la demanda lumbar del remo libre y permite acercarse al fallo con seguridad.', tempo: '2-1-1-1', ecc: 'Estirá en 2-3 s dejando que las escápulas se separen.', con: 'Tirá hasta juntar escápulas con pausa de 1 s.', rom: 'Escápulas desde protracción completa a retracción completa.',
  start: 'Pecho apoyado en la almohadilla, brazos extendidos.', steps: ['Ajustá la altura para que el pecho quede firme.', 'Iniciá juntando escápulas.', 'Llevá los codos atrás.', 'Pausa y volvé lento.'],
  cues: ['Codos a 45° = más espalda alta; codos pegados = más dorsal.'], errors: ['Despegar el pecho.', 'Encoger los hombros.'], techFail: 'Despegás el pecho o no podés retraer las escápulas.',
  lumbarNote: 'Sin carga lumbar: es el remo de elección.', alts: ['remo_maquina_sentado', 'remo_unilateral_apoyo'], adapt: [], video: 'chest supported row técnica',
});
ex({
  id: 'remo_maquina_sentado', name: 'Remo sentado en polea baja', eq: ['polea'], pattern: 'traccion_h', diff: 2,
  muscles: { espalda_alta: 1, dorsales: 0.5, biceps: 0.5, deltoide_post: 0.5 }, lumbar: 'modificar', step: 5,
  obj: 'Espalda media y dorsal.', why: 'Alternativa común; requiere mantener el tronco quieto.', tempo: '2-1-1-1', ecc: '2-3 s.', con: 'Con pausa.', rom: 'Completo con tronco fijo.',
  start: 'Sentado, pies apoyados, rodillas levemente flexionadas.', steps: ['Tronco erguido y fijo.', 'Tirá hacia el abdomen.', 'Volvé sin flexionar la columna.'], cues: ['El tronco NO se balancea.'], errors: ['Flexionar la zona lumbar al estirar.', 'Balanceo.'], techFail: 'El tronco se mueve para completar.',
  lumbarNote: 'Modificación: tronco inmóvil; si al estirar se redondea la zona lumbar, acortá el rango o usá remo con apoyo.', alts: ['remo_apoyo_pecho'], adapt: [], video: 'seated cable row técnica',
});
ex({
  id: 'remo_unilateral_apoyo', name: 'Remo unilateral con mancuerna apoyado en banco', eq: ['mancuernas', 'banco'], pattern: 'traccion_h', diff: 2,
  muscles: { dorsales: 1, espalda_alta: 0.5, biceps: 0.5 }, lumbar: 'modificar', step: 2,
  obj: 'Dorsal unilateral.', why: 'Rango amplio y buena conexión.', tempo: '2-1-1-0', ecc: '2 s.', con: 'Codo a la cadera.', rom: 'Completo.', start: 'Mano y rodilla en el banco, espalda neutra.', steps: ['Tirá el codo hacia la cadera.', 'Bajá estirando.'],
  cues: ['Sin rotar.'], errors: ['Rotar el tronco.'], techFail: 'Rotación.', lumbarNote: 'El apoyo reduce la carga, pero exige columna neutra en flexión de cadera. Preferí el apoyo de pecho si hay molestias.', alts: ['remo_apoyo_pecho'], adapt: [], video: 'one arm dumbbell row técnica',
});
ex({
  id: 'face_pull', name: 'Face pull en polea', eq: ['polea'], pattern: 'traccion_h', diff: 1,
  muscles: { deltoide_post: 1, espalda_alta: 0.5 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Deltoides posterior, rotadores externos y control escapular.', why: 'Combina abducción horizontal y rotación externa: complementa el vuelo posterior y mejora el control escapular, útil para boxeo y surf.', tempo: '2-1-1-1', ecc: '2 s.', con: 'Tirá hacia la cara separando las manos, pausa.', rom: 'Brazos extendidos a manos junto a las orejas con codos altos.',
  start: 'Polea a la altura de la cara, cuerda, un paso atrás.', steps: ['Agarre con pulgares hacia atrás.', 'Tirá hacia la frente separando la cuerda.', 'Rotá externamente al final.', 'Volvé lento.'], cues: ['Codos altos.'], errors: ['Tirar con la espalda baja inclinándose atrás.'], techFail: 'Tenés que inclinarte atrás.',
  lumbarNote: 'De pie con abdomen firme o sentado.', alts: ['vuelos_posteriores_maquina'], adapt: [], video: 'face pull técnica correcta',
});

// ======================= HOMBROS =======================
ex({
  id: 'vuelos_posteriores_maquina', name: 'Vuelos posteriores en pec deck inverso', eq: ['maquina'], pattern: 'aislamiento', diff: 1,
  muscles: { deltoide_post: 1, espalda_alta: 0.5 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Hipertrofia del deltoides posterior (prioridad).', why: 'Aislamiento estable con tensión a lo largo de todo el recorrido; permite series cerca del fallo con mínima fatiga sistémica y sin carga lumbar (pecho apoyado).', tempo: '2-1-1-0', ecc: '2-3 s.', con: 'Abrí con los brazos casi extendidos, pausa breve.', rom: 'Desde manos al frente hasta brazos en línea con el torso (no más atrás).',
  start: 'Pecho apoyado, manijas a la altura de los hombros, agarre neutro o prono.', steps: ['Ajustá el asiento.', 'Abrí en arco amplio.', 'Pausa sin juntar escápulas en exceso.', 'Volvé lento.'],
  cues: ['Pensá en "empujar las manos hacia los costados", no hacia atrás.', 'Hombros abajo.'], errors: ['Juntar escápulas (pasa a trapecio).', 'Flexionar los codos.'], techFail: 'Los hombros suben o se acorta el rango.',
  lumbarNote: 'Sin carga lumbar.', alts: ['vuelos_posteriores_polea', 'face_pull'], adapt: [], video: 'reverse pec deck rear delt técnica',
});
ex({
  id: 'vuelos_posteriores_polea', name: 'Vuelos posteriores en polea cruzada', eq: ['polea'], pattern: 'aislamiento', diff: 2,
  muscles: { deltoide_post: 1 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Deltoides posterior con tensión en estiramiento.', why: 'Las poleas cruzadas tensan el deltoides posterior en su posición elongada; complementa la máquina.', tempo: '2-1-1-0', ecc: '2-3 s.', con: 'Abrí hasta la línea del torso.', rom: 'Desde brazos cruzados al frente hasta la línea del torso.',
  start: 'Poleas a la altura del hombro, cables cruzados (mano derecha toma el cable izquierdo).', steps: ['Paso atrás para tensión.', 'Abrí los brazos.', 'Volvé cruzando.'], cues: ['Codos levemente flexionados y fijos.'], errors: ['Tirar con el trapecio.'], techFail: 'Encogés hombros.',
  lumbarNote: 'De pie con abdomen firme.', alts: ['vuelos_posteriores_maquina'], adapt: [], video: 'cable rear delt fly técnica',
});
ex({
  id: 'laterales_polea', name: 'Elevaciones laterales en polea', eq: ['polea'], pattern: 'aislamiento', diff: 1,
  muscles: { deltoide_lat: 1 }, lumbar: 'tolerable', step: 1.25,
  obj: 'Hipertrofia del deltoides lateral (anchura de hombros).', why: 'La polea desde atrás/abajo carga el deltoides lateral en la parte baja del recorrido donde la mancuerna no tensa; poca fatiga.', tempo: '2-0-1-0', ecc: '2-3 s.', con: 'Subí llevando el codo hacia afuera.', rom: 'Desde la mano frente a la cadera hasta la altura del hombro.',
  start: 'Polea baja, cable por detrás del cuerpo, de costado.', steps: ['Tomá la manija con la mano lejana.', 'Elevá el brazo lateralmente.', 'Bajá lento.'], cues: ['"Alejá la mano del cuerpo", no la subas.'], errors: ['Inclinarse para balancear.', 'Encoger el trapecio.'], techFail: 'Necesitás balancear el cuerpo.',
  lumbarNote: 'Sin carga lumbar.', alts: ['laterales_mancuerna'], adapt: ['Molestia de hombro: subir solo hasta ~70°.'], video: 'cable lateral raise técnica',
});
ex({
  id: 'laterales_mancuerna', name: 'Elevaciones laterales con mancuernas', eq: ['mancuernas'], pattern: 'aislamiento', diff: 1,
  muscles: { deltoide_lat: 1 }, lumbar: 'tolerable', step: 1,
  obj: 'Deltoides lateral.', why: 'Simple y eficaz; puede hacerse sentado o con pecho apoyado en banco inclinado.', tempo: '2-0-1-0', ecc: '2-3 s.', con: 'Controlada.', rom: 'Hasta la altura del hombro.', start: 'De pie o sentado, mancuernas a los costados.', steps: ['Elevá con codos levemente flexionados.', 'Bajá lento.'], cues: ['Meñique levemente arriba no es necesario; codo guía.'], errors: ['Balanceo.'], techFail: 'Balanceo o encogimiento.', lumbarNote: 'Sin carga lumbar.', alts: ['laterales_polea'], adapt: [], video: 'dumbbell lateral raise técnica',
});

// ======================= BRAZOS =======================
ex({
  id: 'curl_inclinado', name: 'Curl inclinado con mancuernas', eq: ['mancuernas', 'banco'], pattern: 'aislamiento', diff: 2,
  muscles: { biceps: 1 }, lumbar: 'tolerable', step: 1,
  obj: 'Bíceps en posición elongada.', why: 'Con el hombro extendido la cabeza larga del bíceps trabaja más estirada; espalda apoyada.', tempo: '3-0-1-0', ecc: '3 s.', con: 'Flexión sin adelantar el codo.', rom: 'Completo.', start: 'Banco a 45-60°, brazos colgando detrás del torso.', steps: ['Flexioná los codos.', 'Supiná al subir.', 'Bajá completo.'], cues: ['Codo quieto.'], errors: ['Adelantar el codo.'], techFail: 'El codo se adelanta.', lumbarNote: 'Sin carga lumbar.', alts: ['curl_polea', 'curl_martillo'], adapt: [], video: 'incline dumbbell curl técnica',
});
ex({
  id: 'curl_polea', name: 'Curl en polea (barra o unilateral)', eq: ['polea'], pattern: 'aislamiento', diff: 1,
  muscles: { biceps: 1 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Bíceps con tensión constante.', why: 'Tensión continua y progresión fina.', tempo: '2-0-1-1', ecc: '2-3 s.', con: 'Pausa arriba.', rom: 'Completo.', start: 'Frente a polea baja.', steps: ['Flexioná.', 'Bajá lento.'], cues: ['Codos pegados.'], errors: ['Balanceo.'], techFail: 'Balanceo.', lumbarNote: 'Sin balanceo lumbar.', alts: ['curl_inclinado'], adapt: [], video: 'cable curl técnica',
});
ex({
  id: 'curl_martillo', name: 'Curl martillo', eq: ['mancuernas'], pattern: 'aislamiento', diff: 1,
  muscles: { biceps: 1 }, lumbar: 'tolerable', step: 1,
  obj: 'Braquial y braquiorradial.', why: 'Variante útil para el antebrazo y el braquial.', tempo: '2-0-1-0', ecc: '2 s.', con: 'Controlada.', rom: 'Completo.', start: 'De pie, mancuernas a los costados con agarre neutro (palmas enfrentadas), codos pegados al torso.', steps: ['Flexioná el codo llevando la mancuerna hacia el hombro sin rotar la muñeca.', 'Mantené el codo fijo al costado (no lo adelantes).', 'Bajá en 2 s hasta extender casi por completo.'], cues: ['Codos quietos', 'Muñeca neutra', 'Subí sin impulso'], errors: ['Balanceo del torso.', 'Adelantar los codos.', 'Bajar sin control.'], techFail: 'Balanceo.', lumbarNote: 'Sin carga lumbar relevante.', alts: ['curl_polea'], adapt: [], video: 'hammer curl técnica',
});
ex({
  id: 'triceps_overhead_polea', name: 'Extensión de tríceps sobre la cabeza en polea', eq: ['polea'], pattern: 'aislamiento', diff: 1,
  muscles: { triceps: 1 }, lumbar: 'modificar', step: 2.5,
  obj: 'Mantenimiento del tríceps (grupo fuerte) con poco volumen.', why: 'La posición sobre la cabeza estira la cabeza larga y es la variante más eficiente por serie.', tempo: '2-1-1-0', ecc: '2-3 s.', con: 'Extensión completa.', rom: 'Completo.', start: 'De espaldas a la polea, cuerda detrás de la cabeza, un pie adelante.', steps: ['Codos al frente.', 'Extendé.', 'Volvé estirando.'], cues: ['Costillas abajo.'], errors: ['Arquear la zona lumbar.'], techFail: 'Necesitás arquear.',
  lumbarNote: 'Modificación: postura de zancada o sentado con respaldo para no hiperextender la zona lumbar.', alts: ['triceps_polea_barra'], adapt: [], video: 'overhead cable triceps extension técnica',
});
ex({
  id: 'triceps_polea_barra', name: 'Extensión de tríceps en polea (pushdown)', eq: ['polea'], pattern: 'aislamiento', diff: 1,
  muscles: { triceps: 1 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Tríceps.', why: 'Simple y estable.', tempo: '2-0-1-1', ecc: '2 s.', con: 'Extensión completa.', rom: 'Completo.', start: 'Frente a polea alta.', steps: ['Extendé.', 'Volvé.'], cues: ['Codos fijos.'], errors: ['Usar el peso corporal.'], techFail: 'Codos se mueven.', lumbarNote: 'Sin carga lumbar.', alts: ['triceps_overhead_polea'], adapt: [], video: 'triceps pushdown técnica',
});

// ======================= ZONA MEDIA / LUMBAR =======================
ex({
  id: 'pallof_press', name: 'Pallof press', eq: ['polea', 'banda'], pattern: 'anti_rotacion', diff: 1, kind: 'core', log: 'peso_reps',
  muscles: { oblicuos: 1, abdomen: 0.5 }, lumbar: 'tolerable', step: 2.5,
  obj: 'Oblicuos: capacidad de resistir rotación (anti-rotación) y control del tronco.', why: 'Entrena los oblicuos en su función principal de estabilizar contra rotación, con columna neutra y sin compresión relevante. Transferencia directa a rugby, boxeo y surf.', tempo: '2-2-2-0', ecc: 'Volvé las manos al pecho en 2 s sin rotar.', con: 'Extendé los brazos en 2 s y sostené 2 s.', rom: 'Manos del pecho a brazos extendidos.',
  start: 'De costado a la polea a la altura del pecho, pies al ancho de hombros, rodillas levemente flexionadas.', steps: ['Alejate para tener tensión.', 'Manos en el esternón.', 'Extendé los brazos al frente sin dejar rotar el tronco.', 'Sostené 2 s.', 'Volvé.'],
  breath: BREATH_CORE, cues: ['Costillas abajo, glúteos firmes.', 'Progresá con más carga, más distancia o base más estrecha.'], errors: ['Rotar hacia la polea.', 'Arquear la espalda.'], techFail: 'El tronco rota o se inclina.',
  lumbarNote: 'De elección para L5-S1.', alts: ['plancha_lateral', 'lenador_polea'], adapt: ['Arrodillado (medio arrodillado) para más estabilidad.'], video: 'pallof press técnica',
});
ex({
  id: 'plancha_lateral', name: 'Plancha lateral', eq: ['peso_corporal'], pattern: 'anti_flexion_lat', diff: 1, kind: 'core', log: 'tiempo',
  muscles: { oblicuos: 1, gluteo_medio: 0.5, lumbar: 0.5 }, lumbar: 'tolerable', step: 0,
  obj: 'Oblicuos y cuadrado lumbar: resistencia a la flexión lateral; estabilidad lumbopélvica.', why: 'Activa oblicuos y cuadrado lumbar con carga compresiva baja sobre la columna (McGill). Progresión: rodillas → pies → pies + abducción de pierna → con carga.', tempo: 'Isométrico', ecc: '—', con: '—', rom: 'Isométrico: cuerpo en línea recta.',
  start: 'De costado, codo bajo el hombro, rodillas o pies apilados.', steps: ['Elevá la cadera hasta alinear cabeza, cadera y pies.', 'Sostené respirando.', 'Hacé series de 10-30 s en lugar de una sola muy larga.'],
  breath: BREATH_CORE, cues: ['Cadera adelante, no flexionada.', 'Glúteo apretado.'], errors: ['Cadera caída o atrás.', 'Aguantar hasta temblar sin control.'], techFail: 'La cadera desciende o rota.',
  lumbarNote: 'Muy recomendable; parte del "big three" de McGill.', alts: ['pallof_press', 'suitcase_carry'], adapt: ['Desde rodillas si molesta.'], video: 'side plank técnica McGill',
});
ex({
  id: 'plancha_frontal', name: 'Plancha frontal', eq: ['peso_corporal'], pattern: 'anti_extension', diff: 1, kind: 'core', log: 'tiempo',
  muscles: { abdomen: 1, oblicuos: 0.5 }, lumbar: 'tolerable', step: 0,
  obj: 'Resistencia anti-extensión del abdomen.', why: 'Útil y segura, pero con menor transferencia que la plancha lateral o el dead bug para tus objetivos; se usa como alternativa.', tempo: 'Isométrico', ecc: '—', con: '—', rom: 'Isométrico.', start: 'Antebrazos y pies apoyados.', steps: ['Cuerpo alineado.', 'Retroversión pélvica leve.', 'Sostené 10-30 s.'], breath: BREATH_CORE,
  cues: ['Apretá glúteos.'], errors: ['Cadera caída (hiperextensión lumbar).'], techFail: 'La cadera cae.', lumbarNote: 'Tolerable; evitá que la cadera caiga.', alts: ['dead_bug'], adapt: ['Desde rodillas.'], video: 'plank técnica',
});
ex({
  id: 'dead_bug', name: 'Dead bug', eq: ['peso_corporal'], pattern: 'anti_extension', diff: 1, kind: 'core', log: 'reps',
  muscles: { abdomen: 1, oblicuos: 0.5 }, lumbar: 'tolerable', step: 0,
  obj: 'Control lumbopélvico y anti-extensión mientras se mueven las extremidades.', why: 'Enseña a mantener la pelvis y la columna estables mientras se mueven brazos y piernas: base del control para deportes.', tempo: 'Lento: 3 s por movimiento', ecc: '3 s extendiendo.', con: '3 s volviendo.', rom: 'Extender brazo y pierna opuestos sin que la zona lumbar se despegue.',
  start: 'Boca arriba, caderas y rodillas a 90°, brazos hacia el techo.', steps: ['Exhalá y apoyá suavemente la zona lumbar.', 'Extendé brazo derecho y pierna izquierda.', 'Volvé y alterná.'], breath: 'Exhalá al extender.', cues: ['Progresión: banda, mancuerna liviana o mayor alcance.'], errors: ['Arquear la zona lumbar.', 'Ir rápido.'], techFail: 'La zona lumbar se despega del piso.',
  lumbarNote: 'Muy recomendable.', alts: ['plancha_frontal', 'bird_dog'], adapt: ['Solo piernas o solo brazos.'], video: 'dead bug ejercicio técnica',
});
ex({
  id: 'bird_dog', name: 'Bird dog', eq: ['peso_corporal'], pattern: 'anti_rotacion', diff: 1, kind: 'core', log: 'reps',
  muscles: { lumbar: 1, gluteo_mayor: 0.5, oblicuos: 0.5 }, lumbar: 'tolerable', step: 0,
  obj: 'Resistencia de erectores y control lumbopélvico con baja carga.', why: 'Activa extensores de la columna y glúteo con carga compresiva baja (McGill); ideal en calentamiento y días de molestia.', tempo: 'Sostener 6-10 s cada repetición', ecc: '—', con: '—', rom: 'Brazo y pierna opuestos extendidos a la altura del tronco.',
  start: 'Cuadrupedia: manos bajo hombros, rodillas bajo cadera.', steps: ['Extendé brazo y pierna opuestos.', 'Sostené 6-10 s.', 'Volvé y repetí del otro lado.', 'Hacé series descendentes (p. ej. 6-4-2 reps por lado).'], breath: BREATH_CORE,
  cues: ['Imaginá un vaso de agua sobre la zona lumbar.'], errors: ['Elevar la pierna por encima de la cadera (hiperextensión).', 'Rotar la pelvis.'], techFail: 'La pelvis rota o la espalda se arquea.',
  lumbarNote: 'De elección. Parte del "big three".', alts: ['dead_bug'], adapt: [], video: 'bird dog McGill técnica',
});
ex({
  id: 'mcgill_curl_up', name: 'Curl-up de McGill', eq: ['peso_corporal'], pattern: 'anti_extension', diff: 1, kind: 'core', log: 'reps',
  muscles: { abdomen: 1 }, lumbar: 'tolerable', step: 0,
  obj: 'Recto abdominal con mínima flexión lumbar.', why: 'Alternativa al abdominal clásico: manos bajo la zona lumbar para mantener su curva y solo cabeza/hombros se despegan.', tempo: 'Sostener 6-10 s', ecc: '—', con: '—', rom: 'Despegar solo cabeza y hombros unos cm.', start: 'Boca arriba, una pierna flexionada, manos bajo la zona lumbar.', steps: ['Bracing suave.', 'Elevá cabeza y hombros como un bloque.', 'Sostené.', 'Bajá.'], breath: BREATH_CORE,
  cues: ['El mentón no va al pecho.'], errors: ['Flexionar el cuello o la zona lumbar.'], techFail: 'Aparece flexión lumbar.', lumbarNote: 'Seguro.', alts: ['dead_bug'], adapt: [], video: 'McGill curl up técnica',
});
ex({
  id: 'hiperextension_45', name: 'Extensión lumbar en banco 45° (columna neutra)', eq: ['banco', 'maquina'], pattern: 'extension_lumbar', diff: 2,
  muscles: { lumbar: 1, gluteo_mayor: 0.5, isquios: 0.5 }, lumbar: 'progresivo', step: 2.5,
  obj: 'Fortalecimiento progresivo y resistencia de erectores espinales, glúteos e isquios.', why: 'Entrena la extensión de cadera con columna neutra (erectores en isometría) con carga dosificable. Se introduce progresivamente: primero isométricos (sostener en la línea), luego repeticiones con rango corto y después con carga.', tempo: '2-2-1-0', ecc: 'Bajá en 2 s flexionando la CADERA (no la columna).', con: 'Subí hasta la línea del cuerpo, pausa 2 s.', rom: 'Desde ~45° de flexión de cadera hasta cuerpo alineado. Nunca por encima de la línea (sin hiperextensión).',
  start: 'Almohadilla bajo las crestas ilíacas (la cadera debe poder flexionarse libre), pies firmes, brazos cruzados.', steps: ['Semanas 1-2: isométrico en la línea 3×15-30 s.', 'Luego: reps lentas en rango corto.', 'Después: rango completo hasta 45°.', 'Más adelante: sostener disco o mancuerna al pecho.'],
  spine: 'Columna neutra rígida; el movimiento es de cadera. No redondear abajo ni arquear arriba.',
  cues: ['Apretá glúteos para subir.', 'Mentón neutro.'], errors: ['Hiperextender arriba.', 'Redondear la columna abajo.', 'Ir rápido.'], techFail: 'Aparece flexión o extensión lumbar para completar, o la velocidad cae mucho.',
  lumbarNote: 'Progresión clave para tolerancia a cargas. Registrá síntomas 24 h después; si aparece amarillo, volvé al isométrico.', alts: ['bird_dog', 'pull_through'], adapt: ['Amarillo: isométrico corto o bird dog.', 'Sin banco: puente de glúteos + bird dog.'], video: '45 degree back extension neutral spine técnica',
});
ex({
  id: 'lenador_polea', name: 'Leñador en polea (alto a bajo, rotación desde la cadera)', eq: ['polea'], pattern: 'rotacion', diff: 2, kind: 'core',
  muscles: { oblicuos: 1, abdomen: 0.5 }, lumbar: 'modificar', step: 2.5,
  obj: 'Desarrollo de oblicuos y control rotacional dinámico.', why: 'Agrega trabajo dinámico de oblicuos con un patrón que transfiere a deportes. La modificación es que la rotación ocurra en caderas y columna torácica, con la zona lumbar estable.', tempo: '2-0-1-0', ecc: 'Volvé en 2 s resistiendo.', con: 'Movimiento diagonal potente pero controlado.', rom: 'Diagonal de hombro a cadera opuesta, sin torsión lumbar extrema.',
  start: 'De costado a la polea alta, pies más anchos que los hombros, brazos extendidos.', steps: ['Tomá la manija con ambas manos.', 'Rotá pivotando el pie de atrás y la cadera.', 'Llevá la manija diagonal hacia la cadera opuesta.', 'Volvé controlando.'],
  cues: ['Ombligo y pecho giran juntos con la cadera.', 'Brazos casi extendidos.'], errors: ['Girar solo con la columna dejando la cadera quieta.', 'Flexionar mucho el tronco.'], techFail: 'La rotación se hace con la zona lumbar o perdés el control al volver.',
  lumbarNote: 'Empezá liviano. Si aparece molestia, volvé al Pallof press (anti-rotación).', alts: ['pallof_press'], adapt: ['Versión medio arrodillado con menos rango.'], video: 'cable woodchopper técnica',
});
ex({
  id: 'suitcase_carry', name: 'Suitcase carry (caminata con peso de un lado)', eq: ['mancuernas'], pattern: 'carga', diff: 1, kind: 'core', log: 'peso_distancia',
  muscles: { oblicuos: 1, lumbar: 0.5, gluteo_medio: 0.5 }, lumbar: 'tolerable', step: 2,
  obj: 'Oblicuos, cuadrado lumbar y estabilidad pélvica en marcha: anti-flexión lateral funcional.', why: 'Carga asimétrica que obliga a los oblicuos del lado opuesto a resistir la inclinación; transfiere a la vida cotidiana y al rugby. Baja compresión si se mantiene erguido.', tempo: 'Caminata lenta y controlada', ecc: '—', con: '—', rom: '20-30 m por lado.',
  start: 'Mancuerna o kettlebell pesada en una mano, de pie erguido.', steps: ['Levantá la mancuerna desde un banco o con sentadilla (no flexionando la espalda).', 'Caminá erguido sin inclinarte.', 'Cambiá de mano.'], breath: BREATH_CORE,
  cues: ['Hombros nivelados.', 'Pasos cortos.'], errors: ['Inclinarse hacia el peso.', 'Levantar el peso desde el piso redondeando la espalda.'], techFail: 'El tronco se inclina.',
  lumbarNote: 'Tolerable; empezá con carga moderada. Levantala desde una altura.', alts: ['plancha_lateral'], adapt: [], video: 'suitcase carry técnica',
});
ex({
  id: 'crunch_polea', name: 'Crunch en polea arrodillado', eq: ['polea'], pattern: 'aislamiento', diff: 2, kind: 'core',
  muscles: { abdomen: 1, oblicuos: 0.5 }, lumbar: 'progresivo', step: 2.5,
  obj: 'Hipertrofia del recto abdominal.', why: 'Flexión del tronco con carga: estímulo hipertrófico, pero implica flexión lumbar repetida. Se reserva para fases posteriores si la tolerancia es buena.', tempo: '2-1-1-0', ecc: '2 s.', con: 'Flexión controlada.', rom: 'Moderado, sin flexión lumbar extrema.', start: 'Arrodillado, cuerda junto a la cabeza.', steps: ['Flexioná el tronco acercando costillas a la pelvis.', 'Volvé.'], cues: ['Moverse desde las costillas.'], errors: ['Tirar con los brazos.', 'Sentarse sobre los talones (cadera).'], techFail: 'Se convierte en flexión de cadera.',
  lumbarNote: 'Incorporar progresivamente solo con buena tolerancia y rango moderado.', alts: ['dead_bug', 'mcgill_curl_up'], adapt: [], video: 'cable crunch técnica',
});
ex({
  id: 'rueda_abdominal', name: 'Rueda abdominal (desde rodillas)', eq: ['peso_corporal'], pattern: 'anti_extension', diff: 3, kind: 'core', log: 'reps',
  muscles: { abdomen: 1, dorsales: 0.5 }, lumbar: 'progresivo', step: 0,
  obj: 'Anti-extensión avanzada.', why: 'Muy exigente; útil cuando la plancha y el dead bug ya son fáciles.', tempo: 'Lento', ecc: '3 s.', con: 'Controlado.', rom: 'Hasta donde mantengas la pelvis neutra.', start: 'Rodillas en el piso.', steps: ['Rodá adelante sin arquear.', 'Volvé.'], cues: ['Retroversión pélvica.'], errors: ['Hundir la zona lumbar.'], techFail: 'La zona lumbar se arquea.',
  lumbarNote: 'Solo en rango controlado; progresivo.', alts: ['plancha_frontal'], adapt: [], video: 'ab wheel rollout técnica',
});

// ======================= MOVILIDAD / CALENTAMIENTO =======================
const MOB = { kind: 'movilidad', log: 'reps', step: 0, diff: 1, breath: 'Respiración lenta y relajada.', muscles: {} };
ex({ ...MOB, id: 'cat_camel', name: 'Gato-camello (cat-camel)', eq: ['peso_corporal'], pattern: 'movilidad', lumbar: 'tolerable',
  obj: 'Movilidad suave de la columna sin carga, para reducir rigidez.', why: 'Movimiento lento por rango cómodo, recomendado por McGill antes del trabajo de estabilidad. NO es para estirar al máximo.', tempo: '5-8 ciclos lentos', ecc: '—', con: '—', rom: 'Rango cómodo, sin forzar los extremos.', start: 'Cuadrupedia.',
  steps: ['Redondeá suavemente la espalda.', 'Volvé y arqueá suavemente.', '5-8 ciclos lentos.'], cues: ['Movimiento fluido, sin llegar al final del rango.'], errors: ['Forzar los extremos.'], techFail: '—', lumbarNote: 'Útil al levantarte o cuando hay rigidez.', video: 'cat camel McGill' });
ex({ ...MOB, id: 'rotacion_toracica', name: 'Rotación torácica en cuadrupedia', eq: ['peso_corporal'], pattern: 'movilidad', lumbar: 'tolerable',
  obj: 'Movilidad torácica para que la rotación no se concentre en la zona lumbar.', why: 'La columna lumbar tiene poca rotación; mejorar la torácica descarga la zona lumbar en surf, boxeo y rugby.', tempo: '6-8 por lado', ecc: '—', con: '—', rom: 'Rotación cómoda.', start: 'Cuadrupedia sentado hacia los talones (bloquea la zona lumbar), mano en la nuca.',
  steps: ['Llevá el codo hacia la mano de apoyo.', 'Rotá abriendo el codo al techo.', 'Seguí el codo con la mirada.'], cues: ['Cadera hacia atrás sobre los talones.'], errors: ['Rotar desde la cadera.'], techFail: '—', lumbarNote: 'Muy recomendable.', video: 'quadruped thoracic rotation' });
ex({ ...MOB, id: 'flexor_cadera', name: 'Estiramiento de flexor de cadera (medio arrodillado)', eq: ['peso_corporal'], pattern: 'movilidad', lumbar: 'tolerable',
  obj: 'Movilidad del psoas y recto femoral.', why: 'Después de estar sentado o de sentadilla búlgara; mejora la extensión de cadera sin compensar con la zona lumbar.', tempo: '2×30-45 s por lado', ecc: '—', con: '—', rom: 'Hasta sentir estiramiento en la parte frontal de la cadera.', start: 'Medio arrodillado.',
  steps: ['Retroversión pélvica (apretá el glúteo de atrás).', 'Llevá la cadera levemente adelante.', 'Mantené el tronco erguido.'], cues: ['No arquees la espalda.'], errors: ['Arquear la zona lumbar.'], techFail: '—', lumbarNote: 'Seguro con retroversión.', video: 'half kneeling hip flexor stretch' });
ex({ ...MOB, id: 'movilidad_90_90', name: 'Movilidad de cadera 90/90', eq: ['peso_corporal'], pattern: 'movilidad', lumbar: 'tolerable',
  obj: 'Rotación interna y externa de cadera.', why: 'La rotación de cadera disponible reduce la demanda rotacional de la zona lumbar.', tempo: '6-8 transiciones', ecc: '—', con: '—', rom: 'Cómodo.', start: 'Sentado con ambas piernas a 90°.',
  steps: ['Rotá las rodillas de un lado al otro.', 'Mantené el tronco erguido.', 'Usá las manos de apoyo si hace falta.'], cues: ['Pecho alto', 'Movimiento lento', 'Sin dolor en la ingle'], errors: ['Redondear la espalda.', 'Forzar el rango con rebotes.'], techFail: 'Si aparece pinzamiento en la ingle, reducí el rango.', lumbarNote: 'Seguro: no carga la columna; mejora la rotación de cadera.', video: '90 90 hip mobility' });
ex({ ...MOB, id: 'caminata_suave', name: 'Caminata o bici suave', eq: ['peso_corporal', 'maquina'], pattern: 'movilidad', lumbar: 'tolerable', log: 'tiempo',
  obj: 'Calentamiento general y recuperación activa.', why: 'Eleva la temperatura y el flujo sanguíneo; caminar suele ser bien tolerado y útil para la zona lumbar.', tempo: '5-10 min', ecc: '—', con: '—', rom: '—', start: '—',
  steps: ['5-10 min a ritmo que permita conversar.', 'Aumentá el ritmo de forma gradual en los últimos 2 minutos.'], cues: ['Ritmo conversacional', 'Postura erguida y relajada'], errors: ['Empezar demasiado rápido.', 'Saltearlo antes de cargar peso.'], techFail: '—', lumbarNote: 'Recomendado incluso en días amarillos.', video: 'warm up gym' });

// ======================= EVITAR / EVALUAR =======================
ex({
  id: 'sentadilla_barra', name: 'Sentadilla con barra (peso libre)', eq: ['barra'], pattern: 'rodilla', diff: 3,
  muscles: { cuadriceps: 1, gluteo_mayor: 1, lumbar: 0.5 }, lumbar: 'evaluar', step: 5,
  obj: 'Fuerza general de tren inferior.', why: 'Excelente ejercicio, pero tu indicación actual es no hacer sentadilla con peso libre. Se reemplaza con prensa, hack/péndulo y búlgara con mancuernas (estímulo equivalente para hipertrofia, sin carga axial alta).', tempo: '—', ecc: '—', con: '—', rom: '—', start: '—', steps: ['No incluida en el programa.'],
  cues: [], errors: [], techFail: '—', lumbarNote: 'Reincorporar solo con aval profesional, empezando con progresión desde goblet squat liviano.', alts: ['prensa_45', 'hack_sentadilla', 'sentadilla_bulgara'], video: 'back squat técnica',
});
ex({
  id: 'peso_muerto_barra', name: 'Peso muerto con barra (peso libre)', eq: ['barra'], pattern: 'bisagra', diff: 3,
  muscles: { gluteo_mayor: 1, isquios: 1, lumbar: 1 }, lumbar: 'evaluar', step: 5,
  obj: 'Fuerza de cadena posterior.', why: 'Tu indicación actual es no hacer peso muerto con peso libre. La bisagra se entrena con pull-through, extensión 45° y hip thrust.', tempo: '—', ecc: '—', con: '—', rom: '—', start: '—', steps: ['No incluido en el programa.'],
  cues: [], errors: [], techFail: '—', lumbarNote: 'Si en el futuro un profesional lo autoriza: empezar con peso muerto rumano con mancuernas livianas o trap bar desde bloques.', alts: ['pull_through', 'hiperextension_45', 'hip_thrust'], video: 'deadlift técnica',
});
ex({
  id: 'rdl_mancuernas', name: 'Peso muerto rumano con mancuernas', eq: ['mancuernas'], pattern: 'bisagra', diff: 2,
  muscles: { isquios: 1, gluteo_mayor: 1, lumbar: 0.5 }, lumbar: 'evaluar', step: 2,
  obj: 'Isquios y glúteo en estiramiento.', why: 'Es peso libre con bisagra: consultalo con tu profesional antes de incluirlo. Candidato natural para una futura fase de reintroducción.', tempo: '3-0-1-0', ecc: '3 s.', con: 'Controlada.', rom: 'Hasta donde mantengas neutro.', start: '—', steps: ['Pendiente de evaluación.'],
  cues: [], errors: [], techFail: '—', lumbarNote: 'Requiere evaluación profesional previa.', alts: ['pull_through', 'curl_femoral_sentado'], video: 'dumbbell romanian deadlift técnica',
});
ex({
  id: 'buenos_dias', name: 'Buenos días con barra', eq: ['barra'], pattern: 'bisagra', diff: 3,
  muscles: { isquios: 1, lumbar: 1, gluteo_mayor: 0.5 }, lumbar: 'evitar', step: 5,
  obj: '—', why: 'Brazo de palanca largo sobre la zona lumbar con carga axial: relación beneficio/riesgo desfavorable para tus objetivos actuales.', tempo: '—', ecc: '—', con: '—', rom: '—', start: '—', steps: ['No incluido.'], cues: [], errors: [], techFail: '—', lumbarNote: 'Evitar temporalmente.', alts: ['pull_through', 'hiperextension_45'], video: 'good morning exercise',
});
ex({
  id: 'abdominales_situp', name: 'Abdominales completos (sit-ups) repetidos', eq: ['peso_corporal'], pattern: 'aislamiento', diff: 1, kind: 'core', log: 'reps',
  muscles: { abdomen: 1 }, lumbar: 'evitar', step: 0,
  obj: '—', why: 'Muchas repeticiones de flexión lumbar completa aportan poco frente a dead bug, curl-up de McGill o crunch en polea, y son mal toleradas por muchas personas con antecedente discal.', tempo: '—', ecc: '—', con: '—', rom: '—', start: '—', steps: ['No incluido.'], cues: [], errors: [], techFail: '—', lumbarNote: 'Evitar temporalmente.', alts: ['dead_bug', 'mcgill_curl_up', 'crunch_polea'], video: 'sit up',
});
ex({
  id: 'remo_barra', name: 'Remo con barra inclinado (sin apoyo)', eq: ['barra'], pattern: 'traccion_h', diff: 3,
  muscles: { espalda_alta: 1, dorsales: 1, lumbar: 0.5, biceps: 0.5 }, lumbar: 'evitar', step: 5,
  obj: '—', why: 'Exige sostener isométricamente una bisagra con carga durante toda la serie; el remo con apoyo de pecho da el mismo estímulo de espalda sin esa demanda.', tempo: '—', ecc: '—', con: '—', rom: '—', start: '—', steps: ['No incluido.'], cues: [], errors: [], techFail: '—', lumbarNote: 'Evitar temporalmente.', alts: ['remo_apoyo_pecho'], video: 'barbell row',
});

export const EXERCISES = E;
export const EX_BY_ID = Object.fromEntries(E.map((e) => [e.id, e]));

/** Registra ejercicios personalizados del usuario para que todos los motores los reconozcan. */
export function registerCustom(list = []) {
  for (const c of list) {
    const full = { eq: [], diff: 2, kind: 'fuerza', log: 'peso_reps', step: 2.5, breath: BREATH_STD, spine: SPINE_NEUTRAL, alts: [], adapt: [], cues: [], errors: [], steps: [], muscles: {}, lumbar: 'tolerable', custom: true, ...c };
    EX_BY_ID[c.id] = full;
    const i = E.findIndex((x) => x.id === c.id);
    if (i >= 0) E[i] = full; else E.push(full);
  }
}

export function getExercise(id, custom = []) {
  return custom.find((c) => c.id === id) || EX_BY_ID[id] || null;
}

export function videoUrl(exercise) {
  const q = exercise.video || exercise.name;
  return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
}

/** Músculo principal (mayor peso; empata por orden de declaración) */
export function primaryMuscle(ex) {
  let best = null, v = -1;
  for (const [m, f] of Object.entries(ex.muscles || {})) if (f > v) { v = f; best = m; }
  return best;
}
