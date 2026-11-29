// Saisie d'un repas : un seul écran, plusieurs aliments à la suite, sans fenêtre
// à rouvrir. Ajout en un geste (quantité habituelle), quantités modifiables sur
// place, aliments habituels du repas, reprise d'un repas précédent, repas enregistrés.
import { state, put, remove, updateSettings } from '../store.js';
import { h, icon, toast, modal, numberInput, field, textInput, confirmDialog, progressBar } from '../ui.js';
import { MEALS, computeTargets, dayNutrition } from '../nutrition.js';
import { searchOff, productByBarcode, MEASURES, loadCiqual, localSearch } from '../foods.js';
import { decodeBarcodeFile } from '../barcode.js';
import { logItem, rescaleItem, stepFor, recentFoods, mealHabits, lastMeal, cloneItem, sumItems, defaultQty, foodKey, foodKeyOf } from '../mealtools.js';
import { fmtNum, fmtDate, uid, todayISO } from '../util.js';
import { requestRender } from '../bus.js';

const ui = { key: '', query: '', panel: 'habits' }; // conservé entre deux affichages de la même page

export function guessMeal() {
  const hr = new Date().getHours();
  return hr < 10 ? 'petit-dejeuner' : hr < 15 ? 'dejeuner' : hr < 18 ? 'collation' : 'diner';
}
const SHORT = { 'petit-dejeuner': 'Petit-déj.' };
const mealLabel = (k) => MEALS.find((m) => m.key === k)?.label || 'Repas';
const logOf = (date, meal) => [...state.foodlog.values()].filter((f) => f.date === date && (!meal || f.meal === meal)).sort((a, b) => ((a.createdAt || '') < (b.createdAt || '') ? -1 : 1));

function saveToLibrary(food) {
  const id = food.id || (food.barcode ? `off_${food.barcode}` : `f${uid()}`);
  put('foods', id, {
    name: food.name, kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiber || 0,
    portion: food.portion || null, portionLabel: food.portionLabel || null, barcode: food.barcode || null,
    nutriscore: food.nutriscore || null, source: food.source || 'perso', seed: false,
  });
  return id;
}
function packageGrams(label) {
  const m = String(label || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kg|g|cl|ml|l)\b/i);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const u = m[2].toLowerCase();
  return Math.round(u === 'kg' || u === 'l' ? v * 1000 : u === 'cl' ? v * 10 : v);
}
const macroLine = (x) => `P ${fmtNum(x.protein, 1)} · G ${fmtNum(x.carbs, 1)} · L ${fmtNum(x.fat, 1)}`;

// Sélecteur de quantité d'un aliment déjà saisi : − / +, ou saisie directe en touchant la valeur.
// Avec removeAtZero, descendre sous le plus petit pas retire l'aliment.
export function qtyStepper(it, onChange, { removeAtZero = false } = {}) {
  const setQty = (g) => {
    const next = rescaleItem(it, Math.max(1, Math.round(g)));
    if (!next) return;
    put('foodlog', it.id, next);
    onChange?.();
  };
  const label = h('button.stepper-val', { type: 'button', 'aria-label': `Quantité de ${it.name} : ${fmtNum(it.qty)} grammes, modifier` }, `${fmtNum(it.qty)} g`);
  label.addEventListener('click', (e) => {
    e.stopPropagation();
    const inp = h('input.stepper-input', { type: 'text', inputmode: 'decimal', value: String(it.qty).replace('.', ','), 'aria-label': 'Quantité en grammes' });
    const commit = () => { const g = parseFloat(inp.value.replace(',', '.')); if (g > 0 && g !== it.qty) setQty(g); else inp.replaceWith(label); };
    inp.addEventListener('click', (ev) => ev.stopPropagation());
    inp.addEventListener('blur', commit);
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } });
    label.replaceWith(inp);
    inp.focus(); inp.select();
  });
  const minus = () => {
    const g = it.qty - stepFor(it.qty - 1);
    if (g > 0) setQty(g);
    else if (removeAtZero) { remove('foodlog', it.id); onChange?.(); }
  };
  return h('div.stepper', { onclick: (e) => e.stopPropagation() },
    h('button', { type: 'button', 'aria-label': 'Moins', onclick: minus }, icon('minus', 16)),
    label,
    h('button', { type: 'button', 'aria-label': 'Plus', onclick: () => setQty(it.qty + stepFor(it.qty)) }, icon('plus', 16)));
}

