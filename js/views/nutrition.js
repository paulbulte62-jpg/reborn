import { state, put, remove, patchDay } from '../store.js';
import { h, icon, toast, modal, numberInput, field, scale, confirmDialog, textInput, segmented } from '../ui.js';
import { barChart, ring } from '../charts.js';
import { buildCtx, dayStatus } from '../stats.js';
import { dayNutrition, MEALS, itemFromFood } from '../nutrition.js';
import { inProgram, START, END } from '../program.js';
import { fmtDate, fmtNum, addDays, uid, round } from '../util.js';
import { macroRows, waterCard } from './components.js';
import { requestRender } from '../bus.js';
import { loggedRow, guessMeal } from './meal.js';
import { lastMeal, cloneItem, sumItems } from '../mealtools.js';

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
  const left = t.kcal - kcal;
  const tol = t.kcal * (ctx.settings.nutrition.kcalTolerance / 100);
  root.appendChild(h('section.card.nutri-summary',
    h('div.nutri-ring',
      h('div.ring-box', ring((kcal / t.kcal) * 100, { size: 132, stroke: 11, color: kcal > t.kcal + tol ? 'var(--serious)' : 'var(--nutri)' }),
        h('div.ring-text', h('div', h('span', { style: { fontSize: '24px' } }, fmtNum(kcal)), h('small', `sur ${fmtNum(t.kcal)} kcal`)))),
      h('div',
        h('div.stat-label', nut.mode === 'detail' ? `${nut.items} aliment(s) saisi(s)` : nut.kcal > 0 ? 'Totaux saisis' : 'Rien de saisi'),
        h('div.stat-value', nut.kcal > 0 ? fmtNum(Math.abs(left)) : fmtNum(t.kcal), h('span.u', 'kcal')),
        h('div.stat-delta' + (nut.kcal > 0 && Math.abs(left) > tol ? (left < 0 ? '.delta-bad' : '') : nut.kcal > 0 ? '.delta-good' : ''), nut.kcal > 0 ? (left >= 0 ? 'restantes pour aujourd’hui' : 'au-dessus de l’objectif') : 'objectif du jour'))),
    h('div.nutri-macros',
      macroRows(nut, t),
      h('div.small.muted.mt-12', nut.kcal > 0 ? `Répartition : ${pct(nut.protein * 4, nut.kcal)} % protéines · ${pct(nut.carbs * 4, nut.kcal)} % glucides · ${pct(nut.fat * 9, nut.kcal)} % lipides` : h('a', { href: '#/parametres' }, 'Modifier mes objectifs →'))),
    h('details.nutri-more', h('summary.small.muted', 'Dépense de la montre et calories des séances'),
      h('div.mt-8',
        h('div.metric-line', h('span.k', 'Dépense totale (montre)'), h('span.v', watch ? `${fmtNum(watch)} kcal` : h('span.muted', 'non renseignée'))),
        watch && nut.kcal > 0 ? h('div.metric-line', h('span.k', 'Bilan selon la montre'), h('span.v', `${nut.kcal - watch > 0 ? '+' : '−'}${fmtNum(Math.abs(nut.kcal - watch))} kcal`)) : null,
        h('div.metric-line', h('span.k', 'Dont séances (info)'), h('span.v', sport ? `${fmtNum(sport)} kcal` : '–'))),
      h('div.explain.mt-8',
        h('p', h('b', 'Dépense totale de la montre : '), 'métabolisme de repos + activité de toute la journée, séances comprises. Elle sert à comparer, jamais à ajouter.'),
        h('p', h('b', 'Calories des séances : '), 'déjà incluses dans la dépense totale. On ne les additionne pas et on ne les « remange » pas : ton objectif tient déjà compte de ton entraînement.'),
        h('p', { style: { margin: 0 } }, 'Les montres surestiment souvent la dépense de 10 à 30 % : la référence la plus fiable est l’évolution de ton poids, d’où l’estimation adaptative dans Réglages.')))));

  // ---- saisie
  root.appendChild(h('div.grid.cols-3.mt-16',
    h('div.span-2', foodLogCard(date, items, ctx)),
    h('div.stack', nut.mode === 'detail' ? null : totalsCard(date, day, nut), waterCard(date, ctx), qualityCard(date, day)),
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

  // ---- bibliothèque (repliée : on y vient rarement)
  root.appendChild(h('details.card.mt-16',
    h('summary', h('div.row.between', h('h3.row', icon('note', 18), `Ma bibliothèque d’aliments (${state.foods.size})`), h('span.small.muted', 'Créer ou corriger un aliment'))),
    h('div.mt-12', h('button.btn.sm', { type: 'button', onclick: () => editFood(null) }, icon('plus', 16), 'Nouvel aliment')),
    h('div.mt-12', libraryCard())));
}

function pct(part, total) {
  return total ? Math.round(((part || 0) / total) * 100) : 0;
}

// ------------------------------------------------------------------ journal
function foodLogCard(date, items, ctx) {
  const byMeal = new Map(MEALS.map((m) => [m.key, []]));
  for (const it of items) (byMeal.get(it.meal) || byMeal.get('collation')).push(it);
  const log = [...state.foodlog.values()];
  const next = guessMeal();
  const sections = MEALS.map((m) => {
    const list = byMeal.get(m.key);
    const tot = sumItems(list);
    const prev = list.length ? null : lastMeal(log, date, m.key);
    return h('div.meal-block',
      h('div.meal-block-head',
        h('div', h('h4', m.label), h('span.small.muted', list.length ? `${fmtNum(tot.kcal)} kcal · P ${fmtNum(tot.protein)} g` : 'Rien de saisi')),
        h('a.btn.sm' + (!list.length && m.key === next && date === ctx.today ? '.primary' : ''), { href: `#/repas/${date}/${m.key}` }, icon('plus', 15), list.length ? 'Compléter' : 'Ajouter')),
      list.length ? h('div', list.map((it) => loggedRow(it, () => requestRender()))) : null,
      prev ? h('button.btn.sm.ghost.mt-8', { type: 'button', onclick: () => { for (const it of prev.items) put('foodlog', `${date}_${uid()}`, cloneItem(it, date, m.key)); toast(`${prev.items.length} aliment(s) repris`); requestRender(); } }, icon('sync', 15), `Reprendre celui du ${fmtDate.shortW(prev.date)} (${fmtNum(sumItems(prev.items).kcal)} kcal)`) : null);
  });
  return h('section.card',
    h('div.card-head', h('h3', icon('apple', 18), 'Mes repas'), h('a.btn.sm.primary', { href: `#/repas/${date}/${next}` }, icon('plus', 16), 'Ajouter un aliment')),
    sections,
    h('div.mt-12.row.wrap', h('button.btn.sm.ghost', { type: 'button', onclick: () => copyFromYesterday(date) }, icon('sync', 15), 'Reprendre toute la journée d’hier')),
  );
}

function copyFromYesterday(date) {
  const y = addDays(date, -1);
  const prev = [...state.foodlog.values()].filter((f) => f.date === y);
  if (!prev.length) { toast('Aucun aliment saisi la veille', 'err'); return; }
  for (const f of prev) put('foodlog', `${date}_${uid()}`, cloneItem(f, date, f.meal));
  toast(`${prev.length} aliment(s) copié(s)`);
  requestRender();
}

// ------------------------------------------------------------------ totaux
function totalsCard(date, day, nut) {
  const detail = nut.mode === 'detail';
  const save = (k, v) => { patchDay(date, { [k]: v ?? undefined }); requestRender(); };
  const mk = (k, label, unit, opts = {}) => field(label, numberInput({ value: detail && k !== 'meals' ? nut[k === 'kcalIn' ? 'kcal' : k] : day[k], unit, inputmode: opts.int ? 'numeric' : 'decimal', onChange: (v) => save(k, v === null ? null : opts.int ? Math.round(v) : round(v, 1)) }));
  const box = h('section.card',
    h('div.card-head', h('h3', icon('edit', 18), 'Ou seulement les totaux')),
    detail ? h('p.small.muted', 'Les totaux sont calculés à partir des aliments détaillés. Supprime les aliments pour revenir à la saisie des totaux.') : h('p.small.muted', 'Pas envie de détailler ? Recopie simplement les totaux de la journée (étiquettes, autre appli, estimation).'),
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
