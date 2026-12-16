import { html, ymd, uid, fmtDate, round } from '../../util.js';
import { S, upsert, remove, saveCheckin, saveProfile } from '../../store.js';
import * as db from '../../db.js';
import { MUSCLES } from '../../data/muscles.js';
import { lineChart } from '../charts.js';
import { toDisp, fromDisp, unit } from '../components.js';
import { rerender, toast, confirmDialog, openModal } from '../../app.js';

const FIELDS = [['weight', 'Peso', 'kg'], ['chest', 'Pecho', 'cm'], ['waist', 'Cintura', 'cm'], ['hips', 'Cadera', 'cm'], ['glutes', 'Glúteos', 'cm'], ['armR', 'Brazo der.', 'cm'], ['armL', 'Brazo izq.', 'cm'], ['thighR', 'Muslo der.', 'cm'], ['thighL', 'Muslo izq.', 'cm'], ['calf', 'Pantorrilla', 'cm'], ['shoulders', 'Hombros', 'cm']];
let tab = 'medidas';

export default {
  title: 'Seguimiento físico',
  async render(p) {
    if (p.query.checkin) tab = 'checkin';
    const today = ymd();
    const ci = S.checkins.find((c) => c.date === today) || {};
    const body = [...S.body].sort((a, b) => (a.date < b.date ? -1 : 1));
    const last = body[body.length - 1] || {};
    const tabs = html`<div class="row gap">${[['medidas', 'Peso y medidas'], ['checkin', 'Check-in diario'], ['fotos', 'Fotos']].map(([k, l]) => html`<button class="chip ${tab === k ? 'on' : ''}" data-act="tab" data-v="${k}">${l}</button>`)}</div>`;
    if (tab === 'checkin') {
      return html`${tabs}<form class="card form" data-submit="save-ci"><h3>Check-in de hoy · ${fmtDate(today)}</h3>
        <div class="grid2"><label>Horas de sueño<input name="sleepH" type="number" step="0.5" inputmode="decimal" value="${ci.sleepH ?? ''}" placeholder="No sé"></label>
        ${sel('sleepQ', 'Calidad del sueño', ci.sleepQ, ['Muy mala', 'Mala', 'Normal', 'Buena', 'Muy buena'])}
        ${sel('energy', 'Energía', ci.energy, ['Muy baja', 'Baja', 'Normal', 'Buena', 'Muy buena'])}
        ${sel('fatigue', 'Cansancio general', ci.fatigue, ['Nada', 'Poco', 'Moderado', 'Bastante', 'Mucho'])}
        ${sel('recovery', 'Recuperación percibida', ci.recovery, ['Muy mala', 'Mala', 'Normal', 'Buena', 'Muy buena'])}
        <label>Pasos (si los sabés)<input name="steps" type="number" inputmode="numeric" value="${ci.steps ?? ''}" placeholder="No sé"></label>
        <label>Ingesta (kcal, opcional)<input name="intakeKcal" type="number" inputmode="numeric" value="${ci.intakeKcal ?? ''}"></label></div>
        <p class="small">Dolor muscular:</p><div class="chips">${Object.entries(MUSCLES).map(([k, m]) => html`<label class="chip ${ci.soreness?.[k] ? 'on' : ''}"><input type="checkbox" name="sore" value="${k}" ${ci.soreness?.[k] ? 'checked' : ''} hidden data-change="chk">${m.short}</label>`)}</div>
        <label>Observaciones<textarea name="notes" rows="2">${ci.notes || ''}</textarea></label>
        <p class="small muted">Dolor lumbar, rigidez e irradiación se registran en <a href="#/back?new=1">Salud lumbar</a> (con semáforo).</p>
        <button class="btn" type="submit">Guardar check-in</button></form>
        ${lineChart([{ name: 'Sueño (h)', color: 'var(--accent)', points: lastN(S.checkins, 30).map((c) => ({ x: c.date.slice(5), y: c.sleepH ?? null })) }, { name: 'Energía (1-5)', color: 'var(--ok)', points: lastN(S.checkins, 30).map((c) => ({ x: c.date.slice(5), y: c.energy ?? null })) }])}`;
    }
    if (tab === 'fotos') {
      const photos = [...S.photos].sort((a, b) => (a.date < b.date ? 1 : -1));
      return html`${tabs}<div class="card"><h3>Fotos privadas</h3><p class="small muted">Se guardan solo en este dispositivo, dentro de la base de datos de la app (no en el carrete). Se incluyen en la copia de seguridad completa.</p>
        <label class="btn ghost">📷 Agregar foto<input type="file" accept="image/*" capture="environment" hidden data-change="photo"></label>
        <div class="photos">${photos.map((ph) => html`<figure><img data-photo="${ph.id}" alt="Foto ${ph.date.slice(0, 10)}"><figcaption>${ph.date.slice(0, 10)} <button class="chip sm" data-act="del-photo" data-id="${ph.id}">Eliminar</button></figcaption></figure>`)}</div></div>`;
    }
    const wPts = body.filter((b) => b.weight).map((b) => ({ x: b.date.slice(5, 10), y: toDisp(b.weight) }));
    const avg7 = wPts.map((pt, i) => ({ x: pt.x, y: round(wPts.slice(Math.max(0, i - 6), i + 1).reduce((a, q) => a + q.y, 0) / Math.min(i + 1, 7), 1) }));
    return html`${tabs}
    <form class="card form" data-submit="save-body"><h3>Nuevo registro</h3><p class="small muted">Medí siempre en condiciones similares (mañana, en ayunas, mismo punto de la cinta). No se calculan % de grasa ni masa muscular: no hay datos válidos para eso.</p>
      <div class="grid2">${FIELDS.map(([k, l, u]) => html`<label>${l} (${k === 'weight' ? unit() : u})<input name="${k}" type="number" step="0.1" inputmode="decimal" placeholder="${k === 'weight' ? toDisp(last[k]) : last[k] ?? ''}"></label>`)}</div>
      <label>Otra medida (nombre=valor)<input name="other" placeholder="antebrazo=30"></label><label>Observaciones<input name="notes"></label>
      <button class="btn" type="submit">Guardar</button></form>
    <div class="card"><h3>Peso corporal</h3>${lineChart([{ name: 'Peso', color: 'var(--muted)', points: wPts }, { name: 'Media 7 registros', color: 'var(--accent)', points: avg7 }], { unit: ' ' + unit() })}
      <p class="small muted">Los cambios de un día reflejan sobre todo agua y glucógeno, no grasa. Mirá la tendencia.</p></div>
    <div class="card"><h3>Medidas</h3>${lineChart(['chest', 'waist', 'glutes', 'armR', 'thighR'].map((k, i) => ({ name: FIELDS.find((f) => f[0] === k)[1], color: ['var(--accent)', 'var(--warn)', 'var(--ok)', 'var(--info)', 'var(--pink)'][i], points: body.filter((b) => FIELDS.some((f) => b[f[0]] != null)).map((b) => ({ x: b.date.slice(5, 10), y: b[k] ?? null })) })), { unit: ' cm' })}</div>
    <div class="card"><h3>Historial</h3><table class="tbl small"><tr><th>Fecha</th>${FIELDS.slice(0, 5).map((f) => html`<th>${f[1]}</th>`)}<th></th></tr>${[...body].reverse().slice(0, 20).map((b) => html`<tr><td>${b.date.slice(0, 10)}</td>${FIELDS.slice(0, 5).map((f) => html`<td>${f[0] === 'weight' ? toDisp(b.weight) : b[f[0]] ?? ''}</td>`)}<td><button class="chip sm" data-act="del-body" data-id="${b.id}">✕</button></td></tr>`)}</table></div>`;
  },
  async after() {
    for (const img of document.querySelectorAll('img[data-photo]')) {
      const rec = await db.get('photos', img.dataset.photo);
      if (rec?.blob) img.src = URL.createObjectURL(rec.blob);
    }
  },
  actions: {
    tab(el) { tab = el.dataset.v; history.replaceState(null, '', '#/body'); rerender(); },
    chk(el) { el.parentElement.classList.toggle('on', el.checked); },
    async 'save-ci'(form) {
      const f = new FormData(form); const n = (k) => (f.get(k) === '' || f.get(k) == null ? null : Number(f.get(k)));
      const soreness = {}; for (const m of f.getAll('sore')) soreness[m] = true;
      await saveCheckin(ymd(), { sleepH: n('sleepH'), sleepQ: n('sleepQ'), energy: n('energy'), fatigue: n('fatigue'), recovery: n('recovery'), steps: n('steps'), intakeKcal: n('intakeKcal'), soreness, notes: f.get('notes') });
      toast('Check-in guardado'); rerender();
    },
    async 'save-body'(form) {
      const f = new FormData(form); const rec = { id: uid('b'), date: new Date().toISOString(), notes: f.get('notes') };
      let any = false;
      for (const [k] of FIELDS) { const v = f.get(k); if (v) { rec[k] = k === 'weight' ? fromDisp(v) : Number(v); any = true; } }
      const o = f.get('other'); if (o && o.includes('=')) { const [k, v] = o.split('='); rec.extra = { [k.trim()]: Number(v) }; any = true; }
      if (!any) return toast('Ingresá al menos un valor');
      await upsert('body', rec);
      if (rec.weight) await saveProfile({ ...S.profile, weightKg: rec.weight });
      toast('Guardado. Los cálculos calóricos usan tu peso actualizado.'); rerender();
    },
    async 'del-body'(el) { if (await confirmDialog('¿Eliminar este registro?', { danger: true, ok: 'Eliminar' })) { await remove('body', el.dataset.id); rerender(); } },
    async photo(el) {
      const file = el.files[0]; if (!file) return;
      const blob = await downscale(file);
      const rec = { id: uid('ph'), date: new Date().toISOString(), blob, note: '' };
      await db.put('photos', rec); S.photos.push({ id: rec.id, date: rec.date }); toast('Foto guardada'); rerender();
    },
    async 'del-photo'(el) { if (await confirmDialog('¿Eliminar esta foto? No se puede deshacer.', { danger: true, ok: 'Eliminar' })) { await remove('photos', el.dataset.id); rerender(); } },
  },
};
function sel(name, label, v, opts) { return html`<label>${label}<select name="${name}"><option value="">No sé</option>${opts.map((o, i) => html`<option value="${i + 1}" ${v === i + 1 ? 'selected' : ''}>${i + 1} · ${o}</option>`)}</select></label>`; }
function lastN(arr, n) { return [...arr].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-n); }
async function downscale(file, max = 1400) {
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  } catch { return file; }
}
void openModal;
