import { html } from '../../util.js';

const ITEMS = [
  ['today', '🎯', '¿Qué entreno hoy?', 'Recomendación según tiempo, fatiga y espalda'],
  ['log', '➕', 'Registrar deporte', 'Surf, rugby, boxeo, fútbol y más'],
  ['assistant', '💬', 'Asistente', 'Contale qué pasó en lenguaje natural'],
  ['back', '🟢', 'Salud lumbar', 'Semáforo, registro y protocolo'],
  ['body', '📏', 'Seguimiento físico', 'Peso, medidas, fotos y check-in'],
  ['stats', '📈', 'Estadísticas', 'Fuerza, volumen, constancia'],
  ['energy', '🔥', 'Gasto energético', 'Calorías estimadas con fuente y confianza'],
  ['library', '📚', 'Biblioteca de ejercicios', 'Fichas técnicas completas'],
  ['cycles', '🔁', 'Ciclos', 'Informe, repetir u optimizar'],
  ['reports', '🗒️', 'Informes', 'Diarios, semanales y de ciclo'],
  ['settings', '⚙️', 'Perfil y configuración', 'Prioridades, copias, privacidad'],
];

export default {
  title: 'Más',
  render() {
    return html`<div class="list">${ITEMS.map(([r, i, t, d]) => html`<a class="li big" href="#/${r}"><span class="ico">${i}</span><span><b>${t}</b><br><span class="small muted">${d}</span></span></a>`)}</div>`;
  },
};
