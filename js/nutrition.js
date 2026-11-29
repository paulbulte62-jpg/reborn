// Nutrition : objectifs calculés à partir d'hypothèses explicites, totaux
// quotidiens, tendance de poids et estimation adaptative de la dépense.

import { round, diffDays, addDays, mean } from './util.js';

export const KCAL_PER_KG = 7700; // énergie approximative d'1 kg de tissu adipeux

export const ACTIVITY_LEVELS = [
  { v: 1.4, label: '1,40 — peu actif (0 à 3 séances par semaine)' },
  { v: 1.5, label: '1,50 — actif (4 à 5 séances par semaine)' },
  { v: 1.55, label: '1,55 — très actif (6 à 9 séances par semaine + pas quotidiens)' },
  { v: 1.65, label: '1,65 — très actif (10 à 12 séances, ou métier debout + 8 séances)' },
  { v: 1.75, label: '1,75 — extrêmement actif (13 séances ou plus, ou métier physique)' },
];

// Facteur d'activité conseillé selon le nombre de séances par semaine
export function activityForSessions(n) {
  return n <= 3 ? 1.4 : n <= 5 ? 1.5 : n <= 9 ? 1.55 : n <= 12 ? 1.65 : 1.75;
}

// Rythmes de perte de poids (% du poids par semaine)
export const LOSS_PACES = {
  doux: { label: 'Doux', pct: 0.25, desc: 'environ 0,25 % du poids par semaine : très facile à tenir' },
  modere: { label: 'Modéré', pct: 0.5, desc: 'environ 0,5 % du poids par semaine : le meilleur compromis (recommandé)' },
  soutenu: { label: 'Soutenu', pct: 0.75, desc: 'environ 0,75 % du poids par semaine : plus exigeant, à surveiller' },
};
export const GAIN_PCT = 0.2; // prise de masse « propre » : environ 0,2 % du poids par semaine

// Écart calorique (déficit positif, surplus négatif) et protéines selon l'objectif physique.
export function nutritionForGoal(body, pace, weight) {
  const w = weight > 0 ? weight : 75;
  if (body === 'maintien') return { deficit: 0, proteinPerKg: 1.6 };
  if (body === 'prise') return { deficit: -Math.max(150, Math.min(350, Math.round((GAIN_PCT / 100) * w * KCAL_PER_KG / 7 / 10) * 10)), proteinPerKg: 1.8 };
  const pct = (LOSS_PACES[pace] || LOSS_PACES.modere).pct;
  return { deficit: Math.max(200, Math.min(750, Math.round((pct / 100) * w * KCAL_PER_KG / 7 / 10) * 10)), proteinPerKg: 1.9 };
}

export function defaultSettings() {
  return {
    // renseigné au premier lancement (écran « Ton point de départ »)
    profile: { name: null, heightCm: null, startWeight: null, startBf: null, refWeight: null, refBf: null, age: null, sex: null },
    nutrition: { formula: 'katch', activity: 1.55, deficit: 450, proteinPerKg: 1.9, fatPerKg: 0.8, fiberPer1000: 14, waterMl: 3000, kcalTolerance: 10, tdeeOverride: null, override: {} },
    steps: { goal: 10000 },
    running: { refDist: null, refTime: null, refDate: null, hrMax: null, hrRest: null },
    bike: { ftp: null },
    swim: { css: null, t400: null, t200: null },
    status: { success: 80, partial: 50 },
    goals: { weeklyLossKg: null, pace: 'modere', targetWeight: null },
    overrides: {},
    subs: {},
    track: {},   // suivi à la carte : false = non suivi, date ISO = suivi à partir de ce jour
    habits: [],  // habitudes personnelles : { id, label, since, until }
    createdAt: new Date().toISOString(),
  };
}

// Fusion profonde des paramètres enregistrés avec les valeurs par défaut
// (permet d'ajouter de nouveaux réglages sans casser les anciens).
export function withDefaults(s) {
  const d = defaultSettings();
  const out = { ...d, ...(s || {}) };
  for (const k of ['profile', 'nutrition', 'steps', 'running', 'bike', 'swim', 'status', 'goals']) out[k] = { ...d[k], ...((s || {})[k] || {}) };
  out.nutrition.override = { ...((s || {}).nutrition?.override || {}) };
  out.overrides = { ...((s || {}).overrides || {}) };
  out.subs = { ...((s || {}).subs || {}) };
  out.track = { ...((s || {}).track || {}) };
  out.habits = Array.isArray((s || {}).habits) ? s.habits.filter((x) => x && x.id && x.label).map((x) => ({ ...x })) : [];
  return out;
}

