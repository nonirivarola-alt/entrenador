# Seguimiento del proyecto

**Última actualización**: 16 de diciembre de 2026.

## Estado

| Etapa | Estado |
|---|---|
| 1. Perfil y preguntas esenciales | ✔ |
| 2. Investigación (referencias verificadas) | ✔ |
| 3. Diseño de motores (progresión, volumen, tiempo, semáforo, planificación, estimaciones, energía, ciclos, asistente, importadores) | ✔ |
| 4. Pantallas A-L, informes, temas, navegación | ✔ |
| 5. PWA: offline, IndexedDB, autoguardado, recuperación, export/import, migraciones | ✔ |
| 6. Pruebas automáticas (67/67) y manuales en el navegador | ✔ |
| 7. Documentación y auditoría | ✔ |
| 8. Publicación en HTTPS | ✔ 16/12/2026: https://nonirivarola-alt.github.io/entrenador/ (GitHub Pages; 67/67 pruebas pasan en el sitio publicado) |
| 9. Prueba en iPhone real | **Pendiente (tuya)** |

## Decisiones

| Decisión | Motivo |
|---|---|
| PWA en JavaScript puro, sin compilación ni dependencias | Se mantiene sin herramientas, funciona offline y no hay terceros |
| Datos solo en el dispositivo (IndexedDB) | Privacidad. La sincronización necesitaría un servidor con autenticación, y para eso hace falta tu autorización |
| Motor por reglas, sin IA | Es transparente, funciona sin conexión y no envía datos personales |
| Full body A/B/C con énfasis | 2 o más estímulos por semana para cada punto débil en solo 3 días |
| Sin sentadilla ni peso muerto libres | Tu restricción médica. Figuran como «requiere evaluación profesional» |
| Series fraccionadas (1 / 0,5) | Contar el volumen indirecto de forma realista |
| Más días = mismo volumen | Evitar el exceso de volumen y respetar la recuperación del deporte |
| Calorías con fuente y confianza | Los valores son estimaciones; los relojes también estiman mal |
| Videos como búsquedas | No recomendar canales sin verificar |

## Errores encontrados y corregidos

Detalle en [docs/AUDITORIA.md](docs/AUDITORIA.md). En resumen:

**Interfaz**

- Gráficos escapados como texto.
- «Volver» visible en Inicio.
- Etiquetas de músculos repetidas.
- Nombre duplicado en el calendario.
- Aviso de copia de seguridad que leía la clave equivocada.

**Planificación**

- La primera sesión salía B en lugar de A al empezar el ciclo a mitad de semana.
- La sesión perdida se salteaba.
- No había advertencia de boxeo al día siguiente.
- La descarga reactiva no se aplicaba.

**Programa**

- Volumen bajo en deltoides lateral y glúteo medio.
- Sesiones largas (se resolvió con superseries).
- Fichas incompletas.
- Sugerencia de «bajar %» con 0 kg.
- «Nuevo programa» no cambiaba nada.

**Datos y desarrollo**

- Formato de validación de importación incorrecto.
- Restauración de fotos bloqueada por la CSP.
- Service worker con archivos viejos en desarrollo.
- Corrupción de acentos al editar con PowerShell 5.1. Lección: editar siempre los archivos como UTF-8.

## Pendientes y mejoras futuras

Ver [docs/AUDITORIA.md](docs/AUDITORIA.md#7-mejoras-futuras).
