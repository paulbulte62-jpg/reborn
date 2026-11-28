// Graphiques SVG interactifs, sans dépendance : courbes (dates en abscisse),
// barres groupées, sparklines. Survol = réticule + infobulle ; chaque graphique
// a une vue « tableau » pour lire toutes les valeurs.

import { parseISO, diffDays, addDays, fmtDate, fmtNum } from './util.js';

const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const norm = step0 / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v / step) * step);
  return { ticks, min: start, max: end, step };
}

function frame(container, opts) {
  container.innerHTML = '';
  container.classList.add('chart');
  const wrap = el('div', 'chart-wrap');
  container.appendChild(wrap);
  const tip = el('div', 'chart-tip');
  tip.setAttribute('role', 'status');
  wrap.appendChild(tip);
  if (opts.legend !== false && opts.series.filter((x) => !x.hideLegend).length >= 2) {
    const lg = el('div', 'chart-legend');
    for (const se of opts.series) {
      if (se.hideLegend) continue;
      const it = el('span', 'lg-item');
      const sw = el('span', 'lg-swatch' + (se.dash ? ' dash' : se.style === 'dots' ? ' dot' : ''));
      sw.style.setProperty('--c', se.color);
      it.append(sw, document.createTextNode(se.name));
      lg.appendChild(it);
    }
    container.insertBefore(lg, wrap);
  }
  return { wrap, tip };
}

function tableToggle(container, headers, rows) {
  const btn = el('button', 'chart-table-btn', 'Voir les données');
  btn.type = 'button';
  const box = el('div', 'chart-table hidden');
  btn.addEventListener('click', () => {
    if (box.classList.toggle('hidden')) { btn.textContent = 'Voir les données'; return; }
    btn.textContent = 'Masquer les données';
    box.innerHTML = '';
    const t = el('table', 'table compact');
    const thead = el('thead');
    const tr = el('tr');
    for (const h of headers) tr.appendChild(el('th', '', h));
    thead.appendChild(tr);
    t.appendChild(thead);
    const tb = el('tbody');
    for (const r of rows) {
      const row = el('tr');
      for (const c of r) row.appendChild(el('td', '', c));
      tb.appendChild(row);
    }
    t.appendChild(tb);
    box.appendChild(t);
  });
  container.append(btn, box);
}

function observe(container, render) {
  let lastW = 0;
  const ro = new ResizeObserver(() => {
    const w = container.clientWidth;
    if (Math.abs(w - lastW) > 4) { lastW = w; render(); }
  });
  ro.observe(container);
  container._ro?.disconnect?.();
  container._ro = ro;
}

