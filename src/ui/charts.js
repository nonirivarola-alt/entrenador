// Gráficos SVG propios (sin dependencias). Tocá un punto o barra para ver el valor (data-tip).

import { esc, round, raw } from '../util.js';

const W = 340, H = 170, P = { l: 34, r: 10, t: 12, b: 26 };

function scale(vals, pad = 0.08) {
  const v = vals.filter((x) => x != null && Number.isFinite(x));
  if (!v.length) return [0, 1];
  let lo = Math.min(...v), hi = Math.max(...v);
  if (lo === hi) { lo -= 1; hi += 1; }
  const d = (hi - lo) * pad;
  return [lo - d, hi + d];
}

/** series: [{name, color, points:[{x:label, y:number}]}] (todas con los mismos x) */
export function lineChart(series, { height = H, unit = '', zeroBased = false, refBand = null } = {}) {
  const xs = series[0]?.points.map((p) => p.x) || [];
  if (!xs.length || series.every((s) => s.points.every((p) => p.y == null))) return empty();
  let [lo, hi] = scale(series.flatMap((s) => s.points.map((p) => p.y)));
  if (zeroBased) lo = Math.min(0, lo);
  if (refBand) { lo = Math.min(lo, refBand[0]); hi = Math.max(hi, refBand[1]); }
  const iw = W - P.l - P.r, ih = height - P.t - P.b;
  const X = (i) => P.l + (xs.length === 1 ? iw / 2 : (i * iw) / (xs.length - 1));
  const Y = (v) => P.t + ih - ((v - lo) / (hi - lo)) * ih;
  let g = '';
  for (let k = 0; k <= 3; k++) {
    const v = lo + ((hi - lo) * k) / 3, y = Y(v);
    g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}" class="grid"/><text x="${P.l - 4}" y="${y + 3}" class="axis" text-anchor="end">${fmt(v)}</text>`;
  }
  if (refBand) g += `<rect x="${P.l}" width="${iw}" y="${Y(refBand[1])}" height="${Y(refBand[0]) - Y(refBand[1])}" class="band"/>`;
  const step = Math.ceil(xs.length / 6);
  xs.forEach((x, i) => { if (i % step === 0 || i === xs.length - 1) g += `<text x="${X(i)}" y="${height - 8}" class="axis" text-anchor="middle">${esc(x)}</text>`; });
  for (const s of series) {
    const pts = s.points.map((p, i) => (p.y == null ? null : [X(i), Y(p.y), p])).filter(Boolean);
    if (pts.length > 1) g += `<polyline fill="none" stroke="${s.color || 'var(--accent)'}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p) => p[0] + ',' + p[1]).join(' ')}"/>`;
    for (const [x, y, p] of pts) g += `<circle cx="${x}" cy="${y}" r="4.5" fill="${s.color || 'var(--accent)'}" data-tip="${esc(`${s.name ? s.name + ' · ' : ''}${p.x}: ${round(p.y, 1)}${unit}${p.note ? ' · ' + p.note : ''}`)}"/>`;
  }
  const legend = series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return raw(`<div class="chart"><svg viewBox="0 0 ${W} ${height}" role="img">${g}</svg>${legend}</div>`);
}

/** bars: [{x, y, color?, stack?:[{y,color,name}]}] */
export function barChart(bars, { height = H, unit = '', refBand = null } = {}) {
  if (!bars.length || bars.every((b) => !(b.y || b.stack))) return empty();
  const tot = (b) => (b.stack ? b.stack.reduce((a, s) => a + (s.y || 0), 0) : b.y || 0);
  const hi = Math.max(...bars.map(tot), refBand ? refBand[1] : 0) * 1.1 || 1;
  const iw = W - P.l - P.r, ih = height - P.t - P.b;
  const bw = Math.min(28, (iw / bars.length) * 0.7);
  const X = (i) => P.l + (i + 0.5) * (iw / bars.length);
  const Y = (v) => P.t + ih - (v / hi) * ih;
  let g = '';
  for (let k = 0; k <= 3; k++) { const v = (hi * k) / 3, y = Y(v); g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}" class="grid"/><text x="${P.l - 4}" y="${y + 3}" class="axis" text-anchor="end">${fmt(v)}</text>`; }
  if (refBand) g += `<rect x="${P.l}" width="${iw}" y="${Y(refBand[1])}" height="${Y(refBand[0]) - Y(refBand[1])}" class="band"/>`;
  const step = Math.ceil(bars.length / 8);
  bars.forEach((b, i) => {
    const x = X(i) - bw / 2;
    if (b.stack) {
      let acc = 0;
      for (const s of b.stack) { if (!s.y) continue; const y0 = Y(acc), y1 = Y(acc + s.y); g += `<rect x="${x}" y="${y1}" width="${bw}" height="${Math.max(0, y0 - y1)}" rx="3" fill="${s.color}" data-tip="${esc(`${b.x} · ${s.name}: ${round(s.y, 1)}${unit}`)}"/>`; acc += s.y; }
    } else {
      g += `<rect x="${x}" y="${Y(b.y || 0)}" width="${bw}" height="${Math.max(0, Y(0) - Y(b.y || 0))}" rx="4" fill="${b.color || 'var(--accent)'}" data-tip="${esc(`${b.x}: ${round(b.y || 0, 1)}${unit}${b.note ? ' · ' + b.note : ''}`)}"/>`;
    }
    if (i % step === 0) g += `<text x="${X(i)}" y="${height - 8}" class="axis" text-anchor="middle">${esc(b.x)}</text>`;
  });
  return raw(`<div class="chart"><svg viewBox="0 0 ${W} ${height}" role="img">${g}</svg></div>`);
}

/** Barras horizontales para series por músculo con banda objetivo. */
export function hBars(rows, { max = null } = {}) {
  const m = max || Math.max(...rows.map((r) => Math.max(r.value, r.target?.[1] || 0)), 1);
  return raw(`<div class="hbars">${rows.map((r) => {
    const w = Math.min(100, (r.value / m) * 100);
    const band = r.target ? `<span class="tband" style="left:${(r.target[0] / m) * 100}%;width:${((r.target[1] - r.target[0]) / m) * 100}%"></span>` : '';
    return `<div class="hrow" data-tip="${esc(`${r.label}: ${round(r.value, 1)}${r.target ? ` (objetivo ${r.target[0]}-${r.target[1]})` : ''}`)}"><span class="hl">${esc(r.label)}</span><span class="htrack">${band}<span class="hfill ${r.cls || ''}" style="width:${w}%"></span></span><span class="hv">${round(r.value, 1)}</span></div>`;
  }).join('')}</div>`);
}

export function ring(value, max, label, color = 'var(--accent)') {
  const r = 34, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, value / max));
  return raw(`<div class="ring"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" class="ring-bg"/><circle cx="42" cy="42" r="${r}" stroke="${color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}" class="ring-fg"/></svg><div class="ring-t"><b>${esc(String(value))}</b><small>${esc(label)}</small></div></div>`);
}

function fmt(v) { return Math.abs(v) >= 1000 ? round(v / 1000, 1) + 'k' : round(v, Math.abs(v) < 10 ? 1 : 0); }
function empty() { return raw('<div class="chart empty">Sin datos suficientes todavía.</div>'); }
