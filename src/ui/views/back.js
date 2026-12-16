import { html, ymd } from '../../util.js';
import { S, saveSymptom, remove } from '../../store.js';
import { RADIATION, MOMENTS, currentLumbarState, exerciseTolerance } from '../../engine/symptoms.js';
import { EXERCISES, LUMBAR_TIERS } from '../../data/exercises.js';
import { MOBILITY_SESSION } from '../../data/program.js';
import { lightBadge, sessionList, tierBadge } from '../components.js';
import { lineChart } from '../charts.js';
import { rerender, openModal, toast, go, confirmDialog } from '../../app.js';

let showForm = false; let lastResult = null;

const EVAL = ['bird_dog', 'dead_bug', 'plancha_lateral', 'plancha_frontal', 'pallof_press', 'hip_thrust', 'puente_gluteo', 'abduccion_maquina', 'remo_apoyo_pecho', 'jalon_pecho', 'vuelos_posteriores_maquina', 'face_pull', 'hiperextension_45', 'pull_through', 'suitcase_carry', 'lenador_polea', 'prensa_45', 'sentadilla_bulgara', 'crunch_polea', 'rdl_mancuernas', 'sentadilla_barra', 'peso_muerto_barra', 'buenos_dias', 'abdominales_situp', 'remo_barra'];

