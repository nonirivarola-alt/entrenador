import { html, uid, ymd } from '../../util.js';
import { S, upsert, remove } from '../../store.js';
import { EXERCISES, getExercise, LUMBAR_TIERS, EQUIPMENT, PATTERNS, primaryMuscle, registerCustom } from '../../data/exercises.js';
import { MUSCLES } from '../../data/muscles.js';
import { exerciseHistory, personalRecords } from '../../engine/progression.js';
import { exerciseTolerance } from '../../engine/symptoms.js';
import { exerciseSheet, tierBadge, toDisp, unit } from '../components.js';
import { lineChart } from '../charts.js';
import { rerender, go, toast, confirmDialog } from '../../app.js';

const F = { q: '', muscle: '', eq: '', diff: '', pattern: '', tier: '' };

export default {
  title: (p) => (p.args[0] ? 'Ejercicio' : 'Biblioteca'),
  render(p) {
    if (p.args[0] === 'nuevo') return newForm();
    if (p.args[0]) return detail(p.args[0]);
    const tol = exerciseTolerance(S.workouts.filter((w) => w.status === 'completado'));
    const list = EXERCISES.filter((e) =>
      (!F.q || e.name.toLowerCase().includes(F.q.toLowerCase())) && (!F.muscle || Object.keys(e.muscles || {}).includes(F.muscle)) &&
      (!F.eq || e.eq.includes(F.eq)) && (!F.diff || e.diff === Number(F.diff)) && (!F.pattern || e.pattern === F.pattern) &&
      (!F.tier || (F.tier === 'personal_ok' ? tol[e.id] && !tol[e.id].pain : F.tier === 'personal_pain' ? tol[e.id]?.pain > 0 : e.lumbar === F.tier)));
    const sel = (name, opts, label) => html`<select data-change="filter" data-f="${name}" aria-label="${label}"><option value="">${label}</option>${opts.map(([v, l]) => html`<option value="${v}" ${String(F[name]) === String(v) ? 'selected' : ''}>${l}</option>`)}</select>`;
    return html`
    <input type="search" placeholder="Buscar ejercicio" value="${F.q}" data-input="filter" data-f="q">
    <div class="filters">
      ${sel('muscle', Object.entries(MUSCLES).map(([k, m]) => [k, m.name]), 'Músculo')}
      ${sel('eq', Object.entries(EQUIPMENT), 'Equipamiento')}
      ${sel('diff', [[1, 'Fácil'], [2, 'Media'], [3, 'Difícil']], 'Dificultad')}
      ${sel('pattern', Object.entries(PATTERNS), 'Movimiento')}
      ${sel('tier', [...Object.entries(LUMBAR_TIERS).map(([k, t]) => [k, t.label]), ['personal_ok', 'Bien tolerado por mí'], ['personal_pain', 'Me generó molestias']], 'Tolerancia')}
    </div>
    <p class="small muted">${list.length} ejercicios · <a href="#/library/nuevo">+ Crear ejercicio propio</a></p>
    <div class="list">${list.map((e) => html`<a class="li" href="#/library/${e.id}"><b>${e.name}</b><span class="small muted">${MUSCLES[primaryMuscle(e)]?.name || 'Movilidad'} · ${e.eq.map((q) => EQUIPMENT[q]).join(', ')}</span>${tierBadge(e.lumbar)}${tol[e.id]?.pain ? html`<span class="badge warn">molestias ${tol[e.id].pain}/${tol[e.id].sessions}</span>` : ''}</a>`)}</div>`;
  },
  actions: {
    filter(el) { F[el.dataset.f] = el.value; rerender(); if (el.dataset.f === 'q') { const i = document.querySelector('input[type=search]'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); } },
    async 'save-custom'(form) {
      const f = new FormData(form);
      const muscles = {};
      for (const m of f.getAll('pm')) muscles[m] = 1;
      for (const m of f.getAll('sm')) if (!muscles[m]) muscles[m] = 0.5;
      if (!Object.keys(muscles).length) return toast('Elegí al menos un músculo principal', 'danger');
      const ex = { id: 'custom_' + uid(), name: f.get('name').trim(), eq: f.getAll('eq'), pattern: f.get('pattern'), diff: Number(f.get('diff')), muscles, lumbar: f.get('tier'), log: f.get('log'), step: Number(f.get('step') || 2.5), obj: f.get('obj'), why: 'Ejercicio agregado por vos.', steps: f.get('steps').split('\n').filter(Boolean), lumbarNote: f.get('lumbarNote'), created: ymd() };
      await upsert('customExercises', ex); registerCustom([ex]);
      toast('Ejercicio creado'); go('#/library/' + ex.id);
    },
    async 'del-custom'(el) {
      if (!(await confirmDialog('¿Eliminar este ejercicio propio? El historial registrado se conserva.'))) return;
      await remove('customExercises', el.dataset.id); toast('Eliminado (recargá para quitarlo de la lista)'); go('#/library');
    },
  },
};

