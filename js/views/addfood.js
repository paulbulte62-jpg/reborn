// Fenêtre « Ajouter un aliment » : recherche (bibliothèque, table Ciqual,
// Open Food Facts), code-barres, saisie libre.
import { state, put } from '../store.js';
import { h, icon, toast, modal, numberInput, field, textInput, segmented } from '../ui.js';
import { MEALS, itemFromFood } from '../nutrition.js';
import { searchOff, productByBarcode, MEASURES, loadCiqual, localSearch } from '../foods.js';
import { decodeBarcodeFile } from '../barcode.js';
import { fmtNum, uid, round } from '../util.js';
import { requestRender } from '../bus.js';

let lastTab = 'search';

function recentFoods() {
  const seen = new Set();
  const out = [];
  const items = [...state.foodlog.values()].sort((a, b) => ((a.createdAt || '') < (b.createdAt || '') ? 1 : -1));
  for (const it of items) {
    const key = (it.foodId || it.name).toLowerCase();
    if (seen.has(key) || !(it.qty > 0)) continue;
    seen.add(key);
    const lib = it.foodId ? state.foods.get(it.foodId) : null;
    out.push(lib || {
      id: it.foodId, name: it.name, kcal: Math.round((it.kcal * 100) / it.qty), protein: round((it.protein * 100) / it.qty, 1),
      carbs: round((it.carbs * 100) / it.qty, 1), fat: round((it.fat * 100) / it.qty, 1), fiber: round(((it.fiber || 0) * 100) / it.qty, 1), lastQty: it.qty,
    });
    if (out.length >= 12) break;
  }
  return out;
}

function saveToLibrary(food) {
  const id = food.id || (food.barcode ? `off_${food.barcode}` : `f${uid()}`);
  const doc = {
    name: food.name, kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiber || 0,
    portion: food.portion || null, portionLabel: food.portionLabel || null, barcode: food.barcode || null,
    nutriscore: food.nutriscore || null, source: food.source || 'perso', seed: false,
  };
  put('foods', id, doc);
  return id;
}

function packageGrams(label) {
  const m = String(label || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kg|g|cl|ml|l)\b/i);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const u = m[2].toLowerCase();
  return Math.round(u === 'kg' || u === 'l' ? v * 1000 : u === 'cl' ? v * 10 : v);
}

