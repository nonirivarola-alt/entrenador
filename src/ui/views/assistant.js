import { html, ymd, uid, addDays, deepClone } from '../../util.js';
import { S, activeCycle, ensureWeekPlan, upsert, saveCheckin, priorities, logChange } from '../../store.js';
import { parse, respond, EXAMPLES } from '../../engine/assistant.js';
import { buildWeekPlan } from '../../engine/planner.js';
import * as db from '../../db.js';
import { rerender, go, toast } from '../../app.js';

let msgs = null;

async function ctx() {
  const today = ymd();
  const weekplan = await ensureWeekPlan(weekStartOf(today), today);
  return { now: new Date(), today, profile: S.profile, cycle: activeCycle(), workouts: S.workouts, activities: S.activities, symptoms: S.symptoms, checkins: S.checkins, weekplan, priorities: priorities() };
}
function weekStartOf(d) { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return ymd(x); }

export default {
  title: 'Asistente',
  async render() {
    msgs ||= await db.kvGet('chat', []);
    return html`
    <p class="small muted">Asistente local: interpreta tus frases con reglas y usa tus datos. Funciona sin conexión y no envía nada a internet. No hay un modelo de IA externo conectado (ver Perfil → Privacidad). Antes de cambiar algo te pide confirmación.</p>
    <div class="chat" id="chat">${msgs.slice(-40).map((m, i, arr) => html`<div class="msg ${m.role}"><div class="bubble pre">${m.text}</div>
      ${m.actions?.length && !m.done ? html`<div class="row gap wrap">${m.actions.map((a, j) => html`<button class="chip" data-act="do" data-m="${msgs.length - arr.length + i}" data-a="${j}">${a.label}</button>`)}</div>` : ''}</div>`)}
      ${!msgs.length ? html`<div class="msg bot"><div class="bubble">Hola ${S.profile.name}. Contame qué pasó o qué necesitás. Ejemplos:</div><div class="row gap wrap">${EXAMPLES.map((e) => html`<button class="chip" data-act="ex" data-t="${e}">${e}</button>`)}</div></div>` : ''}
    </div>
    <form class="chatbar" data-submit="send"><input name="t" placeholder="Escribí… (p. ej. «Ayer jugué dos horas al rugby»)" autocomplete="off" enterkeyhint="send"><button class="btn" type="submit">Enviar</button></form>
    ${msgs.length ? html`<button class="btn ghost sm" data-act="clear">Borrar conversación</button>` : ''}`;
  },
  after() { const c = document.getElementById('chat'); c?.lastElementChild?.scrollIntoView({ block: 'end' }); },
  actions: {
    ex(el) { send(el.dataset.t); },
    send(form) { const t = new FormData(form).get('t').trim(); if (t) send(t); },
    async clear() { msgs = []; await db.kvSet('chat', msgs); rerender(); },
    async do(el) {
      const m = msgs[Number(el.dataset.m)]; const a = m.actions[Number(el.dataset.a)];
      const today = ymd();
      if (a.kind === 'go') { m.done = true; await db.kvSet('chat', msgs); return go(a.payload.route); }
      if (a.kind === 'log_activity') {
        const rec = { ...a.payload, id: uid('a'), created: new Date().toISOString(), localFatigue: [], notes: 'Registrado desde el asistente' };
        await upsert('activities', rec); m.done = true; await db.kvSet('chat', msgs);
        return go('#/log/result/' + rec.id);
      }
      if (a.kind === 'checkin') { await saveCheckin(today, a.payload); m.done = true; await db.kvSet('chat', msgs); toast('Check-in actualizado'); return go('#/today'); }
      if (a.kind === 'soreness') {
        const cur = S.checkins.find((c) => c.date === today)?.soreness || {};
        for (const k of a.payload.muscles) cur[k] = true;
        await saveCheckin(today, { soreness: cur }); m.done = true; await db.kvSet('chat', msgs); return go('#/today');
      }
      if (a.kind === 'travel') {
        const c = deepClone(activeCycle());
        if (c && c.status === 'activo') { c.status = 'pausado'; c.pausedAt = a.payload.weekStart; await upsert('cycles', c); }
        for (let i = 0; i < a.payload.weeks; i++) {
          const ws = addDays(a.payload.weekStart, 7 * i);
          const p = buildWeekPlan(ws, { n: 0 }, { cycle: c, workouts: S.workouts, activities: S.activities, priorities: priorities() });
          p.accepted = new Date().toISOString(); p.travel = true;
          await upsert('weekplans', p);
        }
        await logChange(`Viaje: ${a.payload.weeks} semana(s) sin gimnasio`, 'Ciclo pausado; al volver, reanudalo en Ciclos');
        m.done = true; await db.kvSet('chat', msgs); toast('Listo. Al volver, reanudá el ciclo en Ciclos.'); return go('#/calendar?ws=' + a.payload.weekStart);
      }
    },
  },
};

async function send(text) {
  msgs.push({ role: 'user', text, at: new Date().toISOString() });
  try {
    const c = await ctx();
    const p = parse(text, c.today);
    const r = respond(p, c);
    msgs.push({ role: 'bot', text: r.reply, actions: r.actions, urgent: r.urgent, at: new Date().toISOString(), intent: p.intent });
  } catch (err) {
    console.error(err);
    msgs.push({ role: 'bot', text: 'No pude procesar eso (' + err.message + '). Probá con otra frase o usá las pantallas directamente.' });
  }
  if (msgs.length > 200) msgs = msgs.slice(-200);
  await db.kvSet('chat', msgs);
  rerender();
}
