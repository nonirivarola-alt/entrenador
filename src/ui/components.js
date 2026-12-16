// Componentes de interfaz reutilizables (devuelven HTML seguro).

import { html, raw, esc, round, fmtMin } from '../util.js';
import { getExercise, LUMBAR_TIERS, videoUrl, EQUIPMENT } from '../data/exercises.js';
import { MUSCLES } from '../data/muscles.js';
import { SOURCES } from '../engine/energy.js';
import { S } from '../store.js';

// ---------- Unidades (se guarda todo en kg) ----------
export const LB = 2.20462;
export const unit = () => (S.settings?.units === 'lb' ? 'lb' : 'kg');
export const toDisp = (kg) => (kg == null || kg === '' ? '' : unit() === 'lb' ? round(kg * LB, 1) : round(kg, 2));
export const fromDisp = (v) => (v === '' || v == null ? null : unit() === 'lb' ? round(Number(v) / LB, 2) : Number(v));

export const LIGHT = {
  verde: { label: 'Verde', cls: 'ok' }, amarillo: { label: 'Amarillo', cls: 'warn' }, rojo: { label: 'Rojo', cls: 'bad' }, desconocido: { label: 'Sin datos', cls: 'muted' },
};
export function lightBadge(l) { const x = LIGHT[l] || LIGHT.desconocido; return html`<span class="badge ${x.cls}">● ${x.label}</span>`; }
export function confBadge(c) { return c ? html`<span class="badge conf-${c}">confianza ${c}</span>` : ''; }
export function srcBadge(s) { return s ? html`<span class="badge src">${SOURCES[s]?.label || s}</span>` : ''; }
export function tierBadge(t) { const x = LUMBAR_TIERS[t]; return x ? html`<span class="badge tier-${x.color}">${x.label}</span>` : ''; }

export function musclesLine(ex) {
  const d = Object.entries(ex.muscles || {}).filter(([, f]) => f >= 1).map(([m]) => MUSCLES[m]?.name || m);
  const i = Object.entries(ex.muscles || {}).filter(([, f]) => f < 1).map(([m]) => MUSCLES[m]?.name || m);
  return html`<span>${d.join(', ')}</span>${i.length ? html`<span class="muted"> · secundarios: ${i.join(', ')}</span>` : ''}`;
}

export function slotTarget(slot, ex) {
  ex ||= getExercise(slot.ex) || {};
  const u = ex.log === 'tiempo' ? ' s' : ex.log === 'peso_distancia' ? ' m' : '';
  const uni = ['plancha_lateral', 'pallof_press', 'sentadilla_bulgara', 'jalon_unilateral_polea', 'suitcase_carry', 'lenador_polea'].includes(slot.ex) ? '/lado' : '';
  return `${slot.sets} × ${slot.reps[0]}-${slot.reps[1]}${u}${uni} · RIR ${slot.rir} · ${slot.rest ? fmtRest(slot.rest) : 'sin pausa'}`;
}
export function fmtRest(s) { return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : `${s} s`; }

export function sessionList(slots, { suggestions = {}, compact = false } = {}) {
  return html`<ol class="slots">${slots.map((s, i) => {
    const ex = getExercise(s.ex) || { name: s.ex };
    const sug = suggestions[s.ex];
    const ss = s.supersetWith != null ? html`<span class="badge">superserie ${s.superset ? '↑' : '↓'}</span>` : '';
    return html`<li class="slot ${s.role || ''}"><a href="#/library/${s.ex}" class="sl-name">${ex.name}</a> ${ss} ${s.swappedFrom ? html`<span class="badge warn">reemplazo</span>` : ''}
      <div class="sl-t">${slotTarget(s, ex)}${s.warm ? ` · ${s.warm} aprox.` : ''}</div>
      ${!compact && sug?.weight ? html`<div class="sl-sug">Sugerido: <b>${toDisp(sug.weight)} ${unit()}</b> × ${sug.reps}</div>` : ''}
      ${s.note ? html`<div class="muted small">${s.note}</div>` : ''}</li>`;
  })}</ol>`;
}

