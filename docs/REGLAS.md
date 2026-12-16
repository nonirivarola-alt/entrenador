# Reglas de los motores

La app no usa IA. Toma sus decisiones con reglas escritas en el código, que se pueden revisar una por una. Cada recomendación muestra sus motivos, y vos podés **aceptarla, rechazarla o editarla**.

Las referencias citadas están en [CIENCIA.md](CIENCIA.md).

| Motor | Archivo |
|---|---|
| Progresión | `src/engine/progression.js` |
| Volumen | `src/engine/volume.js` |
| Sesiones y tiempo | `src/engine/sessions.js` |
| Semáforo lumbar | `src/engine/symptoms.js` |
| Carga y recuperación | `src/engine/load.js` |
| Planificación | `src/engine/planner.js` |
| Estimaciones | `src/engine/estimate.js` |
| Energía | `src/engine/energy.js` |
| Ciclos | `src/engine/cycles.js` |
| Asistente | `src/engine/assistant.js` |
| Importadores | `src/engine/importers.js` |

## Progresión

La progresión es **doble** (repeticiones y después carga) y se autorregula con el RIR.

| Situación en la última sesión | Sugerencia |
|---|---|
| Primera vez con el ejercicio | Elegir una carga que deje el RIR objetivo en la primera serie, empezando liviano. No se inventan kg. |
| Registraste molestia | −10 % de carga, rango cómodo. Si se repite, usar una alternativa. |
| Técnica marcada como dudosa | Mantener la carga y priorizar la ejecución. |
| Techo del rango en todas las series con RIR ≥ objetivo | Subir ~2,5 % (mínimo un escalón de la máquina o mancuerna) y volver al piso del rango. |
| Primera serie por debajo del rango, o RIR medio más de 1,5 por debajo del objetivo | −7 %. |
| Ejercicio sin carga externa | Nunca sugiere «bajar %». Ajusta con variante, tiempo o descanso. |
| Resto de los casos | Mantener la carga y sumar repeticiones. |

**Entre series**:

- Si sobran más de 2 repeticiones respecto del rango con RIR alto, subir ~5-10 %.
- Si quedaste por debajo del rango, bajar ~5-10 %.
- Si hubo molestia, bajar ~20 % o cortar el ejercicio.

**Estancamiento**: 4 sesiones seguidas sin mejorar el 1RM estimado ni las repeticiones. Antes de cambiar el ejercicio, la app revisa el sueño, la carga deportiva y el cumplimiento.

**Récords**: 1RM estimado (Epley con reps + RIR), peso máximo, repeticiones y volumen.

## Volumen

- **Series fraccionadas**: una serie directa (motor principal) vale 1 y una indirecta (sinergista relevante) vale 0,5.
- **Objetivos por prioridad**:

| Prioridad | Series/semana |
|---|---|
| 3, punto débil | 10-18 |
| 2, desarrollo | 6-12 |
| 1, mantenimiento | 3-8 |
| Espalda baja | 5-10 (progresión cautelosa) |

- Con más días, el mismo volumen se reparte en más sesiones (sesión D). El total de series de fuerza varía como máximo un 10 %; esto está verificado en las pruebas.

## Adaptación al tiempo (15-120 min, personalizado o sin límite)

1. Estimar la duración: trabajo por serie, descansos, series de aproximación, 60 s de transición por ejercicio, calentamiento y vuelta a la calma.
2. Si sobra tiempo, la sesión **no** suma series de fuerza. Agrega movilidad o core.
3. Si falta tiempo, los pasos son en este orden:
   1. Calentamiento compacto (con 30 minutos o menos).
   2. Superseries de músculos no competitivos.
   3. Descansos más cortos en aislamientos.
   4. Una serie menos en ejercicios no prioritarios.
   5. Quitar ejercicios según su valor (prioridad del músculo × 2, +2 si es principal, +1 si es prioritario, + bonus a core y zona lumbar).
4. Siempre se conservan los ejercicios principales y el core. Cada cambio se informa con su motivo.
5. **A mitad de sesión**: recalcula solo lo pendiente, sin tocar lo ya registrado.

