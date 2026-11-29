// Bases alimentaires : Open Food Facts (produits du commerce, en ligne),
// table Ciqual de l'ANSES (aliments génériques, intégrée si disponible) et
// mesures courantes pour saisir les quantités rapidement.

import { round } from './util.js';

const OFF = 'https://world.openfoodfacts.org';
const OFF_SEARCH = 'https://search.openfoodfacts.org/search'; // moteur de recherche plein texte d'Open Food Facts
const FIELDS = 'code,product_name,product_name_fr,generic_name_fr,brands,quantity,serving_size,serving_quantity,nutriments,nutriscore_grade,image_front_small_url';

function num(v) {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

// Convertit un produit Open Food Facts en aliment de la bibliothèque (valeurs pour 100 g).
export function fromOff(p) {
  if (!p) return null;
  const n = p.nutriments || {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === null && num(n.energy_100g) !== null) kcal = num(n.energy_100g) / 4.184; // kJ -> kcal
  if (kcal === null) return null;
  const name = (p.product_name_fr || p.product_name || p.generic_name_fr || '').trim();
  if (!name) return null;
  const brand = String(p.brands || '').split(',')[0].trim();
  return {
    name: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} – ${brand}` : name,
    kcal: Math.round(kcal),
    protein: round(num(n.proteins_100g) ?? 0, 1),
    carbs: round(num(n.carbohydrates_100g) ?? 0, 1),
    fat: round(num(n.fat_100g) ?? 0, 1),
    fiber: round(num(n.fiber_100g) ?? 0, 1),
    portion: num(p.serving_quantity) || null,
    portionLabel: p.serving_size || null,
    packageLabel: p.quantity || null,
    barcode: p.code || null,
    nutriscore: ['a', 'b', 'c', 'd', 'e'].includes(p.nutriscore_grade) ? p.nutriscore_grade.toUpperCase() : null,
    image: p.image_front_small_url || null,
    source: 'Open Food Facts',
  };
}

async function getJson(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (res.status === 429) throw new Error('Trop de recherches d’affilée sur Open Food Facts : patiente une minute.');
    if (!res.ok) throw new Error(`Open Food Facts indisponible (${res.status})`);
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Open Food Facts ne répond pas (connexion lente ?)');
    if (e instanceof TypeError) {
      throw new Error(typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'Pas de connexion internet : ta bibliothèque et les aliments génériques restent disponibles.'
        : 'Open Food Facts ne répond pas pour le moment. Ta bibliothèque et les aliments génériques restent disponibles.');
    }
    throw e;
  } finally {
    clearTimeout(t);
  }
}

// Recherche par nom, produits vendus en France, les plus scannés d'abord.
// 1) le moteur de recherche renvoie les codes des produits (rapide et fiable) ;
// 2) une seule requête récupère leurs valeurs nutritionnelles.
// En secours : l'ancienne recherche d'Open Food Facts.
export async function searchOff(query, { page = 1, pageSize = 12 } = {}) {
  const clean = query.trim().replace(/[^\p{L}\p{N}\s'%.,-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return { count: 0, items: [] };
  let codes = null;
  let count = 0;
  try {
    const q = encodeURIComponent(`${clean} countries:"en:france"`);
    const d = await getJson(`${OFF_SEARCH}?q=${q}&langs=fr&page=${page}&page_size=${pageSize}&sort_by=-unique_scans_n&fields=code`, 12000);
    codes = (d.hits || []).map((x) => String(x.code || '')).filter((c) => /^\d{6,14}$/.test(c));
    count = d.count || codes.length;
  } catch { codes = null; }
  if (codes) {
    if (!codes.length) return { count: 0, items: [] };
    // fiches produit : service rapide et fiable d'Open Food Facts (les recherches « lourdes » sont souvent saturées)
    const res = await Promise.allSettled(codes.slice(0, 10).map((c) => getJson(`${OFF}/api/v2/product/${c}.json?fields=${FIELDS}`, 12000)));
    const items = res.map((r) => (r.status === 'fulfilled' && r.value?.status === 1 ? fromOff(r.value.product) : null)).filter(Boolean);
    if (!items.length && res.every((r) => r.status === 'rejected')) throw res[0].reason;
    return { count, items };
  }
  const q = encodeURIComponent(clean);
  const url = `${OFF}/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page=${page}&page_size=${pageSize}`
    + `&sort_by=unique_scans_n&tagtype_0=countries&tag_contains_0=contains&tag_0=france&lc=fr&fields=${FIELDS}`;
  const data = await getJson(url, 20000);
  return {
    count: data.count || 0,
    items: (data.products || []).map(fromOff).filter(Boolean),
  };
}

// Fiche produit par code-barres (EAN-13, EAN-8, UPC).
export async function productByBarcode(code) {
  const clean = String(code).replace(/\D/g, '');
  if (clean.length < 8) throw new Error('Code-barres incomplet');
  const data = await getJson(`${OFF}/api/v2/product/${clean}.json?fields=${FIELDS}`);
  if (data.status !== 1 || !data.product) return null;
  return fromOff(data.product);
}

// ------------------------------------------------------------------ mesures courantes
// Repères de quantité (poids moyens usuels) pour saisir sans balance.
export const MEASURES = [
  { label: '1 c. à café', g: 5 },
  { label: '1 c. à soupe', g: 15 },
  { label: '1 c. à soupe d’huile', g: 10 },
  { label: '1 noix de beurre', g: 10 },
  { label: '1 poignée', g: 30 },
  { label: '1 tranche de pain', g: 35 },
  { label: '1 œuf moyen', g: 55 },
  { label: '1 yaourt', g: 125 },
  { label: '1 fruit moyen', g: 150 },
  { label: '1 verre', g: 200 },
  { label: '1 bol', g: 300 },
  { label: '1 steak / filet', g: 125 },
  { label: '1 assiette de féculents cuits', g: 250 },
  { label: '1 assiette de légumes', g: 200 },
];

// ------------------------------------------------------------------ table Ciqual (si intégrée)
let ciqualPromise = null;
export function loadCiqual() {
  if (!ciqualPromise) {
    ciqualPromise = fetch('data/ciqual.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d && Array.isArray(d.foods) ? d : null))
      .catch(() => null);
  }
  return ciqualPromise;
}

export function normalize(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Recherche « tous les mots » avec un léger bonus pour les noms qui commencent par la requête.
const normCache = new WeakMap();
export function localSearch(list, query, limit = 40) {
  const q = normalize(query);
  if (!q) return list.slice(0, limit);
  const words = q.split(' ');
  const scored = [];
  for (const f of list) {
    let n = normCache.get(f);
    if (n === undefined) { n = normalize(f.name); normCache.set(f, n); }
    if (!words.every((w) => n.includes(w))) continue;
    let score = n.startsWith(q) ? 0 : n.includes(' ' + words[0]) || n.startsWith(words[0]) ? 1 : 2;
    score += n.length / 200;
    scored.push([score, f]);
  }
  scored.sort((a, b) => a[0] - b[0]);
  return scored.slice(0, limit).map((x) => x[1]);
}
