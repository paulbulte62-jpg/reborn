// Lecture de code-barres EAN-13 / EAN-8 / UPC-A à partir d'une photo.
// Utilise le détecteur natif du navigateur quand il existe (Chrome Android),
// sinon un décodeur intégré (Safari iPhone n'a pas de détecteur natif).

// Largeurs (en modules) des 4 barres/espaces de chaque chiffre.
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map((s) => [...s].map(Number));
const G = L.map((p) => [...p].reverse());
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

function matchDigit(runs, tables) {
  const total = runs[0] + runs[1] + runs[2] + runs[3];
  const norm = runs.map((r) => (r * 7) / total);
  let best = null;
  for (const [kind, table] of tables) {
    for (let d = 0; d < 10; d++) {
      const p = table[d];
      const err = Math.abs(norm[0] - p[0]) + Math.abs(norm[1] - p[1]) + Math.abs(norm[2] - p[2]) + Math.abs(norm[3] - p[3]);
      if (!best || err < best.err) best = { d, kind, err };
    }
  }
  return best && best.err < 2.8 ? best : null;
}

function checksumOk(digits) {
  const n = digits.length;
  let sum = 0;
  for (let i = 0; i < n - 1; i++) {
    const fromRight = n - 1 - i; // poids 3 pour les positions impaires en partant du chiffre de contrôle
    sum += digits[i] * (fromRight % 2 === 1 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10 === digits[n - 1];
}

function guardOk(runs, i, count, unit) {
  for (let k = 0; k < count; k++) {
    const r = runs[i + k] / unit;
    if (r < 0.35 || r > 2.2) return false;
  }
  return true;
}

// runs : largeurs alternées, runs[0] = première barre (sombre).
function decodeRuns(runs) {
  const results = [];
  for (let s = 0; s + 43 <= runs.length; s += 2) { // une barre commence toujours à un indice pair
    // EAN-13 : 59 runs
    for (const total of [59, 43]) {
      if (s + total > runs.length) continue;
      const seg = runs.slice(s, s + total);
      const width = seg.reduce((a, b) => a + b, 0);
      const unit = width / (total === 59 ? 95 : 67);
      if (!guardOk(seg, 0, 3, unit) || !guardOk(seg, total - 3, 3, unit)) continue;
      const half = total === 59 ? 6 : 4;
      const midStart = 3 + half * 4;
      if (!guardOk(seg, midStart, 5, unit)) continue;
      // zone blanche avant le code (espace d'au moins ~3 modules)
      if (s > 0 && runs[s - 1] < unit * 3) continue;
      const left = [], parity = [];
      let ok = true;
      for (let k = 0; k < half && ok; k++) {
        const m = matchDigit(seg.slice(3 + k * 4, 7 + k * 4), total === 59 ? [['L', L], ['G', G]] : [['L', L]]);
        if (!m) ok = false; else { left.push(m.d); parity.push(m.kind); }
      }
      const right = [];
      for (let k = 0; k < half && ok; k++) {
        const m = matchDigit(seg.slice(midStart + 5 + k * 4, midStart + 9 + k * 4), [['R', L]]);
        if (!m) ok = false; else right.push(m.d);
      }
      if (!ok) continue;
      let digits;
      if (total === 59) {
        const first = PARITY.indexOf(parity.join(''));
        if (first < 0) continue;
        digits = [first, ...left, ...right];
      } else {
        digits = [...left, ...right];
      }
      if (checksumOk(digits)) results.push(digits.join(''));
    }
  }
  return results;
}

// mode : 0 = seuil mixte, 1 = moyenne locale, 2 = seuil global
function lineToRuns(values, mode = 0) {
  const n = values.length;
  const win = Math.max(15, Math.round(n / 24));
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + values[i];
  let min = 255, max = 0;
  for (const v of values) { if (v < min) min = v; if (v > max) max = v; }
  if (max - min < 30) return null; // pas assez de contraste
  const globalT = (min + max) / 2;
  const dark = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - win), b = Math.min(n, i + win);
    const localMean = (prefix[b] - prefix[a]) / (b - a);
    const t = mode === 1 ? localMean : mode === 2 ? globalT : (localMean * 2 + globalT) / 3;
    dark[i] = values[i] < t ? 1 : 0;
  }
  const runs = [];
  let i = 0;
  while (i < n && !dark[i]) i++;
  const lead = i;
  let cur = 1, len = 0;
  for (; i < n; i++) {
    if (dark[i] === cur) len++;
    else { runs.push(len); cur = dark[i]; len = 1; }
  }
  runs.push(len);
  return { runs, lead };
}

