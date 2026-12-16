import { html, ymd, weekStart, addDays, DOW, DOW_SHORT, fmtDate, parseYmd, deepClone } from '../../util.js';
import { S, activeCycle, ensureWeekPlan, upsert, logChange, priorities } from '../../store.js';
import { buildWeekPlan, reconcilePlan, proposeMove, proposeCancel, splitSession, sessionByKey, mergeSessions } from '../../engine/planner.js';
import { activityInfo } from '../../data/activities.js';
import { rerender, openModal, closeModal, toast, go } from '../../app.js';

const KIND = { gym: ['Gimnasio', 'k-gym'], sport: ['Deporte', 'k-sport'], mobility: ['Movilidad', 'k-mob'], rest: ['Descanso', 'k-rest'] };
const STATUS = { hecho: '✓ hecho', perdido: '✗ no realizado', cancelado: 'cancelado', movido_hecho: '✓ hecho otro día', planificado: 'planificado' };
let pendingProposal = null;
let view = 'semana';

function itemHtml(it, date) {
  const [label, cls] = KIND[it.kind] || ['', ''];
  const cardio = it.kind === 'sport' && ['running', 'ciclismo', 'natacion', 'caminata'].includes(it.type);
  return html`<div class="cal-item ${cls} ${cardio ? 'k-cardio' : ''} st-${it.status} ${it.planned ? 'future' : ''} ${it.moved ? 'moved' : ''}">
    <b>${it.kind === 'gym' && !String(it.name || '').startsWith(it.key + ' ') ? it.key + ' · ' : ''}${it.name}</b>
    <span class="small">${label}${it.status ? ' · ' + (STATUS[it.status] || it.status) : ''}${it.minutes ? ` · ${it.minutes} min disp.` : ''}${it.mergeFrom ? ` · + prioritarios de ${it.mergeFrom}` : ''}</span>
    ${it.kind === 'gym' && it.status === 'planificado' ? html`<div class="row gap wrap small"><button class="chip" data-act="move" data-d="${date}">Mover</button><button class="chip" data-act="cancel" data-d="${date}">Cancelar</button><button class="chip" data-act="split" data-d="${date}" data-k="${it.key}">Dividir</button><a class="chip" href="#/today">Hacer ahora</a></div>` : ''}
    ${it.kind === 'sport' && it.activityId ? html`<a class="small" href="#/log?edit=${it.activityId}">Editar</a>` : ''}
  </div>`;
}