// ------------------------------------------------------------------ courbes
export function lineChart(container, opts) {
  const series = opts.series.filter((se) => se.points && se.points.length);
  if (!series.length) {
    container.innerHTML = '';
    container.appendChild(el('div', 'chart-empty', opts.empty || 'Pas encore de données.'));
    return;
  }
  const height = opts.height || 220;
  const fmtY = opts.yFormat || ((v) => fmtNum(v, 1));
  const host = el('div', 'chart-host');
  container.innerHTML = '';
  container.appendChild(host);
  const all = series.flatMap((se) => se.points);
  let xs = opts.xDomain ? [...opts.xDomain] : [all.reduce((a, p) => (p.x < a ? p.x : a), all[0].x), all.reduce((a, p) => (p.x > a ? p.x : a), all[0].x)];
  if (xs[0] === xs[1]) xs = [addDays(xs[0], -3), addDays(xs[1], 3)];
  const ysAll = all.map((p) => p.y).concat((opts.refLines || []).map((r) => r.y)).filter(Number.isFinite);
  let ymin = opts.yMin ?? Math.min(...ysAll);
  let ymax = opts.yMax ?? Math.max(...ysAll);
  const pad = (ymax - ymin) * 0.12 || Math.abs(ymax) * 0.02 || 1;
  if (opts.yMin === undefined) ymin -= pad;
  if (opts.yMax === undefined) ymax += pad;
  const nt = niceTicks(ymin, ymax, opts.ticks || 4);

  const render = () => {
    const { wrap, tip } = frame(host, { series });
    const W = Math.max(260, host.clientWidth || 600);
    const m = { l: opts.marginLeft || 44, r: 14, t: 10, b: 26 };
    const iw = W - m.l - m.r, ih = height - m.t - m.b;
    const span = Math.max(1, diffDays(xs[0], xs[1]));
    const X = (iso) => m.l + (diffDays(xs[0], iso) / span) * iw;
    const Y = (v) => m.t + ih - ((v - nt.min) / (nt.max - nt.min)) * ih;
    const svg = s('svg', { viewBox: `0 0 ${W} ${height}`, width: '100%', height, role: 'img', 'aria-label': opts.ariaLabel || 'Graphique' }, wrap);
    // grille
    for (const t of nt.ticks) {
      s('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: 'grid' }, svg);
      const tx = s('text', { x: m.l - 8, y: Y(t) + 4, class: 'axis-label', 'text-anchor': 'end' }, svg);
      tx.textContent = fmtY(t);
    }
    // ticks x
    const nX = Math.max(2, Math.min(6, Math.floor(iw / 90)));
    for (let i = 0; i <= nX; i++) {
      const iso = addDays(xs[0], Math.round((span * i) / nX));
      const tx = s('text', { x: X(iso), y: height - 6, class: 'axis-label', 'text-anchor': i === 0 ? 'start' : i === nX ? 'end' : 'middle' }, svg);
      tx.textContent = fmtDate.short(iso);
    }
    s('line', { x1: m.l, x2: W - m.r, y1: m.t + ih, y2: m.t + ih, class: 'baseline' }, svg);
    // lignes de référence
    for (const r of opts.refLines || []) {
      s('line', { x1: m.l, x2: W - m.r, y1: Y(r.y), y2: Y(r.y), class: 'refline' }, svg);
      if (r.label) {
        const t = s('text', { x: W - m.r, y: Y(r.y) - 5, class: 'ref-label', 'text-anchor': 'end' }, svg);
        t.textContent = r.label;
      }
    }
    // séries
    for (const se of series) {
      const pts = [...se.points].sort((a, b) => (a.x < b.x ? -1 : 1));
      const style = se.style || 'line';
      if (style !== 'dots' && pts.length > 1) {
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
        if (se.area) {
          s('path', { d: `${d}L${X(pts[pts.length - 1].x).toFixed(1)},${m.t + ih}L${X(pts[0].x).toFixed(1)},${m.t + ih}Z`, fill: se.color, 'fill-opacity': 0.1, stroke: 'none' }, svg);
        }
        s('path', { d, fill: 'none', stroke: se.color, 'stroke-width': se.width || 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': se.dash ? '5 5' : null, opacity: se.opacity ?? 1 }, svg);
      }
      if (style === 'dots' || style === 'linedots' || pts.length === 1) {
        for (const p of pts) s('circle', { cx: X(p.x), cy: Y(p.y), r: se.r || 4, fill: se.color, class: 'dot', opacity: se.opacity ?? 1 }, svg);
      }
      if (se.endLabel && pts.length) {
        const p = pts[pts.length - 1];
        s('circle', { cx: X(p.x), cy: Y(p.y), r: 4.5, fill: se.color, class: 'dot' }, svg);
      }
    }
    // survol
    const cross = s('line', { y1: m.t, y2: m.t + ih, class: 'crosshair', visibility: 'hidden' }, svg);
    const hl = s('g', {}, svg);
    const overlay = s('rect', { x: m.l, y: m.t, width: iw, height: ih, fill: 'transparent', tabindex: 0 }, svg);
    const dates = [...new Set(all.map((p) => p.x))].sort();
    let idx = dates.length - 1;
    const show = (iso) => {
      cross.setAttribute('x1', X(iso)); cross.setAttribute('x2', X(iso));
      cross.setAttribute('visibility', 'visible');
      hl.innerHTML = '';
      const rows = [];
      for (const se of series) {
        let best = null;
        for (const p of se.points) {
          const dd = Math.abs(diffDays(p.x, iso));
          if (dd <= (se.snap ?? 0) && (!best || dd < best.dd)) best = { p, dd };
        }
        if (best) {
          s('circle', { cx: X(best.p.x), cy: Y(best.p.y), r: 5, fill: se.color, class: 'dot hl' }, hl);
          if (!se.noTip) rows.push({ name: se.name, color: se.color, v: (se.format || fmtY)(best.p.y, best.p), note: best.p.note });
        }
      }
      if (!rows.length) { tip.classList.remove('show'); return; }
      tip.innerHTML = '';
      tip.appendChild(el('div', 'tip-title', fmtDate.shortW(iso)));
      for (const r of rows) {
        const row = el('div', 'tip-row');
        const sw = el('span', 'lg-swatch');
        sw.style.setProperty('--c', r.color);
        row.append(sw, el('span', 'tip-name', r.name), el('span', 'tip-val', r.v));
        tip.appendChild(row);
        if (r.note) tip.appendChild(el('div', 'tip-note', r.note));
      }
      tip.classList.add('show');
      const px = (X(iso) / W) * wrap.clientWidth;
      const tw = tip.offsetWidth;
      let left = px + 12;
      if (left + tw > wrap.clientWidth) left = px - tw - 12;
      tip.style.left = Math.max(0, left) + 'px';
      tip.style.top = '4px';
    };
    const hide = () => { cross.setAttribute('visibility', 'hidden'); hl.innerHTML = ''; tip.classList.remove('show'); };
    const onMove = (ev) => {
      const r = svg.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width) * W;
      const day = Math.round(((x - m.l) / iw) * span);
      const iso = addDays(xs[0], Math.max(0, Math.min(span, day)));
      // on accroche la date de mesure la plus proche
      let best = dates[0], bd = Infinity;
      dates.forEach((d, i) => { const dd = Math.abs(diffDays(d, iso)); if (dd < bd) { bd = dd; best = d; idx = i; } });
      show(best);
    };
    overlay.addEventListener('pointermove', onMove);
    overlay.addEventListener('pointerdown', onMove);
    overlay.addEventListener('pointerleave', hide);
    overlay.addEventListener('blur', hide);
    overlay.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') idx = Math.max(0, idx - 1);
      else if (e.key === 'ArrowRight') idx = Math.min(dates.length - 1, idx + 1);
      else return;
      e.preventDefault();
      show(dates[idx]);
    });
    overlay.addEventListener('focus', () => show(dates[idx]));
  };
  render();
  observe(host, render);
  if (opts.table !== false) {
    const dates = [...new Set(all.map((p) => p.x))].sort().reverse();
    const visible = series.filter((se) => !se.noTable);
    const rows = dates.map((d) => [fmtDate.numeric(d), ...visible.map((se) => { const p = se.points.find((q) => q.x === d); return p ? (se.format || fmtY)(p.y, p) : ''; })]);
    tableToggle(container, ['Date', ...visible.map((se) => se.name)], rows);
  }
}