## Semáforo lumbar

Ver el detalle en [PROGRAMA.md](PROGRAMA.md#protocolo-de-síntomas-semáforo).

- Urgente o rojo: «no entrenar fuerza». Si es urgente, buscar atención médica hoy mismo.
- Amarillo: la sesión se adapta. Se reemplazan los ejercicios no tolerables, la carga baja ~20 % y el RIR sube.
- Para el estado actual cuenta el registro más reciente de las últimas 72 h. Un rojo de las últimas 48 h mantiene el amarillo hasta que registres un verde.

## Recuperación (0-100, orientativo)

El punto de partida es 80. Después se ajusta así:

| Factor | Ajuste |
|---|---|
| Sueño de menos de 6 h | −20 |
| Sueño de 6 a 7 h | −10 |
| Sueño de 7 h o más | +5 |
| Calidad de sueño ≤ 2/5 | −10 |
| Energía | ±7 por punto respecto de 3/5 |
| Cansancio general | −7 por punto por encima de 2/5 |
| Dolor muscular | −5 por grupo (máximo −15) |
| Carga deportiva en 48 h > 300 | −8 |
| Carga deportiva en 48 h > 600 | −15 |
| 4 o más grupos con fatiga alta | −10 |
| Estado lumbar amarillo | −15 |
| Estado lumbar rojo | Puntaje máximo 20 y «no entrenar» |

**Resultado**:

| Puntaje | Nivel | Recomendación |
|---|---|---|
| 75 o más | Alto | Entrenar |
| 55 a 74 | Normal | Entrenar |
| 40 a 54 | Reducido | Sesión reducida |
| Menos de 40 | Bajo | Descanso |

Con menos de 3 datos del día la confianza es **baja** y la app lo avisa.

**Fatiga por músculo**: cada sesión y cada deporte cargan los músculos que usan. La fatiga decae de forma lineal y desaparece a las 72 h. Es un modelo orientativo y no una medición.

## «¿Qué entreno hoy?»

La app decide en este orden:

1. **Estado lumbar rojo**: no entrenar.
2. **Descanso o movilidad** en cualquiera de estos casos:
   - Ya entrenaste hoy.
   - Entrenaste los 2 días anteriores y tu recuperación no es alta.
   - Tu recuperación es baja.
   - Ya completaste todas las sesiones de la semana.
3. **Elegir la sesión**:
   - Se sigue la rotación (A → B → C) y se saltan las ya hechas esa semana.
   - Si **vos** moviste, dividiste o combinaste una sesión para hoy, esa va primera.
   - Se penaliza:
     - Una sesión que carga mucho músculos con fatiga alta.
     - Piernas pesadas el día antes o el día después de rugby, fútbol, surf o running intensos.
     - Espalda y hombros pesados antes de boxeo o surf.
   - Se elige la sesión con menor penalización. Si se adelanta una, se explica por qué.
4. **Ajustes**:
   - Con recuperación reducida, la sesión es reducida.
   - Con lumbar en amarillo, se adapta la sesión.
   - Con tiempo indicado, se ajusta la duración.
   - Si mañana hay piernas exigentes, RIR +1 en el tren inferior.

Una sesión **perdida** no se acumula: se retoma la rotación con el volumen normal.

## Planificación semanal y reprogramación

- **Disponibilidad**: de 0 a 6 días, días concretos opcionales y minutos por día.
- **Distribución automática**: evita días seguidos y los días anteriores o posteriores a deportes exigentes. Bloquea los días pasados y los anteriores al inicio del ciclo.
- **Mover, cancelar, dividir y combinar**: cada acción genera una **propuesta**. La propuesta muestra:
  - qué cambia y por qué;
  - qué se mantiene;
  - el impacto en el volumen;
  - la próxima sesión;
  - los riesgos de recuperación.

  El plan solo cambia cuando la **aceptás**. Rechazarla no modifica nada (verificado en las pruebas).
- **Cancelar** nunca suma las series perdidas a otro día. Si hay un día libre, propone reubicar la sesión.
- **Vacaciones**: semana con 0 días y ciclo en pausa. Las semanas del ciclo se corren.

## Estimaciones (datos faltantes)

| Dato | Orden de búsqueda | Confianza |
|---|---|---|
| Duración | 1) lo que ingresás; 2) la mediana de tus registros de ese deporte; 3) un valor típico de referencia | alta / media / baja |
| Intensidad | 1) lo que ingresás; 2) preguntas simples (¿podías hablar?, ¿te faltaba el aire?, ¿hubo pausas?, ¿terminaste agotado?, ¿fue partido?); 3) referencia | alta / media / baja |

