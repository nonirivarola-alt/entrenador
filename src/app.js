// Arranque, enrutador, eventos globales, modal, avisos y temporizador de descanso.

import { S, load, activeCycle, ensureWeekPlan, upsert } from './store.js';
import * as db from './db.js';
import { ymd, addDays, weekStart, fmtSec, esc } from './util.js';
import { dailyReport, weeklyReport } from './engine/reports.js';
import { dataBundle } from './store.js';

import home from './ui/views/home.js';
import today from './ui/views/today.js';
import workout from './ui/views/workout.js';
import routine from './ui/views/routine.js';
import calendar from './ui/views/calendar.js';
import log from './ui/views/log.js';
import library from './ui/views/library.js';
import stats from './ui/views/stats.js';
import body from './ui/views/body.js';
import back from './ui/views/back.js';
import energy from './ui/views/energy.js';
import cycles from './ui/views/cycles.js';
import reports from './ui/views/reports.js';
import assistant from './ui/views/assistant.js';
import settings from './ui/views/settings.js';
import more from './ui/views/more.js';
import onboarding from './ui/views/onboarding.js';

const ROUTES = { home, today, workout, routine, calendar, log, library, stats, body, back, energy, cycles, reports, assistant, settings, more, onboarding };
const NAV = { home: 'home', routine: 'routine', workout: 'workout', today: 'workout', calendar: 'calendar' };

let current = null; let currentParams = null;
const $ = (s) => document.querySelector(s);

export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, qs] = h.split('?');
  const [name, ...args] = path.split('/');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { name: ROUTES[name] ? name : 'home', args, query };
}

export function go(hash) { if (location.hash === hash) rerender(); else location.hash = hash; }

export async function rerender(keepScroll = true) {
  const p = parseHash();
  if (!S.profile && p.name !== 'onboarding') { location.hash = '#/onboarding'; return; }
  const view = ROUTES[p.name];
  const y = window.scrollY;
  const changed = current !== view;
  current = view; currentParams = p;
  try {
    const out = await view.render(p);
    $('#view').innerHTML = String(out);
    const t = typeof view.title === 'function' ? view.title(p) : view.title;
    $('#title').textContent = t || 'Entrenador';
    document.title = (t ? t + ' · ' : '') + 'Entrenador Noni';
    $('#back').hidden = ['home', 'onboarding'].includes(p.name) || !!NAV[p.name] && p.name !== 'today';
    document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.nav === (NAV[p.name] || 'more')));
    $('#nav').hidden = p.name === 'onboarding';
    view.after?.($('#view'), p);
    if (changed || !keepScroll) window.scrollTo(0, 0); else window.scrollTo(0, y);
  } catch (err) {
    console.error(err);
    $('#view').innerHTML = `<div class="card danger"><h3>Ocurrió un error</h3><p>${esc(err.message)}</p><p class="muted">Tus datos no se perdieron. Probá volver al inicio.</p><a class="btn" href="#/home">Inicio</a></div>`;
  }
}

// ---------------- Eventos delegados ----------------
async function dispatch(kind, e) {
  const el = e.target.closest(`[data-${kind}]`);
  if (!el) return;
  const name = el.dataset[kind];
  const fn = GLOBAL[name] || current?.actions?.[name];
  if (!fn) return;
  if (kind === 'act') e.preventDefault();
  try { await fn(el, e, currentParams); } catch (err) { console.error(err); toast('Error: ' + err.message, 'danger'); }
}
document.addEventListener('click', (e) => {
  const tip = e.target.closest('[data-tip]');
  if (tip) showTip(tip.dataset.tip, e);
  dispatch('act', e);
});
document.addEventListener('change', (e) => dispatch('change', e));
document.addEventListener('input', (e) => dispatch('input', e));
document.addEventListener('submit', (e) => { e.preventDefault(); dispatch('submit', e); });
window.addEventListener('hashchange', () => { closeModal(); rerender(false); });

const GLOBAL = {
  'close-modal': () => closeModal(),
  'go-back': () => history.length > 1 ? history.back() : go('#/home'),
  'timer-add': (el) => timerAdd(Number(el.dataset.s)),
  'timer-stop': () => timerStop(),
  'range-out': (el) => { if (el.nextElementSibling) el.nextElementSibling.textContent = el.value; },
};

// ---------------- Modal / toast / tip ----------------
export function openModal(html) {
  const m = $('#modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><button class="x" data-act="close-modal" aria-label="Cerrar">✕</button>${html}</div>`;
  m.hidden = false; document.body.classList.add('noscroll');
}
export function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; document.body.classList.remove('noscroll'); }
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

export function confirmDialog(message, { ok = 'Confirmar', danger = false, cancel = 'Cancelar' } = {}) {
  return new Promise((resolve) => {
    openModal(`<p class="pre">${esc(message)}</p><div class="row gap"><button class="btn ghost" id="cd-no">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : ''}" id="cd-ok">${esc(ok)}</button></div>`);
    $('#cd-ok').onclick = () => { closeModal(); resolve(true); };
    $('#cd-no').onclick = () => { closeModal(); resolve(false); };
  });
}

