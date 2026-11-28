// Programme d'entraînement : généré de façon déterministe à partir de la
// configuration de l'utilisateur (date de début, durée ou date de course,
// nombre de séances par sport, niveaux, objectif). Rien n'est stocké : seules
// la configuration et les séances déplacées le sont dans les paramètres.
// Le programme « classique » (5 muscu + 3 courses, 18 semaines, départ le
// 29 novembre 2026) est conservé tel quel quand la configuration correspond.

import { addDays, diffDays, weekday, parseISO } from './util.js';
import { SESSIONS } from './exercises.js';

// ------------------------------------------------------------------ état courant (liaisons vivantes)
export let START = '2026-11-29';
export let END = '2027-04-04';
export let TOTAL_DAYS = 127;
export let WEEKS_COUNT = 18;
export let WEEK1 = '2026-11-30';
export let WEEKS = {};
export let RUNS = {};
export let BLOCS = {};
export let TEMPLATE = {};
export let TEMPLATE_RATIONALE = [];
export let PROGRAM = null; // configuration normalisée
export let IS_CLASSIC = true;
let PHOTO_DAYS = new Set();

export function dayIndex(iso) {
  return diffDays(START, iso);
}
export function inProgram(iso) {
  const i = dayIndex(iso);
  return i >= 0 && i < TOTAL_DAYS;
}
export function weekOf(iso) {
  const i = dayIndex(iso);
  if (i < 0 || i >= TOTAL_DAYS) return null;
  if (iso < WEEK1) return 0;
  return Math.floor(diffDays(WEEK1, iso) / 7) + 1;
}
export function weekStart(n) {
  return n === 0 ? START : addDays(WEEK1, (n - 1) * 7);
}
export function weekEnd(n) {
  if (n === 0) return WEEK1 > START ? addDays(WEEK1, -1) : START;
  const e = addDays(weekStart(n), 6);
  return e > END ? END : e;
}
export function weekDates(n) {
  const out = [];
  if (n === 0 && WEEK1 === START) return [];
  for (let d = weekStart(n); d <= weekEnd(n); d = addDays(d, 1)) out.push(d);
  return out;
}

// ------------------------------------------------------------------ blocs
const CLASSIC_BLOCS = {
  1: { name: 'Adaptation', weeks: [1, 4], color: 'var(--c-blue)', goal: 'Apprendre les mouvements, habituer tendons et articulations à 8 séances par semaine, installer la routine. Charges volontairement confortables.' },
  2: { name: 'Hypertrophie', weeks: [5, 8], color: 'var(--c-aqua)', goal: 'Augmenter progressivement le volume (8-12 répétitions) pour construire du muscle malgré le déficit. Introduction du travail au seuil en course.' },
  3: { name: 'Force', weeks: [9, 12], color: 'var(--c-orange)', goal: 'Charges plus lourdes sur les mouvements principaux (4-6 répétitions) ; VMA en course. Tests intermédiaires en semaine 12.' },
  4: { name: 'Intensification', weeks: [13, 16], color: 'var(--c-magenta)', goal: 'Séries lourdes suivies de séries de retour, seuil long et VMA longue. Volume de course maximal.' },
  5: { name: 'Pic & bilan', weeks: [17, 18], color: 'var(--c-violet)', goal: 'Dernière semaine chargée puis affûtage : volume réduit, intensité maintenue, tests finaux.' },
};

const g = (sets, reps, rpe, label) => ({ sets, reps, rpe, label });

// Prescriptions de musculation par semaine et par rôle d'exercice.
// RPE = effort perçu sur 10 (RPE 7 = il te reste ~3 répétitions en réserve).
const CLASSIC_WEEKS = {
  0: { bloc: 1, type: 'start', title: 'Jour 0 · Bilan de départ', note: 'Mesures, photos et paramètres. Aucune séance : on démarre lundi.' },
  1: { bloc: 1, type: 'build', title: 'Mise en route', note: 'Charges confortables et technique parfaite. Finis chaque série avec 3 à 4 répétitions en réserve. Les courbatures des premiers jours sont normales : elles diminuent dès la semaine 2.',
    lift: { main: [g(2, '8', '6')], sec: [g(2, '10', '6')], acc: [g(2, '12', '6-7')], core: [g(2, '30 s', '—')] } },
  2: { bloc: 1, type: 'build', title: 'Montée en volume', note: 'Une série de plus sur la plupart des exercices. Garde 3 répétitions en réserve.',
    lift: { main: [g(3, '8', '7')], sec: [g(3, '10', '7')], acc: [g(2, '12', '7')], core: [g(2, '30 s', '—')] } },
  3: { bloc: 1, type: 'build', title: 'Première semaine pleine', note: 'Volume complet du bloc. Augmente les charges si toutes les séries de la semaine 2 étaient faciles.',
    lift: { main: [g(3, '6-8', '7-8')], sec: [g(3, '8-10', '7-8')], acc: [g(3, '10-12', '8')], core: [g(3, '30 s', '—')] } },
  4: { bloc: 1, type: 'deload', title: 'Récupération + test 5 km', note: 'Semaine allégée (Noël) : environ −10 % sur les charges et moins de séries. Objectif : récupérer et réussir ton test 5 km de référence.',
    lift: { main: [g(2, '6', '6')], sec: [g(2, '8', '6')], acc: [g(2, '10', '6')], core: [g(2, '30 s', '—')] } },
  5: { bloc: 2, type: 'build', title: 'Hypertrophie · entrée', note: 'Nouvelles fourchettes de répétitions. Choisis des charges qui te laissent 3 répétitions en réserve en fin de série.',
    lift: { main: [g(3, '6-8', '7')], sec: [g(3, '8-12', '7')], acc: [g(3, '10-15', '7-8')], core: [g(3, '40 s', '—')] } },
  6: { bloc: 2, type: 'build', title: 'Hypertrophie · progression', note: 'Une série de plus sur les mouvements principaux. Progression en double : d’abord les répétitions, puis la charge.',
    lift: { main: [g(4, '6-8', '7-8')], sec: [g(3, '8-12', '8')], acc: [g(3, '10-15', '8')], core: [g(3, '40 s', '—')] } },
  7: { bloc: 2, type: 'build', title: 'Hypertrophie · surcharge', note: 'Semaine la plus dure du bloc : 1 à 2 répétitions en réserve. Si la fatigue s’accumule, retire une série sur les accessoires.',
    lift: { main: [g(4, '6-8', '8')], sec: [g(4, '8-12', '8-9')], acc: [g(3, '10-15', '9')], core: [g(3, '40 s', '—')] } },
  8: { bloc: 2, type: 'deload', title: 'Récupération', note: 'Semaine allégée : charges à −10 %, moitié moins de séries. Profite-en pour bien dormir.',
    lift: { main: [g(2, '6', '6')], sec: [g(2, '10', '6')], acc: [g(2, '12', '6')], core: [g(2, '40 s', '—')] } },
  9: { bloc: 3, type: 'build', title: 'Force · entrée', note: 'Répétitions plus basses et charges plus lourdes sur les mouvements principaux. Repos complets : 3 minutes.',
    lift: { main: [g(4, '5', '7')], sec: [g(3, '6-10', '7-8')], acc: [g(3, '10-12', '8')], core: [g(3, '45 s', '—')] } },
  10: { bloc: 3, type: 'build', title: 'Force · progression', note: 'Ajoute un peu de charge sur les mouvements principaux si la semaine 9 était à RPE 7.',
    lift: { main: [g(4, '4-6', '8')], sec: [g(3, '6-10', '8')], acc: [g(3, '10-12', '8')], core: [g(3, '45 s', '—')] } },
  11: { bloc: 3, type: 'build', title: 'Force · surcharge', note: 'Semaine la plus lourde du bloc. Technique irréprochable avant tout, pareur conseillé au développé couché.',
    lift: { main: [g(5, '4-5', '8')], sec: [g(4, '6-10', '8')], acc: [g(3, '10-12', '8-9')], core: [g(3, '45 s', '—')] } },
  12: { bloc: 3, type: 'test', title: 'Récupération + tests intermédiaires', note: 'Volume réduit. Sur les mouvements principaux : une série test de 3 à 5 répétitions à RPE 8-9 (l’application estime ton 1RM), puis 2 séries légères. Test 5 km mercredi.',
    lift: { main: [g(1, '3-5', '8-9', 'Série test'), g(2, '5', '6', 'Séries de retour (−15 %)')], sec: [g(2, '8', '6')], acc: [g(2, '10', '6')], core: [g(2, '45 s', '—')] } },
  13: { bloc: 4, type: 'build', title: 'Intensification · entrée', note: 'Retour au volume avec des charges calées sur tes tests de la semaine 12.',
    lift: { main: [g(4, '5', '7-8')], sec: [g(3, '8-10', '8')], acc: [g(3, '12-15', '8')], core: [g(3, '45-60 s', '—')] } },
  14: { bloc: 4, type: 'build', title: 'Intensification · séries lourdes', note: 'Une série lourde de 3, puis 3 séries de retour plus légères (environ −10 %).',
    lift: { main: [g(1, '3', '8', 'Série lourde'), g(3, '5', '7', 'Séries de retour')], sec: [g(3, '8-10', '8')], acc: [g(3, '12-15', '8-9')], core: [g(3, '45-60 s', '—')] } },
  15: { bloc: 4, type: 'build', title: 'Intensification · surcharge', note: 'Semaine la plus exigeante du programme. Écoute l’indicateur de récupération : si il est bas, retire une série par exercice.',
    lift: { main: [g(1, '3', '8-9', 'Série lourde'), g(3, '5', '7-8', 'Séries de retour')], sec: [g(4, '8-10', '8-9')], acc: [g(3, '12-15', '9')], core: [g(3, '45-60 s', '—')] } },
  16: { bloc: 4, type: 'deload', title: 'Récupération', note: 'Dernière semaine allégée avant le pic. Charges à −10 %, séries réduites.',
    lift: { main: [g(2, '5', '6')], sec: [g(2, '8', '6')], acc: [g(2, '12', '6')], core: [g(2, '45 s', '—')] } },
  17: { bloc: 5, type: 'build', title: 'Pic', note: 'Intensité maximale, volume modéré : une série lourde de 2-3 répétitions puis 2 séries de retour.',
    lift: { main: [g(1, '2-3', '8-9', 'Série lourde'), g(2, '4', '7-8', 'Séries de retour')], sec: [g(3, '6-8', '8')], acc: [g(2, '10-12', '8')], core: [g(2, '45-60 s', '—')] } },
  18: { bloc: 5, type: 'test', title: 'Affûtage & tests finaux', note: 'Volume réduit, tests de force sur les mouvements principaux (3 à 5 répétitions à RPE 9), test 5 km final dimanche 4 avril.',
    lift: { main: [g(1, '3-5', '9', 'Série test finale'), g(1, '5', '6', 'Série de retour')], sec: [g(2, '6-8', '7')], acc: [g(2, '10', '7')], core: [g(2, '45 s', '—')] } },
};