// ------------------------------------------------------------------ barres
export function barChart(container, opts) {
  const cats = opts.categories || [];
  const series = opts.series || [];
  if (!cats.length || !series.some((se) => se.values.some((v) => Number.isFinite(v) && v !== 0))) {
    container.innerHTML = '';
    container.appendChild(el('div', 'chart-empty', opts.empty || 'Pas encore de données.'));
    return;
  }
  const height = opts.height || 200;
  const fmtY = opts.yFormat || ((v) => fmtNum(v, 0));
  const host = el('div', 'chart-host');
  container.innerHTML = '';
  container.appendChild(host);
  const vals = series.flatMap((se) => se.values).filter(Number.isFinite).concat((opts.refLines || []).map((r) => r.y));
  const nt = niceTicks(Math.min(0, ...vals), Math.max(...vals, 0) * 1.08 || 1, 4);
  const render = () => {
    const { wrap, tip } = frame(host, { series, legend: opts.legend });
    const W = Math.max(260, host.clientWidth || 600);
    const m = { l: opts.marginLeft || 44, r: 10, t: 10, b: 28 };
    const iw = W - m.l - m.r, ih = height - m.t - m.b;
    const Y = (v) => m.t + ih - ((v - nt.min) / (nt.max - nt.min)) * ih;
    const svg = s('svg', { viewBox: `0 0 ${W} ${height}`, width: '100%', height, role: 'img', 'aria-label': opts.ariaLabel || 'Graphique en barres' }, wrap);
    for (const t of nt.ticks) {
      s('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: 'grid' }, svg);
      const tx = s('text', { x: m.l - 8, y: Y(t) + 4, class: 'axis-label', 'text-anchor': 'end' }, svg);
      tx.textContent = fmtY(t);
    }
    const band = iw / cats.length;
    const nS = series.length;
    const gap = 2;
    const bw = Math.min(24, Math.max(3, (band * 0.7 - gap * (nS - 1)) / nS));
    const labelEvery = Math.ceil(cats.length / Math.max(1, Math.floor(iw / 44)));
    cats.forEach((c, i) => {
      const cx = m.l + band * i + band / 2;
      if (i % labelEvery === 0) {
        const tx = s('text', { x: cx, y: height - 8, class: 'axis-label', 'text-anchor': 'middle' }, svg);
        tx.textContent = c;
      }
      const groupW = nS * bw + (nS - 1) * gap;
      series.forEach((se, k) => {
        const v = se.values[i];
        if (!Number.isFinite(v) || v === 0) return;
        const x = cx - groupW / 2 + k * (bw + gap);
        const y0 = Y(0), y1 = Y(v);
        const h = Math.abs(y0 - y1);
        const r = Math.min(4, bw / 2, h);
        const top = Math.min(y0, y1);
        const d = v >= 0
          ? `M${x},${y0}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${y0}Z`
          : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + bw - r}Q${x + bw},${y1} ${x + bw},${y1 - r}V${y0}Z`;
        s('path', { d, fill: se.colors?.[i] || se.color, opacity: se.opacity ?? 1 }, svg);
      });
    });
    s('line', { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), class: 'baseline' }, svg);
    for (const rl of opts.refLines || []) {
      s('line', { x1: m.l, x2: W - m.r, y1: Y(rl.y), y2: Y(rl.y), class: 'refline' }, svg);
      if (rl.label) { const t = s('text', { x: W - m.r, y: Y(rl.y) - 5, class: 'ref-label', 'text-anchor': 'end' }, svg); t.textContent = rl.label; }
    }
    const hlRect = s('rect', { y: m.t, height: ih, class: 'band-hl', visibility: 'hidden' }, svg);
    cats.forEach((c, i) => {
      const hit = s('rect', { x: m.l + band * i, y: m.t, width: band, height: ih, fill: 'transparent', tabindex: 0 }, svg);
      const show = () => {
        hlRect.setAttribute('x', m.l + band * i); hlRect.setAttribute('width', band); hlRect.setAttribute('visibility', 'visible');
        tip.innerHTML = '';
        tip.appendChild(el('div', 'tip-title', opts.tipTitle ? opts.tipTitle(i) : c));
        for (const se of series) {
          const row = el('div', 'tip-row');
          const sw = el('span', 'lg-swatch');
          sw.style.setProperty('--c', se.colors?.[i] || se.color);
          const v = se.values[i];
          row.append(sw, el('span', 'tip-name', se.name), el('span', 'tip-val', Number.isFinite(v) ? (se.format || fmtY)(v) : '–'));
          tip.appendChild(row);
        }
        tip.classList.add('show');
        const px = ((m.l + band * i + band / 2) / W) * wrap.clientWidth;
        const tw = tip.offsetWidth;
        let left = px + 10;
        if (left + tw > wrap.clientWidth) left = px - tw - 10;
        tip.style.left = Math.max(0, left) + 'px';
        tip.style.top = '4px';
      };
      const hide = () => { hlRect.setAttribute('visibility', 'hidden'); tip.classList.remove('show'); };
      hit.addEventListener('pointerenter', show);
      hit.addEventListener('pointerdown', show);
      hit.addEventListener('focus', show);
      hit.addEventListener('pointerleave', hide);
      hit.addEventListener('blur', hide);
      if (opts.onClick) { hit.style.cursor = 'pointer'; hit.addEventListener('click', () => opts.onClick(i)); }
    });
  };
  render();
  observe(host, render);
  if (opts.table !== false) {
    const rows = cats.map((c, i) => [opts.tipTitle ? opts.tipTitle(i) : c, ...series.map((se) => (Number.isFinite(se.values[i]) ? (se.format || fmtY)(se.values[i]) : '–'))]);
    tableToggle(container, [opts.catLabel || '', ...series.map((se) => se.name)], rows);
  }
}

// ------------------------------------------------------------------ sparkline
export function sparkline(values, { width = 120, height = 32, color = 'var(--c-blue)' } = {}) {
  const v = values.filter(Number.isFinite);
  const svg = s('svg', { viewBox: `0 0 ${width} ${height}`, width, height, class: 'spark', 'aria-hidden': 'true' });
  if (v.length < 2) return svg;
  const min = Math.min(...v), max = Math.max(...v);
  const X = (i) => 2 + (i / (v.length - 1)) * (width - 4);
  const Y = (y) => height - 3 - ((y - min) / (max - min || 1)) * (height - 6);
  s('path', { d: v.map((y, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join(''), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
  s('circle', { cx: X(v.length - 1), cy: Y(v[v.length - 1]), r: 3, fill: color }, svg);
  return svg;
}

// Anneau de progression
export function ring(pct, { size = 64, stroke = 6, color = 'var(--accent)', track = 'var(--track)' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const svg = s('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: 'ring', 'aria-hidden': 'true' });
  s('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: track, 'stroke-width': stroke }, svg);
  const p = Math.max(0, Math.min(100, pct || 0));
  if (p > 0) s('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: color, 'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-dasharray': `${(c * p) / 100} ${c}`, transform: `rotate(-90 ${size / 2} ${size / 2})`, class: 'ring-fill' }, svg);
  return svg;
}

export { parseISO };