let toastT;
export function toast(msg, kind = '') {
  const t = $('#toast'); t.textContent = msg; t.className = 'show ' + kind; clearTimeout(toastT);
  toastT = setTimeout(() => { t.className = ''; }, kind === 'danger' ? 6000 : 2600);
}
function showTip(text, e) {
  const t = $('#tip'); t.textContent = text; t.hidden = false;
  const x = Math.min(window.innerWidth - 220, Math.max(8, e.clientX - 100));
  t.style.left = x + 'px'; t.style.top = (e.clientY + window.scrollY - 48) + 'px';
  clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; }, 2500);
}

// ---------------- Temporizador de descanso (persistente) ----------------
let timer = null; let tickH = null; let audioCtx = null;
export async function timerStart(seconds, label = 'Descanso') {
  timer = { endAt: Date.now() + seconds * 1000, total: seconds, label, alerted: false };
  await db.kvSet('timer', timer); tick();
}
async function timerAdd(s) { if (!timer) return; timer.endAt += s * 1000; timer.total = Math.max(5, timer.total + s); await db.kvSet('timer', timer); tick(); }
export async function timerStop() { timer = null; await db.kvSet('timer', null); tick(); }
function beep() {
  try {
    if (S.settings?.restSound) {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination); o.frequency.value = 880; g.gain.value = 0.15;
      o.start(); o.stop(audioCtx.currentTime + 0.35);
    }
    if (S.settings?.restVibrate) navigator.vibrate?.([200, 100, 200]);
  } catch { /* noop */ }
}
document.addEventListener('pointerdown', () => { if (!audioCtx && S.settings?.restSound) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* noop */ } } }, { once: true });
function tick() {
  const bar = $('#restbar');
  if (!timer) { bar.hidden = true; clearInterval(tickH); tickH = null; return; }
  const left = (timer.endAt - Date.now()) / 1000;
  bar.hidden = false;
  bar.innerHTML = `<div class="rb-fill" style="width:${Math.max(0, Math.min(100, (1 - left / timer.total) * 100))}%"></div>
    <span class="rb-l">${esc(timer.label)}</span><b class="rb-t ${left <= 0 ? 'done' : ''}">${left > 0 ? fmtSec(left) : '¡Listo!'}</b>
    <button class="chip" data-act="timer-add" data-s="-15">−15</button><button class="chip" data-act="timer-add" data-s="15">+15</button><button class="chip" data-act="timer-stop">✕</button>`;
  if (left <= 0 && !timer.alerted) { timer.alerted = true; beep(); db.kvSet('timer', timer); setTimeout(() => { if (timer && timer.alerted && Date.now() - timer.endAt > 25000) timerStop(); }, 26000); }
  if (!tickH) tickH = setInterval(tick, 250);
}

// ---------------- Arranque ----------------
async function generatePendingReports() {
  const today = ymd();
  const y = addDays(today, -1);
  const data = { ...dataBundle() };
  if (!S.profile) return;
  if (!S.reports.find((r) => r.id === 'd-' + y) && (S.workouts.some((w) => ymd(new Date(w.date)) === y) || S.activities.some((a) => ymd(new Date(a.start || a.date)) === y))) {
    await upsert('reports', dailyReport(y, data));
  }
  const lastWs = addDays(weekStart(today), -7);
  if (!S.reports.find((r) => r.id === 'w-' + lastWs) && S.workouts.some((w) => ymd(new Date(w.date)) >= lastWs)) {
    const plan = S.weekplans.find((p) => p.weekStart === lastWs);
    await upsert('reports', weeklyReport(lastWs, data, plan));
  }
}

async function boot() {
  try {
    await load();
  } catch (err) {
    $('#view').innerHTML = `<div class="card danger"><h3>No se pudo abrir el almacenamiento local</h3><p>${esc(err.message)}</p><p>En Safari, la navegación privada puede bloquear IndexedDB. Abrí la app en una pestaña normal.</p></div>`;
    return;
  }
  document.documentElement.dataset.theme = S.settings.theme;
  timer = await db.kvGet('timer', null); if (timer) tick();
  if (S.profile) {
    db.requestPersistence();
    try { await ensureWeekPlan(weekStart(ymd()), ymd()); await generatePendingReports(); } catch (e) { console.warn(e); }
  }
  await rerender(false);
  $('#splash')?.remove();
  const devNoSW = location.hostname === 'localhost' && !location.search.includes('sw=1'); // en desarrollo local, sin caché salvo ?sw=1
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !devNoSW) {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('Nueva versión disponible: cerrá y abrí la app para actualizar. Tus datos se conservan.'); });
      });
    }).catch((e) => console.warn('SW', e));
  }
  window.addEventListener('online', () => document.body.classList.remove('offline'));
  window.addEventListener('offline', () => document.body.classList.add('offline'));
  if (!navigator.onLine) document.body.classList.add('offline');
}

boot();
export { S, activeCycle };