export const WEEK_TYPE_LABEL = { start: 'Départ', build: 'Charge', deload: 'Récupération', test: 'Tests', taper: 'Affûtage', race: 'Course' };

// ------------------------------------------------------------------ course
// Blocs d'une séance : { steady:{min}, zone } | { reps, work:{min|sec|m}, rec:{min|sec, how}, zone, sets?, between? } | { test:{km} }
const WARM_Q = { min: 15, text: '15 min en endurance fondamentale, quelques gammes (montées de genoux, talons-fesses) puis 3 accélérations progressives de 15 s.' };
const COOL_Q = { min: 10, text: '10 min de footing très lent, puis 3 à 5 min de marche.' };
const WARM_EF = { min: 5, text: '5 premières minutes très lentes, presque en trottinant.' };
const COOL_WALK = { min: 5, text: '5 min de marche puis étirements des mollets.', walk: true };

function ef(min, { strides = 0, alt, objective } = {}) {
  const blocks = [{ steady: { min: min - 5 }, zone: 'E' }];
  if (strides) blocks.push({ reps: strides, work: { sec: 20 }, rec: { sec: 60, how: 'marche' }, zone: 'R', label: 'Lignes droites' });
  return {
    kind: 'EF', type: 'Endurance fondamentale', title: `Endurance fondamentale · ${min} min${strides ? ` + ${strides} lignes droites` : ''}`,
    objective: objective || 'Développer ta base aérobie (cœur, capillaires, mitochondries) sans fatigue : c’est la séance qui rend toutes les autres possibles. Elle doit rester vraiment facile.',
    warmup: WARM_EF, blocks, cooldown: COOL_WALK, alt,
  };
}
function sl(min, { finish, objective } = {}) {
  const blocks = finish
    ? [{ steady: { min: min - 5 - finish }, zone: 'E' }, { steady: { min: finish }, zone: 'M', label: 'Fin à allure tempo' }]
    : [{ steady: { min: min - 5 }, zone: 'E' }];
  return {
    kind: 'SL', type: 'Sortie longue', title: `Sortie longue · ${min} min${finish ? ` dont ${finish} min tempo` : ''}`,
    objective: objective || (finish ? 'Allonger ton endurance et apprendre à accélérer en fin de sortie, jambes fatiguées.' : 'Allonger progressivement ta durée de course : endurance, économie de course et solidité des tendons.'),
    warmup: WARM_EF, blocks, cooldown: COOL_WALK,
    notes: 'Emporte de l’eau au-delà de 60 min. Allure de conversation du début à la fin' + (finish ? ', sauf la partie tempo.' : '.'),
  };
}
function q(type, title, objective, blocks, extra = {}) {
  return { kind: 'Q', type, title, objective, warmup: WARM_Q, blocks, cooldown: COOL_Q, ...extra };
}
function test5k(kind, extra = {}) {
  return {
    kind, type: 'Test', isTest: true, title: 'Test chrono 5 km',
    objective: 'Mesurer ton niveau pour recalculer tes allures d’entraînement et suivre ta progression. Enregistre ce test avec le type « Test » : tes allures sont mises à jour automatiquement.',
    warmup: WARM_Q, blocks: [{ test: { km: 5 }, label: 'Test 5 km' }], cooldown: COOL_Q,
    notes: 'Parcours plat et connu. Pars prudemment (le premier km ne doit pas être le plus rapide), accélère après 3 km. Si 5 km est encore trop long pour toi, fais un 3 km : l’application calcule aussi tes allures à partir de cette distance.',
    ...extra,
  };
}

