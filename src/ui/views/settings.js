import { html, ymd, deepClone } from '../../util.js';
import { S, saveProfile, saveSettings, load, logChange } from '../../store.js';
import * as db from '../../db.js';
import { MUSCLES, DEFAULT_PRIORITIES } from '../../data/muscles.js';
import { EQUIPMENT, EXERCISES, getExercise } from '../../data/exercises.js';
import { NEAT_LEVELS, bmr } from '../../engine/energy.js';
import { activityInfo } from '../../data/activities.js';
import { rerender, toast, confirmDialog, openModal, closeModal, go } from '../../app.js';

const PLABEL = { 3: 'Prioridad', 2: 'Normal', 1: 'Mantenimiento' };

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const csvCell = (v) => { const s = v == null ? '' : String(v); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\n');

export default {
  title: 'Perfil y configuración',
  async render() {
    const p = S.profile; const st = S.settings;
    const est = await db.storageEstimate();
    const lastBackup = await db.kvGet('lastBackup', null);
    const persisted = await navigator.storage?.persisted?.();
    return html`
    <form class="card form" data-submit="profile"><h3>Perfil</h3>
      <div class="grid2"><label>Nombre<input name="name" value="${p.name}"></label><label>Edad<input name="age" type="number" value="${p.age}"></label>
      <label>Sexo (para TMB)<select name="sex"><option value="m" ${p.sex === 'm' ? 'selected' : ''}>Masculino</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Femenino</option></select></label>
      <label>Altura (cm)<input name="heightCm" type="number" value="${p.heightCm}"></label><label>Peso (kg)<input name="weightKg" type="number" step="0.1" value="${p.weightKg}"></label>
      <label>Experiencia<select name="experience">${['principiante', 'intermedio', 'avanzado'].map((x) => html`<option ${p.experience === x ? 'selected' : ''}>${x}</option>`)}</select></label>
      <label>Días ideales de gimnasio<input name="gymDaysIdeal" type="number" min="0" max="6" value="${p.gymDaysIdeal}"></label>
      <label>Actividad cotidiana<select name="neatLevel">${Object.entries(NEAT_LEVELS).map(([k, v]) => html`<option value="${k}" ${p.neatLevel === k ? 'selected' : ''}>${v.label}</option>`)}</select></label>
      <label>Hora de levantarte<input name="wakeHour" type="number" min="0" max="23" value="${p.wakeHour}"></label><label>Hora de dormir<input name="sleepHour" type="number" min="0" max="23" value="${p.sleepHour}"></label></div>
      <label>Antecedentes lumbares<textarea name="lumbarHistory" rows="3">${p.lumbarHistory}</textarea></label>
      <p class="small muted">TMB actual (Mifflin-St Jeor): ${bmr(p)} kcal/día.</p>
      <button class="btn" type="submit">Guardar perfil</button></form>

    <form class="card form" data-submit="prios" id="prioridades"><h3>Prioridades musculares</h3>
      <p class="small muted">Definen el rango de series objetivo (prioridad 10-18, normal 6-12, mantenimiento 3-8 por semana), qué se conserva cuando falta tiempo y qué se agrega al optimizar un ciclo. Los cambios se aplican desde el próximo ciclo o al optimizar; no cambian la rutina actual automáticamente.</p>
      ${Object.entries(MUSCLES).map(([k, m]) => html`<div class="row between"><span>${m.name}</span><select name="${k}">${[3, 2, 1].map((v) => html`<option value="${v}" ${st.priorities[k] === v ? 'selected' : ''}>${PLABEL[v]}</option>`)}</select></div>`)}
      <div class="row gap"><button class="btn" type="submit">Guardar prioridades</button><button class="btn ghost" type="button" data-act="prio-reset">Restaurar</button></div></form>

    <form class="card form" data-submit="equip"><h3>Equipamiento disponible</h3>
      <div class="chips">${Object.entries(EQUIPMENT).map(([k, l]) => html`<label class="chip ${p.equipment?.[k] !== false ? 'on' : ''}"><input type="checkbox" name="eq" value="${k}" ${p.equipment?.[k] !== false ? 'checked' : ''} hidden data-change="chk">${l}</label>`)}</div>
      <h3>Ejercicios restringidos</h3><p class="small muted">No se sugieren como reemplazo ni se agregan a la rutina. Indicación actual: sin sentadilla ni peso muerto con peso libre.</p>
      <div class="chips">${EXERCISES.filter((e) => ['evaluar', 'evitar', 'modificar'].includes(e.lumbar)).map((e) => html`<label class="chip ${p.restrictions.includes(e.id) ? 'on' : ''}"><input type="checkbox" name="rs" value="${e.id}" ${p.restrictions.includes(e.id) ? 'checked' : ''} hidden data-change="chk">${e.name}</label>`)}</div>
      <h3>Deportes habituales</h3><div class="chips">${['surf', 'rugby', 'boxeo', 'futbol', 'running', 'caminata', 'ciclismo', 'natacion', 'padel', 'tenis', 'funcional'].map((k) => html`<label class="chip ${p.sports.includes(k) ? 'on' : ''}"><input type="checkbox" name="sp" value="${k}" ${p.sports.includes(k) ? 'checked' : ''} hidden data-change="chk">${activityInfo(k).name}</label>`)}</div>
      <button class="btn" type="submit">Guardar</button></form>

    <form class="card form" data-submit="prefs"><h3>Preferencias</h3>
      <label>Tema<select name="theme"><option value="dark" ${st.theme === 'dark' ? 'selected' : ''}>Oscuro</option><option value="light" ${st.theme === 'light' ? 'selected' : ''}>Claro</option><option value="auto" ${st.theme === 'auto' ? 'selected' : ''}>Según el sistema</option></select></label>
      <label>Unidades de carga<select name="units"><option value="kg" ${st.units === 'kg' ? 'selected' : ''}>kg</option><option value="lb" ${st.units === 'lb' ? 'selected' : ''}>lb</option></select></label>
      <label class="check"><input type="checkbox" name="restAuto" ${st.restAuto ? 'checked' : ''}> Iniciar descanso automáticamente al completar una serie</label>
      <label class="check"><input type="checkbox" name="restSound" ${st.restSound ? 'checked' : ''}> Sonido al terminar el descanso</label>
      <label class="check"><input type="checkbox" name="restVibrate" ${st.restVibrate ? 'checked' : ''}> Vibración (no disponible en iPhone/Safari)</label>
      <button class="btn" type="submit">Guardar</button></form>

    <div class="card"><h3>Copias de seguridad</h3>
      <p class="small">Tus datos viven solo en este dispositivo (IndexedDB). ${lastBackup ? `Última copia: ${lastBackup.slice(0, 10)}.` : html`<b>Todavía no hiciste ninguna copia.</b>`} Recomendado: una copia por semana, guardada en Archivos/iCloud Drive.</p>
      <div class="row gap wrap"><button class="btn" data-act="export">Exportar todo (JSON)</button><button class="btn ghost" data-act="export-photos">Exportar con fotos</button><button class="btn ghost" data-act="csv">Exportar CSV (series y actividades)</button></div>
      <label class="btn ghost">Importar copia (JSON)<input type="file" accept=".json,application/json" hidden data-change="import"></label>
      <p class="small muted">Al importar se valida el archivo, se muestra un resumen y se guarda una copia de seguridad automática del estado actual antes de reemplazarlo.</p></div>

    <div class="card"><h3>Integraciones con dispositivos</h3>
      <ul class="small"><li><b>Apple Health / Apple Watch</b>: Apple no permite que una web app lea HealthKit. Opción disponible: en la app Salud → tu foto → «Exportar todos los datos de salud», descomprimir y subir <i>export.xml</i> en Registrar actividad → Importar.</li>
      <li><b>Strava</b>: la API requiere OAuth con un servidor propio para guardar el secreto de la app. Opción sin servidor: exportar tu cuenta (Strava → Configuración → Mi cuenta → Descargar o eliminar tu cuenta) e importar <i>activities.csv</i>, o archivos GPX/TCX de cada actividad.</li>
      <li><b>WHOOP</b>: la API oficial también necesita OAuth y servidor. Si exportás datos a CSV, podés importarlos (se detectan columnas de duración, calorías y fecha).</li>
      <li><b>Garmin, Polar, Coros, Suunto</b>: exportan GPX/TCX/CSV compatibles.</li></ul>
      <p class="small muted">Cuando existan datos de dispositivo, se priorizan sobre las estimaciones y se evita contar dos veces la misma actividad.</p></div>

    <div class="card"><h3>Privacidad y almacenamiento</h3>
      <ul class="small"><li>Sin cuentas, sin rastreadores, sin publicidad y sin analítica. La app no hace pedidos a ningún servidor, salvo descargar sus propios archivos.</li>
      <li>Si la app está publicada en GitHub Pages, lo público es el <b>código</b>; tus <b>datos</b> no salen de tu iPhone salvo que exportes una copia.</li>
      <li>Asistente con IA externa: <b>no está conectado</b>. Si en el futuro se agrega, será opcional y pedirá tu autorización antes de enviar cualquier dato.</li>
      <li>Sincronización entre dispositivos: no implementada (requeriría un servidor con autenticación). Usá exportar/importar.</li>
      <li>Almacenamiento: ${est ? `${(est.usage / 1048576).toFixed(1)} MB usados` : 'no disponible'} · Persistente: ${persisted ? 'sí' : 'no garantizado'}. En iPhone, instalá la app en la pantalla de inicio: Safari puede borrar datos de sitios no usados durante 7 días si se usa solo desde el navegador.</li></ul></div>

    <div class="card"><h3>Historial de modificaciones</h3><ul class="small">${[...S.changelog].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30).map((c) => html`<li>${c.date.slice(0, 10)} · ${c.summary}${c.reason ? ' — ' + c.reason : ''}</li>`)}</ul></div>
    <div class="card danger"><h3>Zona de peligro</h3><button class="btn danger" data-act="wipe">Borrar todos los datos</button></div>
    <p class="small muted center">Entrenador Noni · datos v${db.DATA_VERSION}</p>`;
  },
  actions: {
    chk(el) { el.parentElement.classList.toggle('on', el.checked); },
    async profile(form) {
      const f = new FormData(form); const p = deepClone(S.profile);
      for (const k of ['name', 'sex', 'experience', 'neatLevel', 'lumbarHistory']) p[k] = f.get(k);
      for (const k of ['age', 'heightCm', 'weightKg', 'gymDaysIdeal', 'wakeHour', 'sleepHour']) p[k] = Number(f.get(k));
      await saveProfile(p); await logChange('Perfil actualizado'); toast('Perfil guardado'); rerender();
    },
    async prios(form) {
      const f = new FormData(form); const s = deepClone(S.settings);
      const before = s.priorities; s.priorities = Object.fromEntries(Object.keys(MUSCLES).map((k) => [k, Number(f.get(k))]));
      const diff = Object.keys(MUSCLES).filter((k) => before[k] !== s.priorities[k]).map((k) => `${MUSCLES[k].name}: ${PLABEL[before[k]]} → ${PLABEL[s.priorities[k]]}`);
      await saveSettings(s); if (diff.length) await logChange('Prioridades modificadas', diff.join('; '));
      toast('Prioridades guardadas'); rerender();
    },
    async 'prio-reset'() { const s = deepClone(S.settings); s.priorities = { ...DEFAULT_PRIORITIES }; await saveSettings(s); await logChange('Prioridades restauradas'); rerender(); },
    async equip(form) {
      const f = new FormData(form); const p = deepClone(S.profile);
      const eq = new Set(f.getAll('eq')); p.equipment = Object.fromEntries(Object.keys(EQUIPMENT).map((k) => [k, eq.has(k)]));
      p.restrictions = f.getAll('rs'); p.sports = f.getAll('sp');
      await saveProfile(p); await logChange('Equipamiento/restricciones actualizados', p.restrictions.map((r) => getExercise(r)?.name).join(', ')); toast('Guardado'); rerender();
    },
    async prefs(form) {
      const f = new FormData(form); const s = deepClone(S.settings);
      s.theme = f.get('theme'); s.units = f.get('units'); s.restAuto = !!f.get('restAuto'); s.restSound = !!f.get('restSound'); s.restVibrate = !!f.get('restVibrate');
      await saveSettings(s); document.documentElement.dataset.theme = s.theme; toast('Preferencias guardadas'); rerender();
    },
    async export() { await doExport(false); },
    async 'export-photos'() { await doExport(true); },
    async csv() {
      const rows = [['fecha', 'sesion', 'ejercicio', 'serie', 'aproximacion', 'peso_kg', 'reps', 'rir', 'dolor']];
      for (const w of S.workouts.filter((x) => x.status === 'completado')) for (const e of w.exercises) e.sets.forEach((s, i) => { if (s.done) rows.push([w.date.slice(0, 10), w.sessionKey, getExercise(e.ex)?.name || e.ex, i + 1, s.warm ? 'si' : 'no', s.w ?? '', s.reps ?? '', s.rir ?? '', s.pain ? 'si' : '']); });
      download(`series-${ymd()}.csv`, toCsv(rows), 'text/csv');
      const ar = [['fecha', 'actividad', 'planificada', 'minutos', 'intensidad', 'rpe', 'fuente', 'kcal_dispositivo', 'notas']];
      for (const a of S.activities) ar.push([(a.start || a.date).slice(0, 16), activityInfo(a.type).name, a.planned ? 'si' : 'no', a.durationMin, a.intensity, a.rpe ?? '', a.source, a.kcalDevice ?? '', a.notes ?? '']);
      setTimeout(() => download(`actividades-${ymd()}.csv`, toCsv(ar), 'text/csv'), 400);
    },
    async import(el) {
      const file = el.files[0]; if (!file) return;
      let dump;
      try { dump = JSON.parse(await file.text()); } catch { return toast('El archivo no es un JSON válido', 'danger'); }
      const errors = db.validateDump(dump);
      if (errors.length) return toast('Copia inválida: ' + errors.slice(0, 3).join(' '), 'danger');
      window.__dump = dump;
      const counts = Object.entries(dump.stores).filter(([k]) => k !== 'kv').map(([k, rows]) => [k, rows.length]);
      openModal(html`<h3>Importar copia</h3><p class="small">Fecha: ${dump.exportedAt?.slice(0, 16)} · versión de datos ${dump.dataVersion}</p><ul class="small">${counts.map(([k, n]) => html`<li>${k}: ${n}</li>`)}</ul>${!dump.stores.photos ? html`<p class="small warn">Esta copia no incluye fotos.</p>` : ''}
        <p class="small">Antes de importar se guarda una copia automática del estado actual.</p>
        <div class="row gap"><button class="btn ghost" data-act="imp-merge">Combinar con lo actual</button><button class="btn danger" data-act="imp-replace">Reemplazar todo</button></div>`);
    },
    async 'imp-merge'() { await doImport(false); },
    async 'imp-replace'() { await doImport(true); },
    async wipe() {
      if (!(await confirmDialog('Se borrarán TODOS tus datos de este dispositivo: entrenamientos, ciclos, registros, fotos. ¿Hiciste una copia de seguridad?', { danger: true, ok: 'Continuar' }))) return;
      if (!(await confirmDialog('Última confirmación: esto no se puede deshacer.', { danger: true, ok: 'Borrar todo' }))) return;
      await db.wipeAll(); localStorage.clear(); location.hash = '#/onboarding'; location.reload();
    },
  },
};

async function doExport(photos) {
  toast('Preparando copia…');
  const dump = await db.exportAll(photos);
  download(`entrenador-backup-${ymd()}${photos ? '-fotos' : ''}.json`, JSON.stringify(dump), 'application/json');
  await db.kvSet('lastBackup', new Date().toISOString());
  toast('Copia descargada. Guardala en Archivos o iCloud Drive.');
  setTimeout(rerender, 500);
}
async function doImport(replace) {
  try {
    await db.importAll(window.__dump, { replace });
    window.__dump = null; closeModal();
    await load(); await logChange(replace ? 'Datos reemplazados por importación' : 'Datos combinados por importación');
    toast('Importación completa'); go('#/home');
  } catch (err) { toast('Error al importar: ' + err.message, 'danger'); }
}
