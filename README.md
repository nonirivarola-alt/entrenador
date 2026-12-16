# Entrenador Noni — entrenador personal digital

Aplicación web progresiva (PWA) para entrenar desde el iPhone. Funciona sin conexión y guarda los datos solo en tu teléfono.

Incluye:

- Programa de 8 semanas adaptado a una hernia L5-S1 resuelta.
- Progresión automática.
- Planificación semanal flexible.
- Deportes (surf, rugby, boxeo, fútbol).
- Calorías.
- Semáforo lumbar.
- Ciclos ilimitados con informes.

## Empezar

- **Instalar en el iPhone y publicar gratis con HTTPS**: [docs/INSTALACION.md](docs/INSTALACION.md)
- **Probar en la computadora**: `powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Port 8765` y abrir `http://localhost:8765`
- **Pruebas automáticas**: `http://localhost:8765/tests/index.html`

## Documentación

| Documento | Contenido |
|---|---|
| [docs/PROGRAMA.md](docs/PROGRAMA.md) | Programa de 8 semanas, volumen por músculo, protocolo lumbar y de síntomas |
| [docs/CIENCIA.md](docs/CIENCIA.md) | Base científica con referencias verificadas y nivel de evidencia |
| [docs/REGLAS.md](docs/REGLAS.md) | Cómo decide la app: progresión, tiempo, planificación, estimaciones, energía y ciclos |
| [docs/AUDITORIA.md](docs/AUDITORIA.md) | Resultados de pruebas, los 40 escenarios, limitaciones y mejoras futuras |
| [PROYECTO.md](PROYECTO.md) | Seguimiento: estado, decisiones y errores corregidos |

## Estructura del código

```
index.html, styles.css, manifest.webmanifest, sw.js   Shell de la PWA
icons/                                                 Íconos
src/app.js                                             Router, temporizador de descanso, arranque
src/db.js                                              IndexedDB, migraciones, exportar/importar
src/store.js, src/workoutService.js                    Estado en memoria, entrenamiento activo
src/data/                                              Músculos, ejercicios (fichas), programa, actividades
src/engine/                                            Motores de reglas (funciones puras, testeadas)
src/ui/                                                Componentes, gráficos SVG y pantallas
tests/                                                 Pruebas automáticas en el navegador
tools/                                                 Servidor local e íconos (solo desarrollo)
```

## Aviso

Esta app **no reemplaza** a un médico ni a un kinesiólogo, y **no diagnostica**. Ante señales de alarma (adormecimiento en la zona genital, cambios en el control de la vejiga o el intestino, pérdida de fuerza progresiva), buscá atención médica urgente.