const CLASSIC_RUNS = {
  1: {
    EF: ef(25, { alt: 'Si 25 min en continu sont difficiles : 5 × (4 min de course + 1 min de marche).' }),
    Q: q('Lignes droites', 'Footing + 4 lignes droites', 'Première prise de contact avec la vitesse, sans fatigue : coordination et foulée.',
      [{ steady: { min: 15 }, zone: 'E' }, { reps: 4, work: { sec: 15 }, rec: { sec: 45, how: 'marche' }, zone: 'R', label: 'Lignes droites' }],
      { warmup: WARM_EF, cooldown: { min: 5, text: '5 min de footing très lent puis marche.' } }),
    SL: sl(35, { objective: 'Première sortie un peu plus longue : reste très facile, la marche est autorisée si besoin.' }),
  },
  2: {
    EF: ef(30),
    Q: q('Fartlek', 'Fartlek · 6 × 1 min', 'Habituer progressivement le corps à des changements d’allure, sans chronomètre strict.',
      [{ reps: 6, work: { min: 1 }, rec: { sec: 90, how: 'trot' }, zone: 'T' }], { warmup: { min: 12, text: '12 min en endurance fondamentale.' }, cooldown: { min: 8, text: '8 min de footing très lent puis marche.' } }),
    SL: sl(40),
  },
  3: {
    EF: ef(30, { strides: 4 }),
    Q: q('Fractionné', 'Fractionné · 5 × 2 min', 'Premier vrai travail au seuil : apprendre l’allure « confortablement difficile ».',
      [{ reps: 5, work: { min: 2 }, rec: { sec: 90, how: 'trot' }, zone: 'T' }], { warmup: { min: 12, text: '12 min en endurance fondamentale puis 3 accélérations progressives.' }, cooldown: { min: 8, text: '8 min de footing très lent puis marche.' } }),
    SL: sl(45),
  },
  4: { EF: ef(25), Q: test5k('Q'), SL: sl(35, { objective: 'Sortie de récupération : courte et facile, semaine allégée.' }) },
  5: {
    EF: ef(35),
    Q: q('Seuil', 'Seuil · 3 × 6 min', 'Élever ton seuil (l’allure que tu tiens longtemps sans t’asphyxier). Récupérations courtes, effort régulier.',
      [{ reps: 3, work: { min: 6 }, rec: { min: 2, how: 'trot' }, zone: 'T' }]),
    SL: sl(50),
  },
  6: {
    EF: ef(35, { strides: 6 }),
    Q: q('VMA courte', 'VMA courte · 2 × (8 × 30 s / 30 s)', 'Développer ta VMA et ta capacité à courir vite avec un format court, facile à encaisser.',
      [{ sets: 2, reps: 8, work: { sec: 30 }, rec: { sec: 30, how: 'trot' }, between: { min: 3 }, zone: 'I' }]),
    SL: sl(55),
  },
  7: {
    EF: ef(40),
    Q: q('Seuil', 'Seuil · 3 × 8 min', 'Allonger les fractions au seuil.', [{ reps: 3, work: { min: 8 }, rec: { min: 2, how: 'trot' }, zone: 'T' }]),
    SL: sl(60),
  },
  8: {
    EF: ef(30),
    Q: q('Fartlek', 'Fartlek léger · 6 × 1 min', 'Garder du rythme pendant la semaine de récupération, sans fatigue.', [{ reps: 6, work: { min: 1 }, rec: { sec: 90, how: 'trot' }, zone: 'T' }]),
    SL: sl(45),
  },
  9: {
    EF: ef(40, { strides: 6 }),
    Q: q('VMA', 'VMA · 5 × 3 min', 'Travailler près de ta VMA sur des fractions moyennes : le cœur du gain de performance sur 5-10 km.',
      [{ reps: 5, work: { min: 3 }, rec: { sec: 150, how: 'trot' }, zone: 'I' }]),
    SL: sl(60),
  },
  10: {
    EF: ef(40),
    Q: q('Seuil', 'Seuil · 2 × 12 min', 'Tenir l’allure seuil plus longtemps.', [{ reps: 2, work: { min: 12 }, rec: { min: 3, how: 'trot' }, zone: 'T' }]),
    SL: sl(65, { finish: 10 }),
  },
  11: {
    EF: ef(45, { strides: 6 }),
    Q: q('VMA', 'VMA · 6 × 3 min', 'Une répétition de plus qu’en semaine 9.', [{ reps: 6, work: { min: 3 }, rec: { sec: 150, how: 'trot' }, zone: 'I' }]),
    SL: sl(70),
  },
  12: { EF: ef(30), Q: test5k('Q'), SL: sl(50, { objective: 'Sortie facile de récupération après le test.' }) },
  13: {
    EF: ef(45, { strides: 6 }),
    Q: q('Seuil', 'Seuil · 3 × 10 min', 'Seuil long, allures recalculées avec ton test de la semaine 12.', [{ reps: 3, work: { min: 10 }, rec: { min: 2, how: 'trot' }, zone: 'T' }]),
    SL: sl(70, { finish: 15 }),
  },
  14: {
    EF: ef(45),
    Q: q('VMA longue', 'VMA longue · 5 × 4 min', 'Fractions longues proches de la VMA : tolérance à l’effort intense.', [{ reps: 5, work: { min: 4 }, rec: { sec: 150, how: 'trot' }, zone: 'I' }]),
    SL: sl(75),
  },
  15: {
    EF: ef(45, { strides: 6 }),
    Q: q('Seuil continu', 'Seuil continu · 25 min', 'Tenir 25 minutes au seuil : excellente préparation au test final.', [{ steady: { min: 25 }, zone: 'T', label: 'Bloc continu' }]),
    SL: sl(80, { finish: 20 }),
  },
  16: {
    EF: ef(30),
    Q: q('VMA', 'VMA · 6 × 2 min', 'Rappel d’intensité pendant la semaine allégée.', [{ reps: 6, work: { min: 2 }, rec: { min: 2, how: 'trot' }, zone: 'I' }]),
    SL: sl(50),
  },
  17: {
    EF: ef(40, { strides: 6 }),
    Q: q('VMA', 'VMA · 5 × 1000 m', 'Fractions à allure 5 km ou légèrement plus vite : spécifique au test final.', [{ reps: 5, work: { m: 1000 }, rec: { min: 2, how: 'trot' }, zone: 'I' }]),
    SL: sl(70, { finish: 15 }),
  },
  18: {
    EF: ef(30, { strides: 4 }),
    Q: q('Rappel', 'Rappel · 4 × 1 min', 'Garder du tonus sans fatigue avant le test final.', [{ reps: 4, work: { min: 1 }, rec: { min: 2, how: 'trot' }, zone: 'I' }]),
    SL: test5k('SL', { title: 'Test final 5 km', objective: 'Le test qui conclut tes 18 semaines : compare-le à ton test de la semaine 4.' }),
  },
};

export const RUN_KIND_LABEL = { EF: 'Endurance', EF2: 'Endurance', EF3: 'Endurance', Q: 'Qualité', Q2: 'Qualité 2', SL: 'Sortie longue', RACE: 'Course objectif' };

// ------------------------------------------------------------------ mobilité
export const MOBILITY = {
  hanches: { name: 'Mobilité hanches & chevilles', min: 10, items: ['90/90 des hanches — 2 × 6 transitions', 'Étirement des fléchisseurs de hanche en fente — 2 × 30 s par côté', 'Genou au mur (chevilles) — 2 × 10 par côté', 'Squat profond tenu avec appui — 2 × 30 s', 'Pont fessier — 2 × 12'] },
  haut: { name: 'Mobilité épaules & haut du dos', min: 10, items: ['Rotations thoraciques à quatre pattes — 2 × 8 par côté', 'Chat-vache — 10 répétitions', 'Passages d’épaules avec bâton ou élastique — 2 × 12', 'Étirement des pectoraux contre un cadre de porte — 2 × 30 s par côté', 'Suspension passive à la barre — 2 × 20 à 30 s'] },
  coureur: { name: 'Retour au calme coureur', min: 10, items: ['Marche 3 à 5 min', 'Étirement des mollets jambe tendue puis fléchie — 2 × 30 s', 'Étirement des quadriceps debout — 2 × 30 s', 'Étirement doux des ischios — 2 × 30 s', 'Rouleau de massage mollets et quadriceps — 3 min'] },
  recup: { name: 'Récupération active', min: 25, items: ['Marche tranquille de 30 à 45 min (compte pour tes pas)', 'Rouleau de massage : quadriceps, fessiers, mollets, dos — 8 min', 'Mobilité des hanches (90/90, fente) — 5 min', 'Mobilité des épaules (rotations thoraciques) — 5 min', 'Respiration lente au sol, 5 à 6 respirations par minute — 3 min'] },
};

// Gabarit hebdomadaire (0 = dimanche). Les jours « doubles » combinent une
// course facile ou de qualité avec une séance du haut du corps, pour limiter
// les interférences avec les jambes.
const CLASSIC_TEMPLATE = {
  1: { lift: 'LA', run: null, mobility: 'hanches' },
  2: { lift: 'UA', run: 'EF', mobility: 'coureur' },
  3: { lift: 'UB', run: 'Q', mobility: 'coureur' },
  4: { lift: null, run: null, mobility: 'recup', rest: true },
  5: { lift: 'LB', run: null, mobility: 'hanches' },
  6: { lift: 'UC', run: null, mobility: 'haut' },
  0: { lift: null, run: 'SL', mobility: 'coureur' },
};

const CLASSIC_RATIONALE = [
  'Lundi jambes lourdes, mercredi qualité : 48 h séparent toujours la séance de jambes et la séance de course intense.',
  'Le footing facile du mardi et la séance de qualité du mercredi se combinent avec le haut du corps, qui n’interfère presque pas avec la course.',
  'Jeudi est un vrai jour de récupération après la journée la plus dure (qualité + haut du corps).',
  'La sortie longue du dimanche tombe 48 h après les jambes du vendredi.',
  'Jours doubles : fais la course en premier si c’est une séance de qualité, ou sépare les deux d’au moins 6 h.',
];

const HOLIDAYS = {
  '12-24': 'Réveillon de Noël', '12-25': 'Noël', '12-31': 'Saint-Sylvestre', '01-01': 'Jour de l’an',
};

const LEG_KEYS = new Set(['LA', 'LB', 'FA', 'FB', 'FC']);
const HARD_RUNS = new Set(['Q', 'Q2', 'SL', 'RACE']);