export default {
  title: 'Calendario',
  async render(p) {
    const today = ymd();
    const ws = p.query.ws || weekStart(today);
    const cycle = activeCycle();
    let plan = await ensureWeekPlan(ws, today);
    if (!plan && cycle) plan = reconcilePlan(buildWeekPlan(ws, { n: S.profile.gymDaysIdeal }, { cycle, workouts: S.workouts, activities: S.activities }), S.workouts, today);
    // Acciones por URL (desde el asistente)
    if (p.query.n != null && cycle && !pendingProposal) {
      const after = buildWeekPlan(ws, { n: Number(p.query.n) }, { cycle, workouts: S.workouts, activities: S.activities, priorities: priorities(), today });
      if (plan) after.days = after.days.map((d) => (d.date < today ? plan.days.find((b) => b.date === d.date) || d : d));
      pendingProposal = { kind: 'semana', title: `Semana con ${p.query.n} día(s) de gimnasio`, after, reasons: after.reasons, before: plan };
    }
    if (p.query.move && p.query.to && plan && !pendingProposal) pendingProposal = proposeMove(plan, p.query.move, p.query.to, { cycle, activities: S.activities });
    if (p.query.cancel && plan && !pendingProposal) pendingProposal = proposeCancel(plan, p.query.cancel, { cycle, activities: S.activities }, today);
    const prop = pendingProposal;
    const avail = plan?.availability || { n: 3 };

    const month = view === 'mes' ? monthGrid(ws) : '';
    return html`
    <div class="row between"><a class="btn ghost sm" href="#/calendar?ws=${addDays(ws, -7)}">‹</a><b>${fmtDate(ws)} – ${fmtDate(addDays(ws, 6))}</b><a class="btn ghost sm" href="#/calendar?ws=${addDays(ws, 7)}">›</a></div>
    <div class="row gap"><button class="chip ${view === 'semana' ? 'on' : ''}" data-act="view" data-v="semana">Semana</button><button class="chip ${view === 'mes' ? 'on' : ''}" data-act="view" data-v="mes">Mes</button>${ws !== weekStart(today) ? html`<a class="chip" href="#/calendar">Hoy</a>` : ''}</div>
    ${prop?.error ? html`<div class="card danger">${prop.error} <button class="chip" data-act="reject">OK</button></div>` : ''}
    ${prop && !prop.error ? proposalCard(prop) : ''}
    ${view === 'mes' ? month : ''}
    ${plan ? html`
      ${plan.deload ? html`<div class="callout">Semana de descarga: ~50 % de series, RIR 3-4.</div>` : ''}
      <div class="week">${plan.days.map((d, i) => html`<div class="day ${d.date === today ? 'today' : ''}"><div class="dh"><b>${DOW[i]}</b> <span class="muted small">${fmtDate(d.date, { day: 'numeric', month: 'short' })}</span><a class="chip sm" href="#/log?date=${d.date}${d.date > today ? '&planned=1' : ''}">+ actividad</a></div>${d.items.map((it) => itemHtml(it, d.date))}</div>`)}</div>
      ${plan.extraWorkouts?.length ? html`<p class="small">Entrenamientos fuera del plan: ${plan.extraWorkouts.map((x) => `${x.key} (${x.date})`).join(', ')}</p>` : ''}
      <details class="card"><summary>Por qué este plan</summary><ul class="small">${plan.reasons.map((r) => html`<li>${r}</li>`)}</ul></details>` : html`<p class="muted">Sin ciclo activo.</p>`}
    <form class="card form" data-submit="replan">
      <h3>Disponibilidad de esta semana</h3>
      <label>Días de gimnasio</label>
      <div class="chips">${[0, 1, 2, 3, 4, 5, 6].map((n) => html`<label class="chip ${avail.n === n ? 'on' : ''}"><input type="radio" name="n" value="${n}" ${avail.n === n ? 'checked' : ''} hidden data-change="radio-chip">${n}</label>`)}</div>
      <label>Días específicos (opcional; si no marcás, se eligen solos evitando choques con deportes)</label>
      <div class="chips">${DOW_SHORT.map((d, i) => html`<label class="chip ${avail.days?.includes(i) && !plan?.auto ? 'on' : ''}"><input type="checkbox" name="d" value="${i}" ${avail.days?.includes(i) && !plan?.auto ? 'checked' : ''} hidden data-change="radio-chip">${d}</label>`)}</div>
      <details><summary class="small">Tiempo disponible por día (opcional)</summary><div class="grid2">${DOW_SHORT.map((d, i) => html`<label>${d}<input type="number" name="m${i}" inputmode="numeric" placeholder="min" value="${avail.minutes?.[i] ?? ''}"></label>`)}</div></details>
      <label class="check small"><input type="checkbox" name="keepNext" ${avail.keepNext ? 'checked' : ''}> Usar esta disponibilidad también las próximas semanas</label>
      <button class="btn" type="submit">Proponer planificación</button>
      <p class="small muted">Se muestra la propuesta y sus motivos antes de aplicar. Los entrenamientos ya hechos se conservan.</p>
    </form>
    <div class="legend small"><span class="k-gym">Gimnasio</span><span class="k-sport">Deporte</span><span class="k-cardio">Cardio</span><span class="k-mob">Movilidad</span><span class="k-rest">Descanso</span><span class="future">Futuro</span><span class="moved">Reprogramado</span></div>`;
  },
  actions: {
    view(el) { view = el.dataset.v; rerender(); },
    'radio-chip'(el) { if (el.type === 'radio') el.closest('.chips').querySelectorAll('.chip').forEach((c) => c.classList.remove('on')); el.parentElement.classList.toggle('on', el.checked); },
    async replan(form, e, p) {
      const f = new FormData(form); const today = ymd();
      const ws = p.query.ws || weekStart(today);
      const days = f.getAll('d').map(Number);
      const n = days.length ? days.length : Number(f.get('n') ?? 3);
      const minutes = {}; for (let i = 0; i < 7; i++) { const v = f.get('m' + i); if (v) minutes[i] = Number(v); }
      const cycle = activeCycle();
      const before = await ensureWeekPlan(ws, today);
      const after = buildWeekPlan(ws, { n, days: days.length ? days : undefined, minutes, keepNext: !!f.get('keepNext') }, { cycle, workouts: S.workouts, activities: S.activities, priorities: priorities(), today });
      // Conservar días pasados tal cual
      if (before) after.days = after.days.map((d) => (d.date < today ? before.days.find((b) => b.date === d.date) || d : d));
      after.auto = !days.length;
      pendingProposal = { kind: 'semana', title: `Nueva planificación: ${n} día(s)`, after, before, reasons: after.reasons };
      rerender(); window.scrollTo(0, 0);
    },
    async move(el) {
      const d = el.dataset.d; const ws = weekStart(d);
      openModal(html`<h3>Mover sesión del ${fmtDate(d)}</h3><div class="chips">${[0, 1, 2, 3, 4, 5, 6].map((i) => addDays(ws, i)).filter((x) => x !== d && x >= ymd()).map((x) => html`<button class="chip" data-act="do-move" data-from="${d}" data-to="${x}">${fmtDate(x)}</button>`)}</div>`);
    },
    async 'do-move'(el) {
      const plan = await ensureWeekPlan(weekStart(el.dataset.from), ymd());
      pendingProposal = proposeMove(plan, el.dataset.from, el.dataset.to, { cycle: activeCycle(), activities: S.activities });
      closeModal(); rerender(); window.scrollTo(0, 0);
    },
    async cancel(el) {
      const plan = await ensureWeekPlan(weekStart(el.dataset.d), ymd());
      pendingProposal = proposeCancel(plan, el.dataset.d, { cycle: activeCycle(), activities: S.activities }, ymd());
      rerender(); window.scrollTo(0, 0);
    },
    async split(el) {
      const d = el.dataset.d; const plan = deepClone(await ensureWeekPlan(weekStart(d), ymd()));
      const cycle = activeCycle();
      const ses = sessionByKey(cycle, el.dataset.k, plan.programWeek);
      const [a, b] = splitSession(ses);
      const next = plan.days.find((x) => x.date > d && !x.items.some((i) => i.kind === 'gym'));
      if (!next) return toast('No hay un día libre posterior esta semana para la segunda parte.', 'danger');
      const day = plan.days.find((x) => x.date === d);
      day.items = day.items.map((i) => (i.kind === 'gym' && i.key === el.dataset.k ? { ...i, name: a.name, split: 1, splitSlots: a.slots.map((s) => s.ex) } : i));
      next.items = next.items.filter((i) => i.kind !== 'rest'); next.items.unshift({ kind: 'gym', key: el.dataset.k, name: b.name, status: 'planificado', split: 2, splitSlots: b.slots.map((s) => s.ex), moved: true });
      pendingProposal = { kind: 'dividir', title: `Dividir ${el.dataset.k} en dos días`, after: plan, reasons: [`Parte 1 (${fmtDate(d)}): ${a.slots.length} ejercicios.`, `Parte 2 (${fmtDate(next.date)}): ${b.slots.length} ejercicios.`, 'El volumen total no cambia; cada sesión es más corta.'] };
      rerender(); window.scrollTo(0, 0);
    },
    async accept() {
      const pr = pendingProposal; if (!pr?.after) return;
      const plan = deepClone(pr.after); plan.accepted = new Date().toISOString();
      plan.history = [...(pr.before?.history || []), { date: plan.accepted, kind: pr.kind, title: pr.title }];
      delete plan.extraWorkouts;
      await upsert('weekplans', plan);
      await logChange(pr.title, (pr.reasons || []).join(' '));
      pendingProposal = null; toast('Planificación aplicada'); go('#/calendar?ws=' + plan.weekStart);
    },
    reject() { pendingProposal = null; toast('Propuesta descartada. No se cambió nada.'); go('#/calendar' + (location.hash.includes('ws=') ? '?ws=' + new URLSearchParams(location.hash.split('?')[1]).get('ws') : '')); },
    edit() { const pr = pendingProposal; pendingProposal = null; toast('Ajustá la disponibilidad abajo y volvé a proponer.'); rerender(); void pr; },
  },
};