export function computeTargets(settings) {
  const p = settings.profile;
  const n = settings.nutrition;
  const w = p.refWeight || p.startWeight || 75; // 75 kg : valeur neutre tant que le profil n'est pas rempli
  const bf = p.refBf ?? p.startBf;
  const lbm = bf != null ? w * (1 - bf / 100) : null;
  const lines = [];
  let bmr, formula;
  const mifflin = p.age && p.sex ? 10 * w + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'H' ? 5 : -161) : null;
  if (n.formula === 'mifflin' && mifflin) {
    bmr = mifflin; formula = 'Mifflin-St Jeor';
    lines.push(`Métabolisme de base (Mifflin-St Jeor) = 10 × ${w} kg + 6,25 × ${p.heightCm} cm − 5 × ${p.age} ans ${p.sex === 'H' ? '+ 5' : '− 161'} = ${Math.round(bmr)} kcal`);
  } else if (lbm) {
    bmr = 370 + 21.6 * lbm; formula = 'Katch-McArdle';
    lines.push(`Masse maigre = ${w} kg × (1 − ${bf} %) = ${round(lbm, 1)} kg`);
    lines.push(`Métabolisme de base (Katch-McArdle) = 370 + 21,6 × ${round(lbm, 1)} = ${Math.round(bmr)} kcal`);
  } else {
    bmr = 22 * w; formula = 'approximation 22 kcal/kg';
    lines.push(`Métabolisme de base ≈ 22 × ${w} kg = ${Math.round(bmr)} kcal`);
  }
  let tdee = bmr * n.activity;
  lines.push(`Dépense totale estimée = ${Math.round(bmr)} × ${String(n.activity).replace('.', ',')} (activité) = ${Math.round(tdee)} kcal`);
  if (n.tdeeOverride) {
    tdee = n.tdeeOverride;
    lines.push(`Dépense totale remplacée par ta valeur mesurée : ${Math.round(tdee)} kcal`);
  }
  const kcalRaw = Math.round((tdee - n.deficit) / 10) * 10;
  let kcalAuto = kcalRaw;
  // plancher de sécurité : jamais sous le métabolisme de base, ni sous 1 200 kcal (femme) / 1 500 kcal (homme)
  const floor = Math.ceil(Math.max(bmr, p.sex === 'F' ? 1200 : p.sex === 'H' ? 1500 : 1350) / 10) * 10;
  const floored = n.deficit > 0 && kcalAuto < floor;
  if (floored) kcalAuto = Math.min(floor, Math.round(tdee / 10) * 10);
  lines.push(n.deficit > 0 ? `Objectif = ${Math.round(tdee)} − ${n.deficit} kcal de déficit = ${kcalRaw} kcal` : n.deficit < 0 ? `Objectif = ${Math.round(tdee)} + ${-n.deficit} kcal de surplus = ${kcalAuto} kcal` : `Objectif = dépense totale (maintien) = ${kcalAuto} kcal`);
  if (floored) lines.push(`Plancher de sécurité : objectif relevé à ${kcalAuto} kcal pour ne pas descendre sous ton métabolisme de base. La perte sera un peu plus lente, mais durable.`);
  const o = n.override || {};
  const kcal = o.kcal || kcalAuto;
  const protein = o.protein || Math.round((n.proteinPerKg * w) / 5) * 5;
  const fat = o.fat || Math.round((n.fatPerKg * w) / 5) * 5;
  const carbsAuto = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4 / 5) * 5);
  const carbs = o.carbs || carbsAuto;
  const fiber = o.fiber || Math.round((n.fiberPer1000 * kcal) / 1000);
  lines.push(`Protéines = ${String(n.proteinPerKg).replace('.', ',')} g × ${w} kg ≈ ${protein} g · Lipides = ${String(n.fatPerKg).replace('.', ',')} g × ${w} kg ≈ ${fat} g`);
  lines.push(`Glucides = (${kcal} − ${protein} × 4 − ${fat} × 9) ÷ 4 ≈ ${carbsAuto} g · Fibres = ${n.fiberPer1000} g par 1000 kcal ≈ ${fiber} g`);
  const deficitEff = floored ? Math.max(0, Math.round(tdee - kcalAuto)) : n.deficit;
  const weeklyLoss = (deficitEff * 7) / KCAL_PER_KG;
  return {
    bmr: Math.round(bmr), formula, lbm: lbm ? round(lbm, 1) : null, mifflin: mifflin ? Math.round(mifflin) : null,
    tdee: Math.round(tdee), kcal, kcalAuto, protein, fat, carbs, fiber, waterMl: n.waterMl,
    deficit: n.deficit, deficitEff, floored, deficitPct: round((deficitEff / tdee) * 100, 0), weeklyLoss: round(weeklyLoss, 2),
    weeklyLossPct: round((weeklyLoss / w) * 100, 2),
    lines,
  };
}