// Plan d'une journée, en tenant compte des séances déplacées (settings.overrides).
// override[date] = { lift: {key, week} | null, run: {kind, week} | null }
export function dayPlan(iso, settings) {
  const idx = dayIndex(iso);
  if (idx < 0 || idx >= TOTAL_DAYS) return null;
  const week = weekOf(iso);
  const wd = weekday(iso);
  const info = WEEKS[week] || WEEKS[0];
  let lift = null;
  let run = null;
  let mobility = 'hanches';
  let rest = false;
  if (week > 0) {
    const t = TEMPLATE[wd] || {};
    lift = t.lift ? { key: t.lift, week } : null;
    run = t.run ? { kind: t.run, week } : null;
    mobility = t.mobility || 'recup';
    rest = !!t.rest;
    // semaine de course : pas de jambes dans les 3 jours qui précèdent, rien le jour J
    if (info.type === 'race' && PROGRAM?.goal?.date) {
      const toRace = diffDays(iso, PROGRAM.goal.date);
      if (lift && (toRace === 0 || (toRace <= 3 && LEG_KEYS.has(lift.key)))) lift = null;
      if (iso === PROGRAM.goal.date) run = { kind: 'RACE', week };
      else if (run?.kind === 'SL' || run?.kind === 'RACE') run = null;
    }
  }
  const ov = settings?.overrides?.[iso];
  if (ov) {
    if ('lift' in ov) lift = ov.lift;
    if ('run' in ov) run = ov.run;
  }
  const runSpec = run ? RUNS[run.week]?.[run.kind] || null : null;
  if (run && !runSpec) run = null;
  const session = lift ? SESSIONS[lift.key] || null : null;
  if (lift && !session) lift = null;
  if (!lift && !run && week > 0) { mobility = 'recup'; rest = true; }
  if (week === 0) mobility = 'hanches';
  const measure = wd === 0 || idx === 0 || iso === END;
  const photos = PHOTO_DAYS.has(iso);
  const tasks = [];
  if (lift) tasks.push('lift');
  if (run) tasks.push('run');
  tasks.push('steps', 'kcal', 'nutrition', 'water', 'mobility');
  if (measure) tasks.push('measure');
  if (photos) tasks.push('photos');
  return {
    date: iso, index: idx, week, weekday: wd, bloc: info.bloc, weekType: info.type, weekInfo: info,
    lift, session, run, runSpec, mobility, mobilitySpec: MOBILITY[mobility], rest: rest && !lift && !run,
    measure, photos, holiday: HOLIDAYS[iso.slice(5)] || null, tasks,
    isStart: idx === 0, isEnd: iso === END,
    moved: !!ov,
  };
}

// Prescription d'un exercice pour une semaine donnée.
export function prescription(week, role) {
  const w = WEEKS[week];
  if (!w?.lift) return [];
  return w.lift[role] || w.lift.acc;
}

export function programProgress(today) {
  const idx = dayIndex(today);
  const elapsed = Math.max(0, Math.min(TOTAL_DAYS, idx + 1));
  return {
    elapsed: idx < 0 ? 0 : elapsed,
    remaining: idx < 0 ? TOTAL_DAYS : Math.max(0, TOTAL_DAYS - elapsed),
    pct: idx < 0 ? 0 : Math.min(100, (elapsed / TOTAL_DAYS) * 100),
    started: idx >= 0,
    finished: idx >= TOTAL_DAYS,
    dayNumber: idx,
  };
}

export function isPhotoDay(iso) {
  return PHOTO_DAYS.has(iso);
}
export function photoDays() {
  return [...PHOTO_DAYS].sort();
}
export function monthsOfProgram() {
  const months = [];
  let d = parseISO(START);
  const end = parseISO(END);
  d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  while (d <= end) {
    months.push({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  }
  return months;
}

// ================================================================== configuration
export const DEFAULT_PROGRAM = {
  start: '2026-11-29', weeks: 18, lifts: 5, runs: 3,
  liftLevel: 'intermediaire', runLevel: 'intermediaire',
  goal: { type: 'general', date: null, targetTime: null },
};

export const LEVELS = {
  debutant: { label: 'Débutant' },
  intermediaire: { label: 'Intermédiaire' },
  confirme: { label: 'Confirmé' },
};
export const LIFT_LEVEL_HELP = {
  debutant: 'Moins de 6 mois de musculation régulière, ou reprise après une longue pause.',
  intermediaire: 'Entre 6 mois et 3 ans de pratique : tu connais le squat, le développé couché et le soulevé de terre.',
  confirme: 'Plus de 3 ans de pratique régulière, par exemple un squat à plus de 1,25 fois ton poids de corps.',
};
export const RUN_LEVEL_HELP = {
  debutant: 'Tu ne cours pas, ou pas plus de 20 à 30 minutes d’affilée. Exemple : 5 km en plus de 35 minutes, ou pas encore.',
  intermediaire: 'Tu cours 1 à 2 fois par semaine. Exemple : 5 km en 26 à 35 minutes.',
  confirme: 'Tu cours 3 fois ou plus par semaine. Exemple : 5 km en moins de 26 minutes, 10 km en moins de 55 minutes.',
};
// VDOT de planification (estimation des durées) quand aucun chrono n'est connu
export const LEVEL_VDOT = { debutant: 30, intermediaire: 38, confirme: 46 };

export const GOALS = {
  general: { label: 'Aucun objectif précis (forme, transformation)', short: 'Forme générale', taper: 0, minWeeks: [6, 6, 6], slPeak: [60, 80, 95], efPeak: [40, 50, 60] },
  '5k': { label: 'Courir un 5 km', short: '5 km', km: 5, taper: 1, minWeeks: [8, 6, 6], slPeak: [50, 65, 75], efPeak: [40, 50, 55] },
  '10k': { label: 'Courir un 10 km', short: '10 km', km: 10, taper: 1, minWeeks: [10, 8, 8], slPeak: [65, 80, 95], efPeak: [40, 50, 60] },
  semi: { label: 'Courir un semi-marathon', short: 'Semi-marathon', km: 21.0975, taper: 2, minWeeks: [14, 12, 10], slPeak: [100, 115, 125], efPeak: [45, 55, 65] },
  marathon: { label: 'Courir un marathon', short: 'Marathon', km: 42.195, taper: 3, minWeeks: [20, 18, 16], slPeak: [150, 170, 180], efPeak: [45, 60, 70] },
};
const LEVEL_IDX = { debutant: 0, intermediaire: 1, confirme: 2 };

export function normalizeProgram(p) {
  const d = DEFAULT_PROGRAM;
  const out = { ...d, ...(p || {}) };
  out.goal = { ...d.goal, ...((p || {}).goal || {}) };
  if (!GOALS[out.goal.type]) out.goal.type = 'general';
  out.lifts = Math.max(0, Math.min(6, Math.round(Number(out.lifts) || 0)));
  out.runs = Math.max(0, Math.min(6, Math.round(Number(out.runs) || 0)));
  if (!LEVELS[out.liftLevel]) out.liftLevel = 'intermediaire';
  if (!LEVELS[out.runLevel]) out.runLevel = 'intermediaire';
  out.weeks = Math.max(4, Math.min(30, Math.round(Number(out.weeks) || 18)));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.start || '')) out.start = d.start;
  return out;
}

function firstMonday(start) {
  const wd = weekday(start);
  if (wd === 1) return start;
  return addDays(start, ((8 - wd) % 7) || 7);
}

// Avertissements (objectif trop court, charge élevée…) — affichés, jamais bloquants.
export function programWarnings(p) {
  const cfg = normalizeProgram(p);
  const out = [];
  const li = LEVEL_IDX[cfg.runLevel];
  const g = GOALS[cfg.goal.type];
  const w1 = firstMonday(cfg.start);
  if (cfg.goal.type !== 'general') {
    if (!cfg.goal.date) out.push({ level: 'error', text: 'Indique la date de la course.' });
    else {
      const weeks = Math.floor(diffDays(w1, cfg.goal.date) / 7) + 1;
      if (cfg.goal.date <= cfg.start || weeks < 4) out.push({ level: 'error', text: 'La date de course doit être au moins 4 semaines après le début.' });
      else if (weeks < g.minWeeks[li]) out.push({ level: 'warn', text: `Préparation courte : ${weeks} semaines pour un ${g.short.toLowerCase()}. On conseille au moins ${g.minWeeks[li]} semaines à ce niveau. Le plan reste prudent : les sorties longues n’atteindront peut-être pas leur pic idéal.` });
      if (weeks > 30) out.push({ level: 'warn', text: 'Course dans plus de 30 semaines : le plan couvrira les 30 dernières semaines avant la course.' });
    }
    if (cfg.runs < 2) out.push({ level: 'error', text: 'Avec un objectif course, prévois au moins 2 séances de course par semaine.' });
    else if (cfg.goal.type === 'marathon' && cfg.runs < 3) out.push({ level: 'warn', text: 'Pour un marathon, 3 courses par semaine est un minimum raisonnable (4 c’est mieux).' });
  }
  if (cfg.runLevel === 'debutant' && cfg.runs > 4) out.push({ level: 'warn', text: 'Pour un coureur débutant, 3 à 4 sorties par semaine suffisent : au-delà, le risque de blessure (tendons, périostite) augmente.' });
  if (cfg.lifts + cfg.runs > 10) out.push({ level: 'warn', text: `${cfg.lifts + cfg.runs} séances par semaine, c’est très exigeant : plusieurs journées doubles et peu de récupération.` });
  if (cfg.lifts + cfg.runs === 0) out.push({ level: 'error', text: 'Choisis au moins une séance par semaine.' });
  return out;
}

