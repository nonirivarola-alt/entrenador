import { html } from '../../util.js';
import { S, DEFAULT_PROFILE, saveProfile, saveSettings, createFirstCycle, saveSymptom, upsert } from '../../store.js';
import { ymd, weekStart, addDays } from '../../util.js';
import { NEAT_LEVELS } from '../../engine/energy.js';
import { go, toast, openModal } from '../../app.js';

export default {
  title: 'Bienvenido',
  render() {
    const p = DEFAULT_PROFILE;
    const nextMon = addDays(weekStart(ymd()), 7);
    return html`
    <div class="hero"><h1>Hola, ${p.name} 👋</h1><p>Tu entrenador personal digital. Todo se guarda solo en este dispositivo.</p></div>
    <form class="card form" data-submit="save">
      <h3>Tus datos</h3>
      <label>Nombre<input name="name" value="${p.name}" required></label>
      <div class="grid2">
        <label>Edad<input name="age" type="number" inputmode="numeric" value="${p.age}" min="12" max="90" required></label>
        <label>Sexo<select name="sex"><option value="m" selected>Masculino</option><option value="f">Femenino</option></select></label>
        <label>Altura (cm)<input name="heightCm" type="number" inputmode="decimal" value="${p.heightCm}" required></label>
        <label>Peso (kg)<input name="weightKg" type="number" step="0.1" inputmode="decimal" value="${p.weightKg}" required></label>
      </div>
      <label>Días ideales de gimnasio por semana<select name="gymDaysIdeal">${[2, 3, 4, 5].map((n) => html`<option ${n === 3 ? 'selected' : ''}>${n}</option>`)}</select></label>
      <label>Actividad cotidiana (fuera del entrenamiento)<select name="neatLevel">${Object.entries(NEAT_LEVELS).map(([k, v]) => html`<option value="${k}" ${k === 'moderado' ? 'selected' : ''}>${v.label}</option>`)}<option value="moderado">No sé (usar moderado)</option></select></label>

      <h3>Seguridad lumbar (imprescindible)</h3>
      <p class="muted small">Registraste una hernia L5-S1 ya resuelta e indicación de no hacer sentadilla ni peso muerto con peso libre. Antes de empezar, confirmá:</p>
      <fieldset><legend>¿Tenés ACTUALMENTE alguno de estos síntomas?</legend>
        <label class="check"><input type="checkbox" name="saddle"> Adormecimiento en zona genital/perineal</label>
        <label class="check"><input type="checkbox" name="sphincter"> Cambios en el control de vejiga o intestino</label>
        <label class="check"><input type="checkbox" name="progressiveWeakness"> Pérdida de fuerza en pierna o pie que empeora</label>
        <label class="check"><input type="checkbox" name="radiating"> Dolor irradiado a la pierna en este momento</label>
      </fieldset>
      <label>Dolor lumbar hoy (0-10)<input name="pain" type="number" min="0" max="10" value="0" inputmode="numeric"></label>

      <h3>Primer ciclo</h3>
      <label>Fecha de inicio<select name="start"><option value="${ymd()}">Hoy (${ymd()})</option><option value="${nextMon}">Próximo lunes (${nextMon})</option></select></label>
      <div class="callout small">Privacidad: tus datos de salud, medidas y fotos quedan en este dispositivo. En iPhone, si borrás la app o los datos de Safari, se pierden: hacé copias de seguridad desde Perfil → Exportar.</div>
      <button class="btn big" type="submit">Comenzar</button>
    </form>`;
  },
  actions: {
    async save(form) {
      const f = new FormData(form);
      const red = ['saddle', 'sphincter', 'progressiveWeakness'].some((k) => f.get(k));
      const profile = { ...DEFAULT_PROFILE, name: f.get('name').trim(), age: Number(f.get('age')), sex: f.get('sex'), heightCm: Number(f.get('heightCm')), weightKg: Number(f.get('weightKg')), gymDaysIdeal: Number(f.get('gymDaysIdeal')), neatLevel: f.get('neatLevel'), created: new Date().toISOString() };
      await saveProfile(profile);
      await saveSettings({ ...S.settings, onboarded: true });
      const entry = await saveSymptom({ date: new Date().toISOString(), moment: 'general', pain: Number(f.get('pain') || 0), stiffness: 0, radiation: f.get('radiating') ? 'muslo' : 'no', saddle: !!f.get('saddle'), sphincter: !!f.get('sphincter'), progressiveWeakness: !!f.get('progressiveWeakness'), notes: 'Registro inicial' });
      await upsert('body', { id: 'b-' + Date.now(), date: new Date().toISOString(), weight: profile.weightKg });
      await createFirstCycle(f.get('start'));
      if (red || entry.light === 'rojo') {
        openModal(html`<h3 class="bad">Atención</h3>${entry.reasons.map((r) => html`<p>${r}</p>`)}${entry.actions.map((a) => html`<p><b>${a}</b></p>`)}<a class="btn" href="#/back">Ir a salud lumbar</a>`);
        go('#/back');
        return;
      }
      toast('¡Listo! Tu ciclo está creado.');
      go('#/home');
    },
  },
};
