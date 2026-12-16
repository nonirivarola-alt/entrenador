import { html, ymd, addDays, weekStart, fmtDate } from '../../util.js';
import { S, upsert, dataBundle, activeCycle, priorities } from '../../store.js';
import { dailyReport, weeklyReport } from '../../engine/reports.js';
import { cycleReport } from '../../engine/cycles.js';
import { lightBadge } from '../components.js';
import { reportHtml } from './cycles.js';
import { rerender, toast } from '../../app.js';

let open = null;

function dailyHtml(r) {
  return html`<p><b>${fmtDate(r.date)}</b></p>
    <p class="small">Entrenamientos: ${r.workouts.map((w) => `Sesión ${w.key} (${w.sets} series, ${w.min ?? '?'} min)`).join(', ') || '—'}<br>
    Deportes: ${r.activities.map((a) => `${a.name} ${a.min} min`).join(', ') || '—'}<br>
    Minutos activos: ${r.activeMin} · Calorías activas ≈ ${r.kcalActive} · totales ≈ ${r.kcalTotal} (confianza ${r.energyConfidence})<br>
    Preparación: ${r.readiness}/100 · Lumbar: ${lightBadge(r.lumbar)}</p>
    ${r.prs.length ? html`<p class="small">🏆 ${r.prs.join(' · ')}</p>` : ''}
    <p class="small"><b>Para mañana:</b> ${r.tomorrow}</p>
    ${r.missing.length ? html`<p class="small muted">Faltó registrar: ${r.missing.join(', ')}</p>` : ''}`;
}
function weeklyHtml(r) {
  return html`<p><b>Semana del ${fmtDate(r.weekStart)}</b></p>
    <p class="small">Gimnasio: ${r.gymDays}${r.plannedGym != null ? ` de ${r.plannedGym} planificadas` : ''} · Minutos activos: ${r.activeMin}<br>
    Deportes: ${r.sports.join(', ') || '—'}<br>Sueño medio: ${r.sleepAvg ?? '—'} h · Energía: ${r.energyAvg ?? '—'}/5 · Dolor lumbar medio: ${r.painAvg ?? '—'}<br>
    Gasto calórico medio: ${r.kcalAvg ?? '—'} kcal/día${r.load?.ratio ? ` · Carga aguda/crónica: ${r.load.ratio}` : ''}</p>
    <h4>Volumen de músculos prioritarios</h4><p class="small">${r.volume.filter((v) => v.priority === 3).map((v) => `${v.name}: ${v.total} (${v.status})`).join(' · ')}</p>
    ${r.modifications.length ? html`<h4>Modificaciones</h4><ul class="small">${r.modifications.map((m) => html`<li>${m}</li>`)}</ul>` : ''}
    <h4>Recomendaciones</h4><ul class="small">${r.recommendations.map((m) => html`<li>${m}</li>`)}</ul>
    ${r.missing.length ? html`<p class="small muted">Faltó registrar: ${r.missing.join(', ')}</p>` : ''}`;
}

export default {
  title: 'Informes',
  render() {
    const list = [...S.reports].sort((a, b) => (a.created < b.created ? 1 : -1));
    const c = activeCycle();
    return html`<div class="row gap wrap"><button class="btn ghost" data-act="gen-d">Generar informe de hoy</button><button class="btn ghost" data-act="gen-w">Informe de esta semana</button>${c ? html`<button class="btn ghost" data-act="gen-c">Informe del ciclo</button>` : ''}</div>
      <p class="small muted">Los informes se generan al abrir la app (día anterior y semana anterior) o cuando los pedís. No hay procesos en segundo plano: una web app en iPhone no puede ejecutarse cerrada.</p>
      ${open ? html`<div class="card">${open.kind === 'diario' ? dailyHtml(open) : open.kind === 'semanal' ? weeklyHtml(open) : reportHtml(open)}</div>` : ''}
      <div class="list">${list.map((r) => html`<button class="li" data-act="open" data-id="${r.id}"><b>${r.kind === 'diario' ? 'Diario' : r.kind === 'semanal' ? 'Semanal' : 'Ciclo'}</b><span class="small muted">${r.date ? fmtDate(r.date) : r.weekStart ? 'Semana del ' + fmtDate(r.weekStart) : r.name || ''}</span></button>`)}${!list.length ? html`<p class="muted">Todavía no hay informes.</p>` : ''}</div>`;
  },
  actions: {
    open(el) { open = S.reports.find((r) => r.id === el.dataset.id); rerender(); window.scrollTo(0, 0); },
    async 'gen-d'() { open = dailyReport(ymd(), dataBundle()); toast('Informe parcial de hoy (no se guarda hasta mañana)'); rerender(); },
    async 'gen-w'() { const ws = weekStart(ymd()); open = weeklyReport(ws, dataBundle(), S.weekplans.find((p) => p.weekStart === ws)); rerender(); },
    async 'gen-c'() {
      const c = activeCycle();
      const r = cycleReport(c, { workouts: S.workouts, activities: S.activities, symptoms: S.symptoms, body: S.body, checkins: S.checkins, weekplans: S.weekplans, priorities: priorities() }, ymd());
      open = { ...r, kind: 'ciclo', id: 'c-' + c.id + '-' + ymd(), created: new Date().toISOString() };
      await upsert('reports', open); rerender();
    },
  },
};
void addDays;