// Ligne d'un aliment déjà saisi : quantité modifiable sur place, suppression.
export function loggedRow(it, onChange) {
  return h('div.log-row',
    h('div.log-main', h('div.log-name', it.name), h('div.food-macros', macroLine(it))),
    it.qty > 0 ? qtyStepper(it, onChange) : h('span.small.muted', 'saisie libre'),
    h('span.log-kcal.num', `${fmtNum(it.kcal)} kcal`),
    h('button.icon-btn', { type: 'button', 'aria-label': `Retirer ${it.name}`, onclick: () => { remove('foodlog', it.id); onChange?.(); } }, icon('x', 16)));
}

export function render(root, params) {
  const date = params.date || todayISO();
  const meal = MEALS.some((m) => m.key === params.meal) ? params.meal : guessMeal();
  const targets = computeTargets(state.settings);
  // nouvelle page (autre jour ou autre repas) : on repart d'une recherche vide
  if (ui.key !== `${date}/${meal}`) { ui.key = `${date}/${meal}`; ui.query = ''; ui.panel = 'habits'; }
  let ciqual = null;
  let onlineSeq = 0;
  let onlineTimer = null;

  // ---------------------------------------------------------------- en-tête
  root.appendChild(h('div.page-head',
    h('div',
      h('a.small.muted', { href: '#/nutrition/' + date }, '← Nutrition · ', fmtDate.long(date)),
      h('h1.mt-8', mealLabel(meal))),
    h('div.page-actions', h('a.btn.primary', { href: '#/nutrition/' + date }, icon('check', 18), 'Terminé'))));

  const tabs = h('div.meal-tabs', { role: 'tablist' });
  const dayBar = h('div.day-bar');
  const basket = h('section.card.meal-basket');
  const results = h('div');
  const onlineBox = h('div');
  const layout = h('div.meal-layout');
  root.append(tabs, dayBar, layout);
  let rows = []; // lignes de résultat affichées : leur bouton devient un sélecteur de quantité une fois l'aliment ajouté

  const goMeal = (k) => { history.replaceState(null, '', `#/repas/${date}/${k}`); requestRender(); };
  const drawTabs = () => {
    tabs.replaceChildren(...MEALS.map((m) => {
      const t = sumItems(logOf(date, m.key));
      return h('button.meal-tab' + (m.key === meal ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': m.key === meal ? 'true' : 'false', onclick: () => { if (m.key !== meal) goMeal(m.key); } },
        h('b', h('span.hide-mobile', m.label), h('span.only-mobile', SHORT[m.key] || m.label)), h('small', t.kcal ? `${fmtNum(t.kcal)} kcal` : 'vide'));
    }));
  };
  const drawDay = () => {
    const n = dayNutrition(state.days.get(date), logOf(date));
    const kcal = n.kcal || 0;
    const left = targets.kcal - kcal;
    dayBar.replaceChildren(
      h('div.day-bar-line', h('span', h('b', `${fmtNum(kcal)}`), ` / ${fmtNum(targets.kcal)} kcal`), h('span' + (left < 0 ? '.delta-bad' : '.muted'), left >= 0 ? `reste ${fmtNum(left)} kcal` : `${fmtNum(-left)} kcal au-dessus`)),
      progressBar((kcal / targets.kcal) * 100, { small: true, color: kcal > targets.kcal * 1.05 ? 'var(--serious)' : 'var(--nutri)', label: 'Calories du jour' }),
      h('div.day-bar-line.small', h('span.text2', `Protéines ${fmtNum(n.protein || 0)} / ${targets.protein} g`), h('span.muted', `Glucides ${fmtNum(n.carbs || 0)} · Lipides ${fmtNum(n.fat || 0)} g`)));
    const mine = logOf(date, meal);
    if (mine.length) dayBar.appendChild(h('button.day-bar-jump', { type: 'button', onclick: () => basket.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, `Mon ${mealLabel(meal).toLowerCase()} : ${mine.length} aliment${mine.length > 1 ? 's' : ''} · ${fmtNum(sumItems(mine).kcal)} kcal`, icon('chevronR', 14)));
  };

  // ---------------------------------------------------------------- contenu du repas
  const syncRows = () => { rows = rows.filter((r) => r.slot.isConnected); for (const r of rows) r.sync(); };
  const refresh = () => { drawTabs(); drawDay(); drawBasket(); syncRows(); };
  const inMeal = (food) => { const k = foodKeyOf(food); return logOf(date, meal).filter((it) => it.qty > 0 && foodKey(it) === k).pop() || null; };
  const addItems = (list) => { for (const it of list) put('foodlog', `${date}_${uid()}`, cloneItem(it, date, meal)); refresh(); };
  const drawBasket = () => {
    const items = logOf(date, meal);
    const total = sumItems(items);
    const prev = items.length ? null : lastMeal([...state.foodlog.values()], date, meal);
    const saved = state.settings.meals || [];
    basket.replaceChildren(...[
      h('div.card-head',
        h('h3', icon('apple', 18), `Mon ${mealLabel(meal).toLowerCase()}`),
        items.length ? h('span.num', h('b', `${fmtNum(total.kcal)} kcal`), h('span.small.muted', ` · ${macroLine(total)}`)) : null),
      items.length
        ? h('div', items.map((it) => loggedRow(it, refresh)))
        : h('div.empty-meal',
          h('p.muted', 'Rien pour l’instant. Touche le + d’un aliment ci-dessous : il s’ajoute ici, et tu ajustes la quantité sur place.'),
          prev ? h('button.btn.block', { type: 'button', onclick: () => { addItems(prev.items); toast(`${prev.items.length} aliment(s) repris`); } }, icon('sync', 16), `Reprendre mon ${mealLabel(meal).toLowerCase()} du ${fmtDate.shortW(prev.date)} · ${fmtNum(sumItems(prev.items).kcal)} kcal`) : null,
          saved.length ? h('div.chips.mt-12', saved.slice(0, 6).map((m) => h('button.chip', { type: 'button', onclick: () => { addItems(m.items); toast(`« ${m.name} » ajouté`); } }, '+ ' + m.name))) : null),
      items.length ? h('div.row.wrap.mt-12',
        h('button.btn.sm.ghost', { type: 'button', onclick: saveMeal }, icon('star', 15), 'Enregistrer ce repas'),
        h('button.btn.sm.ghost', { type: 'button', onclick: async () => {
          if (!(await confirmDialog({ title: 'Vider le repas', text: `Retirer les ${items.length} aliment(s) de ce repas ?`, danger: true, confirmLabel: 'Vider' }))) return;
          for (const it of items) remove('foodlog', it.id);
          refresh();
        } }, icon('trash', 15), 'Vider')) : null].filter(Boolean));
  };
  function saveMeal() {
    const items = logOf(date, meal);
    let name = `Mon ${mealLabel(meal).toLowerCase()}`;
    modal({
      title: 'Enregistrer ce repas',
      body: h('div.stack', h('p.text2', `${items.length} aliment(s), ${fmtNum(sumItems(items).kcal)} kcal. Tu pourras l’ajouter en un geste les prochaines fois.`), field('Nom du repas', textInput({ value: name, onChange: (v) => { name = v; } }))),
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => {
        document.activeElement?.blur?.();
        const clean = String(name || '').trim().slice(0, 40);
        if (!clean) { toast('Donne un nom au repas', 'err'); return false; }
        updateSettings((s) => {
          s.meals = [...(s.meals || []).filter((m) => m.name.toLowerCase() !== clean.toLowerCase()), { id: uid().slice(0, 8), name: clean, items: items.map((it) => { const { id, date: d, meal: ml, createdAt, updatedAt, ...rest } = it; return rest; }) }].slice(-20);
        });
        toast('Repas enregistré');
        drawResults();
      } }],
    });
  }

  // ---------------------------------------------------------------- ajout
  const q = h('input', { type: 'search', placeholder: 'Aliment ou marque…', autocomplete: 'off', enterkeyhint: 'search', value: ui.query, 'aria-label': 'Chercher un aliment' });
  const add = (food, grams, btn) => {
    // un produit du commerce est gardé dans la bibliothèque (disponible ensuite sans internet)
    if (food.source === 'Open Food Facts' && !(food.id && state.foods.has(food.id))) food.id = saveToLibrary(food);
    put('foodlog', `${date}_${uid()}`, { date, meal, createdAt: new Date().toISOString(), ...logItem(food, grams), source: food.source || 'bibliothèque' });
    refresh();
    if (window.matchMedia('(pointer:fine)').matches && btn) { q.focus(); q.select(); }
  };

  // ligne de résultat : + ajoute la quantité habituelle, un appui sur le nom ouvre le réglage de la quantité
  const foodRow = (food, extra, { open = false } = {}) => {
    const qty0 = defaultQty(food);
    const addBtn = h('button.fr-add', { type: 'button', 'aria-label': `Ajouter ${fmtNum(qty0)} g de ${food.name}` }, icon('plus', 18), h('span', `${fmtNum(qty0)} g`));
    addBtn.addEventListener('click', (e) => { e.stopPropagation(); add(food, qty0, addBtn); });
    const editor = h('div.fr-editor.hidden');
    const slot = h('div.fr-slot');
    const row = h('div.fr',
      h('div.fr-head', { onclick: () => toggle() },
        h('div.fr-main', h('div.fr-name', food.name), h('div.small.muted', [extra, `${fmtNum(food.kcal)} kcal / 100 g`].filter(Boolean).join(' · '))),
        food.nutriscore ? h('span.nutri.n-' + food.nutriscore.toLowerCase(), food.nutriscore) : null,
        slot),
      editor);
    // une fois l'aliment dans le repas, le + devient − quantité + : on ajuste sans quitter la liste
    const sync = () => {
      const it = inMeal(food);
      row.classList.toggle('added', !!it);
      slot.replaceChildren(it ? qtyStepper(it, refresh, { removeAtZero: true }) : addBtn);
    };
    sync();
    rows.push({ slot, sync });
    function toggle(force) {
      const show = force ?? editor.classList.contains('hidden');
      editor.classList.toggle('hidden', !show);
      row.classList.toggle('open', show);
      if (!show || editor.childNodes.length) return;
      const inp = h('input', { type: 'text', inputmode: 'decimal', value: String(qty0).replace('.', ','), 'aria-label': 'Quantité en grammes' });
      const prev = h('div.small.text2.mt-8');
      const go = h('button.btn.primary', { type: 'button' });
      const val = () => parseFloat((inp.value || '').replace(',', '.'));
      const upd = () => {
        const g = val();
        if (g > 0) { const it = logItem(food, g); prev.textContent = `${fmtNum(it.kcal)} kcal · ${macroLine(it)} · fibres ${fmtNum(it.fiber, 1)}`; go.textContent = `Ajouter ${fmtNum(g)} g`; go.disabled = false; } else { prev.textContent = 'Indique la quantité en grammes (ou en ml pour une boisson).'; go.textContent = 'Ajouter'; go.disabled = true; }
      };
      inp.addEventListener('input', upd);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && val() > 0) { e.preventDefault(); add(food, val(), addBtn); toggle(false); } });
      go.addEventListener('click', () => { if (val() > 0) { add(food, val(), addBtn); toggle(false); } });
      const pack = packageGrams(food.packageLabel);
      const chips = [];
      if (food.portion) chips.push([`1 portion · ${fmtNum(food.portion)} g`, food.portion], [`2 portions`, food.portion * 2]);
      if (food.lastQty && food.lastQty !== food.portion) chips.push([`Comme la dernière fois · ${fmtNum(food.lastQty)} g`, food.lastQty]);
      chips.push(['100 g', 100]);
      if (pack && pack !== food.portion) chips.push([`Paquet · ${fmtNum(pack)} g`, pack]);
      const measure = h('select', { 'aria-label': 'Mesures courantes' }, h('option', { value: '' }, 'Sans balance…'), MEASURES.map((m) => h('option', { value: m.g }, `${m.label} (≈ ${m.g} g)`)));
      measure.addEventListener('change', () => { if (measure.value) { inp.value = measure.value; upd(); } });
      editor.append(
        h('div.chips', chips.map(([l, g]) => h('button.chip', { type: 'button', onclick: () => { inp.value = String(g); upd(); } }, l))),
        h('div.fr-qty.mt-8', h('div.input-unit', inp, h('span.unit', 'g')), measure, go),
        prev);
      upd();
      inp.focus(); inp.select();
    }
    if (open) toggle(true);
    return row;
  };
  const section = (title, rows, note) => h('div.fr-section', h('h4', title), note ? h('p.small.muted', note) : null, h('div.fr-list', rows));

  // code-barres
  const scanStatus = h('p.small.text2.mt-8');
  const scanned = h('div');
  const lookup = async (code) => {
    const clean = String(code).replace(/\D/g, '');
    scanned.replaceChildren();
    const inLib = [...state.foods.values()].find((f) => f.barcode === clean);
    if (inLib) { scanStatus.textContent = ''; scanned.replaceChildren(section('Produit scanné', [foodRow({ ...inLib, id: inLib.id }, 'Ma bibliothèque', { open: true })])); return; }
    scanStatus.textContent = `Code ${clean} : recherche du produit…`;
    try {
      const p = await productByBarcode(clean);
      if (!p) { scanStatus.textContent = `Code ${clean} : produit absent d’Open Food Facts. Utilise « Saisie libre » avec les valeurs de l’étiquette.`; return; }
      scanStatus.textContent = '';
      scanned.replaceChildren(section('Produit scanné', [foodRow(p, [p.packageLabel, p.portionLabel ? `portion ${p.portionLabel}` : null].filter(Boolean).join(' · '), { open: true })]));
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
      if (!code) { scanStatus.textContent = 'Code-barres non lu. Reprends la photo bien à plat et nette, code-barres horizontal, ou tape ses chiffres dans la recherche.'; return; }
      await lookup(code);
    } catch (e) { scanStatus.textContent = e.message; }
  });

  // saisie libre
  const freeForm = () => {
    const v = { name: '', kcal: null, protein: null, carbs: null, fat: null };
    const box = h('div.fr-section',
      h('h4', 'Saisie libre'),
      h('p.small.muted', 'Pour un plat au restaurant ou un produit introuvable : un nom et des calories suffisent. Une estimation honnête vaut mieux que rien.'),
      h('div.mt-8', field('Nom', textInput({ placeholder: 'ex. Burger du restaurant', onChange: (x) => { v.name = x; } }))),
      h('div.fields.mt-12',
        field('Calories', numberInput({ unit: 'kcal', inputmode: 'numeric', onChange: (x) => { v.kcal = x; } })),
        field('Protéines', numberInput({ unit: 'g', onChange: (x) => { v.protein = x; } }), 'Facultatif'),
        field('Glucides', numberInput({ unit: 'g', onChange: (x) => { v.carbs = x; } }), 'Facultatif'),
        field('Lipides', numberInput({ unit: 'g', onChange: (x) => { v.fat = x; } }), 'Facultatif')),
      h('button.btn.primary.mt-12', { type: 'button', onclick: () => {
        document.activeElement?.blur?.();
        if (!String(v.name || '').trim() || !(v.kcal >= 0) || v.kcal === null) { toast('Indique un nom et les calories', 'err'); return; }
        put('foodlog', `${date}_${uid()}`, { date, meal, createdAt: new Date().toISOString(), name: v.name.trim(), qty: null, kcal: Math.round(v.kcal), protein: v.protein || 0, carbs: v.carbs || 0, fat: v.fat || 0, fiber: 0, source: 'saisie libre' });
        toast('Ajouté au repas');
        refresh(); drawResults();
      } }, icon('plus', 16), 'Ajouter au repas'));
    return box;
  };

  const savedPanel = () => {
    const saved = state.settings.meals || [];
    const prev = lastMeal([...state.foodlog.values()], date, meal);
    return h('div',
      prev ? h('div.fr-section', h('h4', `Dernier ${mealLabel(meal).toLowerCase()}`), h('div.fr-list', h('div.fr', h('div.fr-head',
        h('div.fr-main', h('div.fr-name', fmtDate.long(prev.date)), h('div.small.muted', `${prev.items.map((i) => i.name).slice(0, 4).join(', ')}${prev.items.length > 4 ? '…' : ''} · ${fmtNum(sumItems(prev.items).kcal)} kcal`)),
        h('button.fr-add', { type: 'button', onclick: () => { addItems(prev.items); toast(`${prev.items.length} aliment(s) repris`); } }, icon('plus', 18), h('span', 'Tout')))))) : null,
      h('div.fr-section', h('h4', 'Mes repas enregistrés'),
        saved.length ? h('div.fr-list', saved.map((m) => h('div.fr', h('div.fr-head',
          h('div.fr-main', h('div.fr-name', m.name), h('div.small.muted', `${m.items.length} aliment(s) · ${fmtNum(sumItems(m.items).kcal)} kcal · ${m.items.map((i) => i.name).slice(0, 3).join(', ')}`)),
          h('button.icon-btn', { type: 'button', 'aria-label': `Supprimer le repas ${m.name}`, onclick: async () => { if (await confirmDialog({ title: 'Supprimer ce repas enregistré', text: `Retirer « ${m.name} » de tes repas enregistrés ? Les journées déjà saisies ne changent pas.`, danger: true, confirmLabel: 'Supprimer' })) { updateSettings((s) => { s.meals = (s.meals || []).filter((x) => x.id !== m.id); }); drawResults(); } } }, icon('trash', 16)),
          h('button.fr-add', { type: 'button', onclick: () => { addItems(m.items); toast(`« ${m.name} » ajouté`); } }, icon('plus', 18), h('span', 'Tout'))))))
          : h('p.small.muted', 'Aucun pour l’instant. Compose un repas, puis touche « Enregistrer ce repas » : il sera disponible ici en un geste.')));
  };

  const drawResults = () => {
    const text = q.value.trim();
    ui.query = text;
    const log = [...state.foodlog.values()];
    const out = [];
    rows = rows.filter((r) => r.slot.isConnected && !results.contains(r.slot) && !onlineBox.contains(r.slot));
    if (/^\d{8,14}$/.test(text)) {
      out.push(h('div.fr-section', h('button.btn.block', { type: 'button', onclick: () => lookup(text) }, icon('barcode', 16), `Chercher le code-barres ${text}`)));
    } else if (!text) {
      if (ui.panel === 'free') out.push(freeForm());
      else if (ui.panel === 'saved') out.push(savedPanel());
      else {
        const habits = mealHabits(log, meal, state.foods, { today: date });
        const keys = new Set(habits.map(foodKeyOf));
        const recent = recentFoods(log, state.foods, 20).filter((f) => !keys.has(foodKeyOf(f))).slice(0, 10);
        if (habits.length) out.push(section(`Tes habitués du ${mealLabel(meal).toLowerCase()}`, habits.map((f) => foodRow(f, f.count > 1 ? `${f.count} fois` : null))));
        if (recent.length) out.push(section('Récents', recent.map((f) => foodRow(f, f.lastQty ? `dernière fois ${fmtNum(f.lastQty)} g` : null))));
        if (!habits.length && !recent.length) {
          const lib = [...state.foods.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')).slice(0, 12);
          out.push(section('Pour commencer', lib.map((f) => foodRow(f, f.portion ? `portion ${fmtNum(f.portion)} g` : null)), 'Tape un nom dans la recherche (3 000 aliments génériques, et tous les produits du commerce avec internet). Tes aliments habituels apparaîtront ici dès demain.'));
        }
      }
    } else {
      const mine = localSearch([...state.foods.values()], text, 8);
      if (mine.length) out.push(section('Ma bibliothèque', mine.map((f) => foodRow(f, f.portion ? `portion ${fmtNum(f.portion)} g` : null))));
      if (ciqual) {
        const gen = localSearch(ciqual.foods, text, 12).map((c) => ({ ...c, source: 'Ciqual' }));
        if (gen.length) out.push(section('Aliments génériques', gen.map((f) => foodRow(f, [f.group, f.est ? 'énergie calculée' : null].filter(Boolean).join(' · ')))));
      }
      if (!mine.length && !(ciqual && out.length)) out.push(h('p.small.muted.mt-12', 'Aucun aliment générique ne correspond. Les produits du commerce arrivent juste en dessous (internet requis).'));
    }
    results.replaceChildren(...out);
    clearBtn.classList.toggle('hidden', !text);
    // produits du commerce : recherche automatique après une courte pause
    clearTimeout(onlineTimer);
    onlineBox.replaceChildren();
    if (text.length >= 3 && !/^\d+$/.test(text)) onlineTimer = setTimeout(() => runOnline(text), 650);
  };
  async function runOnline(text) {
    if (!root.isConnected) return;
    const seq = ++onlineSeq;
    onlineBox.replaceChildren(h('p.small.muted.mt-12', 'Recherche des produits du commerce…'));
    try {
      const r = await searchOff(text, { pageSize: 12 });
      if (seq !== onlineSeq || !root.isConnected || q.value.trim() !== text) return;
      onlineBox.replaceChildren(r.items.length
        ? section('Produits du commerce', r.items.map((f) => foodRow(f, [f.packageLabel, f.portionLabel ? `portion ${f.portionLabel}` : null].filter(Boolean).join(' · '))), 'Open Food Facts : vérifie avec ton emballage. Un produit ajouté est gardé dans ta bibliothèque, disponible sans internet.')
        : h('p.small.muted.mt-12', 'Aucun produit du commerce trouvé pour cette recherche.'));
    } catch (e) {
      if (seq !== onlineSeq) return;
      onlineBox.replaceChildren(h('p.small.muted.mt-12', e.message));
    }
  }

  const clearBtn = h('button.icon-btn.search-clear.hidden', { type: 'button', 'aria-label': 'Effacer la recherche', onclick: () => { q.value = ''; drawResults(); q.focus(); } }, icon('x', 16));
  q.addEventListener('input', drawResults);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const t = q.value.trim(); if (/^\d{8,14}$/.test(t)) lookup(t); else if (t.length >= 2) { clearTimeout(onlineTimer); runOnline(t); } } });
  const panelBtn = (key, label, ico) => h('button.chip' + (ui.panel === key ? '.on' : ''), { type: 'button', onclick: () => { ui.panel = key; q.value = ''; drawPanels(); drawResults(); } }, icon(ico, 14), label);
  const panels = h('div.chips.mt-12');
  const drawPanels = () => panels.replaceChildren(panelBtn('habits', 'Habituels & récents', 'timer'), panelBtn('saved', 'Mes repas', 'star'), panelBtn('free', 'Saisie libre', 'edit'));
  drawPanels();

  layout.append(
    h('section.card',
      h('div.card-head', h('h3', icon('search', 18), 'Ajouter un aliment'), h('span.small.muted.hide-mobile', '+ ajoute la quantité habituelle')),
      h('div.search-bar', h('div.search-input', icon('search', 18), q, clearBtn), h('button.btn', { type: 'button', 'aria-label': 'Scanner un code-barres', onclick: () => camInput.click() }, icon('barcode', 18), h('span.hide-mobile', 'Scanner')), camInput),
      panels, scanStatus, scanned, results, onlineBox),
    basket);

  loadCiqual().then((c) => { ciqual = c; if (root.isConnected && q.value.trim()) drawResults(); });
  refresh();
  drawResults();
}
