import { state, put, remove, patchDay } from '../store.js';
import { h, icon, toast, modal, numberInput, field, scale, confirmDialog, textInput, segmented } from '../ui.js';
import { barChart, ring } from '../charts.js';
import { buildCtx, dayStatus } from '../stats.js';
import { dayNutrition, MEALS, itemFromFood } from '../nutrition.js';
import { inProgram, START, END } from '../program.js';
import { fmtDate, fmtNum, addDays, uid, round } from '../util.js';
import { macroRows, waterCard } from './components.js';
import { requestRender } from '../bus.js';

let chartRange = 14;

export function render(root, params) {
  const ctx = buildCtx();
  const date = params.date || ctx.today;
  const t = ctx.targets;
  const day = state.days.get(date) || {};
  const items = (ctx.food.get(date) || []).slice().sort((a, b) => (a.createdAt || '') < (b.createdAt || '') ? -1 : 1);
  const nut = dayNutrition(day, items);

  root.appendChild(h('div.page-head',
    h('div', h('h1', 'Nutrition'), h('div.sub', `${fmtDate.longY(date)}${inProgram(date) ? '' : ' · hors programme'}`)),
    h('div.page-actions',
      h('a.icon-btn', { href: '#/nutrition/' + addDays(date, -1), 'aria-label': 'Jour précédent' }, icon('chevronL')),
      date !== ctx.today ? h('a.btn.sm', { href: '#/nutrition/' + ctx.today }, 'Aujourd’hui') : null,
      h('a.icon-btn', { href: '#/nutrition/' + addDays(date, 1), 'aria-label': 'Jour suivant' }, icon('chevronR')))));

  // ---- résumé
  const kcal = nut.kcal || 0;
  const diff = nut.kcal > 0 ? nut.kcal - t.kcal : null;
  const sport = [...(ctx.runs.get(date) || []), ...(ctx.workouts.get(date) || [])].reduce((a, x) => a + (x.kcal || 0), 0);
  const watch = day.kcalWatchTotal || null;
  root.appendChild(h('div.grid.cols-3',
    h('section.card.span-2',
      h('div.card-head', h('h3', icon('flame', 18), 'Calories'), h('span.chip', nut.mode === 'detail' ? `${nut.items} aliment(s) détaillé(s)` : 'Saisie des totaux')),
      h('div.row.wrap', { style: { gap: '22px' } },
        h('div.ring-box', ring((kcal / t.kcal) * 100, { size: 128, stroke: 10, color: kcal > t.kcal * 1.05 ? 'var(--serious)' : 'var(--nutri)' }),
          h('div.ring-text', h('div', h('span', { style: { fontSize: '22px' } }, fmtNum(kcal)), h('small', `sur ${fmtNum(t.kcal)} kcal`)))),
        h('div.grow', { style: { minWidth: '240px' } },
          h('div.metric-line', h('span.k', 'Consommées'), h('span.v', nut.kcal > 0 ? `${fmtNum(nut.kcal)} kcal` : 'non renseigné')),
          h('div.metric-line', h('span.k', 'Objectif quotidien'), h('span.v', `${fmtNum(t.kcal)} kcal`)),
          h('div.metric-line', h('span.k', 'Écart à l’objectif'), h('span.v' + (diff === null ? '' : Math.abs(diff) <= t.kcal * (ctx.settings.nutrition.kcalTolerance / 100) ? '.delta-good' : '.delta-bad'), diff === null ? '–' : `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${fmtNum(Math.abs(diff))} kcal`)),
          h('div.metric-line', h('span.k', 'Dépense totale (montre)'), h('span.v', watch ? `${fmtNum(watch)} kcal` : h('span.muted', 'non renseignée'))),
          watch && nut.kcal > 0 ? h('div.metric-line', h('span.k', 'Bilan selon la montre'), h('span.v', `${nut.kcal - watch > 0 ? '+' : '−'}${fmtNum(Math.abs(nut.kcal - watch))} kcal`)) : null,
          h('div.metric-line', h('span.k', 'Dont séances (info)'), h('span.v', sport ? `${fmtNum(sport)} kcal` : '–')),
        )),
      h('details.mt-12', h('summary.small.muted', 'Pourquoi ces chiffres ne s’additionnent pas'),
        h('div.explain.mt-8',
          h('p', h('b', 'Calories consommées : '), 'ce que tu manges et bois.'),
          h('p', h('b', 'Dépense totale de la montre : '), 'métabolisme de repos + activité de toute la journée, séances comprises. Elle sert à comparer, jamais à ajouter.'),
          h('p', h('b', 'Calories des séances : '), 'déjà incluses dans la dépense totale. On ne les additionne pas et on ne les « remange » pas : ton objectif est calculé avec un niveau d’activité qui intègre déjà tes 8 séances.'),
          h('p', { style: { margin: 0 } }, 'Les montres surestiment souvent la dépense de 10 à 30 % : la référence la plus fiable est l’évolution de ton poids, d’où l’estimation adaptative dans Paramètres.')))),
    h('section.card',
      h('div.card-head', h('h3', 'Macronutriments')),
      macroRows(nut, t),
      h('div.divider'),
      h('div.small.text2', nut.kcal > 0 ? `Répartition : ${pct(nut.protein * 4, nut.kcal)} % protéines · ${pct(nut.carbs * 4, nut.kcal)} % glucides · ${pct(nut.fat * 9, nut.kcal)} % lipides` : 'Aucune saisie pour cette journée.'),
      h('a.small.muted.mt-8', { href: '#/parametres', style: { display: 'inline-block' } }, 'Modifier les objectifs →')),
  ));

  // ---- saisie
  root.appendChild(h('div.grid.cols-2.mt-16',
    foodLogCard(date, items, ctx),
    h('div.stack', totalsCard(date, day, nut), qualityCard(date, day), waterCard(date, ctx)),
  ));

  // ---- graphiques
  const kc = h('div'), pc = h('div');
  const range = h('div', segmented([{ label: '14 jours', value: 14 }, { label: '30 jours', value: 30 }, { label: 'Programme', value: 0 }], chartRange, (v) => { chartRange = v; requestRender(); }));
  root.appendChild(h('div.section-title', h('h2', 'Historique'), range));
  root.appendChild(h('div.grid.cols-2', h('section.card', h('div.card-head', h('h3', 'Calories consommées'), h('span.small.muted', `objectif ${fmtNum(t.kcal)} kcal`)), kc), h('section.card', h('div.card-head', h('h3', 'Protéines'), h('span.small.muted', `objectif ${t.protein} g`)), pc)));
  const end = ctx.today < START ? START : ctx.today > END ? END : ctx.today;
  const start = chartRange ? addDays(end, -(chartRange - 1)) : START;
  const dates = [];
  for (let d = start; d <= end; d = addDays(d, 1)) dates.push(d);
  const nuts = dates.map((d) => dayNutrition(state.days.get(d), ctx.food.get(d)));
  const labels = dates.map((d) => fmtDate.short(d).replace(/ .*/, ''));
  barChart(kc, {
    categories: labels, tipTitle: (i) => fmtDate.shortW(dates[i]), catLabel: 'Jour',
    series: [{ name: 'Calories', color: 'var(--nutri)', values: nuts.map((n) => n.kcal || 0), colors: nuts.map((n) => (n.kcal > t.kcal * 1.1 ? 'var(--serious)' : 'var(--nutri)')), format: (v) => `${fmtNum(v)} kcal` }],
    refLines: [{ y: t.kcal, label: 'objectif' }], yFormat: (v) => fmtNum(v), height: 200,
    onClick: (i) => { location.hash = '#/nutrition/' + dates[i]; },
    empty: 'Aucune calorie saisie sur la période.',
  });
  barChart(pc, {
    categories: labels, tipTitle: (i) => fmtDate.shortW(dates[i]), catLabel: 'Jour',
    series: [{ name: 'Protéines', color: 'var(--c-blue)', values: nuts.map((n) => n.protein || 0), format: (v) => `${fmtNum(v)} g` }],
    refLines: [{ y: t.protein, label: 'objectif' }], height: 200,
    onClick: (i) => { location.hash = '#/nutrition/' + dates[i]; },
    empty: 'Aucune protéine saisie sur la période.',
  });

  // ---- bibliothèque
  root.appendChild(h('div.section-title', h('h2', 'Ma bibliothèque d’aliments'), h('button.btn.sm', { type: 'button', onclick: () => editFood(null) }, icon('plus', 16), 'Nouvel aliment')));
  root.appendChild(libraryCard());
}

