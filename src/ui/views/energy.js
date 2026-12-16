import { html, ymd, addDays, fmtDate, round, mean, weekStart } from '../../util.js';
import { S, saveCheckin, saveProfile } from '../../store.js';
import { dayEnergy, bmr, NEAT_LEVELS, adaptiveMaintenance } from '../../engine/energy.js';
import { activityInfo } from '../../data/activities.js';
import { confBadge, srcBadge } from '../components.js';
import { barChart, lineChart } from '../charts.js';
import { rerender, toast } from '../../app.js';

let day = null;

function dataFor(d) {
  const ci = S.checkins.find((c) => c.date === d);
  return { profile: S.profile, activities: S.activities, workouts: S.workouts, steps: ci?.steps ?? S.deviceDaily[d]?.steps ?? null, deviceDaily: S.deviceDaily[d]?.activeKcal != null ? S.deviceDaily[d] : null };
}
function full(d) { return dayEnergy(d, new Date(d + 'T23:59:59'), dataFor(d)); }

export default {
  title: 'Gasto energético',
  render() {
    const today = ymd(); const now = new Date();
    day ||= today;
    const isToday = day === today;
    const e = dayEnergy(day, isToday ? now : new Date(day + 'T23:59:59'), dataFor(day));
    const ci = S.checkins.find((c) => c.date === day);
    const hist = Array.from({ length: 30 }, (_, i) => addDays(today, -29 + i)).map((d) => ({ d, e: full(d) }));
    const weeks = Array.from({ length: 8 }, (_, i) => addDays(weekStart(today), -7 * (7 - i)));
    const wAvg = weeks.map((ws) => ({ x: ws.slice(5), y: round(mean(Array.from({ length: 7 }, (_, k) => addDays(ws, k)).filter((d) => d <= today).map((d) => full(d).projected.total)) || 0, 0) }));
    const trainDays = hist.filter((h) => h.e.breakdown.some((b) => b.kind === 'gym' && !b.planned)).map((h) => h.e.projected.total);
    const restDays = hist.filter((h) => !h.e.breakdown.some((b) => !b.planned)).map((h) => h.e.projected.total);
    const bySport = {};
    for (const h of hist) for (const b of h.e.breakdown) if (!b.planned) bySport[b.label] = (bySport[b.label] || 0) + b.kcal;
    let acc = 0;
    const cumActive = hist.map((h) => ({ x: h.d.slice(5), y: (acc += h.e.projected.active) }));
    const months = Array.from({ length: 6 }, (_, i) => { const dt = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return ymd(dt).slice(0, 7); });
    const monthAvg = months.map((m) => { const days = Array.from({ length: 31 }, (_, k) => `${m}-${String(k + 1).padStart(2, '0')}`).filter((d) => !isNaN(new Date(d)) && d.slice(0, 7) === m && d <= today && (S.workouts.length || S.activities.length)); const vals = days.filter((d) => d >= (S.profile.created || '').slice(0, 10)).map((d) => full(d).projected.total); return { x: m.slice(2), y: vals.length ? round(mean(vals), 0) : 0 }; });
    const intake = S.checkins.filter((c) => c.intakeKcal).map((c) => ({ date: c.date, kcal: c.intakeKcal }));
    const am = adaptiveMaintenance(intake, S.body.filter((b) => b.weight).map((b) => ({ date: b.date, weight: b.weight })));
    const bodyW = [...S.body].filter((b) => b.weight && b.date.slice(0, 10) >= hist[0].d).sort((a, b) => (a.date < b.date ? -1 : 1));

    return html`
    <div class="row between"><button class="btn ghost sm" data-act="day" data-v="${addDays(day, -1)}">‹</button><b>${isToday ? 'Hoy' : fmtDate(day)}</b><button class="btn ghost sm" data-act="day" data-v="${addDays(day, 1)}" ${isToday ? 'disabled' : ''}>›</button></div>
    <div class="card energy">
      <div class="tiles"><div class="tile"><span class="eyebrow">${isToday ? 'Total hasta ahora' : 'Total del día'}</span><b class="big">${e.accrued.total}</b><small>kcal</small></div>
      <div class="tile"><span class="eyebrow">Activas ${isToday ? 'hasta ahora' : ''}</span><b class="big">${e.accrued.active}</b><small>NEAT + ejercicio</small></div>
      ${isToday ? html`<div class="tile"><span class="eyebrow">Proyección fin del día</span><b class="big">${e.projected.total}</b><small>rango ${e.range[0]}-${e.range[1]}</small></div>` : ''}
      <div class="tile"><span class="eyebrow">En reposo (TMB)</span><b class="big">${e.accrued.resting}</b><small>de ${e.projected.resting}/día</small></div></div>
      ${confBadge(e.confidence)} ${e.usedDevice ? html`<span class="badge src">Datos de dispositivo importados</span>` : ''}
      ${isToday ? html`<p class="small muted">"Hasta ahora" suma lo ya transcurrido (TMB proporcional a la hora, actividad cotidiana proporcional a tus horas despierto y actividades terminadas). La proyección agrega el resto del día y lo planificado.</p>` : ''}
      <table class="tbl small"><tr><th>Componente</th><th>${isToday ? 'Hasta ahora' : 'Día'}</th>${isToday ? html`<th>Proyección</th>` : ''}</tr>
        <tr><td>Metabolismo basal (Mifflin-St Jeor)</td><td>${e.accrued.resting}</td>${isToday ? html`<td>${e.projected.resting}</td>` : ''}</tr>
        <tr><td>Actividad cotidiana (NEAT)</td><td>${e.accrued.neat}</td>${isToday ? html`<td>${e.projected.neat}</td>` : ''}</tr>
        <tr><td>Ejercicio y deportes (EAT, netas)</td><td>${e.accrued.eat}</td>${isToday ? html`<td>${e.projected.eat}</td>` : ''}</tr>
        <tr><td>Efecto térmico de alimentos (TEF ≈10 %)</td><td>${e.accrued.tef}</td>${isToday ? html`<td>${e.projected.tef}</td>` : ''}</tr>
        <tr><th>Total (TDEE)</th><th>${e.accrued.total}</th>${isToday ? html`<th>${e.projected.total}</th>` : ''}</tr></table>
      <h4>Desglose por actividad</h4>
      ${e.breakdown.length ? e.breakdown.map((b) => html`<div class="row between small"><span>${b.label}${b.planned ? ' (planificado)' : ''}</span><span>${b.kcal} kcal ${srcBadge(b.source)} ${confBadge(b.confidence)}</span></div><div class="small muted">${b.basis}</div>`) : html`<p class="small muted">Sin actividades registradas este día.</p>`}
      ${e.duplicates.length ? html`<div class="callout small">${e.duplicates.length} registro(s) superpuesto(s) excluido(s) para no duplicar calorías: ${e.duplicates.map((x) => x.kind === 'gym' ? 'Gimnasio' : activityInfo(x.type).name).join(', ')}.</div>` : ''}
      <p class="small">Actividad cotidiana: ${e.neatInfo.basis} ${confBadge(e.neatInfo.confidence)}</p>
    </div>
    <form class="card form" data-submit="neat"><h3>Mejorar la estimación</h3>
      <div class="grid2"><label>Pasos de ${isToday ? 'hoy' : 'ese día'}<input name="steps" type="number" inputmode="numeric" value="${ci?.steps ?? ''}" placeholder="No sé"></label>
      <label>Actividad cotidiana habitual<select name="neat">${Object.entries(NEAT_LEVELS).map(([k, v]) => html`<option value="${k}" ${S.profile.neatLevel === k ? 'selected' : ''}>${v.label}</option>`)}</select></label></div>
      <button class="btn ghost" type="submit">Actualizar</button></form>

    <div class="card"><h3>Gasto diario (30 días)</h3>${barChart(hist.map((h) => ({ x: h.d.slice(8), y: h.e.projected.total, stack: [{ y: h.e.projected.resting, color: 'var(--c3)', name: 'Reposo' }, { y: h.e.projected.neat, color: 'var(--c2)', name: 'NEAT' }, { y: h.e.projected.eat, color: 'var(--accent)', name: 'Ejercicio' }, { y: h.e.projected.tef, color: 'var(--c4)', name: 'TEF' }] })), { unit: ' kcal' })}
      <div class="legend small"><span><i style="background:var(--c3)"></i>Reposo</span><span><i style="background:var(--c2)"></i>NEAT</span><span><i style="background:var(--accent)"></i>Ejercicio</span><span><i style="background:var(--c4)"></i>TEF</span></div></div>
    <div class="card"><h3>Promedio semanal</h3>${barChart(wAvg, { unit: ' kcal/día' })}</div>
    <div class="card"><h3>Promedio mensual</h3>${barChart(monthAvg, { unit: ' kcal/día' })}</div>
    <div class="card"><h3>Calorías activas acumuladas (30 días)</h3>${lineChart([{ name: 'Activas', color: 'var(--accent)', points: cumActive }], { unit: ' kcal' })}</div>
    <div class="card"><h3>Por deporte / entrenamiento (30 días)</h3>${barChart(Object.entries(bySport).map(([k, v]) => ({ x: k.slice(0, 8), y: v })), { unit: ' kcal' })}</div>
    <div class="card"><h3>Días de entrenamiento vs descanso</h3><p>Entrenamiento: <b>${trainDays.length ? round(mean(trainDays), 0) : '—'}</b> kcal/día (${trainDays.length} días) · Descanso: <b>${restDays.length ? round(mean(restDays), 0) : '—'}</b> kcal/día (${restDays.length} días)</p></div>
    <div class="card"><h3>Actividad y peso corporal</h3>${lineChart([{ name: 'Peso (kg)', color: 'var(--ok)', points: hist.map((h) => ({ x: h.d.slice(5), y: bodyW.find((b) => b.date.slice(0, 10) === h.d)?.weight ?? null })) }])}${barChart(hist.map((h) => ({ x: h.d.slice(8), y: h.e.projected.active })), { unit: ' kcal activas', height: 120 })}
      <p class="small muted">Los cambios de peso de un día son mayormente agua y glucógeno. No se recomienda entrenar más para "quemar" calorías: la prioridad es hipertrofia, salud lumbar y recomposición.</p></div>
    <div class="card"><h3>Mantenimiento personalizado</h3>${am.ok ? html`<p>Mantenimiento estimado con tu ingesta y peso: <b>${am.maintenance} kcal/día</b> (cambio de ${am.deltaKg} kg en ${am.days} días). ${am.note}</p>` : html`<p class="small">${am.reason} Registrá la ingesta en el check-in diario (opcional).</p>`}</div>
    <details class="card"><summary><b>Cómo se calcula</b></summary><div class="small">
      <p><b>TMB</b>: Mifflin-St Jeor (1990) con tu edad, sexo, altura y peso actualizado: ${bmr(S.profile)} kcal/día. Es la ecuación con mejor exactitud en adultos sanos según la revisión de Frankenfield (2005), con error individual de ±10 % o más.</p>
      <p><b>Ejercicio y deportes</b>: (MET − 1) × TMB/1440 × minutos. Se resta 1 MET porque el reposo ya está en la TMB (sin doble conteo), y se usa tu TMB en lugar de 3,5 ml/kg/min (corrección sugerida por Kozey 2010). MET de referencia del Compendium of Physical Activities (2024), ajustados por intensidad.</p>
      <p><b>NEAT</b>: con pasos: ~0,55 kcal/kg/km netos × largo de paso estimado (0,415 × altura). Sin pasos: % de la TMB según tu nivel de actividad cotidiana (confianza baja). Los pasos de caminatas/carreras registradas se descuentan para no contarlos dos veces.</p>
      <p><b>TEF</b>: ≈10 % del gasto total.</p>
      <p><b>Dispositivos</b>: si importás calorías de un dispositivo, se usan esas (también son estimaciones: en laboratorio los relojes de muñeca mostraron errores ≥ 20 % en gasto energético, Shcherbina 2017). Si un registro se superpone con otro de tipo compatible, se conserva uno solo.</p></div></details>`;
  },
  actions: {
    day(el) { day = el.dataset.v; rerender(); },
    async neat(form) {
      const f = new FormData(form);
      await saveCheckin(day, { steps: f.get('steps') === '' ? null : Number(f.get('steps')) });
      if (f.get('neat') !== S.profile.neatLevel) await saveProfile({ ...S.profile, neatLevel: f.get('neat') });
      toast('Estimación actualizada'); rerender();
    },
  },
};
