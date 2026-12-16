# Auditoría y resultados de pruebas

**Fecha**: 16 de diciembre de 2026.

**Entorno de prueba**:

- Navegador integrado (Chromium) en Windows 11, con vista móvil de 375×812.
- Servidor local `tools/serve.ps1`.

> **Limitación importante**: no se probó en un iPhone real ni en Safari. El código usa APIs estándar compatibles con Safari/iOS recientes (IndexedDB, Service Worker, módulos ES), pero la prueba final en tu teléfono la tenés que hacer vos. Ver la lista de verificación al final.

## 1. Pruebas automáticas

Archivo: `tests/tests.js`. Se abre en `tests/index.html`.

**Resultado de la última corrida: 67 de 67 pruebas superadas.**

| Grupo | Cantidad | Qué cubre |
|---|---|---|
| Integridad de datos | 5 | Ejercicios y alternativas existentes; restricción de sentadilla y peso muerto libres; fichas completas; videos como búsquedas |
| Cálculos básicos | 7 | Mifflin, Epley con RIR, series fraccionadas, fases, volumen por prioridad, duración de sesiones, mantenimiento sin excesos |
| Escenarios reales | 39 | Escenarios 01-40 del pedido, salvo el 04 (ver la tabla) |
| Reglas adicionales | 16 | Progresión, estancamiento, récords, semáforo, dividir/combinar, recálculo a mitad de sesión, asistente (14 frases), CSV/GPX, sRPE, dedupe, recomendación de ciclo, descarga reactiva |

### Errores que encontraron las pruebas (corregidos)

1. **Volumen insuficiente** en deltoides lateral (6 series) y glúteo medio (8,5). Se agregaron laterales en A y abducción en polea en C, y una serie más de laterales en B.
2. **Sesiones demasiado largas** (hasta 109 min) tras ese agregado. Se organizaron superseries fijas de músculos no competitivos, se ajustaron descansos y se quitó una serie de suitcase carry. La semana pico queda en 81-99 min con calentamiento y vuelta a la calma.
3. **Sesión perdida**: «¿Qué entreno hoy?» saltaba la sesión perdida porque seguía el plan automático en lugar de la rotación. Ahora solo da prioridad al plan cuando **vos** moviste, dividiste o combinaste una sesión.
4. **Boxeo al día siguiente**: no se advertía el conflicto con una sesión de espalda y hombros. Se ajustó el umbral y se agregó la advertencia.
5. **Fichas incompletas**: curl martillo, movilidad 90/90 y caminata no tenían cues ni errores comunes. Se completaron.
6. **Ejercicios sin carga** (Pallof, planchas): la app sugería «bajar ~7 %» con 0 kg. Ahora sugiere una variante, más tiempo o más descanso.

## 2. Pruebas manuales en el navegador (realizadas)

| Prueba | Resultado |
|---|---|
| Primer uso: onboarding → Inicio | ✔ Recomienda A en el primer día. |
| Recorrido de las 20 pantallas | ✔ Sin errores de consola ni textos «undefined» o «NaN». |
| Sesión de 30 min | ✔ Estimado ≈29 min; mantiene los principales, la abducción y el Pallof. Informa 9 adaptaciones. |
| Entrenamiento completo: 8 series registradas, temporizador, sugerencias entre series, resumen final | ✔ |
| **Cierre accidental**: recargar a mitad de sesión | ✔ Conserva series, pesos y temporizador. |
| **Sin conexión**: activar el service worker (48 archivos en caché), apagar el servidor y recargar | ✔ La app carga y navega, incluidas las fichas de ejercicios. |
| **Exportar → borrar todo → importar** | ✔ Validación sin errores; perfil, ciclo y actividades restaurados. La exportación se hizo desde código; no se probó el selector de archivos del iPhone. |
| Asistente: «Ayer jugué dos horas al rugby» → confirmar | ✔ Registra rugby de 120 min ayer. Muestra carga sRPE 840, grupos fatigados y un impacto (adelanta B). |
| Calendario: mover A de miércoles a jueves | ✔ Propuesta completa; el plan solo cambia al aceptar. |
| Tema claro | ✔ |
| Aviso de copia de seguridad en Inicio | ✔ Tras corregir un error: leía la clave equivocada y siempre decía «nunca hiciste una». |

Otros errores encontrados y corregidos durante las pruebas manuales:

- Gráficos que se mostraban como texto.
- Botón «Volver» visible en Inicio.
- Primera sesión B en lugar de A cuando el ciclo empieza a mitad de semana.
- Service worker sirviendo archivos viejos durante el desarrollo.
- Etiquetas de músculos repetidas.
- Lista de adaptaciones confusa.
- La descarga reactiva no se aplicaba.
- Importación de copias con un formato de validación incorrecto.
- Restauración de fotos bloqueada por la política de seguridad.
- «Nuevo programa» que no cambiaba nada.
- Nombre duplicado en el calendario («A · A · …»).

## 3. Los 40 escenarios

**Leyenda**: **A** = prueba automática que pasa. **M** = verificado manualmente en el navegador.

