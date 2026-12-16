import { html, raw, fmtMin, fmtSec, roundLoad, round, ymd } from '../../util.js';
import { S, upsert, saveSymptom, activeCycle } from '../../store.js';
import { getExercise, EXERCISES, primaryMuscle } from '../../data/exercises.js';
import { MUSCLES } from '../../data/muscles.js';
import { exerciseHistory, personalRecords, nextSetAdvice, suggestNext } from '../../engine/progression.js';
import { adaptRemaining } from '../../engine/sessions.js';
import { sessionByKey, programWeek } from '../../engine/planner.js';
import { RADIATION } from '../../engine/symptoms.js';
import { activeWorkout, autosave, flush, workoutStats, kcalFor, finishWorkout, nextTimeSuggestions, recoverMirror, createWorkout, warmupSets } from '../../workoutService.js';
import { exerciseSheet, toDisp, fromDisp, unit, slotTarget, lightBadge, tierBadge, LOAD_GUIDE } from '../components.js';
import { go, rerender, openModal, closeModal, toast, confirmDialog, timerStart, timerStop } from '../../app.js';

let clockH = null;
const W = () => activeWorkout();

function lastPerf(exId, wid) {
  const h = exerciseHistory(S.workouts.filter((w) => w.status === 'completado' && w.id !== wid), exId);
  return { last: h[h.length - 1], pr: personalRecords(h) };
}

function setRow(e, i, s, j, ex) {
  const n = e.sets.slice(0, j + 1).filter((x) => !x.warm).length;
  const isTime = ex.log === 'tiempo'; const isDist = ex.log === 'peso_distancia'; const noW = ex.log === 'tiempo' || ex.log === 'reps';
  return html`<div class="setrow ${s.done ? 'done' : ''} ${s.warm ? 'warm' : ''} ${s.pain ? 'pain' : ''}">
    <span class="sn">${s.warm ? 'A' : n}</span>
    ${noW ? html`<span class="sw muted">—</span>` : html`<input class="sw" type="number" inputmode="decimal" step="0.5" placeholder="${unit()}" value="${toDisp(s.w)}" data-change="setf" data-e="${i}" data-s="${j}" data-f="w" aria-label="Peso">`}
    <input class="sr" type="number" inputmode="numeric" placeholder="${s.target || (isTime ? 's' : isDist ? 'm' : 'reps')}" value="${s.reps ?? ''}" data-change="setf" data-e="${i}" data-s="${j}" data-f="reps" aria-label="${isTime ? 'Segundos' : isDist ? 'Metros' : 'Repeticiones'}">
    ${s.warm ? html`<span class="srir muted">aprox.</span>` : html`<select class="srir" data-change="setf" data-e="${i}" data-s="${j}" data-f="rir" aria-label="RIR"><option value="">RIR</option>${[0, 1, 2, 3, 4, 5].map((r) => html`<option value="${r}" ${s.rir === r ? 'selected' : ''}>${r}${r === 5 ? '+' : ''}</option>`)}</select>`}
    <button class="pain-btn ${s.pain ? 'on' : ''}" data-act="pain" data-e="${i}" data-s="${j}" aria-label="Molestia">⚠</button>
    <button class="ck ${s.done ? 'on' : ''}" data-act="toggle" data-e="${i}" data-s="${j}" aria-label="Completar serie">✓</button>
  </div>`;
}

