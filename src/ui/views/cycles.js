import { html, ymd, deepClone, addDays, weekStart, fmtDate } from '../../util.js';
import { S, activeCycle, upsert, logChange, priorities, createFirstCycle } from '../../store.js';
import { cycleReport, OPTIONS, nextCycle, newCycle } from '../../engine/cycles.js';
import { cycleWeek, cycleLength, isCycleOver } from '../../engine/planner.js';
import { exerciseTolerance } from '../../engine/symptoms.js';
import { rerender, openModal, closeModal, toast, confirmDialog, go } from '../../app.js';

const bundle = () => ({ workouts: S.workouts, activities: S.activities, symptoms: S.symptoms, body: S.body, checkins: S.checkins, weekplans: S.weekplans, priorities: priorities() });

export function reportHtml(r) {
  return html`<div class="report">
    <p><b>${r.start} → ${r.end}</b> · ${r.workouts} entrenamientos · cumplimiento ${r.compliance}%</p>
    ${r.missing.length ? html`<div class="callout small">Información faltante: ${r.missing.join(' ')}</div>` : ''}
    <h4>Progreso por ejercicio</h4><table class="tbl small"><tr><th>Ejercicio</th><th>Inicio</th><th>Final</th><th>Cambio</th></tr>${r.exercises.map((e) => html`<tr><td>${e.name}${e.stagnant ? ' ⚠' : ''}</td><td>${e.firstW ? `${e.firstW} kg` : `${e.firstReps} reps`}</td><td>${e.lastW ? `${e.lastW} kg` : `${e.lastReps} reps`}</td><td class="${(e.change ?? 0) > 0 ? 'ok' : (e.change ?? 0) < 0 ? 'bad' : ''}">${e.change != null ? (e.change > 0 ? '+' : '') + e.change + '%' : '—'}</td></tr>`)}</table>
    <p class="small">Mejoraron ${r.improving} de ${r.exercises.length}. ${r.stagnant.length ? `Estancados: ${r.stagnant.join(', ')}.` : ''}</p>
    <h4>Volumen promedio semanal (series fraccionadas)</h4><p class="small">${r.volume.filter((v) => v.priority === 3).map((v) => `${v.name}: ${v.total} (${v.status})`).join(' · ')}</p>
    ${r.bodyChange ? html`<h4>Cuerpo</h4><p class="small">Peso ${r.bodyChange.weight > 0 ? '+' : ''}${r.bodyChange.weight} kg${r.bodyChange.waist != null ? ` · cintura ${r.bodyChange.waist} cm` : ''}${r.bodyChange.chest != null ? ` · pecho ${r.bodyChange.chest} cm` : ''}${r.bodyChange.glutes != null ? ` · glúteos ${r.bodyChange.glutes} cm` : ''}${r.bodyChange.arm != null ? ` · brazo ${r.bodyChange.arm} cm` : ''}</p>` : ''}
    ${r.lumbar ? html`<h4>Salud lumbar</h4><p class="small">Dolor medio ${r.lumbar.avgPain} (1ª mitad ${r.lumbar.firstHalf} → 2ª mitad ${r.lumbar.secondHalf}) · rigidez ${r.lumbar.avgStiff} · amarillos ${r.lumbar.yellow} · rojos ${r.lumbar.red}</p>` : ''}
    <h4>Tolerancia</h4><p class="small">Mejor tolerados: ${r.tolerated.join(', ') || '—'}<br>Con molestias: ${r.discomfort.join(', ') || 'ninguno'}</p>
    <h4>Deportes</h4><p class="small">${Object.entries(r.sports).map(([k, v]) => `${k}: ${v.count} (${v.min} min)`).join(' · ') || '—'}</p>
    ${r.recovery ? html`<h4>Recuperación</h4><p class="small">Sueño medio ${r.recovery.sleep} h · energía ${r.recovery.energy}/5</p>` : ''}
    <h4>Oportunidades de mejora</h4><ul class="small">${r.opportunities.map((o) => html`<li>${o}</li>`)}${!r.opportunities.length ? html`<li>Sin puntos críticos.</li>` : ''}</ul></div>`;
}

