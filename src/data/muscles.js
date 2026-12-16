// Grupos musculares, prioridades por defecto y rangos objetivo de series semanales.
// Series "fraccionadas": directa = 1, indirecta = 0,5 (ver docs/CIENCIA.md §Volumen).

export const MUSCLES = {
  pecho: { name: 'Pecho', short: 'Pecho', region: 'torso', group: 'empuje' },
  dorsales: { name: 'Dorsales', short: 'Dorsales', region: 'torso', group: 'traccion' },
  espalda_alta: { name: 'Espalda alta (trapecio medio/romboides)', short: 'Espalda alta', region: 'torso', group: 'traccion' },
  deltoide_post: { name: 'Deltoides posterior', short: 'Deltoides post.', region: 'torso', group: 'hombro' },
  deltoide_lat: { name: 'Deltoides lateral', short: 'Deltoides lat.', region: 'torso', group: 'hombro' },
  deltoide_ant: { name: 'Deltoides anterior', short: 'Deltoides ant.', region: 'torso', group: 'hombro' },
  biceps: { name: 'Bíceps', short: 'Bíceps', region: 'torso', group: 'brazo' },
  triceps: { name: 'Tríceps', short: 'Tríceps', region: 'torso', group: 'brazo' },
  gluteo_mayor: { name: 'Glúteo mayor', short: 'Glúteo mayor', region: 'pierna', group: 'cadera' },
  gluteo_medio: { name: 'Glúteo medio y menor', short: 'Glúteo medio', region: 'pierna', group: 'cadera' },
  cuadriceps: { name: 'Cuádriceps', short: 'Cuádriceps', region: 'pierna', group: 'pierna' },
  isquios: { name: 'Isquiosurales', short: 'Isquios', region: 'pierna', group: 'pierna' },
  gemelos: { name: 'Gemelos', short: 'Gemelos', region: 'pierna', group: 'pierna' },
  oblicuos: { name: 'Oblicuos', short: 'Oblicuos', region: 'core', group: 'core' },
  abdomen: { name: 'Recto y transverso abdominal', short: 'Abdomen', region: 'core', group: 'core' },
  lumbar: { name: 'Erectores / espalda baja', short: 'Espalda baja', region: 'core', group: 'core' },
};

// 3 = prioridad alta (punto débil), 2 = desarrollo normal, 1 = mantenimiento
export const DEFAULT_PRIORITIES = {
  oblicuos: 3, gluteo_mayor: 3, gluteo_medio: 3, pecho: 3, lumbar: 3, dorsales: 3,
  deltoide_post: 3, deltoide_lat: 3,
  biceps: 2, cuadriceps: 2, isquios: 2, espalda_alta: 2, abdomen: 2,
  triceps: 1, gemelos: 1, deltoide_ant: 1,
};

export const PRIORITY_LABEL = { 3: 'Alta', 2: 'Normal', 1: 'Mantenimiento' };

// Rangos orientativos de series fraccionadas por semana según prioridad.
// Músculos de zona media/lumbar se cuentan aparte (trabajo de resistencia/estabilidad).
export const WEEKLY_TARGET = {
  3: [10, 18],
  2: [6, 12],
  1: [3, 8],
};

export function targetFor(muscle, level) {
  if (muscle === 'lumbar') return level >= 3 ? [5, 10] : [3, 8];
  if (muscle === 'abdomen') return [4, 10];
  return WEEKLY_TARGET[level] || WEEKLY_TARGET[2];
}