export function exerciseSheet(ex, extra = '') {
  return html`
  <div class="ficha">
    <h2>${ex.name}</h2>
    <div class="row wrap gap">${tierBadge(ex.lumbar)} <span class="badge">${(ex.eq || []).map((e) => EQUIPMENT[e] || e).join(' · ')}</span> <span class="badge">Dificultad ${ex.diff}/3</span></div>
    <p><b>Músculos:</b> ${musclesLine(ex)}</p>
    <a class="btn ghost sm" href="${videoUrl(ex)}" target="_blank" rel="noopener noreferrer">▶ Buscar video demostrativo (YouTube)</a>
    <p class="muted small">El enlace abre una búsqueda: elegí canales de profesionales reconocidos. La app no incluye videos propios.</p>
    ${sec('Objetivo', ex.obj)}${sec('Por qué se eligió', ex.why)}
    ${sec('Posición inicial', ex.start)}
    ${ex.steps?.length ? html`<h4>Técnica paso a paso</h4><ol>${ex.steps.map((s) => html`<li>${s}</li>`)}</ol>` : ''}
    ${sec('Velocidad / tempo', ex.tempo)}${sec('Fase excéntrica', ex.ecc)}${sec('Fase concéntrica', ex.con)}${sec('Rango de movimiento', ex.rom)}
    ${sec('Respiración', ex.breath)}${sec('Posición de la columna', ex.spine)}
    ${ex.cues?.length ? html`<h4>Para mejorar el estímulo</h4><ul>${ex.cues.map((s) => html`<li>${s}</li>`)}</ul>` : ''}
    ${ex.errors?.length ? html`<h4>Errores frecuentes</h4><ul>${ex.errors.map((s) => html`<li>${s}</li>`)}</ul>` : ''}
    ${sec('Fallo técnico: cuándo cortar la serie', ex.techFail)}
    <div class="callout">${html`<b>Hernia L5-S1:</b> ${ex.lumbarNote || '—'}`}</div>
    ${ex.adapt?.length ? html`<h4>Adaptaciones ante molestias</h4><ul>${ex.adapt.map((s) => html`<li>${s}</li>`)}</ul>` : ''}
    ${ex.alts?.length ? html`<h4>Alternativas equivalentes</h4><div class="row wrap gap">${ex.alts.map((a) => { const x = getExercise(a); return x ? html`<a class="chip" href="#/library/${a}">${x.name}</a>` : ''; })}</div>` : ''}
    ${raw(String(extra))}
  </div>`;
}
function sec(t, v) { return v && v !== '—' ? html`<h4>${t}</h4><p>${v}</p>` : ''; }

export const LOAD_GUIDE = html`<details class="guide"><summary>Cómo elegir la carga y el RIR</summary>
<p><b>RIR</b> = repeticiones que te quedaban en reserva. RIR 2 = podrías haber hecho 2 más con buena técnica.</p>
<ol><li>Hacé las series de aproximación indicadas.</li><li>Elegí un peso con el que creas llegar al <b>techo</b> del rango con el RIR indicado.</li>
<li>Si te sobran 3+ repeticiones, subí para la siguiente serie; si no llegás al mínimo, bajá.</li><li>Registrá peso, reps y RIR real: la app calcula la próxima carga.</li></ol>
<p><b>Fallo muscular</b>: no podés completar otra repetición aunque mantengas la técnica. <b>Fallo técnico</b>: podrías seguir, pero solo compensando (arqueando la espalda, balanceando, perdiendo rango). En ejercicios con demanda lumbar (prensa, búlgara, extensión 45°, pull-through, leñador, carries) cortá siempre en el fallo técnico y mantené RIR ≥ 2. El fallo muscular solo se usa, si querés, en la última serie de aislamientos estables (máquinas, poleas) en la semana 7.</p></details>`;

export function emptyState(text, btn = '') { return html`<div class="empty-state"><p>${text}</p>${raw(String(btn))}</div>`; }

export function chips(name, options, value, act = 'pick') {
  return html`<div class="chips" role="radiogroup">${options.map(([v, l]) => html`<button type="button" class="chip ${String(v) === String(value) ? 'on' : ''}" data-act="${act}" data-name="${name}" data-v="${v}">${l}</button>`)}</div>`;
}

export function minutesLabel(m) { return m == null || m === 0 ? 'Sin límite' : fmtMin(m); }
export { esc, html, raw };