function exCard(w, e, i) {
  const ex = getExercise(e.ex) || { name: e.ex, log: 'peso_reps' };
  const { last, pr } = lastPerf(e.ex, w.id);
  const done = e.sets.filter((s) => s.done && !s.warm).length, total = e.sets.filter((s) => !s.warm).length;
  const lastDone = [...e.sets].reverse().find((s) => s.done && !s.warm);
  const adv = lastDone ? nextSetAdvice(e.slot, lastDone) : null;
  const partner = e.supersetWith != null ? w.exercises[e.supersetWith] : null;
  return html`<section class="exc ${done === total && total ? 'complete' : ''} ${e.skipped ? 'skipped' : ''}" id="ex-${i}">
    <header class="row between"><button class="linklike" data-act="sheet" data-e="${i}"><b>${ex.name}</b></button><span class="small muted">${done}/${total}</span></header>
    <div class="small">${slotTarget(e.slot, ex)} ${tierBadge(ex.lumbar)} ${e.swappedFrom ? html`<span class="badge warn">reemplazo</span>` : ''} ${partner ? html`<span class="badge">superserie con ${getExercise(partner.ex)?.name}</span>` : ''}</div>
    ${e.suggestion?.reason ? html`<div class="small sug">💡 ${e.suggestion.reason}</div>` : ''}
    <div class="small muted">${last ? html`Última (${ymd(new Date(last.date))}): ${last.sets.map((s) => `${s.w ? toDisp(s.w) + '×' : ''}${s.reps}${s.rir != null ? '@' + s.rir : ''}`).join(', ')}` : 'Sin historial'}${pr.e1rm ? html` · Récord 1RM est. ${toDisp(pr.e1rm.value)} ${unit()}` : ''}</div>
    <div class="sethead small muted"><span>#</span><span>${unit()}</span><span>${ex.log === 'tiempo' ? 'seg' : ex.log === 'peso_distancia' ? 'metros' : 'reps'}</span><span>RIR</span><span></span><span></span></div>
    ${e.sets.map((s, j) => setRow(e, i, s, j, ex))}
    ${adv ? html`<div class="advice ${adv.action}">${adv.text}</div>` : ''}
    <div class="row gap wrap small">
      <button class="chip" data-act="addset" data-e="${i}">+ serie</button>
      <button class="chip" data-act="rmset" data-e="${i}">− serie</button>
      <button class="chip" data-act="swap" data-e="${i}">Alternativas</button>
      <button class="chip" data-act="note" data-e="${i}">Nota${e.notes ? ' ✎' : ''}</button>
      <button class="chip" data-act="tech" data-e="${i}">${e.tech === 'dudosa' ? 'Técnica dudosa ✓' : 'Técnica dudosa'}</button>
      <button class="chip" data-act="skip" data-e="${i}">${e.skipped ? 'Retomar' : 'Saltear'}</button>
    </div>
  </section>`;
}

function renderSummary(w) {
  const st = workoutStats(w);
  const next = nextTimeSuggestions(w);
  return html`<div class="card"><h2>¡Entrenamiento completado!</h2>
    <div class="tiles"><div class="tile"><span class="eyebrow">Duración</span><b class="big">${fmtMin(st.minutes)}</b></div>
    <div class="tile"><span class="eyebrow">Series</span><b class="big">${st.sets}</b><small>de ${st.total} planificadas</small></div>
    <div class="tile"><span class="eyebrow">Volumen</span><b class="big">${toDisp(st.volume)}</b><small>${unit()} (peso × reps)</small></div>
    <div class="tile"><span class="eyebrow">Calorías</span><b class="big">${w.kcal ?? '—'}</b><small>activas, estimadas (confianza baja)</small></div></div>
    ${w.prs?.length ? html`<h3>🏆 Récords</h3><ul>${w.prs.map((p) => html`<li>${p.name}: ${p.kind} ${p.value}</li>`)}</ul>` : ''}
    <h3>Para la próxima</h3><ul class="small">${next.map((n) => html`<li><b>${n.name}</b>: ${n.reason}</li>`)}</ul>
    <div class="callout small">Registrá cómo está tu espalda en unas horas y mañana: el sistema usa esa respuesta para ajustar cargas. <a href="#/back?new=1&moment=horas&workout=${w.id}">Registrar ahora</a></div>
    <a class="btn" href="#/home">Volver al inicio</a></div>`;
}