function isClassic(cfg) {
  return cfg.start === DEFAULT_PROGRAM.start && cfg.weeks === 18 && cfg.lifts === 5 && cfg.runs === 3
    && cfg.goal.type === 'general' && cfg.liftLevel === 'intermediaire' && cfg.runLevel === 'intermediaire';
}

let configKey = null;
export function configureProgram(settings) {
  const cfg = normalizeProgram(settings?.program);
  const key = JSON.stringify(cfg);
  if (key === configKey) return false;
  configKey = key;
  PROGRAM = cfg;
  START = cfg.start;
  WEEK1 = firstMonday(cfg.start);
  const race = cfg.goal.type !== 'general' && cfg.goal.date && cfg.goal.date > addDays(WEEK1, 21);
  if (race) {
    let end = cfg.goal.date;
    let weeks = Math.floor(diffDays(WEEK1, end) / 7) + 1;
    if (weeks > 30) { // on cale les 30 dernières semaines sur la course
      weeks = 30;
      WEEK1 = addDays(firstMonday(addDays(end, -7 * 30 + 1)), 0);
      START = addDays(WEEK1, -1);
      weeks = Math.floor(diffDays(WEEK1, end) / 7) + 1;
    }
    WEEKS_COUNT = weeks;
    END = end;
  } else {
    WEEKS_COUNT = cfg.weeks;
    END = addDays(WEEK1, cfg.weeks * 7 - 1);
  }
  TOTAL_DAYS = diffDays(START, END) + 1;
  IS_CLASSIC = isClassic(cfg) && !race;
  if (IS_CLASSIC) {
    WEEKS = CLASSIC_WEEKS;
    RUNS = CLASSIC_RUNS;
    BLOCS = CLASSIC_BLOCS;
    TEMPLATE = CLASSIC_TEMPLATE;
    TEMPLATE_RATIONALE = CLASSIC_RATIONALE;
  } else {
    const gen = generate(cfg, race);
    WEEKS = gen.weeks;
    RUNS = gen.runs;
    BLOCS = gen.blocs;
    TEMPLATE = gen.template;
    TEMPLATE_RATIONALE = gen.rationale;
  }
  PHOTO_DAYS = new Set([START, END]);
  for (let n = 4; n < WEEKS_COUNT; n += 4) PHOTO_DAYS.add(weekEnd(n));
  return true;
}

// Aperçu d'une configuration sans changer le programme en cours.
export function previewProgram(cfgInput, currentSettings) {
  const snapshot = { ...(currentSettings || {}) };
  configureProgram({ program: cfgInput });
  const tpl = {};
  for (const [k, v] of Object.entries(TEMPLATE)) tpl[k] = { ...v };
  const weekNums = Array.from({ length: WEEKS_COUNT }, (_, i) => i + 1);
  let maxSL = 0;
  for (const n of weekNums) {
    const sl = RUNS[n]?.SL;
    if (sl && !sl.isTest) maxSL = Math.max(maxSL, sl.blocks.reduce((a, b) => a + (b.steady?.min || 0), 0) + (sl.warmup?.min || 0));
  }
  const out = {
    start: START, week1: WEEK1, end: END, weeks: WEEKS_COUNT, template: tpl,
    deloads: weekNums.filter((n) => WEEKS[n].type === 'deload' || WEEKS[n].type === 'taper'),
    tests: weekNums.filter((n) => WEEKS[n].testRun || WEEKS[n].type === 'test'),
    blocs: Object.values(BLOCS).map((b) => ({ ...b })),
    maxSL, classic: IS_CLASSIC,
    warnings: programWarnings(cfgInput),
  };
  configureProgram(snapshot);
  return out;
}

// ================================================================== générateur
const LIFT_SPLITS = {
  0: [], 1: ['FA'], 2: ['FA', 'FB'], 3: ['FA', 'FB', 'FC'], 4: ['LA', 'UA', 'LB', 'UB'],
  5: ['LA', 'UA', 'UB', 'LB', 'UC'], 6: ['LA', 'UA', 'UB', 'LB', 'UC', 'AC'],
};
const RUN_KINDS = {
  0: [], 1: ['SL'], 2: ['Q', 'SL'], 3: ['EF', 'Q', 'SL'], 4: ['EF', 'Q', 'EF2', 'SL'],
  5: ['EF', 'Q', 'EF2', 'Q2', 'SL'], 6: ['EF', 'Q', 'EF2', 'Q2', 'EF3', 'SL'],
};
// semaine « classique » du programme de référence -> prescriptions de musculation
const PHASE_WEEKS = { adapt: [1, 2, 3, 4], hyp: [5, 6, 7, 8], force: [9, 10, 11, 16], inten: [13, 14, 15, 16] };
const PHASE_NAMES = { adapt: 'Adaptation', hyp: 'Hypertrophie', force: 'Force', inten: 'Intensification' };
const RUN_PHASE_NAMES = { base: 'Base aérobie', build: 'Développement', specific: 'Spécifique' };
const BLOC_COLORS = ['var(--c-blue)', 'var(--c-aqua)', 'var(--c-orange)', 'var(--c-magenta)', 'var(--c-violet)', 'var(--c-yellow)'];
const BLOC_GOALS = {
  adapt: 'Apprendre les mouvements, habituer tendons et articulations, installer la routine. Charges volontairement confortables.',
  hyp: 'Volume progressif (8-12 répétitions) pour construire du muscle. Progression en double : répétitions puis charge.',
  force: 'Charges plus lourdes sur les mouvements principaux (4-6 répétitions), repos plus longs.',
  inten: 'Séries lourdes suivies de séries de retour : intensité élevée, volume contrôlé.',
  base: 'Construire l’endurance de base : beaucoup de course facile, un peu de vitesse relâchée.',
  build: 'Développer le seuil et la VMA, allonger progressivement la sortie longue.',
  specific: 'Séances spécifiques à l’objectif et sorties longues au plus haut.',
  taper: 'Affûtage : volume en baisse, intensité maintenue, pour arriver frais le jour J.',
  final: 'Dernière semaine chargée puis tests finaux.',
};
const GENERIC_NOTES = {
  adapt: ['Charges confortables et technique parfaite : finis chaque série avec 3 à 4 répétitions en réserve. Les courbatures des premiers jours sont normales.', 'Une série de plus sur la plupart des exercices. Garde 3 répétitions en réserve.', 'Volume complet du bloc. Augmente les charges si la semaine précédente était facile.'],
  deload: 'Semaine allégée : environ −10 % sur les charges, moins de séries et des courses plus courtes. C’est là que le corps assimile le travail.',
  deloadTest: 'Semaine allégée avec un test 5 km pour recalculer tes allures de course.',
  test: 'Volume réduit et tests : une série test de 3 à 5 répétitions à RPE 8-9 sur les mouvements principaux, test chrono en course.',
  peak: 'Dernière semaine chargée : intensité maximale, volume modéré.',
  taper: 'On garde de l’intensité mais on réduit nettement le volume. Dors beaucoup, mange suffisamment de glucides.',
  race: 'Séances courtes, pas de jambes lourdes les 3 derniers jours, et le jour J… tu profites !',
};

const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);

function adjustLift(lift, level, type) {
  if (!lift) return lift;
  const out = JSON.parse(JSON.stringify(lift));
  if (type !== 'build') return out;
  if (level === 'debutant') for (const role of ['main', 'sec']) out[role] = out[role].map((gr) => ({ ...gr, sets: Math.max(2, gr.sets - 1) }));
  if (level === 'confirme') out.main = out.main.map((gr, i) => (i === 0 && !gr.label ? { ...gr, sets: Math.min(5, gr.sets + 1) } : gr));
  return out;
}

function liftPhases(level, blocsCount) {
  const seq = level === 'debutant' ? ['adapt', 'hyp', 'hyp', 'force', 'inten'] : level === 'confirme' ? ['hyp', 'force', 'inten'] : ['adapt', 'hyp', 'force', 'inten'];
  const cycle = ['hyp', 'force', 'inten'];
  const out = [];
  for (let b = 0; b < blocsCount; b++) out.push(b < seq.length ? seq[b] : cycle[(b - seq.length) % 3]);
  return out;
}