Cada dato estimado se marca con su **fuente** y su **confianza**, y se puede corregir después.

**Carga sRPE** = minutos × RPE (Foster 2001). Sirve para comparar tus semanas. No es una medición fisiológica.

**Tendencia de carga**: los últimos 7 días contra el promedio semanal de 28 días. Es **solo una tendencia**, con la advertencia de Impellizzeri 2020.

## Energía

- **Reposo (BMR)**: Mifflin-St Jeor. Durante el día se acumula de forma proporcional a la hora.
- **NEAT (actividad cotidiana)**:
  - Si cargaste pasos: pasos × largo de paso × peso × 0,55 kcal/kg/km.
  - Si no: nivel × BMR (bajo 15 %, moderado 25 %, alto 35 %, muy alto 45 %).
  - Con datos importados: kcal activas del dispositivo menos las de sus entrenamientos.
- **EAT (ejercicio)**: MET netos = (MET − 1) × BMR/1440 × minutos. Los MET salen del Compendio 2024, ajustados por intensidad. Si hay kcal del dispositivo, se usan esas (sabiendo que los relojes estiman mal las calorías, según Shcherbina 2017).
- **TEF (digestión)**: TDEE = (BMR + NEAT + EAT) / 0,9, es decir, ~10 % del total.
- **Activas vs totales**: las activas son NEAT + EAT; las totales suman también el reposo y el TEF.
- **Acumulado vs proyección**: el acumulado incluye solo lo que ya pasó. La proyección suma el resto del día y lo planificado.
- **Sin doble conteo**: dos actividades compatibles que se superponen en más del 50 % de la más corta (por ejemplo, una carga manual y un import, o gimnasio y «funcional») se cuentan una vez. Gana el dato de dispositivo y el duplicado queda visible.
- **Mantenimiento adaptativo**: compara la tendencia del peso (promedio de 7 registros) con el consumo, si lo registrás. Tiene confianza baja hasta que hay al menos 2-3 semanas de datos.

## Ciclos de 8 semanas (ilimitados)

Al terminar un ciclo, la app arma un informe con:

- cumplimiento;
- progreso por ejercicio;
- estancamientos;
- volumen por músculo;
- deporte;
- síntomas lumbares;
- recuperación;
- medidas.

Después ofrece 4 opciones y **recomienda** una:

| Opción | Cuándo la recomienda |
|---|---|
| Descarga o recuperación | Síntomas lumbares en empeoramiento o algún rojo, o sueño medio < 6,5 h o energía < 2,5/5 |
| Optimizar | 30 % o más de los ejercicios estancados, o progreso parcial (reemplaza los estancados y los que dieron molestias por alternativas tolerables) |
| Repetir | 60 % o más de los ejercicios mejoraron y el cumplimiento es del 70 % o más |
| Nuevo programa | La elegís vos: mantiene los ejercicios principales y rota los accesorios |

Vos elegís. Antes de crear el ciclo se ve una vista previa de los cambios. El historial **nunca** se borra. Además se puede:

- pausar y reanudar;
- extender;
- forzar una descarga esta semana;
- renombrar;
- duplicar;
- comparar ciclos.

## Asistente

Interpreta frases en español rioplatense con patrones de texto (sin conexión y sin IA externa). Algunos ejemplos:

- «Ayer jugué dos horas al rugby»
- «Hoy solamente tengo 30 minutos»
- «Me duele la espalda baja»
- «Pasame la rutina de mañana al viernes»
- «Me voy de viaje una semana»

Siempre muestra lo que entendió y pide confirmación antes de guardar o cambiar algo.