function proposalCard(pr) {
  return html`<div class="card proposal">
    <span class="eyebrow">Propuesta (requiere tu confirmación)</span><h3>${pr.title}</h3>
    ${pr.reasons?.length ? html`<h4>Qué cambia y por qué</h4><ul class="small">${pr.reasons.map((r) => html`<li>${r}</li>`)}</ul>` : ''}
    ${pr.kept ? html`<h4>Se mantienen</h4><p class="small">${pr.kept.join(', ') || '—'}</p>` : ''}
    ${pr.added?.length ? html`<h4>Se incorporan / reubican</h4><p class="small">${pr.added.join(', ')}</p>` : ''}
    ${pr.removed?.length ? html`<h4>Se eliminan temporalmente</h4><p class="small">${pr.removed.join(', ')}</p>` : ''}
    ${pr.volume ? html`<h4>Impacto en el volumen semanal</h4>${pr.volume.length ? html`<ul class="small">${pr.volume.map((v) => html`<li>${v.name}: ${v.before} → ${v.after} series</li>`)}</ul>` : html`<p class="small">Sin cambios de volumen.</p>`}` : ''}
    ${pr.nextSession ? html`<h4>Próxima sesión</h4><p class="small">${pr.nextSession}</p>` : ''}
    ${pr.recovery?.length ? html`<h4>Recuperación</h4><ul class="small">${pr.recovery.map((r) => html`<li>${r}</li>`)}</ul>` : ''}
    ${pr.after?.days ? html`<details><summary class="small">Ver semana propuesta</summary>${pr.after.days.map((d, i) => html`<div class="row between small"><span>${DOW_SHORT[i]} ${fmtDate(d.date, { day: 'numeric' })}</span><span>${d.items.map((it) => (it.kind === 'gym' ? it.key : it.name)).join(' · ')}</span></div>`)}</details>` : ''}
    <div class="row gap"><button class="btn ghost" data-act="reject">Rechazar</button><button class="btn ghost" data-act="edit">Editar</button><button class="btn" data-act="accept">Aceptar</button></div>
  </div>`;
}

