// Outils du journal alimentaire : quantités modifiables, aliments habituels
// d'un repas, reprise d'un repas précédent, repas enregistrés.
import { round, addDays } from './util.js';

const FIELDS = ['kcal', 'protein', 'carbs', 'fat', 'fiber'];

// Valeurs pour 100 g d'un aliment du journal (stockées depuis la v1.7, sinon recalculées).
export function basisOf(item) {
  if (item?.per100) return item.per100;
  if (!(item?.qty > 0)) return null;
  const k = 100 / item.qty;
  return Object.fromEntries(FIELDS.map((f) => [f, (item[f] || 0) * k]));
}

// Ligne de journal pour une quantité donnée d'un aliment (valeurs pour 100 g).
export function logItem(food, grams) {
  const k = grams / 100;
  const per100 = Object.fromEntries(FIELDS.map((f) => [f, food[f] || 0]));
  return {
    name: food.name, qty: grams, foodId: food.id || null, per100,
    kcal: Math.round(per100.kcal * k), protein: round(per100.protein * k, 1), carbs: round(per100.carbs * k, 1), fat: round(per100.fat * k, 1), fiber: round(per100.fiber * k, 1),
  };
}

// Même aliment, nouvelle quantité (null si la ligne n'a pas de quantité, ex. saisie libre).
export function rescaleItem(item, grams) {
  const b = basisOf(item);
  if (!b || !(grams > 0)) return null;
  const k = grams / 100;
  return { ...item, qty: grams, per100: b, kcal: Math.round(b.kcal * k), protein: round(b.protein * k, 1), carbs: round(b.carbs * k, 1), fat: round(b.fat * k, 1), fiber: round(b.fiber * k, 1) };
}

// Pas du bouton +/− selon la quantité
export function stepFor(qty) {
  return qty < 50 ? 5 : qty < 200 ? 10 : qty < 500 ? 25 : 50;
}

export function foodKey(it) {
  return String(it.foodId || it.name || '').toLowerCase();
}

// Même clé pour un aliment (bibliothèque, Ciqual, produit) que pour ses lignes dans le journal
export function foodKeyOf(food) {
  return String(food.id || food.name || '').toLowerCase();
}

// Aliment « pour 100 g » reconstruit depuis une ligne du journal (ou la bibliothèque si elle existe encore).
export function foodFromItem(it, foods) {
  const lib = it.foodId && foods ? foods.get(it.foodId) : null;
  if (lib) return { ...lib, id: lib.id || it.foodId, lastQty: it.qty || null };
  const b = basisOf(it);
  if (!b) return null;
  return { id: it.foodId || null, name: it.name, kcal: Math.round(b.kcal), protein: round(b.protein, 1), carbs: round(b.carbs, 1), fat: round(b.fat, 1), fiber: round(b.fiber, 1), lastQty: it.qty };
}

const byRecent = (a, b) => ((a.createdAt || a.date || '') < (b.createdAt || b.date || '') ? 1 : -1);

// Aliments récemment utilisés (tous repas confondus), le plus récent d'abord.
export function recentFoods(log, foods, limit = 15) {
  const seen = new Set();
  const out = [];
  for (const it of [...log].sort(byRecent)) {
    const key = foodKey(it);
    if (!key || seen.has(key)) continue;
    const f = foodFromItem(it, foods);
    if (!f) continue;
    seen.add(key);
    out.push(f);
    if (out.length >= limit) break;
  }
  return out;
}

// Aliments habituels d'un repas : les plus souvent saisis à ce repas sur la période, avec leur dernière quantité.
export function mealHabits(log, meal, foods, { today, days = 60, limit = 12 } = {}) {
  const from = today ? addDays(today, -days) : '';
  const stats = new Map();
  for (const it of [...log].sort(byRecent)) {
    if (it.meal !== meal || (from && it.date < from)) continue;
    const key = foodKey(it);
    if (!key) continue;
    let s = stats.get(key);
    if (!s) { const f = foodFromItem(it, foods); if (!f) continue; s = { food: f, count: 0, dates: new Set() }; stats.set(key, s); }
    if (!s.dates.has(it.date)) { s.dates.add(it.date); s.count++; }
  }
  return [...stats.values()].sort((a, b) => b.count - a.count).slice(0, limit).map((s) => ({ ...s.food, count: s.count }));
}

// Dernière journée (avant `date`) où ce repas a été saisi.
export function lastMeal(log, date, meal) {
  let best = null;
  for (const it of log) {
    if (it.meal !== meal || !(it.date < date)) continue;
    if (!best || it.date > best) best = it.date;
  }
  if (!best) return null;
  return { date: best, items: log.filter((it) => it.meal === meal && it.date === best).sort((a, b) => ((a.createdAt || '') < (b.createdAt || '') ? -1 : 1)) };
}

// Copie d'une ligne pour un autre jour / repas (sans identifiant ni horodatage).
export function cloneItem(it, date, meal) {
  const { id, updatedAt, createdAt, ...rest } = it;
  return { ...rest, date, meal, createdAt: new Date().toISOString() };
}

export function sumItems(items) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const it of items) for (const f of FIELDS) t[f] += it[f] || 0;
  return { kcal: Math.round(t.kcal), protein: round(t.protein, 1), carbs: round(t.carbs, 1), fat: round(t.fat, 1), fiber: round(t.fiber, 1) };
}

// Quantité proposée par défaut pour un ajout en un geste
export function defaultQty(food) {
  return food.lastQty || food.portion || 100;
}