function scanLines(gray, w, h, vertical) {
  const found = new Map();
  const lines = 36;
  const len = vertical ? h : w;
  const across = vertical ? w : h;
  const band = Math.max(1, Math.round(across / 150)); // moyenne de quelques lignes voisines (réduit le bruit)
  // ligne suréchantillonnée x2 (interpolation) pour mieux séparer les barres fines
  const up = len < 1600 ? 2 : 1;
  const raw = new Float64Array(len);
  const values = new Float64Array(len * up);
  for (let k = 1; k < lines; k++) {
    const pos = Math.round((across * k) / lines);
    const a = Math.max(0, pos - band), b = Math.min(across - 1, pos + band);
    for (let i = 0; i < len; i++) {
      let s = 0;
      for (let p = a; p <= b; p++) s += vertical ? gray[i * w + p] : gray[p * w + i];
      raw[i] = s / (b - a + 1);
    }
    for (let i = 0; i < len * up; i++) {
      const x = i / up, x0 = Math.floor(x), x1 = Math.min(len - 1, x0 + 1), f = x - x0;
      values[i] = raw[x0] * (1 - f) + raw[x1] * f;
    }
    for (const dir of [1, -1]) {
      const arr = dir === 1 ? values : Float64Array.from(values).reverse();
      for (const mode of [0, 1, 2]) {
        const r = lineToRuns(arr, mode);
        if (!r) continue;
        for (const code of decodeRuns(r.runs)) found.set(code, (found.get(code) || 0) + 1);
      }
    }
  }
  return found;
}

function imageToGray(img, maxW = 1400) {
  const scale = Math.min(1, maxW / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.round((img.naturalWidth || img.width) * scale);
  const h = Math.round((img.naturalHeight || img.height) * scale);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) gray[j] = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
  return { gray, w, h };
}

export function decodeFromImageElement(img) {
  const { gray, w, h } = imageToGray(img);
  const votes = scanLines(gray, w, h, false);
  if (!votes.size) for (const [k, v] of scanLines(gray, w, h, true)) votes.set(k, v);
  if (!votes.size) return null;
  return [...votes.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible')); };
    img.src = url;
  });
}

// Point d'entrée : un fichier photo -> code-barres (texte) ou null.
export async function decodeBarcodeFile(file) {
  const img = await loadImage(file);
  if ('BarcodeDetector' in window) {
    try {
      const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      const codes = await det.detect(img);
      if (codes.length) return codes[0].rawValue;
    } catch { /* détecteur indisponible : décodeur intégré */ }
  }
  return decodeFromImageElement(img);
}

// Pour les tests : dessine un EAN-13 sur un canvas.
export function drawEan13(code, { module = 3, height = 120, quiet = 12 } = {}) {
  const d = [...String(code)].map(Number);
  const bits = ['101'];
  const par = PARITY[d[0]];
  const toBits = (pattern, startDark) => pattern.map((w, i) => ((i % 2 === 0) === startDark ? '1' : '0').repeat(w)).join('');
  for (let i = 1; i <= 6; i++) bits.push(toBits(par[i - 1] === 'L' ? L[d[i]] : G[d[i]], false));
  bits.push('01010');
  for (let i = 7; i <= 12; i++) bits.push(toBits(L[d[i]], true));
  bits.push('101');
  const s = bits.join('');
  const c = document.createElement('canvas');
  c.width = (s.length + quiet * 2) * module;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#000';
  [...s].forEach((b, i) => { if (b === '1') ctx.fillRect((quiet + i) * module, 0, module, height); });
  return c;
}