export default {
  title: 'Salud lumbar',
  render(p) {
    if (p.query.new) showForm = true;
    const st = currentLumbarState(S.symptoms);
    const syms = [...S.symptoms].sort((a, b) => (a.date < b.date ? -1 : 1));
    const tol = exerciseTolerance(S.workouts.filter((w) => w.status === 'completado'));
    const moment = p.query.moment || 'general';
    return html`
    <div class="card"><div class="row between"><h3>Estado actual</h3>${lightBadge(st.light)}</div>
      <ul class="small">${st.reasons.map((r) => html`<li>${r}</li>`)}</ul>${(st.actions || []).map((a) => html`<p class="small"><b>${a}</b></p>`)}
      <button class="btn" data-act="new">Registrar síntomas</button></div>
    ${lastResult ? html`<div class="card result-${lastResult.light}"><h3>Resultado: ${lightBadge(lastResult.light)}</h3><ul class="small">${lastResult.reasons.map((r) => html`<li>${r}</li>`)}</ul>${lastResult.actions.map((a) => html`<p><b>${a}</b></p>`)}</div>` : ''}
    ${showForm ? html`<form class="card form" data-submit="save" data-workout="${p.query.workout || ''}">
      <h3>Registro de síntomas</h3>
      <label>Momento<select name="moment">${Object.entries(MOMENTS).map(([k, v]) => html`<option value="${k}" ${k === moment ? 'selected' : ''}>${v}</option>`)}</select></label>
      <label>Dolor lumbar: <output>0</output>/10<input type="range" name="pain" min="0" max="10" value="0" data-input="rng"></label>
      <label>Rigidez: <output>0</output>/10<input type="range" name="stiffness" min="0" max="10" value="0" data-input="rng"></label>
      <label>Dolor irradiado<select name="radiation">${Object.entries(RADIATION).map(([k, v]) => html`<option value="${k}">${v.label}</option>`)}</select></label>
      <label>Lado<select name="side"><option value="">—</option><option value="izq">Izquierdo</option><option value="der">Derecho</option><option value="ambos">Ambos</option><option value="central">Central</option></select></label>
      <label>Localización / descripción<input name="location" placeholder="p. ej. zona lumbar baja izquierda, glúteo"></label>
      <fieldset><legend>Neurológico (importante)</legend>
        <label class="check"><input type="checkbox" name="numbness"> Hormigueo o adormecimiento en la pierna/pie</label>
        <label class="check"><input type="checkbox" name="weakness"> Debilidad nueva en la pierna/pie</label>
        <label class="check"><input type="checkbox" name="progressiveWeakness"> Pérdida de fuerza que va empeorando</label>
        <label class="check"><input type="checkbox" name="saddle"> Adormecimiento en zona genital/perineal</label>
        <label class="check"><input type="checkbox" name="sphincter"> Cambios en control de vejiga o intestino</label></fieldset>
      <label>Cambios respecto del registro anterior<select name="trend"><option value="">—</option><option value="mejor">Mejor</option><option value="igual">Igual</option><option value="peor">Peor</option></select></label>
      <label>Observaciones<textarea name="notes" rows="2"></textarea></label>
      <button class="btn big" type="submit">Evaluar y guardar</button>
      <p class="small muted">Sistema orientativo: no diagnostica ni reemplaza a tu médico o kinesiólogo.</p></form>` : ''}

    <div class="card"><h3>Evolución</h3>
      ${lineChart([{ name: 'Dolor', color: 'var(--bad)', points: syms.slice(-40).map((s) => ({ x: s.date.slice(5, 10), y: s.pain ?? null, note: s.light })) }, { name: 'Rigidez', color: 'var(--warn)', points: syms.slice(-40).map((s) => ({ x: s.date.slice(5, 10), y: s.stiffness ?? null })) }], { zeroBased: true })}
      <details><summary class="small">Historial (${syms.length})</summary><table class="tbl small"><tr><th>Fecha</th><th>Momento</th><th>Dolor</th><th>Rig.</th><th>Irrad.</th><th></th><th></th></tr>${[...syms].reverse().slice(0, 40).map((s) => html`<tr><td>${s.date.slice(0, 16).replace('T', ' ')}</td><td>${MOMENTS[s.moment] || ''}</td><td>${s.pain ?? ''}</td><td>${s.stiffness ?? ''}</td><td>${RADIATION[s.radiation]?.label || ''}</td><td>${lightBadge(s.light)}</td><td><button class="chip sm" data-act="del" data-id="${s.id}">✕</button></td></tr>`)}</table></details></div>

    <div class="card"><h3>Señales de alarma: atención médica URGENTE</h3><ul class="small">
      <li>Adormecimiento o pérdida de sensibilidad en la zona genital, perineal o interna de los muslos.</li><li>Dificultad para orinar, incontinencia o pérdida de control intestinal.</li>
      <li>Pérdida de fuerza progresiva en una o ambas piernas (p. ej. pie que "cae").</li><li>Dolor intenso con fiebre, pérdida de peso inexplicada o después de un traumatismo importante.</li></ul>
      <p class="small">Consultá pronto (no urgente) si el dolor irradiado por debajo de la rodilla aparece o empeora, si hay hormigueo persistente o si los síntomas amarillos duran más de 3 días.</p></div>

    <div class="card"><h3>Estrategia de fortalecimiento lumbar</h3>
      <ol class="small"><li><b>Base diaria (5-10 min, puede ser en casa):</b> gato-camello, bird dog, plancha lateral, dead bug y caminata. Mejora resistencia de estabilizadores y tolerancia al movimiento.</li>
      <li><b>Gimnasio:</b> glúteos (hip thrust, búlgara, abducción, pull-through), oblicuos (Pallof, plancha lateral, leñador, suitcase carry), dorsales y espalda alta con apoyo, y erectores con la extensión en banco 45° progresiva (isométrico → reps → carga).</li>
      <li><b>Tolerancia progresiva:</b> se aumenta la carga lumbar solo si el registro de 24 h sigue en verde. Amarillo = retroceder un paso; rojo = suspender y consultar.</li>
      <li><b>Vida diaria:</b> cortar períodos largos sentado cada 30-45 min con 1-2 min de caminata; abrigarse al terminar de entrenar (tu rigidez aparece al enfriarte).</li>
      <li><b>Sin prohibiciones permanentes:</b> los ejercicios "a evaluar" (sentadilla y peso muerto con peso libre) se reincorporan con aval profesional y progresión gradual.</li></ol>
      <p class="small muted">No existe una postura perfecta, y fortalecer músculos no "corrige" anatómicamente una hernia: el objetivo es más capacidad, control y tolerancia.</p></div>

    <div class="card"><h3>Rutina breve para días de descanso (15-25 min)</h3>${sessionList(MOBILITY_SESSION.slots, { compact: true })}
      <a class="btn ghost" href="#/today">Empezarla desde «¿Qué entreno hoy?» → Movilidad</a></div>

    <div class="card"><h3>Ejercicios evaluados para L5-S1</h3>
      ${Object.entries(LUMBAR_TIERS).map(([k, t]) => html`<h4>${tierBadge(k)}</h4><p class="small muted">${t.desc}</p><ul class="small">${EXERCISES.filter((e) => e.lumbar === k && EVAL.includes(e.id)).map((e) => html`<li><a href="#/library/${e.id}">${e.name}</a>${tol[e.id] ? html` · <span class="${tol[e.id].pain ? 'warn' : 'ok'}">tu respuesta: ${tol[e.id].pain ? `molestias en ${tol[e.id].pain}/${tol[e.id].sessions}` : `sin molestias (${tol[e.id].sessions} sesiones)`}</span>` : ''}</li>`)}</ul>`)}</div>`;
  },
  actions: {
    new() { showForm = true; lastResult = null; rerender(); },
    rng(el) { el.parentElement.querySelector('output').textContent = el.value; },
    async save(form) {
      const f = new FormData(form);
      const rec = await saveSymptom({ date: new Date().toISOString(), moment: f.get('moment'), pain: Number(f.get('pain')), stiffness: Number(f.get('stiffness')), radiation: f.get('radiation'), side: f.get('side'), location: f.get('location'), numbness: !!f.get('numbness'), weakness: !!f.get('weakness'), progressiveWeakness: !!f.get('progressiveWeakness'), saddle: !!f.get('saddle'), sphincter: !!f.get('sphincter'), trend: f.get('trend'), notes: f.get('notes'), workoutId: form.dataset.workout || null });
      lastResult = rec; showForm = false;
      if (rec.urgent) openModal(html`<h2 class="bad">⚠️ Atención médica urgente</h2>${rec.reasons.map((r) => html`<p>${r}</p>`)}<p><b>${rec.actions[0]}</b></p>`);
      history.replaceState(null, '', '#/back');
      rerender(); window.scrollTo(0, 0);
    },
    async del(el) { if (await confirmDialog('¿Eliminar este registro?', { danger: true, ok: 'Eliminar' })) { await remove('symptoms', el.dataset.id); rerender(); } },
  },
};
void ymd; void toast; void go;