function pct(part, total) {
  return total ? Math.round(((part || 0) / total) * 100) : 0;
}

// ------------------------------------------------------------------ journal
function foodLogCard(date, items, ctx) {
  const byMeal = new Map(MEALS.map((m) => [m.key, []]));
  for (const it of items) (byMeal.get(it.meal) || byMeal.get('collation')).push(it);
  const sections = MEALS.map((m) => {
    const list = byMeal.get(m.key);
    const tk = list.reduce((a, x) => a + (x.kcal || 0), 0);
    return h('div.mt-12',
      h('div.row.between', h('h4', m.label), h('div.row', h('span.small.muted', list.length ? `${fmtNum(tk)} kcal` : ''), h('button.btn.sm.ghost', { type: 'button', onclick: () => addFoodDialog(date, m.key) }, icon('plus', 15), 'Ajouter'))),
      list.length ? h('div', list.map((it) => h('div.food-row',
        h('div', h('div', it.name, it.qty ? h('span.muted', ` · ${fmtNum(it.qty)} g`) : null), h('div.food-macros', `P ${fmtNum(it.protein, 1)} · G ${fmtNum(it.carbs, 1)} · L ${fmtNum(it.fat, 1)} · F ${fmtNum(it.fiber, 1)}`)),
        h('span.num', `${fmtNum(it.kcal)} kcal`),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Supprimer', onclick: () => { remove('foodlog', it.id); toast('Aliment retiré'); requestRender(); } }, icon('trash', 16))))) : null);
  });
  return h('section.card',
    h('div.card-head', h('h3', icon('apple', 18), 'Aliments consommés'), h('button.btn.sm.primary', { type: 'button', onclick: () => addFoodDialog(date, guessMeal()) }, icon('plus', 16), 'Ajouter')),
    h('p.small.muted', 'Détaille tes aliments pour un suivi précis : les totaux sont alors calculés automatiquement. Sinon, saisis simplement les totaux du jour à côté.'),
    sections,
    items.length ? h('div.mt-12.row.wrap', h('button.btn.sm.ghost', { type: 'button', onclick: () => copyFromYesterday(date) }, 'Copier les aliments d’hier')) : h('div.mt-12.row.wrap', h('button.btn.sm.ghost', { type: 'button', onclick: () => copyFromYesterday(date) }, 'Reprendre les aliments d’hier')),
  );
}

function guessMeal() {
  const hr = new Date().getHours();
  return hr < 10 ? 'petit-dejeuner' : hr < 15 ? 'dejeuner' : hr < 18 ? 'collation' : 'diner';
}

function copyFromYesterday(date) {
  const y = addDays(date, -1);
  const prev = [...state.foodlog.values()].filter((f) => f.date === y);
  if (!prev.length) { toast('Aucun aliment saisi la veille', 'err'); return; }
  for (const f of prev) {
    const { id, updatedAt, ...rest } = f;
    put('foodlog', `${date}_${uid()}`, { ...rest, date, createdAt: new Date().toISOString() });
  }
  toast(`${prev.length} aliment(s) copié(s)`);
  requestRender();
}

function addFoodDialog(date, meal) {
  const foods = [...state.foods.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  let selected = null;
  let mode = 'lib';
  const mealSel = h('select', MEALS.map((m) => h('option', { value: m.key, selected: m.key === meal }, m.label)));
  const search = h('input', { type: 'text', placeholder: 'Rechercher un aliment…', autocomplete: 'off' });
  const results = h('div.search-results');
  const qty = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Quantité en grammes' });
  const preview = h('div.small.text2.mt-8');
  const libBox = h('div', search, results, h('div.fields.mt-12', field('Quantité (g)', qty), field('Repas', mealSel)), preview);
  const upd = () => {
    const g = parseFloat((qty.value || '').replace(',', '.'));
    if (selected && g > 0) {
      const it = itemFromFood(selected, g);
      preview.textContent = `${it.name} · ${fmtNum(g)} g = ${it.kcal} kcal · P ${fmtNum(it.protein, 1)} g · G ${fmtNum(it.carbs, 1)} g · L ${fmtNum(it.fat, 1)} g · F ${fmtNum(it.fiber, 1)} g`;
    } else preview.textContent = selected ? 'Indique la quantité.' : 'Choisis un aliment dans la liste.';
  };
  const list = () => {
    results.innerHTML = '';
    const q = search.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const match = foods.filter((f) => !q || f.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)).slice(0, 40);
    if (!match.length) results.appendChild(h('div.search-item.muted', 'Aucun aliment. Utilise « Saisie libre » ou ajoute-le à ta bibliothèque.'));
    for (const f of match) {
      const it = h('div.search-item' + (selected?.id === f.id ? '.sel' : ''), { onclick: () => { selected = f; if (!qty.value && f.portion) qty.value = String(f.portion); list(); upd(); } },
        h('span', f.name), h('span.small.muted', `${fmtNum(f.kcal)} kcal · P ${fmtNum(f.protein, 1)} /100 g`));
      results.appendChild(it);
    }
  };
  search.addEventListener('input', list);
  qty.addEventListener('input', upd);
  list(); upd();
  // saisie libre
  const free = { name: '', kcal: null, protein: null, carbs: null, fat: null, fiber: null };
  const freeBox = h('div.hidden',
    field('Nom', textInput({ placeholder: 'ex. Plat du restaurant', onChange: (v) => { free.name = v; } })),
    h('div.fields.mt-12',
      field('Calories', numberInput({ unit: 'kcal', onChange: (v) => { free.kcal = v; } })),
      field('Protéines', numberInput({ unit: 'g', onChange: (v) => { free.protein = v; } })),
      field('Glucides', numberInput({ unit: 'g', onChange: (v) => { free.carbs = v; } })),
      field('Lipides', numberInput({ unit: 'g', onChange: (v) => { free.fat = v; } })),
      field('Fibres', numberInput({ unit: 'g', onChange: (v) => { free.fiber = v; } }))),
    h('p.small.muted.mt-8', 'Pour un aliment que tu ne pèses pas (repas extérieur…) : une estimation honnête vaut mieux qu’aucune saisie.'));
  const body = h('div.stack',
    segmented([{ label: 'Bibliothèque', value: 'lib' }, { label: 'Saisie libre', value: 'free' }], 'lib', (v) => { mode = v; libBox.classList.toggle('hidden', v !== 'lib'); freeBox.classList.toggle('hidden', v !== 'free'); }),
    libBox, freeBox);
  modal({
    title: 'Ajouter un aliment', body,
    actions: [{ label: 'Annuler' }, { label: 'Ajouter', primary: true, onClick: () => {
      let item;
      if (mode === 'lib') {
        const g = parseFloat((qty.value || '').replace(',', '.'));
        if (!selected || !(g > 0)) { toast('Choisis un aliment et une quantité', 'err'); return false; }
        item = itemFromFood(selected, g);
      } else {
        document.activeElement?.blur?.();
        if (!free.name || !(free.kcal >= 0) || free.kcal === null) { toast('Nom et calories requis', 'err'); return false; }
        item = { name: free.name, kcal: Math.round(free.kcal), protein: free.protein || 0, carbs: free.carbs || 0, fat: free.fat || 0, fiber: free.fiber || 0 };
      }
      put('foodlog', `${date}_${uid()}`, { ...item, date, meal: mealSel.value, createdAt: new Date().toISOString() });
      toast('Aliment ajouté');
      requestRender();
    } }],
  });
}

// ------------------------------------------------------------------ totaux
function totalsCard(date, day, nut) {
  const detail = nut.mode === 'detail';
  const save = (k, v) => { patchDay(date, { [k]: v ?? undefined }); requestRender(); };
  const mk = (k, label, unit, opts = {}) => field(label, numberInput({ value: detail && k !== 'meals' ? nut[k === 'kcalIn' ? 'kcal' : k] : day[k], unit, inputmode: opts.int ? 'numeric' : 'decimal', onChange: (v) => save(k, v === null ? null : opts.int ? Math.round(v) : round(v, 1)) }));
  const box = h('section.card',
    h('div.card-head', h('h3', icon('edit', 18), 'Saisie rapide des totaux')),
    detail ? h('p.small.muted', 'Les totaux sont calculés à partir des aliments détaillés. Supprime les aliments pour revenir à la saisie des totaux.') : h('p.small.muted', 'Tu peux simplement recopier les totaux de la journée (étiquettes, autre appli, estimation).'),
    h('div.fields', mk('kcalIn', 'Calories', 'kcal', { int: true }), mk('protein', 'Protéines', 'g'), mk('carbs', 'Glucides', 'g'), mk('fat', 'Lipides', 'g'), mk('fiber', 'Fibres', 'g'), mk('meals', 'Nombre de repas', '', { int: true })),
  );
  if (detail) box.querySelectorAll('input').forEach((i, k) => { if (k < 5) i.disabled = true; });
  return box;
}

function qualityCard(date, day) {
  const note = h('textarea', { rows: 2, placeholder: 'Écarts, envies, restaurant, digestion…' });
  note.value = day.dietNote || '';
  note.addEventListener('change', () => { patchDay(date, { dietNote: note.value.trim() || undefined }); toast('Note enregistrée'); });
  return h('section.card',
    h('div.card-head', h('h3', icon('star', 18), 'Qualité de l’alimentation')),
    h('div.switch-row', h('span.small.text2', '1 = beaucoup d’ultra-transformé · 5 = aliments bruts, légumes, protéines à chaque repas'), scale({ value: day.dietQuality, onChange: (v) => patchDay(date, { dietQuality: v ?? undefined }), ariaLabel: 'Qualité de l’alimentation' })),
    h('div.mt-12', field('Note sur l’alimentation', note)));
}

// ------------------------------------------------------------------ bibliothèque
function libraryCard() {
  const foods = [...state.foods.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return h('section.card',
    h('p.small.muted', 'Valeurs pour 100 g. Les aliments de départ sont des moyennes indicatives issues des tables nutritionnelles usuelles : ajuste-les avec tes emballages.'),
    h('div.table-scroll', h('table.table.compact',
      h('thead', h('tr', h('th', 'Aliment'), h('th', 'kcal'), h('th', 'Prot.'), h('th', 'Gluc.'), h('th', 'Lip.'), h('th', 'Fibres'), h('th', 'Portion'), h('th', ''))),
      h('tbody', foods.map((f) => h('tr', h('td', f.name), h('td', fmtNum(f.kcal)), h('td', fmtNum(f.protein, 1)), h('td', fmtNum(f.carbs, 1)), h('td', fmtNum(f.fat, 1)), h('td', fmtNum(f.fiber || 0, 1)), h('td', f.portion ? `${f.portion} g` : '–'),
        h('td', h('div.row', h('button.icon-btn', { type: 'button', 'aria-label': 'Modifier', onclick: () => editFood(f) }, icon('edit', 16)), h('button.icon-btn', { type: 'button', 'aria-label': 'Supprimer', onclick: async () => { if (await confirmDialog({ title: 'Supprimer', text: `Retirer « ${f.name} » de ta bibliothèque ? (les repas déjà saisis ne changent pas)`, danger: true, confirmLabel: 'Supprimer' })) { remove('foods', f.id); requestRender(); } } }, icon('trash', 16))))))))));
}

function editFood(f) {
  const v = f ? { ...f } : { name: '', kcal: null, protein: null, carbs: null, fat: null, fiber: null, portion: null };
  const body = h('div.stack',
    field('Nom', textInput({ value: v.name, onChange: (x) => { v.name = x; } })),
    h('div.fields',
      field('Calories /100 g', numberInput({ value: v.kcal, unit: 'kcal', onChange: (x) => { v.kcal = x; } })),
      field('Protéines /100 g', numberInput({ value: v.protein, unit: 'g', onChange: (x) => { v.protein = x; } })),
      field('Glucides /100 g', numberInput({ value: v.carbs, unit: 'g', onChange: (x) => { v.carbs = x; } })),
      field('Lipides /100 g', numberInput({ value: v.fat, unit: 'g', onChange: (x) => { v.fat = x; } })),
      field('Fibres /100 g', numberInput({ value: v.fiber, unit: 'g', onChange: (x) => { v.fiber = x; } })),
      field('Portion habituelle', numberInput({ value: v.portion, unit: 'g', onChange: (x) => { v.portion = x; } }))));
  modal({
    title: f ? 'Modifier l’aliment' : 'Nouvel aliment', body,
    actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => {
      document.activeElement?.blur?.();
      if (!v.name || v.kcal === null) { toast('Nom et calories requis', 'err'); return false; }
      const id = f?.id || 'f' + uid();
      put('foods', id, { name: v.name, kcal: v.kcal, protein: v.protein || 0, carbs: v.carbs || 0, fat: v.fat || 0, fiber: v.fiber || 0, portion: v.portion || null, seed: false });
      toast('Aliment enregistré');
      requestRender();
    } }],
  });
}

export { dayStatus };
