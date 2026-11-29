// Petits composants d'interface : construction DOM, notifications, fenêtres,
// confirmations, contrôles de saisie.
import { flushRender } from './bus.js';

export function h(tag, props, ...children) {
  const [name, ...classes] = tag.split('.');
  const n = document.createElement(name || 'div');
  if (classes.length) n.className = classes.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) {
    children.unshift(props);
    props = null;
  }
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className += (n.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') n.innerHTML = v;
    else if (k in n && typeof v !== 'string') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  append(n, children);
  return n;
}

function append(n, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    n.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(n) {
  while (n.firstChild) n.removeChild(n.firstChild);
  return n;
}

// ------------------------------------------------------------------ icônes (SVG inline)
const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  calendar: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  dumbbell: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  apple: 'M12 7c-1.5-2-5-2.2-6.5.5C4 10.3 5.2 16 8 19c1.3 1.4 2.5 1.2 4 .5 1.5.7 2.7.9 4-.5 2.8-3 4-8.7 2.5-11.5C17 4.8 13.5 5 12 7zM12 7c0-2 1-3.5 3-4',
  body: 'M12 4.5a1.8 1.8 0 1 0 0 .01M8 8h8l-1 6h-2l-.5 6h-1L11 14H9z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 3M16 6h3a3 3 0 0 1-3 3M12 13v4M8.5 20h7M10 17h4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  run: 'M13 4.5a1.5 1.5 0 1 0 0 .01M7 21l3-6 3 2v4M6 12l2-4 4 1 2 3 3 1M10 15l1.5-5',
  bike: 'M5.5 18.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM18.5 18.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5.5 15l4-7h6l3 7M9.5 8l3 7h-7M14 5.5h3l-1.5 2.5',
  swim: 'M3 17c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0M3 20.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0M16.5 7.5a1.5 1.5 0 1 0 0 .01M6 13.5l4-5 3 2.5 3 2',
  mountain: 'M3 20l6-10 4 6 2.5-3.5L21 20zM9 10l1.5 2.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  chevronL: 'M15 18l-6-6 6-6',
  chevronR: 'M9 18l6-6-6-6',
  x: 'M6 6l12 12M18 6L6 18',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  steps: 'M8 4c1.7 0 2.5 2 2.5 4.5S9.5 13 8 13s-2.5-2-2.5-4.5S6.3 4 8 4zM6 15.5h4v2a2 2 0 0 1-4 0zM16 7c1.7 0 2.5 2 2.5 4.5S17.5 16 16 16s-2.5-2-2.5-4.5S14.3 7 16 7zM14 18.5h4v.5a2 2 0 0 1-4 0z',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  flame: 'M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-1.5.5-2.5 1.5-3.5 0 1.5 1 2.5 2 2.5 0-3-1.5-5 .5-8z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  camera: 'M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  note: 'M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5',
  timer: 'M12 8v5l3 2M9 2h6M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v6M12 7.5v.01',
  alert: 'M12 3l10 18H2zM12 10v5M12 18v.01',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  move: 'M5 12h14M15 8l4 4-4 4M9 8l-4 4 4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  barcode: 'M4 6v12M7 6v12M10 6v12M14 6v12M16 6v12M20 6v12',
  sync: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5',
  wifiOff: 'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M12 20h.01M2 8.8a15 15 0 0 1 4.2-2.6M14.5 6.2A15 15 0 0 1 22 8.8',
};
export function icon(name, size = 20, cls = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon ' + cls);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONS[name] || ICONS.info);
  svg.appendChild(p);
  return svg;
}