export default {
  title: 'Entrenamiento',
  async render(p) {
    if (p.args[0] === 'summary') {
      const w = S.workouts.find((x) => x.id === p.args[1]);
      return w ? renderSummary(w) : html`<p>No encontrado.</p>`;
    }
    await recoverMirror();
    const w = W();
    if (!w) {
      const cycle = activeCycle();
      const keys = cycle ? Object.keys(cycle.template.sessions) : [];
      return html`<div class="card"><h2>No hay un entrenamiento en curso</h2><p>Lo recomendado es pasar por «¿Qué entreno hoy?», que adapta la sesión a tu tiempo, recuperación y deportes.</p>
        <a class="btn big" href="#/today">¿Qué entreno hoy?</a>
        ${keys.length ? html`<p class="small muted">O empezá directamente una sesión completa:</p><div class="row gap">${keys.map((k) => html`<button class="btn ghost" data-act="quick" data-k="${k}">${k}</button>`)}<button class="btn ghost" data-act="quick" data-k="M">Movilidad</button></div>` : ''}</div>`;
    }
    const st = workoutStats(w);
    const kc = kcalFor(w).kcal;
    return html`
    <div class="wo-head card">
      <div class="row between"><b>${w.sessionName}</b><span class="badge" id="clock">${fmtMin(st.minutes)}</span></div>
      <div class="progress"><span style="width:${st.total ? (st.sets / st.total) * 100 : 0}%"></span></div>
      <div class="row between small muted"><span>${st.sets}/${st.total} series · ${toDisp(st.volume)} ${unit()}</span><span>≈ ${kc} kcal</span></div>
      ${w.pausedAt ? html`<div class="callout">Pausado. <button class="btn sm" data-act="resume">Reanudar</button></div>` : ''}
      <div class="row gap wrap"><button class="chip" data-act="recalc">⏱ Recalcular tiempo</button><button class="chip" data-act="symptom">⚠ Molestia lumbar</button><button class="chip" data-act="addex">+ Ejercicio</button><button class="chip" data-act="pause">${w.pausedAt ? 'Pausado' : 'Pausar'}</button><button class="chip" data-act="save-exit">Guardar y salir</button></div>
    </div>
    ${LOAD_GUIDE}
    ${w.exercises.map((e, i) => exCard(w, e, i))}
    <div class="row gap"><button class="btn big" data-act="finish">Finalizar entrenamiento</button></div>
    <button class="btn ghost danger sm" data-act="discard">Descartar entrenamiento</button>`;
  },
  after() {
    clearInterval(clockH);
    clockH = setInterval(() => { const c = document.getElementById('clock'); const w = W(); if (!c || !w) return clearInterval(clockH); c.textContent = fmtMin(workoutStats(w).minutes); }, 15000);
  },
  actions: {
    async quick(el) {
      const cycle = activeCycle();
      const ses = sessionByKey(cycle, el.dataset.k, programWeek(cycle, ymd()));
      await createWorkout(ses, { sessionKey: el.dataset.k }); rerender();
    },
    async setf(el) {
      const w = W(); const e = w.exercises[el.dataset.e]; const s = e.sets[el.dataset.s];
      const f = el.dataset.f; const v = el.value;
      if (f === 'w') s.w = fromDisp(v); else if (f === 'reps') s.reps = v === '' ? null : Number(v); else s.rir = v === '' ? null : Number(v);
      autosave(w);
    },
    async toggle(el) {
      const w = W(); const i = Number(el.dataset.e); const e = w.exercises[i]; const s = e.sets[el.dataset.s];
      const ex = getExercise(e.ex) || {};
      s.done = !s.done;
      if (s.done) {
        if (s.reps == null) s.reps = s.target || e.slot.reps[1];
        if (s.rir == null && !s.warm) s.rir = e.slot.rir;
        s.ts = new Date().toISOString();
        if (!s.warm) {
          const adv = nextSetAdvice(e.slot, s);
          const next = e.sets.find((x, k) => k > Number(el.dataset.s) && !x.done && !x.warm);
          if (next && s.w && adv && (adv.action === 'subir' || adv.action === 'bajar')) next.w = roundLoad(s.w * (adv.action === 'subir' ? 1.05 : 0.93), ex.step || 2.5);
          else if (next && s.w && next.w == null) next.w = s.w;
          if (s.pain) toast('Registraste molestia: revisá el semáforo lumbar antes de seguir.', 'danger');
        }
        if (S.settings.restAuto) {
          const partner = e.supersetWith != null ? w.exercises[e.supersetWith] : null;
          const partnerPending = partner && partner.sets.some((x) => !x.done && !x.warm) && !e.sets.every((x) => x.done);
          const rest = s.warm ? 60 : partnerPending ? 15 : e.slot.rest || 90;
          await timerStart(rest, partnerPending ? `Pasá a ${getExercise(partner.ex)?.name}` : `Descanso · ${ex.name}`);
        }
      }
      autosave(w); rerender();
    },
    async pain(el) { const w = W(); const s = w.exercises[el.dataset.e].sets[el.dataset.s]; s.pain = !s.pain; autosave(w); rerender(); if (s.pain) toast('Molestia marcada. Si es lumbar, registrala con "⚠ Molestia lumbar".'); },
    async addset(el) { const w = W(); const e = w.exercises[el.dataset.e]; const last = [...e.sets].reverse().find((s) => !s.warm); e.sets.push({ w: last?.w ?? null, reps: null, target: last?.target, rir: null, done: false, warm: false }); e.slot.sets = e.sets.filter((s) => !s.warm).length; autosave(w); rerender(); },
    async rmset(el) { const w = W(); const e = w.exercises[el.dataset.e]; const idx = e.sets.map((s, k) => (!s.done && !s.warm ? k : -1)).filter((k) => k >= 0).pop(); if (idx == null) return toast('No hay series pendientes para quitar.'); e.sets.splice(idx, 1); e.slot.sets = e.sets.filter((s) => !s.warm).length; autosave(w); rerender(); },
    async skip(el) { const w = W(); const e = w.exercises[el.dataset.e]; e.skipped = !e.skipped; autosave(w); rerender(); },
    async tech(el) { const w = W(); const e = w.exercises[el.dataset.e]; e.tech = e.tech === 'dudosa' ? 'ok' : 'dudosa'; e.sets.forEach((s) => { if (s.done && !s.warm) s.tech = e.tech; }); autosave(w); rerender(); },
    async note(el) {
      const w = W(); const e = w.exercises[el.dataset.e];
      openModal(html`<h3>Nota</h3><textarea id="nt" rows="4">${e.notes || ''}</textarea><button class="btn" data-act="save-note" data-e="${el.dataset.e}">Guardar</button>`);
    },
    async 'save-note'(el) { const w = W(); w.exercises[el.dataset.e].notes = document.getElementById('nt').value; autosave(w); closeModal(); rerender(); },
    async sheet(el) { const w = W(); const e = w.exercises[el.dataset.e]; openModal(exerciseSheet(getExercise(e.ex))); },
    async swap(el) {
      const w = W(); const i = el.dataset.e; const e = w.exercises[i]; const ex = getExercise(e.ex);
      const pm = primaryMuscle(ex);
      const restricted = new Set(S.profile.restrictions || []);
      const alts = [...new Set([...(ex.alts || []), ...EXERCISES.filter((x) => primaryMuscle(x) === pm && x.id !== ex.id && x.kind !== 'movilidad').map((x) => x.id)])]
        .map(getExercise).filter((x) => x && !restricted.has(x.id) && !['evitar', 'evaluar'].includes(x.lumbar) && x.eq.some((q) => S.profile.equipment?.[q] !== false));
      openModal(html`<h3>Alternativas a ${ex.name}</h3><p class="small muted">Mismo músculo principal. Se respeta tu indicación lumbar.</p>${alts.map((a) => html`<button class="listbtn" data-act="do-swap" data-e="${i}" data-id="${a.id}"><b>${a.name}</b> ${tierBadge(a.lumbar)}<br><span class="small muted">${a.why?.slice(0, 120) || ''}</span></button>`)}`);
    },
    async 'do-swap'(el) {
      const w = W(); const e = w.exercises[el.dataset.e]; const id = el.dataset.id;
      const h = exerciseHistory(S.workouts.filter((x) => x.status === 'completado'), id);
      const sg = suggestNext(id, e.slot, h, {});
      e.swappedFrom = e.swappedFrom || e.ex; e.ex = id; e.suggestion = sg;
      const ex = getExercise(id);
      const doneSets = e.sets.filter((s) => s.done);
      const pendingWork = e.sets.filter((s) => !s.done && !s.warm).map(() => ({ w: sg.weight || null, reps: null, target: sg.reps, rir: null, done: false, warm: false }));
      e.sets = [...doneSets, ...(doneSets.length ? [] : warmupSets(e.slot, sg.weight, ex)), ...pendingWork];
      autosave(w); closeModal(); rerender(); toast(`Reemplazado por ${ex.name}`);
    },
    async addex() {
      const groups = Object.entries(MUSCLES);
      openModal(html`<h3>Agregar ejercicio</h3>${groups.map(([m, info]) => html`<details><summary>${info.name}</summary>${EXERCISES.filter((x) => primaryMuscle(x) === m && !['evitar', 'evaluar'].includes(x.lumbar)).map((x) => html`<button class="listbtn" data-act="do-addex" data-id="${x.id}">${x.name}</button>`)}</details>`)}`);
    },
    async 'do-addex'(el) {
      const w = W(); const id = el.dataset.id; const ex = getExercise(id);
      const slot = { sets: 3, reps: ex.kind === 'core' ? [10, 15] : [8, 12], rir: 2, rest: 90, warm: 0, role: 'complementario' };
      const sg = suggestNext(id, slot, exerciseHistory(S.workouts.filter((x) => x.status === 'completado'), id), {});
      w.exercises.push({ ex: id, slot, sets: Array.from({ length: 3 }, () => ({ w: sg.weight || null, reps: null, target: sg.reps, rir: null, done: false, warm: false })), suggestion: sg, added: true, notes: '' });
      autosave(w); closeModal(); rerender();
    },
    async recalc() {
      openModal(html`<h3>¿Cuánto tiempo te queda?</h3><p class="small muted">Se conservan las series ya registradas y se reorganiza lo que falta.</p><div class="chips">${[10, 15, 20, 30, 45, 60].map((m) => html`<button class="chip" data-act="do-recalc" data-m="${m}">${m}'</button>`)}<button class="chip" data-act="do-recalc" data-m="0">Sin límite</button></div>`);
    },
    async 'do-recalc'(el) {
      const w = W(); const m = Number(el.dataset.m) || null;
      const res = adaptRemaining(w, m, { priorities: S.settings.priorities });
      const keep = new Map(res.slots.map((s) => [s._idx, s]));
      openModal(html`<h3>Propuesta para ${m ? m + ' min' : 'sin límite'}</h3><p>Resto estimado: <b>${fmtMin(res.estMin)}</b></p><ul class="small">${res.changes.map((c) => html`<li>${c}</li>`)}</ul>
        <ul class="small">${w.exercises.map((e, i) => { const k = keep.get(i); const pend = e.sets.filter((s) => !s.done && !s.warm).length; if (!pend) return ''; return html`<li>${getExercise(e.ex)?.name}: ${k ? `${k.sets} serie(s)` : 'se saltea'}</li>`; })}</ul>
        <div class="row gap"><button class="btn ghost" data-act="close-modal">Rechazar</button><button class="btn" data-act="apply-recalc" data-m="${m || 0}">Aceptar</button></div>`);
    },
    async 'apply-recalc'(el) {
      const w = W(); const m = Number(el.dataset.m) || null;
      const res = adaptRemaining(w, m, { priorities: S.settings.priorities });
      const keep = new Map(res.slots.map((s) => [s._idx, s]));
      w.exercises.forEach((e, i) => {
        const pendIdx = e.sets.map((s, k) => (!s.done && !s.warm ? k : -1)).filter((k) => k >= 0);
        if (!pendIdx.length) return;
        const k = keep.get(i);
        if (!k) { e.skipped = true; return; }
        const remove = pendIdx.length - k.sets;
        for (let r = 0; r < remove; r++) e.sets.splice(pendIdx[pendIdx.length - 1 - r], 1);
        e.skipped = false;
      });
      w.log.push({ t: new Date().toISOString(), ev: 'recalculo', minutes: m });
      autosave(w); closeModal(); rerender(); toast('Entrenamiento recalculado');
    },
    async symptom() {
      openModal(html`<h3>Molestia durante el entrenamiento</h3>
        <form data-submit="save-sym"><label>Dolor lumbar (0-10)<input type="range" name="pain" min="0" max="10" value="3" data-input="range-out"><output>3</output></label>
        <label>Irradiación<select name="radiation">${Object.entries(RADIATION).map(([k, v]) => html`<option value="${k}">${v.label}</option>`)}</select></label>
        <label class="check"><input type="checkbox" name="numbness"> Hormigueo / adormecimiento</label><label class="check"><input type="checkbox" name="weakness"> Debilidad en la pierna</label>
        <label class="check"><input type="checkbox" name="saddle"> Adormecimiento zona genital/perineal</label><label class="check"><input type="checkbox" name="sphincter"> Cambios en control de vejiga/intestino</label>
        <label>¿En qué ejercicio?<select name="ex"><option value="">—</option>${W().exercises.map((e) => html`<option value="${e.ex}">${getExercise(e.ex)?.name}</option>`)}</select></label>
        <button class="btn" type="submit">Evaluar</button></form>`);
    },
    async 'save-sym'(form) {
      const f = new FormData(form); const w = W();
      const rec = await saveSymptom({ date: new Date().toISOString(), moment: 'durante', workoutId: w.id, pain: Number(f.get('pain')), radiation: f.get('radiation'), numbness: !!f.get('numbness'), weakness: !!f.get('weakness'), saddle: !!f.get('saddle'), sphincter: !!f.get('sphincter'), exercise: f.get('ex') || null });
      if (f.get('ex')) { const e = w.exercises.find((x) => x.ex === f.get('ex')); if (e) e.pain = true; autosave(w); }
      openModal(html`<h3>${lightBadge(rec.light)}</h3>${rec.reasons.map((r) => html`<p class="small">${r}</p>`)}${rec.actions.map((a) => html`<p><b>${a}</b></p>`)}
        ${rec.light === 'rojo' ? html`<button class="btn danger" data-act="finish">Terminar el entrenamiento</button>` : rec.light === 'amarillo' ? html`<p class="small">Usá «Alternativas» en los ejercicios con demanda lumbar o «Recalcular» para acortar.</p><button class="btn" data-act="close-modal">Seguir con modificaciones</button>` : html`<button class="btn" data-act="close-modal">Seguir</button>`}`);
    },
    async pause() { const w = W(); if (w.pausedAt) return; w.pausedAt = new Date().toISOString(); await timerStop(); autosave(w); rerender(); },
    async resume() { const w = W(); w.pausedMs = (w.pausedMs || 0) + (Date.now() - new Date(w.pausedAt)); w.pausedAt = null; autosave(w); rerender(); },
    async 'save-exit'() { const w = W(); if (!w.pausedAt) w.pausedAt = new Date().toISOString(); autosave(w); await flush(); toast('Guardado. Podés continuar cuando quieras.'); go('#/home'); },
    async discard() { if (!(await confirmDialog('¿Descartar este entrenamiento? Se marcará como abandonado (queda en el historial, no cuenta como completado).', { danger: true, ok: 'Descartar' }))) return; await finishWorkout(W(), { abandon: true }); await timerStop(); go('#/home'); },
    async finish() {
      const w = W(); const st = workoutStats(w);
      openModal(html`<h3>Finalizar</h3><p>${st.sets} de ${st.total} series registradas.${st.sets < st.total ? ' Las series no marcadas no cuentan como hechas.' : ''}</p>
        <form data-submit="do-finish"><label>Esfuerzo global de la sesión (RPE 1-10)<select name="rpe"><option value="">No sé</option>${[3, 4, 5, 6, 7, 8, 9, 10].map((r) => html`<option ${r === 7 ? 'selected' : ''}>${r}</option>`)}</select></label>
        <label>Espalda baja al terminar (0-10)<input type="number" name="pain" min="0" max="10" value="0" inputmode="numeric"></label>
        <label>Rigidez (0-10)<input type="number" name="stiff" min="0" max="10" value="0" inputmode="numeric"></label>
        <button class="btn big" type="submit">Guardar entrenamiento</button></form>`);
    },
    async 'do-finish'(form) {
      const f = new FormData(form); const w = W();
      await finishWorkout(w, { sessionRpe: f.get('rpe') ? Number(f.get('rpe')) : null });
      await saveSymptom({ date: new Date().toISOString(), moment: 'post', workoutId: w.id, pain: Number(f.get('pain') || 0), stiffness: Number(f.get('stiff') || 0), radiation: 'no' });
      await timerStop(); closeModal();
      go('#/workout/summary/' + w.id);
    },
  },
};
void raw; void round; void fmtSec;