// Totaux nutritionnels d'une journée : détail des aliments s'il existe,
// sinon totaux saisis directement.
export function dayNutrition(day, foodItems) {
  if (foodItems && foodItems.length) {
    const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    const meals = new Set();
    for (const f of foodItems) {
      t.kcal += f.kcal || 0; t.protein += f.protein || 0; t.carbs += f.carbs || 0; t.fat += f.fat || 0; t.fiber += f.fiber || 0;
      if (f.meal) meals.add(f.meal);
    }
    return { mode: 'detail', kcal: Math.round(t.kcal), protein: round(t.protein, 1), carbs: round(t.carbs, 1), fat: round(t.fat, 1), fiber: round(t.fiber, 1), meals: day?.meals || meals.size, items: foodItems.length };
  }
  const d = day || {};
  const has = d.kcalIn > 0;
  return { mode: 'totaux', kcal: has ? d.kcalIn : null, protein: d.protein ?? null, carbs: d.carbs ?? null, fat: d.fat ?? null, fiber: d.fiber ?? null, meals: d.meals ?? null, items: 0 };
}

export function nutritionRespected(nut, targets, tolerancePct) {
  if (!(nut.kcal > 0)) return false;
  const tol = (tolerancePct ?? 10) / 100;
  const kcalOk = Math.abs(nut.kcal - targets.kcal) <= targets.kcal * tol;
  const protOk = (nut.protein || 0) >= targets.protein * 0.9;
  return kcalOk && protOk;
}

// Tendance lissée (moyenne exponentielle tenant compte des jours manquants).
// tau en jours : plus grand = plus lisse.
export function trend(points, tau = 7) {
  const pts = points.filter((p) => Number.isFinite(p.y)).sort((a, b) => (a.x < b.x ? -1 : 1));
  const out = [];
  let prev = null;
  for (const p of pts) {
    if (!prev) {
      prev = { x: p.x, y: p.y };
    } else {
      const dtd = Math.max(0, diffDays(prev.x, p.x));
      const alpha = 1 - Math.exp(-dtd / tau);
      prev = { x: p.x, y: prev.y + alpha * (p.y - prev.y) };
    }
    out.push({ x: p.x, y: prev.y, raw: p.y });
  }
  return out;
}

export function trendAt(trendPts, iso) {
  let last = null;
  for (const p of trendPts) {
    if (p.x <= iso) last = p; else break;
  }
  return last;
}

// Estimation de la dépense réelle à partir des apports saisis et de
// l'évolution de la tendance de poids sur une fenêtre de N jours.
export function adaptiveTdee({ days, foodByDate, body, today, windowDays = 21 }) {
  const start = addDays(today, -windowDays);
  const end = addDays(today, -1);
  const kcals = [];
  for (let i = 0; i < windowDays; i++) {
    const d = addDays(start, i);
    const nut = dayNutrition(days.get(d), foodByDate.get(d));
    if (nut.kcal > 0) kcals.push(nut.kcal);
  }
  const weights = [...body.values()].filter((b) => b.weight > 0).map((b) => ({ x: b.date, y: b.weight }));
  const inWindow = weights.filter((p) => p.x >= start && p.x <= end);
  const result = { ok: false, loggedDays: kcals.length, weighIns: inWindow.length, windowDays, needDays: 14, needWeighIns: 6 };
  if (kcals.length < 14 || inWindow.length < 6) return result;
  const tr = trend(weights, 7);
  const a = trendAt(tr, inWindow[0].x);
  const b = trendAt(tr, inWindow[inWindow.length - 1].x);
  const span = diffDays(inWindow[0].x, inWindow[inWindow.length - 1].x);
  if (!a || !b || span < 10) return { ...result, reason: 'Pesées trop rapprochées' };
  const avgIn = mean(kcals);
  const deltaKg = b.y - a.y;
  const tdee = avgIn - (deltaKg * KCAL_PER_KG) / span;
  return { ...result, ok: true, tdee: Math.round(tdee / 10) * 10, avgIn: Math.round(avgIn), deltaKg: round(deltaKg, 2), span };
}