// ------------------------------------------------------------------ notifications
let toastBox;
export function toast(msg, tone = 'ok', ms = 2600) {
  if (!toastBox) {
    toastBox = h('div.toasts', { role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(toastBox);
  }
  const t = h('div.toast.' + tone, msg);
  toastBox.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, ms);
}

// ------------------------------------------------------------------ fenêtre modale / feuille
export function modal({ title, body, actions = [], onClose, wide = false }) {
  const prevFocus = document.activeElement;
  const close = () => {
    overlay.classList.remove('open');
    setTimeout(() => { overlay.remove(); flushRender(); }, 200);
    document.removeEventListener('keydown', onKey);
    onClose?.();
    prevFocus?.focus?.();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const footer = actions.length
    ? h('div.modal-actions', actions.map((a) => h('button.btn' + (a.primary ? '.primary' : '') + (a.danger ? '.danger' : ''), {
      type: 'button',
      onclick: async () => {
        const r = await a.onClick?.(close);
        if (r !== false && !a.keepOpen) close();
      },
    }, a.label)))
    : null;
  const box = h('div.modal' + (wide ? '.wide' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div.modal-head', h('h3', title), h('button.icon-btn', { type: 'button', 'aria-label': 'Fermer', onclick: close }, icon('x'))),
    h('div.modal-body', body),
    footer,
  );
  const overlay = h('div.overlay', { onclick: (e) => { if (e.target === overlay) close(); } }, box);
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => {
    overlay.classList.add('open');
    const f = box.querySelector('input,select,textarea');
    if (f && window.matchMedia('(pointer:fine)').matches) f.focus();
  });
  return { close, box };
}

export function confirmDialog({ title, text, confirmLabel = 'Confirmer', danger = false, requireText }) {
  return new Promise((resolve) => {
    let input;
    const body = h('div',
      h('p', text),
      requireText ? h('label.field', h('span', `Tape « ${requireText} » pour confirmer`), input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters' })) : null,
    );
    let decided = false;
    modal({
      title, body,
      onClose: () => { if (!decided) resolve(false); },
      actions: [
        { label: 'Annuler', onClick: () => { decided = true; resolve(false); } },
        {
          label: confirmLabel, primary: !danger, danger,
          onClick: () => {
            if (requireText && input.value.trim().toUpperCase() !== requireText) {
              input.classList.add('invalid');
              input.focus();
              return false;
            }
            decided = true;
            resolve(true);
          },
        },
      ],
    });
  });
}

// ------------------------------------------------------------------ champs
export function field(label, input, hint) {
  return h('label.field', h('span.field-label', label), input, hint ? h('span.field-hint', hint) : null);
}

export function numberInput({ value, step = 'any', min, max, placeholder, onChange, unit, inputmode = 'decimal', id, className = '' }) {
  const inp = h('input', { type: 'text', inputmode, value: value ?? '', placeholder: placeholder ?? '', id, autocomplete: 'off', class: className });
  inp.dataset.step = step;
  const commit = () => {
    const raw = inp.value.trim().replace(',', '.').replace(/\s/g, '');
    if (raw === '') { onChange?.(null, inp); return; }
    let v = parseFloat(raw);
    if (!Number.isFinite(v)) { inp.classList.add('invalid'); return; }
    if (min !== undefined && v < min) v = min;
    if (max !== undefined && v > max) v = max;
    inp.classList.remove('invalid');
    inp.value = String(v).replace('.', ',');
    onChange?.(v, inp);
  };
  inp.addEventListener('change', commit);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { inp.blur(); } });
  if (value !== null && value !== undefined && value !== '') inp.value = String(value).replace('.', ',');
  if (!unit) return inp;
  return h('div.input-unit', inp, h('span.unit', unit));
}

export function textInput({ value, placeholder, onChange, multiline = false, rows = 3 }) {
  const inp = multiline
    ? h('textarea', { rows, placeholder: placeholder || '' })
    : h('input', { type: 'text', placeholder: placeholder || '', autocomplete: 'off' });
  inp.value = value || '';
  inp.addEventListener('change', () => onChange?.(inp.value.trim()));
  return inp;
}

// Échelle 1-5 (sommeil, fatigue, motivation...)
export function scale({ value, onChange, labels = [], min = 1, max = 5, ariaLabel }) {
  const wrap = h('div.scale', { role: 'radiogroup', 'aria-label': ariaLabel || '' });
  for (let i = min; i <= max; i++) {
    const b = h('button.scale-btn' + (value === i ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': value === i ? 'true' : 'false', title: labels[i - min] || String(i) }, String(i));
    b.addEventListener('click', () => {
      const nv = value === i ? null : i;
      value = nv;
      wrap.querySelectorAll('.scale-btn').forEach((x, k) => { x.classList.toggle('on', k + min === nv); x.setAttribute('aria-checked', k + min === nv ? 'true' : 'false'); });
      onChange?.(nv);
    });
    wrap.appendChild(b);
  }
  return wrap;
}

export function segmented(options, value, onChange) {
  const wrap = h('div.segmented', { role: 'tablist' });
  for (const o of options) {
    const b = h('button' + (o.value === value ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': o.value === value ? 'true' : 'false' }, o.label);
    b.addEventListener('click', () => {
      wrap.querySelectorAll('button').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-selected', 'false'); });
      b.classList.add('on');
      b.setAttribute('aria-selected', 'true');
      onChange(o.value);
    });
    wrap.appendChild(b);
  }
  return wrap;
}

export function progressBar(pct, { color, label, small = false } = {}) {
  const p = Math.max(0, Math.min(100, pct || 0));
  const bar = h('div.pbar' + (small ? '.small' : ''), { role: 'progressbar', 'aria-valuenow': Math.round(p), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': label || '' },
    h('div.pbar-fill', { style: { width: p + '%', background: color || '' } }));
  return bar;
}

export function statusPill(status, label) {
  return h('span.pill.st-' + status, label);
}

export function card(title, ...children) {
  return h('section.card', title ? h('div.card-head', typeof title === 'string' ? h('h3', title) : title) : null, ...children);
}

export function emptyState(text, action) {
  return h('div.empty', h('p', text), action || null);
}

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

// Redimensionne une photo côté navigateur (max 1600 px, JPEG) avant envoi.
export async function resizeImage(file, max = 1600, quality = 0.86) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Image illisible'));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale), hgt = Math.round(img.naturalHeight * scale);
    const c = document.createElement('canvas');
    c.width = w; c.height = hgt;
    c.getContext('2d').drawImage(img, 0, 0, w, hgt);
    return { dataUrl: c.toDataURL('image/jpeg', quality), w, h: hgt };
  } finally {
    URL.revokeObjectURL(url);
  }
}