// ---- séances de course
function efRun(kind, min, opts = {}) {
  const s = ef(min, opts);
  s.kind = kind;
  return s;
}
function slRun(min, { finish = 0, zone = 'M', label, objective, goal } = {}) {
  const zoneLabel = zone === 'HM' ? 'allure semi' : zone === 'M' ? (goal === 'marathon' ? 'allure marathon' : 'allure tempo') : 'allure seuil';
  const blocks = finish
    ? [{ steady: { min: min - 5 - finish }, zone: 'E' }, { steady: { min: finish }, zone, label: label || `Fin à ${zoneLabel}` }]
    : [{ steady: { min: min - 5 }, zone: 'E' }];
  return {
    kind: 'SL', type: 'Sortie longue', title: `Sortie longue · ${fmtMin(min)}${finish ? ` dont ${finish} min à ${zoneLabel}` : ''}`,
    objective: objective || (finish ? 'Endurance longue et capacité à tenir l’allure cible en fin de sortie, jambes fatiguées.' : 'Allonger progressivement ta durée de course : endurance, économie de course et solidité des tendons.'),
    warmup: WARM_EF, blocks, cooldown: COOL_WALK,
    notes: (min >= 75 ? 'Emporte de l’eau' + (min >= 90 ? ' et de quoi manger (gel, fruits secs) toutes les 40 min' : '') + '. ' : '') + 'Allure de conversation' + (finish ? ', sauf la partie finale.' : ' du début à la fin.'),
  };
}
function fmtMin(min) {
  return min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min} min`;
}
function intervals(kind, type, title, objective, block, extra = {}) {
  const s = q(type, title, objective, Array.isArray(block) ? block : [block], extra);
  s.kind = kind;
  return s;
}
const R = (reps, work, rec, zone, how = 'trot') => ({ reps, work, rec: { ...rec, how }, zone });

function baseQuality(i, lvl) {
  const deb = lvl === 0;
  const list = [
    () => intervals('Q', 'Lignes droites', `Footing + ${deb ? 4 : 6} lignes droites`, 'Travailler la foulée et la coordination sans fatigue.', [{ steady: { min: deb ? 15 : 20 }, zone: 'E' }, R(deb ? 4 : 6, { sec: 20 }, { sec: 60 }, 'R', 'marche')], { warmup: WARM_EF, cooldown: { min: 5, text: '5 min de footing très lent puis marche.' } }),
    () => intervals('Q', 'Fartlek', `Fartlek · ${deb ? 5 : 6} × 1 min`, 'Changements d’allure progressifs, sans chronomètre strict.', R(deb ? 5 : 6, { min: 1 }, { sec: 90 }, 'T')),
    () => intervals('Q', 'Côtes', `Côtes courtes · ${deb ? 6 : 8} × 20 s`, 'Renforcer les mollets et la foulée en montée, effort court et dynamique. Redescente en marchant.', R(deb ? 6 : 8, { sec: 20 }, { sec: 90 }, 'R', 'marche')),
    () => intervals('Q', 'Fartlek', `Fartlek · ${deb ? 6 : 8} × 1 min`, 'Un peu plus de volume rapide, toujours relâché.', R(deb ? 6 : 8, { min: 1 }, { sec: 75 }, 'T')),
  ];
  return list[i % list.length]();
}
function buildQuality(i, lvl) {
  const sets = lvl === 0
    ? [[4, 4, 2], [3, 6, 2], [4, 5, 2], [3, 8, 2], [2, 10, 3], [2, 12, 3]]
    : [[3, 6, 2], [3, 8, 2], [4, 6, 2], [2, 12, 3], [3, 10, 2], [2, 15, 3]];
  const [reps, min, rec] = sets[Math.min(i, sets.length - 1)];
  return intervals('Q', 'Seuil', `Seuil · ${reps} × ${min} min`, 'Élever ton seuil : l’allure « confortablement difficile » que tu peux tenir longtemps.', R(reps, { min }, { min: rec }, 'T'));
}
function specificQuality(goal, i, lvl) {
  const T = (reps, min, rec) => intervals('Q', 'Seuil', `Seuil · ${reps} × ${min} min`, 'Tenir l’allure seuil plus longtemps.', R(reps, { min }, { min: rec }, 'T'));
  const I = (reps, work, rec, title) => intervals('Q', 'VMA', title, 'Travailler près de ta VMA : le cœur du gain de vitesse.', R(reps, work, rec, 'I'));
  const lists = {
    general: [() => I(5, { min: 3 }, { sec: 150 }, 'VMA · 5 × 3 min'), () => T(2, 12, 3), () => I(6, { min: 3 }, { sec: 150 }, 'VMA · 6 × 3 min'), () => T(3, 10, 2), () => I(5, { min: 4 }, { sec: 150 }, 'VMA · 5 × 4 min'), () => intervals('Q', 'Seuil continu', 'Seuil continu · 25 min', 'Tenir 25 minutes au seuil.', [{ steady: { min: 25 }, zone: 'T', label: 'Bloc continu' }])],
    '5k': [() => I(8, { m: 400 }, { sec: 90 }, 'VMA · 8 × 400 m'), () => I(6, { m: 800 }, { min: 2 }, 'VMA · 6 × 800 m'), () => I(5, { m: 1000 }, { min: 2 }, 'VMA · 5 × 1000 m'), () => intervals('Q', 'Vitesse', 'Vitesse · 10 × 200 m', 'Vitesse et relâchement au-delà de l’allure 5 km.', R(10, { m: 200 }, { sec: 60 }, 'R')), () => I(4, { m: 1200 }, { sec: 150 }, 'VMA · 4 × 1200 m'), () => I(3, { m: 1600 }, { min: 3 }, 'VMA · 3 × 1600 m')],
    '10k': [() => I(5, { m: 1000 }, { min: 2 }, 'VMA · 5 × 1000 m'), () => intervals('Q', 'Seuil', 'Seuil · 3 × 2000 m', 'Allure seuil, proche de ton allure 10 km.', R(3, { m: 2000 }, { min: 2 }, 'T')), () => I(6, { m: 1000 }, { sec: 90 }, 'VMA · 6 × 1000 m'), () => I(4, { m: 1600 }, { sec: 150 }, 'VMA · 4 × 1600 m'), () => intervals('Q', 'Seuil', 'Seuil · 2 × 3000 m', 'Tenir l’allure seuil sur des fractions longues.', R(2, { m: 3000 }, { min: 3 }, 'T')), () => T(3, 10, 2)],
    semi: [() => T(3, 10, 2), () => intervals('Q', 'Allure semi', 'Allure semi · 3 × 12 min', 'S’habituer à l’allure cible du semi-marathon.', R(3, { min: 12 }, { min: 2 }, 'HM')), () => T(2, 15, 3), () => intervals('Q', 'Allure semi', 'Allure semi · 2 × 20 min', 'Allure cible sur des fractions longues.', R(2, { min: 20 }, { min: 3 }, 'HM')), () => I(5, { m: 1000 }, { min: 2 }, 'VMA · 5 × 1000 m'), () => intervals('Q', 'Allure semi', 'Allure semi · 40 min continues', 'Répétition générale de l’allure course.', [{ steady: { min: 40 }, zone: 'HM', label: 'Bloc continu' }])],
    marathon: [() => intervals('Q', 'Allure marathon', 'Allure marathon · 3 × 15 min', 'Ancrer l’allure marathon : régulière, économique.', R(3, { min: 15 }, { min: 3 }, 'M')), () => T(3, 10, 2), () => intervals('Q', 'Allure marathon', 'Allure marathon · 2 × 25 min', 'Allure cible sur des fractions longues.', R(2, { min: 25 }, { min: 4 }, 'M')), () => T(2, 15, 3), () => intervals('Q', 'Allure marathon', 'Allure marathon · 45 min continues', 'Tenir l’allure marathon longtemps, ravitaillement compris.', [{ steady: { min: 45 }, zone: 'M', label: 'Bloc continu' }]), () => intervals('Q', 'Allure marathon', 'Allure marathon · 2 × 30 min', 'Dernière grosse séance spécifique.', R(2, { min: 30 }, { min: 4 }, 'M'))],
  };
  const l = lists[goal] || lists.general;
  const s = l[i % l.length]();
  if (lvl === 0) s.notes = (s.notes ? s.notes + ' ' : '') + 'Niveau débutant : si l’allure est trop dure à tenir, raccourcis les fractions plutôt que de ralentir à l’extrême.';
  return s;
}
function tempo(goal, i, lvl) {
  if (goal === 'marathon') return intervals('Q2', 'Seuil', `Seuil · 3 × ${lvl === 0 ? 6 : 8} min`, 'Deuxième séance de qualité : seuil court.', R(3, { min: lvl === 0 ? 6 : 8 }, { min: 2 }, 'T'));
  if (goal === 'semi') return intervals('Q2', 'Allure semi', `Allure semi · ${Math.min(30, 15 + i * 3)} min`, 'Allure semi en continu, sans forcer.', [{ steady: { min: Math.min(30, 15 + i * 3) }, zone: 'HM', label: 'Bloc continu' }]);
  const m = Math.min(35, (lvl === 0 ? 12 : 20) + i * 3);
  return intervals('Q2', 'Tempo', `Tempo · ${m} min`, 'Allure tempo en continu : endurance à allure soutenue mais contrôlée.', [{ steady: { min: m }, zone: 'M', label: 'Bloc continu' }]);
}
function raceSession(goal, target) {
  const g = GOALS[goal];
  return {
    kind: 'RACE', type: g.short, isTest: true, isRace: true, title: `Jour J · ${g.short}`,
    objective: 'Le jour pour lequel tu t’es entraîné. Pars à ton allure, pas à celle des autres.',
    warmup: { min: goal === 'marathon' || goal === 'semi' ? 10 : 15, text: goal === 'marathon' || goal === 'semi' ? '10 min de footing très lent et quelques gammes : garde ton énergie pour la course.' : '15 min de footing, gammes et 3 accélérations progressives.' },
    blocks: [{ race: { km: g.km }, label: g.short, target }],
    cooldown: { min: 10, text: 'Marche, hydratation, et profite.' },
    notes: goal === 'marathon' ? 'Ravitaille-toi dès le km 5 puis toutes les 20-30 min (eau + glucides). Les 10 premiers km doivent paraître trop faciles.' : 'Départ prudent sur le premier kilomètre, accélère dans la dernière partie si tu te sens bien.',
  };
}

function generate(cfg, race) {
  const N = WEEKS_COUNT;
  const goal = race ? cfg.goal.type : 'general';
  const G = GOALS[goal];
  const lvlRun = LEVEL_IDX[cfg.runLevel];
  const taper = race ? G.taper : 0;
  // ---- types de semaines
  const types = {};
  for (let n = 1; n <= N; n++) {
    let type = 'build';
    let testRun = false;
    if (race && n === N) type = 'race';
    else if (race && n > N - taper) type = 'taper';
    else if (!race && n === N) { type = 'test'; testRun = true; }
    else if (!race && n === N - 1 && N >= 8) type = 'peak';
    else if (n % 4 === 0) {
      type = 'deload';
      if (n % 8 === 4 && (!race || N - n >= taper + 2)) testRun = true;
      if (!race && n % 12 === 0 && N - n >= 4) type = 'test';
    }
    types[n] = { type, testRun };
  }
  // ---- phases musculation (blocs de 4 semaines)
  const blocsCount = Math.ceil(N / 4);
  const lphases = liftPhases(cfg.liftLevel, blocsCount);
  const weeks = {};
  const blocs = {};
  const runPhaseOf = (n) => {
    const span = Math.max(1, N - taper - (race ? 0 : 1));
    const f = (n - 1) / span;
    if (f < (race ? 0.3 : 0.25)) return 'base';
    if (f < (race ? 0.62 : 0.6)) return 'build';
    return 'specific';
  };
  let blocIdx = 0;
  let currentBlocKey = null;
  for (let n = 1; n <= N; n++) {
    const { type, testRun } = types[n];
    const b = Math.ceil(n / 4) - 1;
    const phase = lphases[b];
    const wib = ((n - 1) % 4) + 1;
    let classicWeek;
    let note;
    let title;
    if (type === 'race' || type === 'taper') { classicWeek = 16; title = type === 'race' ? 'Semaine de course' : 'Affûtage'; note = GENERIC_NOTES[type]; }
    else if (type === 'test') { classicWeek = n === N ? 18 : 12; title = n === N ? 'Tests finaux' : 'Récupération + tests'; note = GENERIC_NOTES.test; }
    else if (type === 'peak') { classicWeek = 17; title = 'Pic'; note = GENERIC_NOTES.peak; }
    else if (type === 'deload') { classicWeek = PHASE_WEEKS[phase][3]; title = testRun ? 'Récupération + test 5 km' : 'Récupération'; note = testRun ? GENERIC_NOTES.deloadTest : GENERIC_NOTES.deload; }
    else {
      classicWeek = cfg.liftLevel === 'confirme' && n === 1 ? 2 : PHASE_WEEKS[phase][Math.min(wib, 3) - 1];
      title = `${PHASE_NAMES[phase]} · ${['entrée', 'progression', 'surcharge'][Math.min(wib, 3) - 1]}`;
      note = phase === 'adapt' ? GENERIC_NOTES.adapt[Math.min(wib, 3) - 1] : CLASSIC_WEEKS[classicWeek].note.replace('si la semaine 9 était', 'si la semaine précédente était').replace('calées sur tes tests de la semaine 12', 'calées sur tes dernières séances');
    }
    if (cfg.lifts === 0) title = title.replace(/^(Adaptation|Hypertrophie|Force|Intensification)/, RUN_PHASE_NAMES[runPhaseOf(n)]);
    // bloc : un par phase de 4 semaines, plus un bloc final (affûtage ou pic & bilan)
    const blocKey = type === 'race' || type === 'taper' ? 'taper' : (!race && n >= N - 1 && N >= 8 && type !== 'deload') ? 'final' : `b${b}`;
    if (blocKey !== currentBlocKey) {
      blocIdx += 1;
      currentBlocKey = blocKey;
      const name = blocKey === 'taper' ? 'Affûtage & course' : blocKey === 'final' ? 'Pic & bilan' : (cfg.lifts > 0 ? PHASE_NAMES[phase] : RUN_PHASE_NAMES[runPhaseOf(n)]);
      const goalTxt = blocKey === 'taper' ? BLOC_GOALS.taper : blocKey === 'final' ? BLOC_GOALS.final : (cfg.lifts > 0 ? BLOC_GOALS[phase] : BLOC_GOALS[runPhaseOf(n)]);
      blocs[blocIdx] = { name, weeks: [n, n], color: BLOC_COLORS[(blocIdx - 1) % BLOC_COLORS.length], goal: goalTxt };
    } else blocs[blocIdx].weeks[1] = n;
    weeks[n] = {
      bloc: blocIdx, type: type === 'peak' ? 'build' : type, title, note,
      lift: adjustLift(CLASSIC_WEEKS[classicWeek].lift, cfg.liftLevel, type === 'peak' ? 'peak' : type),
      testRun, runPhase: runPhaseOf(n),
    };
  }
  weeks[0] = { bloc: 1, type: 'start', title: WEEK1 === START ? 'Jour 1 · Bilan de départ' : 'Préparation · bilan de départ', note: 'Mesures, photos et paramètres. Le programme commence lundi.' };

  // ---- course
  const runs = {};
  const kinds = RUN_KINDS[cfg.runs];
  if (kinds.length) {
    const buildWeeks = [];
    for (let n = 1; n <= N; n++) if (types[n].type === 'build' || types[n].type === 'peak') buildWeeks.push(n);
    const K = buildWeeks.length;
    const slStart = [30, 45, 60][lvlRun], slPeak = G.slPeak[lvlRun];
    const efStart = [20, 30, 40][lvlRun], efPeak = G.efPeak[lvlRun];
    let prevSL = slStart, prevEF = efStart, peakSL = slStart;
    const counters = { base: 0, build: 0, specific: 0, tempo: 0 };
    for (let n = 1; n <= N; n++) {
      const { type, testRun } = types[n];
      const ph = weeks[n].runPhase;
      const w = {};
      let slMin, efMin;
      if (type === 'build' || type === 'peak') {
        const k = buildWeeks.indexOf(n);
        const p = K > 1 ? k / (K - 1) : 1;
        slMin = Math.min(r5(slStart + (slPeak - slStart) * p), r5(prevSL * 1.12 + 5));
        efMin = Math.min(r5(efStart + (efPeak - efStart) * p), r5(prevEF * 1.15 + 5));
        prevSL = slMin; prevEF = efMin; peakSL = Math.max(peakSL, slMin);
      } else if (type === 'taper') {
        const left = N - n; // semaines restantes avant la semaine de course
        slMin = r5(peakSL * (left >= 2 ? 0.75 : 0.6));
        efMin = r5(prevEF * 0.8);
      } else if (type === 'race') {
        slMin = 0; efMin = r5(Math.min(30, prevEF * 0.6));
      } else { // récupération / tests
        slMin = r5(prevSL * 0.75);
        efMin = r5(prevEF * 0.8);
      }
      const deb = lvlRun === 0 && n <= 3;
      for (const kind of kinds) {
        if (kind.startsWith('EF')) {
          const strides = (type === 'build' && n % 2 === 0 && kind === 'EF') ? (lvlRun === 0 ? 4 : 6) : 0;
          w[kind] = efRun(kind, Math.max(20, efMin), { strides, alt: deb ? `Si ${Math.max(20, efMin)} min en continu sont difficiles : alterne 4 min de course et 1 min de marche.` : undefined });
        } else if (kind === 'SL') {
          if (type === 'race') continue;
          if (!race && type === 'test' && n === N) { w.SL = test5k('SL', { title: 'Test final 5 km', objective: 'Le test qui conclut ton programme : compare-le à tes tests précédents.' }); continue; }
          if (cfg.runs === 1 && testRun) { w.SL = test5k('SL'); continue; }
          let finish = 0, zone = 'M';
          if (ph === 'specific' && (type === 'build' || type === 'peak')) {
            if (goal === 'marathon') { finish = n % 2 === 0 ? Math.min(60, r5(slMin * 0.3)) : 0; zone = 'M'; }
            else if (goal === 'semi') { finish = n % 2 === 0 ? Math.min(25, r5(slMin * 0.2)) : 0; zone = 'HM'; }
            else if (goal === 'general') { finish = n % 2 === 1 ? Math.min(20, r5(slMin * 0.2)) : 0; zone = 'M'; }
          }
          const sl = slRun(Math.max(25, slMin), { finish, zone, goal, objective: deb ? 'Sortie longue tranquille : la marche est autorisée si besoin, l’important est la durée.' : undefined });
          if (type === 'taper') sl.objective = 'Sortie longue raccourcie : garder les sensations sans fatigue.';
          w.SL = sl;
        } else if (kind === 'Q') {
          if (testRun || (type === 'test' && n !== N)) { w.Q = test5k('Q'); continue; }
          if (type === 'race') { w.Q = intervals('Q', 'Rappel', 'Rappel · 4 × 1 min allure course', 'Garder du tonus sans fatigue avant la course.', R(4, { min: 1 }, { min: 2 }, goal === 'marathon' ? 'M' : goal === 'semi' ? 'HM' : 'I'), { warmup: { min: 12, text: '12 min de footing facile.' }, cooldown: { min: 8, text: '8 min de footing très lent.' } }); continue; }
          if (!race && type === 'test' && n === N) { w.Q = intervals('Q', 'Rappel', 'Rappel · 4 × 1 min', 'Garder du tonus avant le test final.', R(4, { min: 1 }, { min: 2 }, 'I')); continue; }
          if (type === 'deload') { w.Q = intervals('Q', 'Fartlek', 'Fartlek léger · 6 × 1 min', 'Garder du rythme pendant la semaine allégée.', R(6, { min: 1 }, { sec: 90 }, 'T')); continue; }
          if (type === 'taper') { w.Q = specificQuality(goal, counters.specific++, lvlRun); continue; }
          if (ph === 'base') w.Q = baseQuality(counters.base++, lvlRun);
          else if (ph === 'build') w.Q = buildQuality(counters.build++, lvlRun);
          else w.Q = specificQuality(goal, counters.specific++, lvlRun);
        } else if (kind === 'Q2') {
          if (type === 'deload' || type === 'race' || type === 'test' || ph === 'base') { w.Q2 = efRun('Q2', Math.max(20, efMin), {}); w.Q2.type = 'Endurance fondamentale'; continue; }
          w.Q2 = tempo(goal, counters.tempo++, lvlRun);
        }
      }
      if (type === 'race') w.RACE = raceSession(goal, cfg.goal.targetTime || null);
      runs[n] = w;
    }
  }

  // ---- semaine type
  const liftKeys = LIFT_SPLITS[cfg.lifts];
  const template = schedule(liftKeys, kinds);
  const rationale = [
    'Les séances sont réparties pour qu’une séance de jambes ne tombe jamais la veille d’une course intense (qualité ou sortie longue) quand c’est possible.',
    'La sortie longue est placée le week-end, la séance de qualité en milieu de semaine.',
    cfg.lifts + cfg.runs <= 7 ? 'Au moins un jour de repos complet par semaine.' : 'Avec autant de séances, certaines journées sont doubles : fais la course en premier si c’est une séance de qualité, ou sépare-les d’au moins 6 h.',
    'Une semaine allégée toutes les 4 semaines (−10 % de charge, moins de volume).',
    race ? `Affûtage de ${G.taper} semaine${G.taper > 1 ? 's' : ''} avant la course, sans séance de jambes lourde les 3 derniers jours.` : 'Tests chrono réguliers pour recalculer tes allures, tests de force en fin de programme.',
  ];
  const DAYN = { 1: 'lundi', 2: 'mardi', 3: 'mercredi', 4: 'jeudi', 5: 'vendredi', 6: 'samedi', 0: 'dimanche' };
  for (const [wd, t] of Object.entries(template)) {
    if (t.lift && t.run && LEG_KEYS.has(t.lift)) rationale.push(`Le ${DAYN[wd]}, jambes et course tombent le même jour (inévitable avec ce nombre de séances) : fais la course le matin et la musculation le soir, ou garde la musculation légère.`);
  }
  return { weeks, runs, blocs, template, rationale };
}

// Placement des séances dans la semaine : recherche exhaustive de la meilleure
// répartition (pénalités pour jambes la veille d'une course intense, séances
// dures consécutives, journées doubles, absence de repos…).
function schedule(liftKeys, runKinds) {
  const DAYS = [1, 2, 3, 4, 5, 6, 0]; // lundi -> dimanche
  const L = liftKeys.length, Rn = runKinds.length;
  const combos = (k) => {
    const res = [];
    const rec = (start, acc) => {
      if (acc.length === k) { res.push(acc.slice()); return; }
      for (let i = start; i < 7; i++) { acc.push(i); rec(i + 1, acc); acc.pop(); }
    };
    rec(0, []);
    return res;
  };
  const perms = (arr) => {
    if (arr.length <= 1) return [arr.slice()];
    const out = [];
    arr.forEach((x, i) => { for (const p of perms([...arr.slice(0, i), ...arr.slice(i + 1)])) out.push([x, ...p]); });
    return out;
  };
  const others = runKinds.filter((k) => k !== 'SL');
  const otherPerms = perms(others);
  const uniq = new Map();
  for (const p of otherPerms) uniq.set(p.join(','), p);
  const runPerms = [...uniq.values()];
  let best = null;
  for (const ld of combos(L)) {
    const lift = new Array(7).fill(null);
    ld.forEach((d, i) => { lift[d] = liftKeys[i]; });
    for (const rd of combos(Rn)) {
      const hasSL = runKinds.includes('SL');
      // la sortie longue va sur le dernier jour choisi (dimanche de préférence)
      const slDay = hasSL ? rd[rd.length - 1] : -1;
      const restDays = rd.filter((d) => d !== slDay);
      for (const p of runPerms) {
        const run = new Array(7).fill(null);
        if (hasSL) run[slDay] = 'SL';
        restDays.forEach((d, i) => { run[d] = p[i]; });
        let score = 0;
        let rest = 0;
        for (let i = 0; i < 7; i++) {
          const n = (i + 1) % 7;
          const legs = lift[i] && LEG_KEYS.has(lift[i]);
          const hard = run[i] && HARD_RUNS.has(run[i]);
          if (legs && run[n] && HARD_RUNS.has(run[n])) score += 10;
          if (hard && lift[n] && LEG_KEYS.has(lift[n])) score += 4;
          if (legs && lift[n] && LEG_KEYS.has(lift[n])) score += 8;
          if (hard && run[n] && HARD_RUNS.has(run[n])) score += 6;
          if (legs && run[i]) score += hard ? 12 : 5;
          if (lift[i] && run[i] && !legs) score += hard ? 1.5 : 0.8;
          if (!lift[i] && !run[i]) rest++;
        }
        if (rest === 0) score += L + Rn <= 8 ? 6 : 3;
        if (hasSL && DAYS[slDay] !== 0 && DAYS[slDay] !== 6) score += 4;
        if (hasSL && DAYS[slDay] === 6) score += 0.5;
        if (!best || score < best.score - 1e-9) best = { score, lift: lift.slice(), run: run.slice() };
      }
    }
  }
  const tpl = {};
  for (let i = 0; i < 7; i++) {
    const wd = DAYS[i];
    const lk = best ? best.lift[i] : null;
    const rk = best ? best.run[i] : null;
    const mobility = lk && LEG_KEYS.has(lk) ? 'hanches' : rk ? 'coureur' : lk ? 'haut' : 'recup';
    tpl[wd] = { lift: lk, run: rk, mobility, rest: !lk && !rk };
  }
  return tpl;
}

configureProgram(null);