export const MEALS = [
  { key: 'petit-dejeuner', label: 'Petit-déjeuner' },
  { key: 'dejeuner', label: 'Déjeuner' },
  { key: 'collation', label: 'Collation' },
  { key: 'diner', label: 'Dîner' },
];

// Bibliothèque de départ : valeurs moyennes indicatives pour 100 g (tables
// nutritionnelles usuelles, arrondies). Modifiables : vérifie tes emballages.
export const SEED_FOODS = [
  ['Blanc de poulet cuit', 150, 30, 0, 3, 0, 150],
  ['Steak haché 5 % MG (cru)', 125, 21, 0, 5, 0, 125],
  ['Thon au naturel égoutté', 115, 26, 0, 1, 0, 100],
  ['Saumon cuit', 205, 22, 0, 13, 0, 125],
  ['Jambon blanc découenné', 115, 21, 1, 3, 0, 40],
  ['Œuf entier', 140, 12.5, 0.7, 9.7, 0, 60],
  ['Skyr nature', 62, 11, 4, 0.2, 0, 150],
  ['Fromage blanc 0 %', 46, 7.5, 4, 0.2, 0, 150],
  ['Lait demi-écrémé', 46, 3.3, 4.8, 1.6, 0, 250],
  ['Emmental', 380, 28, 0, 30, 0, 30],
  ['Whey protéine (poudre, vérifie ton étiquette)', 380, 75, 7, 6, 0, 30],
  ['Flocons d’avoine', 370, 13, 59, 7, 10, 60],
  ['Pain complet', 245, 9, 41, 3, 7, 60],
  ['Riz basmati cuit', 130, 2.8, 28, 0.3, 0.4, 200],
  ['Riz complet cuit', 123, 2.7, 24, 1, 1.6, 200],
  ['Pâtes cuites', 155, 5.5, 30, 0.9, 1.8, 200],
  ['Quinoa cuit', 120, 4.4, 19, 1.9, 2.8, 150],
  ['Pomme de terre cuite', 85, 2, 18, 0.1, 1.8, 250],
  ['Patate douce cuite', 90, 2, 17, 0.2, 3.3, 200],
  ['Lentilles cuites', 116, 9, 14, 0.4, 8, 200],
  ['Brocoli cuit', 35, 2.4, 4, 0.4, 3.3, 150],
  ['Haricots verts cuits', 30, 1.8, 4, 0.2, 3, 150],
  ['Banane', 90, 1.1, 20, 0.3, 2.6, 120],
  ['Pomme', 52, 0.3, 11.4, 0.2, 2.4, 150],
  ['Avocat', 160, 2, 2, 15, 6.7, 70],
  ['Amandes', 600, 21, 8, 50, 12, 30],
  ['Beurre de cacahuète', 600, 25, 13, 50, 6, 20],
  ['Huile d’olive', 900, 0, 0, 100, 0, 10],
  ['Chocolat noir 70 %', 580, 8, 34, 42, 11, 20],
].map(([name, kcal, protein, carbs, fat, fiber, portion], i) => ({ id: 'seed' + String(i + 1).padStart(2, '0'), name, kcal, protein, carbs, fat, fiber, portion, seed: true }));

export function itemFromFood(food, grams) {
  const k = grams / 100;
  return {
    name: food.name, qty: grams, foodId: food.id,
    kcal: Math.round(food.kcal * k), protein: round(food.protein * k, 1), carbs: round(food.carbs * k, 1), fat: round(food.fat * k, 1), fiber: round((food.fiber || 0) * k, 1),
  };
}
