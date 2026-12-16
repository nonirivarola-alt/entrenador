import { html, ymd, deepClone } from '../../util.js';
import { S, activeCycle, upsert, logChange, priorities } from '../../store.js';
import { WEEK_PHASES, phaseFor, defaultTemplate } from '../../data/program.js';
import { weekSessions, estimateMinutes } from '../../engine/sessions.js';
import { sessionsVolume, evaluateVolume, frequency } from '../../engine/volume.js';
import { cycleWeek, programWeek, cycleLength } from '../../engine/planner.js';
import { getExercise, EXERCISES, primaryMuscle } from '../../data/exercises.js';
import { MUSCLES, PRIORITY_LABEL } from '../../data/muscles.js';
import { slotTarget, tierBadge, emptyState } from '../components.js';
import { hBars } from '../charts.js';
import { rerender, openModal, closeModal, toast, confirmDialog } from '../../app.js';

let edit = false;

export default {
  title: 'Mi rutina',
  render(p) {
    const cycle = activeCycle();
    if (!cycle) return emptyState('No hay un ciclo activo.', '<a class="btn" href="#/cycles">Ir a ciclos</a>');
    const today = ymd();
    const cur = Math.min(programWeek(cycle, today), 8);
    const week = Number(p.query.w) || cur;
    const n = Number(p.query.n) || 3;
    const ph = phaseFor(week);
    const sessions = weekSessions(cycle.template, n, week);
    const vol = evaluateVolume(sessionsVolume(sessions), priorities());
    const freq = frequency(sessions);
    return html`
    <div class="card"><div class="row between"><b>${cycle.name}</b><span class="badge">Semana actual: ${Math.min(cycleWeek(cycle, today), cycleLength(cycle))}/${cycleLength(cycle)}</span></div>
      <div class="weeknav">${WEEK_PHASES.map((x) => html`<a class="chip ${x.week === week ? 'on' : ''} ${x.week === cur ? 'cur' : ''}" href="#/routine?w=${x.week}&n=${n}">S${x.week}</a>`)}</div>
      <p><b>${ph.phase}</b> · ${ph.note}</p>
      <div class="row gap wrap small"><span class="muted">Ver con</span>${[1, 2, 3, 4, 5].map((k) => html`<a class="chip ${k === n ? 'on' : ''}" href="#/routine?w=${week}&n=${k}">${k} día${k > 1 ? 's' : ''}</a>`)}</div>
    </div>
    <div class="row gap wrap"><button class="btn ${edit ? '' : 'ghost'}" data-act="toggle-edit">${edit ? 'Terminar edición' : '✎ Editar rutina'}</button><a class="btn ghost" href="#/settings#prioridades">Prioridades</a><a class="btn ghost" href="#/calendar">Reprogramar</a><a class="btn ghost" href="#/cycles">Repetir / ciclos</a></div>
    ${edit ? html`<p class="small callout">Los cambios se aplican a la plantilla del ciclo (todas las semanas; la fase ajusta series y RIR). Quedan registrados en el historial de modificaciones. ${n !== 3 ? 'Para editar, elegí la vista de 3 días (la plantilla base).' : ''}</p>` : ''}
    ${sessions.map((s) => html`<div class="card session">
      <div class="row between"><h3>${s.name}</h3><span class="small muted">≈ ${estimateMinutes(s.slots)} min</span></div>
      <ol class="slots">${s.slots.map((sl, i) => {
        const ex = getExercise(sl.ex) || { name: sl.ex };
        return html`<li class="slot ${sl.role || ''}"><a href="#/library/${sl.ex}" class="sl-name">${ex.name}</a> ${tierBadge(ex.lumbar)}
          <div class="sl-t">${slotTarget(sl, ex)}${sl.warm ? ` · ${sl.warm} aprox.` : ''}${sl.prio ? ' · ★ prioridad' : ''}</div>
          ${edit && n === 3 && cycle.template.sessions[s.key] ? html`<div class="row gap wrap small">
            <button class="chip" data-act="mv" data-k="${s.key}" data-i="${i}" data-d="-1">↑</button><button class="chip" data-act="mv" data-k="${s.key}" data-i="${i}" data-d="1">↓</button>
            <button class="chip" data-act="sets" data-k="${s.key}" data-i="${i}" data-d="-1">− serie</button><button class="chip" data-act="sets" data-k="${s.key}" data-i="${i}" data-d="1">+ serie</button>
            <button class="chip" data-act="editslot" data-k="${s.key}" data-i="${i}">Reps/RIR/descanso</button>
            <button class="chip" data-act="replace" data-k="${s.key}" data-i="${i}">Cambiar</button><button class="chip danger" data-act="del" data-k="${s.key}" data-i="${i}">Quitar</button></div>` : ''}</li>`;
      })}</ol>
      ${edit && n === 3 && cycle.template.sessions[s.key] ? html`<button class="chip" data-act="add" data-k="${s.key}">+ Agregar ejercicio</button>` : ''}
    </div>`)}
    <div class="card"><h3>Volumen semanal planificado</h3>
      <p class="small muted">Series efectivas fraccionadas: cada serie cuenta 1 para el músculo principal y 0,5 para sinergistas relevantes (p. ej. press inclinado: pecho 1, tríceps y deltoides anterior 0,5). No incluye calentamiento ni aproximaciones. La banda gris es el rango objetivo según tu prioridad.</p>
      ${hBars(vol.map((v) => ({ label: `${v.name} (${PRIORITY_LABEL[v.priority][0]})`, value: v.total, target: v.target, cls: v.status })))}
      <table class="tbl small"><tr><th>Músculo</th><th>Directas</th><th>Indirectas</th><th>Total</th><th>Frecuencia</th></tr>
      ${vol.map((v) => html`<tr><td>${v.name}</td><td>${v.direct}</td><td>${v.indirect}</td><td class="${v.status}">${v.total}</td><td>${freq[v.muscle] || 0}×</td></tr>`)}</table>
    </div>
    ${cycle.modifications?.length ? html`<div class="card"><h3>Modificaciones de este ciclo</h3><ul class="small">${cycle.modifications.slice(-15).reverse().map((m) => html`<li>${m.date.slice(0, 10)} · ${m.text}</li>`)}</ul></div>` : ''}
    <button class="btn ghost sm" data-act="reset">Restaurar plantilla original</button>`;
  },
  actions: {
    'toggle-edit'() { edit = !edit; rerender(); },
    async mv(el) { await mutate(el, (slots, i) => { const j = i + Number(el.dataset.d); if (j < 0 || j >= slots.length) return null; [slots[i], slots[j]] = [slots[j], slots[i]]; return 'Orden cambiado'; }); },
    async sets(el) { await mutate(el, (slots, i) => { const s = slots[i]; s.sets = Math.max(1, Math.min(6, s.sets + Number(el.dataset.d))); return `${getExercise(s.ex)?.name}: ${s.sets} series`; }); },
    async del(el) { if (!(await confirmDialog('¿Quitar este ejercicio de la plantilla? El historial se conserva.'))) return; await mutate(el, (slots, i) => { const [s] = slots.splice(i, 1); return `Quitado ${getExercise(s.ex)?.name}`; }); },
    editslot(el) {
      const c = activeCycle(); const s = c.template.sessions[el.dataset.k].slots[el.dataset.i];
      openModal(html`<h3>${getExercise(s.ex)?.name}</h3><form data-submit="save-slot" data-k="${el.dataset.k}" data-i="${el.dataset.i}">
        <div class="grid2"><label>Reps mín<input name="lo" type="number" value="${s.reps[0]}"></label><label>Reps máx<input name="hi" type="number" value="${s.reps[1]}"></label>
        <label>RIR objetivo<input name="rir" type="number" min="0" max="5" value="${s.rir}"></label><label>Descanso (s)<input name="rest" type="number" step="15" value="${s.rest}"></label>
        <label>Series aprox.<input name="warm" type="number" min="0" max="3" value="${s.warm || 0}"></label><label class="check"><input type="checkbox" name="prio" ${s.prio ? 'checked' : ''}> Prioridad (+1 serie en acumulación)</label></div>
        <button class="btn" type="submit">Guardar</button></form>`);
    },
    async 'save-slot'(form) {
      const f = new FormData(form); const el = form;
      await mutate(el, (slots, i) => { const s = slots[i]; s.reps = [Number(f.get('lo')), Number(f.get('hi'))].sort((a, b) => a - b); s.rir = Number(f.get('rir')); s.rest = Number(f.get('rest')); s.warm = Number(f.get('warm')); s.prio = !!f.get('prio'); return `${getExercise(s.ex)?.name}: ${s.reps.join('-')} reps, RIR ${s.rir}, ${s.rest} s`; });
      closeModal();
    },
    replace(el) {
      const c = activeCycle(); const s = c.template.sessions[el.dataset.k].slots[el.dataset.i]; const ex = getExercise(s.ex);
      const pm = primaryMuscle(ex);
      const list = EXERCISES.filter((x) => x.id !== ex.id && x.kind !== 'movilidad' && !['evitar', 'evaluar'].includes(x.lumbar) && (primaryMuscle(x) === pm || (ex.alts || []).includes(x.id)));
      openModal(html`<h3>Reemplazar ${ex.name}</h3>${list.map((x) => html`<button class="listbtn" data-act="do-replace" data-k="${el.dataset.k}" data-i="${el.dataset.i}" data-id="${x.id}"><b>${x.name}</b> ${tierBadge(x.lumbar)}</button>`)}<details><summary>Ver todos los ejercicios</summary>${EXERCISES.filter((x) => !['evitar', 'evaluar'].includes(x.lumbar)).map((x) => html`<button class="listbtn" data-act="do-replace" data-k="${el.dataset.k}" data-i="${el.dataset.i}" data-id="${x.id}">${x.name}</button>`)}</details>`);
    },
    async 'do-replace'(el) { await mutate(el, (slots, i) => { const old = slots[i].ex; slots[i].ex = el.dataset.id; return `${getExercise(old)?.name} → ${getExercise(el.dataset.id)?.name}`; }); closeModal(); },
    add(el) {
      openModal(html`<h3>Agregar ejercicio</h3>${Object.entries(MUSCLES).map(([m, info]) => html`<details><summary>${info.name}</summary>${EXERCISES.filter((x) => primaryMuscle(x) === m && !['evitar', 'evaluar'].includes(x.lumbar)).map((x) => html`<button class="listbtn" data-act="do-add" data-k="${el.dataset.k}" data-id="${x.id}">${x.name}</button>`)}</details>`)}`);
    },
    async 'do-add'(el) {
      const ex = getExercise(el.dataset.id);
      await mutate(el, (slots) => { slots.push({ ex: ex.id, sets: 3, reps: ex.kind === 'core' ? [10, 15] : [8, 12], rir: 2, rest: 90, warm: 0, prio: false, role: ex.kind === 'core' ? 'core' : 'complementario' }); return `Agregado ${ex.name}`; }, true);
      closeModal();
    },
    async reset() {
      if (!(await confirmDialog('¿Restaurar la plantilla original del programa para este ciclo? El historial de entrenamientos no se modifica.'))) return;
      const c = deepClone(activeCycle()); c.template = defaultTemplate(); c.modifications = [...(c.modifications || []), { date: new Date().toISOString(), text: 'Plantilla restaurada' }];
      await upsert('cycles', c); await logChange('Plantilla restaurada', c.name); rerender();
    },
  },
};

async function mutate(el, fn, noIndex = false) {
  const c = deepClone(activeCycle());
  const slots = c.template.sessions[el.dataset.k].slots;
  const text = fn(slots, noIndex ? null : Number(el.dataset.i));
  if (!text) return;
  c.modifications = [...(c.modifications || []), { date: new Date().toISOString(), text: `${el.dataset.k}: ${text}` }];
  await upsert('cycles', c);
  await logChange(`Rutina ${el.dataset.k}: ${text}`, 'Edición manual');
  toast('Guardado'); rerender();
}