export default {
  title: 'Ciclos',
  render(p) {
    const today = ymd();
    const c = activeCycle();
    const all = [...S.cycles].sort((a, b) => (a.startDate < b.startDate ? 1 : -1));
    if (p.args[0]) {
      const cy = S.cycles.find((x) => x.id === p.args[0]);
      if (!cy) return html`<p>No encontrado.</p>`;
      return html`<div class="card"><h2>${cy.name}</h2>${reportHtml(cycleReport(cy, bundle(), today))}<button class="btn ghost" data-act="duplicate" data-id="${cy.id}">Repetir este ciclo (duplicar rutina)</button></div>`;
    }
    const over = c && isCycleOver(c, today);
    const r = c ? cycleReport(c, bundle(), today) : null;
    return html`
    ${c ? html`<div class="card"><div class="row between"><h2>${c.name}</h2><span class="badge">${c.status}</span></div>
      <p>Inicio ${fmtDate(c.startDate)} · semana ${Math.min(cycleWeek(c, today), cycleLength(c))} de ${cycleLength(c)}${c.pausedDays ? ` · ${c.pausedDays} días en pausa` : ''}</p>
      <div class="row gap wrap">${c.status === 'activo' ? html`<button class="chip" data-act="pause">Pausar</button>` : html`<button class="chip" data-act="resume">Reanudar</button>`}<button class="chip" data-act="extend">Extender 1 semana</button><button class="chip" data-act="deload-now">Descarga esta semana</button><button class="chip" data-act="rename">Renombrar</button><button class="chip danger" data-act="finish">Finalizar ciclo</button></div>
      <p class="small muted">Una semana adaptada o con menos sesiones no se considera fallida: el objetivo es un estímulo sostenible.</p></div>
      ${over ? html`<div class="card warnc"><b>Completaste las ${cycleLength(c)} semanas.</b> Revisá el informe y elegí cómo seguir.</div>` : ''}
      <div class="card"><h3>Informe del ciclo ${over ? '' : '(parcial)'}</h3>${reportHtml(r)}</div>
      <div class="card"><h3>¿Cómo continuar?</h3>
        <p class="small">Recomendación: <b>${OPTIONS[r.recommendation.option].title}</b> — ${r.recommendation.why.join(' ')} La decisión es tuya.</p>
        ${Object.entries(OPTIONS).map(([k, o]) => html`<button class="listbtn ${r.recommendation.option === k ? 'rec' : ''}" data-act="choose" data-o="${k}"><b>${o.n}. ${o.title}</b>${r.recommendation.option === k ? ' ★ recomendado' : ''}<br><span class="small muted">${o.desc}</span></button>`)}
      </div>` : html`<div class="card"><h2>Sin ciclo activo</h2><button class="btn" data-act="start-new">Iniciar nuevo ciclo</button></div>`}
    <div class="card"><h3>Historial de ciclos</h3>${all.map((x) => html`<a class="li" href="#/cycles/${x.id}"><b>${x.name}</b><span class="small muted">${x.startDate}${x.endDate ? ' → ' + x.endDate : ''} · ${x.status}${x.decision ? ' · ' + OPTIONS[x.decision]?.title : ''}</span></a>`)}
      <p class="small muted">No hay límite de ciclos. Los registros, récords y estadísticas se conservan siempre.</p></div>`;
  },
  actions: {
    async pause() { const c = deepClone(activeCycle()); c.status = 'pausado'; c.pausedAt = ymd(); await upsert('cycles', c); await logChange('Ciclo pausado', c.name); rerender(); },
    async resume() { const c = deepClone(activeCycle()); const days = c.pausedAt ? Math.max(0, Math.round((new Date(ymd()) - new Date(c.pausedAt)) / 86400000)) : 0; c.pausedDays = (c.pausedDays || 0) + days; c.status = 'activo'; c.pausedAt = null; await upsert('cycles', c); await logChange('Ciclo reanudado', `${days} días en pausa no cuentan`); rerender(); },
    async extend() { const c = deepClone(activeCycle()); c.extraWeeks = (c.extraWeeks || 0) + 1; await upsert('cycles', c); await logChange('Ciclo extendido 1 semana', c.name); toast('Extendido: la semana extra repite la fase de intensificación'); rerender(); },
    async 'deload-now'() {
      if (!(await confirmDialog('¿Hacer descarga esta semana (≈50 % de series, RIR 3-4)? Al terminar la semana se vuelve al plan.'))) return;
      const c = deepClone(activeCycle()); c.forceDeloadWeek = weekStart(ymd()); await upsert('cycles', c); await logChange('Descarga reactiva', 'Elegida por el usuario'); toast('Descarga aplicada a esta semana'); rerender();
    },
    async rename() { openModal(html`<form data-submit="do-rename"><label>Nombre<input name="n" value="${activeCycle().name}"></label><button class="btn">Guardar</button></form>`); },
    async 'do-rename'(form) { const c = deepClone(activeCycle()); c.name = new FormData(form).get('n'); await upsert('cycles', c); closeModal(); rerender(); },
    async finish() { if (!(await confirmDialog('¿Finalizar el ciclo ahora? Se conserva todo el historial.'))) return; const c = deepClone(activeCycle()); c.status = 'finalizado'; c.endDate = ymd(); await upsert('cycles', c); await logChange('Ciclo finalizado', c.name); rerender(); },
    async choose(el) {
      const prev = activeCycle(); const today = ymd();
      const r = cycleReport(prev, bundle(), today);
      const painful = Object.fromEntries(Object.entries(exerciseTolerance(S.workouts.filter((w) => w.cycleId === prev.id))).filter(([, v]) => v.pain >= 2));
      const start = isCycleOver(prev, today) ? today : addDays(weekStart(today), 7);
      const { cycle, changes } = nextCycle(prev, el.dataset.o, r, today, { painfulIds: painful, startDate: start });
      openModal(html`<h3>${OPTIONS[el.dataset.o].title}</h3><p class="small">Nuevo: <b>${cycle.name}</b>, inicio ${fmtDate(start)}.</p><ul class="small">${changes.map((x) => html`<li>${x}</li>`)}</ul><p class="small muted">El ciclo actual se marca como finalizado; nada se borra.</p>
        <div class="row gap"><button class="btn ghost" data-act="close-modal">Cancelar</button><button class="btn" data-act="confirm-next" data-o="${el.dataset.o}">Confirmar</button></div>`);
      window.__nextCycle = { cycle, changes, prevId: prev.id };
    },
    async 'confirm-next'() {
      const { cycle, changes, prevId } = window.__nextCycle || {};
      if (!cycle) return;
      const prev = deepClone(S.cycles.find((x) => x.id === prevId)); prev.status = 'finalizado'; prev.endDate = prev.endDate || ymd();
      await upsert('cycles', prev); await upsert('cycles', cycle);
      await logChange(`Nuevo ciclo: ${cycle.name}`, changes.join(' '));
      window.__nextCycle = null; closeModal(); toast('Nuevo ciclo creado'); go('#/routine');
    },
    async duplicate(el) {
      const src = S.cycles.find((x) => x.id === el.dataset.id);
      if (activeCycle() && !(await confirmDialog('Hay un ciclo activo. ¿Finalizarlo y empezar una copia de este?'))) return;
      const cur = activeCycle(); if (cur) { const c = deepClone(cur); c.status = 'finalizado'; c.endDate = ymd(); await upsert('cycles', c); }
      const n = newCycle({ number: Math.max(...S.cycles.map((x) => x.number || 1)) + 1, startDate: ymd(), template: deepClone(src.template), createdFrom: src.id, decision: 'repetir', priorities: priorities() });
      await upsert('cycles', n); await logChange(`Ciclo duplicado desde ${src.name}`, ''); go('#/routine');
    },
    async 'start-new'() { await createFirstCycle(ymd()); rerender(); },
  },
};