export function openAddFood(date, meal) {
  let tab = lastTab;
  let selected = null; // aliment choisi (valeurs pour 100 g)
  const mealSel = h('select', MEALS.map((m) => h('option', { value: m.key, selected: m.key === meal }, m.label)));

  // ---------------------------------------------------------------- quantité
  const qtyBox = h('div.qty-box.hidden');
  let qtyInput, preview, saveLib;
  const renderQty = () => {
    qtyBox.innerHTML = '';
    if (!selected) { qtyBox.classList.add('hidden'); return; }
    qtyBox.classList.remove('hidden');
    const f = selected;
    const pack = packageGrams(f.packageLabel);
    const chips = [];
    if (f.portion) chips.push({ label: `1 portion · ${fmtNum(f.portion)} g`, g: f.portion });
    if (f.portion) chips.push({ label: `2 portions · ${fmtNum(f.portion * 2)} g`, g: f.portion * 2 });
    chips.push({ label: '100 g', g: 100 });
    if (pack && pack !== f.portion) chips.push({ label: `Paquet entier · ${fmtNum(pack)} g`, g: pack });
    if (f.lastQty) chips.push({ label: `Comme la dernière fois · ${fmtNum(f.lastQty)} g`, g: f.lastQty });
    qtyInput = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'grammes', value: f.lastQty || f.portion || '' });
    preview = h('div.qty-preview');
    const measureSel = h('select', h('option', { value: '' }, 'Mesures courantes…'), MEASURES.map((m) => h('option', { value: m.g }, `${m.label} (≈ ${m.g} g)`)));
    measureSel.addEventListener('change', () => { if (measureSel.value) { qtyInput.value = measureSel.value; upd(); } });
    const upd = () => {
      const g = parseFloat((qtyInput.value || '').replace(',', '.'));
      if (g > 0) {
        const it = itemFromFood(f, g);
        preview.innerHTML = '';
        preview.append(h('b', `${fmtNum(it.kcal)} kcal`), h('span.small.text2', ` · P ${fmtNum(it.protein, 1)} g · G ${fmtNum(it.carbs, 1)} g · L ${fmtNum(it.fat, 1)} g · F ${fmtNum(it.fiber, 1)} g`));
      } else preview.textContent = 'Indique la quantité en grammes (ou ml pour les boissons).';
    };
    qtyInput.addEventListener('input', upd);
    saveLib = h('input', { type: 'checkbox', checked: !state.foods.has(f.id || '') && f.source !== 'Ciqual' });
    qtyBox.append(
      h('div.row.between.top', h('div', h('b', f.name), h('div.small.muted', [`${fmtNum(f.kcal)} kcal · P ${fmtNum(f.protein, 1)} · G ${fmtNum(f.carbs, 1)} · L ${fmtNum(f.fat, 1)} pour 100 g`, f.source ? ` · ${f.source === 'Ciqual' ? 'Ciqual (ANSES)' + (f.est ? ', énergie calculée d’après les macronutriments' : '') : f.source}` : ''].join(''))),
        f.nutriscore ? h('span.nutri.n-' + f.nutriscore.toLowerCase(), f.nutriscore) : null),
      h('div.chips.mt-8', chips.map((c) => h('button.chip', { type: 'button', onclick: () => { qtyInput.value = String(c.g); upd(); } }, c.label))),
      h('div.fields.mt-8', field('Quantité (g)', qtyInput), field('Ou une mesure', measureSel)),
      preview,
      !state.foods.has(f.id || '') && f.source !== 'Ciqual' ? h('label.row.small.mt-8', saveLib, 'Garder ce produit dans ma bibliothèque (utilisable hors ligne)') : null,
    );
    upd();
    if (window.matchMedia('(pointer:fine)').matches) qtyInput.focus();
  };
  const select = (food) => { selected = food; renderQty(); qtyBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };

  // ---------------------------------------------------------------- recherche
  const q = h('input', { type: 'search', placeholder: 'ex. skyr, riz basmati, Herta jambon…', autocomplete: 'off', enterkeyhint: 'search' });
  const localBox = h('div');
  const onlineBox = h('div');
  let ciqual = null;
  loadCiqual().then((c) => { ciqual = c; renderLocal(); });
  const resultRow = (f, extra) => h('div.search-item', { onclick: () => select(f) },
    h('div', h('div', f.name), extra ? h('div.small.muted', extra) : null),
    h('span.small.muted', `${fmtNum(f.kcal)} kcal/100 g`));
  const renderLocal = () => {
    localBox.innerHTML = '';
    const text = q.value.trim();
    const lib = [...state.foods.values()];
    if (!text) {
      const rec = recentFoods();
      if (rec.length) localBox.append(h('h4.mt-8', 'Récemment utilisés'), h('div.search-results', rec.map((f) => resultRow(f, f.lastQty ? `dernière fois ${fmtNum(f.lastQty)} g` : null))));
      return;
    }
    const mine = localSearch(lib, text, 15);
    if (mine.length) localBox.append(h('h4.mt-8', 'Ma bibliothèque'), h('div.search-results', mine.map((f) => resultRow(f, f.portion ? `portion ${fmtNum(f.portion)} g` : null))));
    if (ciqual) {
      const gen = localSearch(ciqual.foods, text, 25).map((c) => ({ ...c, source: 'Ciqual' }));
      if (gen.length) localBox.append(h('h4.mt-8', 'Aliments génériques (table Ciqual)'), h('div.search-results', gen.map((f) => resultRow(f, [f.group, f.est ? 'énergie calculée' : null].filter(Boolean).join(' · ') || null))));
    }
  };
  let searchSeq = 0;
  const runOnline = async () => {
    const text = q.value.trim();
    if (text.length < 2) return;
    const seq = ++searchSeq;
    onlineBox.innerHTML = '';
    onlineBox.append(h('p.small.muted.mt-8', 'Recherche dans Open Food Facts…'));
    try {
      const r = await searchOff(text);
      if (seq !== searchSeq) return;
      onlineBox.innerHTML = '';
      onlineBox.append(h('h4.mt-8', `Produits du commerce (Open Food Facts) · ${fmtNum(r.count)} résultat(s)`),
        r.items.length ? h('div.search-results', r.items.map((f) => resultRow(f, [f.portionLabel ? `portion ${f.portionLabel}` : null, f.packageLabel, f.nutriscore ? `Nutri-Score ${f.nutriscore}` : null].filter(Boolean).join(' · ')))) : h('p.small.muted', 'Aucun produit trouvé. Essaie un autre mot ou la marque.'));
    } catch (e) {
      if (seq !== searchSeq) return;
      onlineBox.innerHTML = '';
      onlineBox.append(h('p.small.muted.mt-8', e.message));
    }
  };
  q.addEventListener('input', renderLocal);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runOnline(); } });
  const searchBox = h('div',
    h('div.row', q, h('button.btn', { type: 'button', onclick: runOnline }, icon('search', 16), 'Chercher')),
    h('p.small.muted.mt-8', 'Ta bibliothèque et les aliments génériques (table Ciqual 2020 de l’ANSES, 3 000 aliments, disponible hors ligne) s’affichent pendant la frappe. « Chercher » interroge aussi les produits du commerce (internet requis).'),
    localBox, onlineBox);
  renderLocal();

  // ---------------------------------------------------------------- code-barres
  const scanStatus = h('p.small.text2');
  const digits = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 3017620422003', autocomplete: 'off' });
  const lookup = async (code) => {
    const clean = String(code).replace(/\D/g, '');
    digits.value = clean;
    const inLib = [...state.foods.values()].find((f) => f.barcode === clean);
    if (inLib) { scanStatus.textContent = `Code ${clean} : trouvé dans ta bibliothèque.`; select(inLib); return; }
    scanStatus.textContent = `Code ${clean} : recherche du produit…`;
    try {
      const p = await productByBarcode(clean);
      if (!p) { scanStatus.textContent = `Code ${clean} : produit absent d’Open Food Facts. Utilise la saisie libre avec les valeurs de l’étiquette.`; return; }
      scanStatus.textContent = `Code ${clean} : produit trouvé.`;
      select(p);
    } catch (e) { scanStatus.textContent = e.message; }
  };
  const camInput = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
  camInput.addEventListener('change', async () => {
    const file = camInput.files?.[0];
    camInput.value = '';
    if (!file) return;
    scanStatus.textContent = 'Lecture du code-barres…';
    try {
      const code = await decodeBarcodeFile(file);
      if (!code) { scanStatus.textContent = 'Code-barres non lu. Reprends la photo bien à plat, nette, code-barres horizontal et rempli à l’écran, ou tape les chiffres ci-dessous.'; return; }
      await lookup(code);
    } catch (e) { scanStatus.textContent = e.message; }
  });
  const barcodeBox = h('div',
    h('button.btn.primary.block', { type: 'button', onclick: () => camInput.click() }, icon('barcode', 18), 'Photographier le code-barres'), camInput,
    h('p.small.muted.mt-8', 'Cadre le code-barres de près, bien éclairé et net. Si la lecture échoue, tape les chiffres écrits sous le code.'),
    h('div.row.mt-12', digits, h('button.btn', { type: 'button', onclick: () => { if (digits.value.replace(/\D/g, '').length >= 8) lookup(digits.value); else scanStatus.textContent = 'Saisis les 8 ou 13 chiffres du code.'; } }, 'Chercher')),
    scanStatus);

  // ---------------------------------------------------------------- saisie libre
  const free = { name: '', kcal: null, protein: null, carbs: null, fat: null, fiber: null, qty: null };
  const freeBox = h('div',
    field('Nom', textInput({ placeholder: 'ex. Plat du restaurant', onChange: (v) => { free.name = v; } })),
    h('div.fields.mt-12',
      field('Calories', numberInput({ unit: 'kcal', onChange: (v) => { free.kcal = v; } })),
      field('Protéines', numberInput({ unit: 'g', onChange: (v) => { free.protein = v; } })),
      field('Glucides', numberInput({ unit: 'g', onChange: (v) => { free.carbs = v; } })),
      field('Lipides', numberInput({ unit: 'g', onChange: (v) => { free.fat = v; } })),
      field('Fibres', numberInput({ unit: 'g', onChange: (v) => { free.fiber = v; } })),
      field('Quantité', numberInput({ unit: 'g', onChange: (v) => { free.qty = v; } }), 'Facultatif')),
    h('p.small.muted.mt-8', 'Valeurs pour la quantité consommée. Pour un repas extérieur, une estimation honnête vaut mieux qu’aucune saisie.'));

  // ---------------------------------------------------------------- onglets
  const panes = { search: searchBox, barcode: barcodeBox, free: freeBox };
  const paneWrap = h('div');
  const showTab = (t) => {
    tab = t;
    lastTab = t;
    paneWrap.innerHTML = '';
    paneWrap.append(panes[t]);
    if (t === 'search' || t === 'barcode') paneWrap.append(qtyBox);
  };
  const body = h('div.stack',
    segmented([{ label: 'Rechercher', value: 'search' }, { label: 'Code-barres', value: 'barcode' }, { label: 'Saisie libre', value: 'free' }], tab, (v) => { selected = null; renderQty(); showTab(v); }),
    field('Repas', mealSel),
    paneWrap);
  showTab(tab);

  modal({
    title: 'Ajouter un aliment', body, wide: true,
    actions: [{ label: 'Annuler' }, { label: 'Ajouter', primary: true, onClick: () => {
      document.activeElement?.blur?.();
      const base = { date, meal: mealSel.value, createdAt: new Date().toISOString() };
      if (tab === 'free') {
        if (!free.name || free.kcal === null || !(free.kcal >= 0)) { toast('Nom et calories requis', 'err'); return false; }
        put('foodlog', `${date}_${uid()}`, { ...base, name: free.name, qty: free.qty || null, kcal: Math.round(free.kcal), protein: free.protein || 0, carbs: free.carbs || 0, fat: free.fat || 0, fiber: free.fiber || 0, source: 'saisie libre' });
        toast('Aliment ajouté');
      } else {
        const g = parseFloat((qtyInput?.value || '').replace(',', '.'));
        if (!selected || !(g > 0)) { toast('Choisis un aliment et une quantité', 'err'); return false; }
        let food = selected;
        if (saveLib?.checked && !state.foods.has(food.id || '')) {
          const id = saveToLibrary(food);
          food = { ...food, id };
        }
        put('foodlog', `${date}_${uid()}`, { ...base, ...itemFromFood(food, g), source: food.source || 'bibliothèque' });
        toast('Aliment ajouté');
      }
      requestRender();
    } }],
  });
}