| # | Escenario | Cómo se verificó |
|---|---|---|
| 1 | Primer entrenamiento | A + M |
| 2 | Entrenamiento completado | A + M |
| 3 | Cierre accidental | A (modelo) + M (recarga real) |
| 4 | Pérdida de conexión | M (servidor apagado) |
| 5 | Reemplazo de ejercicio | A |
| 6 | Molestias lumbares | A |
| 7 | Aumento de cargas | A |
| 8 | Fatiga acumulada | A |
| 9 | Entrenamiento perdido | A (corregido) |
| 10-14 | Semanas de 3, 1, 2, 5 y 0 días | A |
| 15-16 | Sesiones de 20 y 120 min | A (+ M con 30 min) |
| 17 | Rugby imprevisto | A + M |
| 18 | Boxeo adicional | A (corregido) |
| 19 | Surf | A |
| 20 | Running antes de piernas | A |
| 21 | Cancelación de último momento | A |
| 22 | Vacaciones | A |
| 23 | Cambio de calendario en el ciclo | A + M |
| 24-27 | Deporte sin dispositivo, sin intensidad, sin duración, datos insuficientes | A |
| 28 | Importación superpuesta | A |
| 29-31 | Calorías sin dispositivo, con import, acumulado vs proyección | A |
| 32-35 | Fin de ciclo, repetir, optimizar, múltiples ciclos | A |
| 36 | Exportación y recuperación | A + M |
| 37 | Actualización sin perder historial | A (migración) |
| 38 | Descansar es mejor | A |
| 39 | Síntomas que obligan a suspender | A |
| 40 | Rechazo de una recomendación | A + M |

## 4. Auditoría científica

- **Referencias**: todas verificadas (ver [CIENCIA.md](CIENCIA.md)).
  - Una tiene una expresión de preocupación (Owen 2020) y se marca como certeza baja.
  - De Kozey 2010 no se confirmó el DOI.
  - De Pelland 2026 no se confirmó el DOI de la versión final; se cita el preprint.
- **Sin afirmaciones de prevención de recurrencia de la hernia**. No se encontró evidencia directa y se aclara en la app y en la documentación.
- **Diagnóstico**: el semáforo es orientativo y no diagnostica. Las señales de alarma derivan a atención médica.
- **Calorías**: se muestran con rango y confianza. Se advierte que los relojes estiman mal el gasto.

## 5. Auditoría técnica y de privacidad

**Privacidad**:

- Sin dependencias externas, sin analítica y sin publicidad.
- La política de seguridad (CSP) bloquea conexiones a otros dominios (`connect-src 'self'`) y scripts en línea.
- No hay IA externa. El asistente funciona con reglas, sin conexión.

**Seguridad del código**: todo lo que escribe el usuario se escapa al mostrarse (plantilla `html`). No se usa `eval`.

**Datos**:

- Autoguardado en IndexedDB y copia del entrenamiento activo en localStorage.
- Migraciones versionadas.
- La importación se valida antes de escribir.
- Nunca se borra historial, salvo con «Borrar todo» (doble confirmación).

**Rendimiento**: unos 48 archivos y sin compilación. Carga instantánea desde caché.

## 6. Limitaciones reales

1. **No probada en un iPhone real.**
2. **Sin integración directa** con Apple Salud, Apple Watch, WHOOP, Garmin o Strava. Una PWA no puede leer HealthKit. Se importan archivos (GPX, TCX, CSV y export de Apple Salud). El export de Apple Salud completo puede ser muy pesado para procesarlo en el teléfono.
3. **Sin sincronización entre dispositivos**: se usa exportar/importar.
4. **Sin informes ni notificaciones en segundo plano**: iOS no ejecuta tareas de PWAs cerradas. Los informes se generan al abrir la app.
5. **Unidades en libras**: solo parcial (preferencia guardada; los cálculos internos son en kg).
6. **Asistente por reglas**: entiende frases frecuentes, no cualquier redacción. Siempre pide confirmación.
7. **Estimaciones** (calorías, fatiga, recuperación): son orientativas y llevan su nivel de confianza.
8. **Sin evidencia** de que el ejercicio prevenga la recurrencia de la hernia. El programa es una decisión práctica prudente, no una garantía.
9. Los **videos** son búsquedas en YouTube, no videos curados.

## 7. Mejoras futuras

- Sincronización opcional cifrada con autenticación. Requiere un servicio externo y tu autorización.
- Asistente con un modelo de IA **opcional**, siempre con tu consentimiento explícito antes de enviar datos.
- Conversión completa a libras.
- Videos curados por ejercicio, revisados por un profesional.
- Atajos de iOS (Shortcuts) para registrar actividades más rápido.
- Más tests de evaluación (por ejemplo, Biering-Sørensen, si tu kinesiólogo lo aprueba).
- Personalizar los rangos de volumen según tu respuesta individual a lo largo de varios ciclos.

## 8. Lista de verificación en tu iPhone (primer uso)

1. Instalar desde Safari → **Agregar a inicio** → abrir desde el ícono.
2. Completar el perfil. La recomendación del día tiene que ser la sesión A.
3. Empezar un entrenamiento, registrar una serie, cerrar la app desde el selector y volver a abrirla. Tiene que seguir la sesión.
4. Activar el modo avión, cerrar y abrir la app. Tiene que funcionar.
5. Exportar una copia y guardarla en Archivos.