function detail(id) {
  const ex = getExercise(id);
  if (!ex) return html`<p>No encontrado.</p>`;
  const h = exerciseHistory(S.workouts.filter((w) => w.status === 'completado'), id);
  const pr = personalRecords(h);
  const tol = exerciseTolerance(S.workouts.filter((w) => w.status === 'completado'))[id];
  const extra = html`<h3>Tu historial</h3>
    ${h.length ? html`${lineChart([{ name: '1RM estimado', color: 'var(--accent)', points: h.map((x) => ({ x: x.date.slice(5, 10), y: toDisp(x.e1rm) })) }, { name: 'Peso máx.', color: 'var(--ok)', points: h.map((x) => ({ x: x.date.slice(5, 10), y: toDisp(x.weight) || null })) }], { unit: ' ' + unit() })}
      <p class="small">Récords: ${pr.e1rm ? `1RM est. ${toDisp(pr.e1rm.value)} ${unit()}` : ''} ${pr.weight ? `· peso ${toDisp(pr.weight.value)} ${unit()} × ${pr.weight.reps}` : ''} ${pr.reps ? `· ${pr.reps.value} reps` : ''}</p>
      <p class="small">Sesiones: ${h.length}${tol ? ` · con molestias: ${tol.pain}` : ''}</p>
      <table class="tbl small"><tr><th>Fecha</th><th>Series</th><th>1RM est.</th></tr>${h.slice(-8).reverse().map((x) => html`<tr><td>${x.date.slice(0, 10)}</td><td>${x.sets.map((s) => `${s.w ? toDisp(s.w) + '×' : ''}${s.reps}${s.rir != null ? '@' + s.rir : ''}`).join(', ')}</td><td>${toDisp(x.e1rm)}</td></tr>`)}</table>` : html`<p class="small muted">Todavía no lo registraste.</p>`}
    ${ex.custom ? html`<button class="btn ghost danger sm" data-act="del-custom" data-id="${ex.id}">Eliminar ejercicio propio</button>` : ''}`;
  return exerciseSheet(ex, extra);
}

function newForm() {
  return html`<form class="card form" data-submit="save-custom"><h3>Nuevo ejercicio</h3>
    <label>Nombre<input name="name" required></label>
    <fieldset><legend>Músculos principales</legend><div class="chips">${Object.entries(MUSCLES).map(([k, m]) => html`<label class="chip"><input type="checkbox" name="pm" value="${k}"> ${m.name}</label>`)}</div></fieldset>
    <fieldset><legend>Músculos secundarios</legend><div class="chips">${Object.entries(MUSCLES).map(([k, m]) => html`<label class="chip"><input type="checkbox" name="sm" value="${k}"> ${m.name}</label>`)}</div></fieldset>
    <fieldset><legend>Equipamiento</legend><div class="chips">${Object.entries(EQUIPMENT).map(([k, l]) => html`<label class="chip"><input type="checkbox" name="eq" value="${k}"> ${l}</label>`)}</div></fieldset>
    <div class="grid2"><label>Movimiento<select name="pattern">${Object.entries(PATTERNS).map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select></label>
    <label>Dificultad<select name="diff"><option value="1">Fácil</option><option value="2" selected>Media</option><option value="3">Difícil</option></select></label>
    <label>Tolerancia lumbar<select name="tier">${Object.entries(LUMBAR_TIERS).map(([k, t]) => html`<option value="${k}">${t.label}</option>`)}</select></label>
    <label>Registro<select name="log"><option value="peso_reps">Peso y reps</option><option value="reps">Solo reps</option><option value="tiempo">Tiempo</option><option value="peso_distancia">Peso y distancia</option></select></label>
    <label>Incremento de carga (kg)<input name="step" type="number" step="0.5" value="2.5"></label></div>
    <label>Objetivo<input name="obj"></label><label>Técnica (un paso por línea)<textarea name="steps" rows="4"></textarea></label><label>Consideraciones lumbares<input name="lumbarNote"></label>
    <button class="btn" type="submit">Crear</button></form>`;
}