function monthGrid(ws) {
  const d0 = parseYmd(ws); const first = new Date(d0.getFullYear(), d0.getMonth(), 1);
  const start = weekStart(ymd(first));
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    const inM = parseYmd(d).getMonth() === d0.getMonth();
    const gym = S.workouts.filter((w) => w.status === 'completado' && ymd(new Date(w.date)) === d);
    const sp = S.activities.filter((a) => ymd(new Date(a.start || a.date)) === d);
    const plan = S.weekplans.find((p) => p.weekStart === weekStart(d));
    const pl = plan?.days.find((x) => x.date === d)?.items.filter((it) => it.kind === 'gym' && it.status === 'planificado' && d >= ymd()) || [];
    cells.push(html`<a class="mc ${inM ? '' : 'out'} ${d === ymd() ? 'today' : ''} ${plan?.deload ? 'deload' : ''}" href="#/calendar?ws=${weekStart(d)}"><small>${parseYmd(d).getDate()}</small>${gym.map(() => html`<i class="dot k-gym"></i>`)}${pl.map(() => html`<i class="dot k-gym future"></i>`)}${sp.map((a) => html`<i class="dot ${a.planned ? 'future' : ''} ${['running', 'ciclismo', 'natacion', 'caminata'].includes(a.type) ? 'k-cardio' : a.type === 'movilidad' ? 'k-mob' : 'k-sport'}" title="${activityInfo(a.type).name}"></i>`)}</a>`);
  }
  return html`<div class="card"><b>${first.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })}</b><div class="month">${DOW_SHORT.map((d) => html`<small class="mh">${d}</small>`)}${cells}</div></div>`;
}
void mergeSessions;
