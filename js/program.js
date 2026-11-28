// Programme de 18 semaines (29 novembre 2026 -> 4 avril 2027).
// Tout est généré de façon déterministe à partir des dates : rien n'est stocké,
// seules les modifications (séances déplacées) le sont dans les paramètres.

import { addDays, diffDays, weekday, parseISO } from './util.js';
import { SESSIONS } from './exercises.js';

export const START = '2026-11-29'; // dimanche, jour 0 (bilan de départ)
export const END = '2027-04-04'; // dimanche, dernier jour (tests finaux)
export const TOTAL_DAYS = diffDays(START, END) + 1; // 127
export const WEEKS_COUNT = 18;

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
  return i === 0 ? 0 : Math.floor((i - 1) / 7) + 1;
}
export function weekStart(n) {
  return n === 0 ? START : addDays(START, 1 + (n - 1) * 7);
}
export function weekEnd(n) {
  return n === 0 ? START : addDays(weekStart(n), 6);
}
export function weekDates(n) {
  const out = [];
  const s = weekStart(n);
  const len = n === 0 ? 1 : 7;
  for (let i = 0; i < len; i++) out.push(addDays(s, i));
  return out;
}

// ------------------------------------------------------------------ blocs
export const BLOCS = {
  1: { name: 'Adaptation', weeks: [1, 4], color: 'var(--c-blue)', goal: 'Apprendre les mouvements, habituer tendons et articulations à 8 séances par semaine, installer la routine. Charges volontairement confortables.' },
  2: { name: 'Hypertrophie', weeks: [5, 8], color: 'var(--c-aqua)', goal: 'Augmenter progressivement le volume (8-12 répétitions) pour construire du muscle malgré le déficit. Introduction du travail au seuil en course.' },
  3: { name: 'Force', weeks: [9, 12], color: 'var(--c-orange)', goal: 'Charges plus lourdes sur les mouvements principaux (4-6 répétitions) ; VMA en course. Tests intermédiaires en semaine 12.' },
  4: { name: 'Intensification', weeks: [13, 16], color: 'var(--c-magenta)', goal: 'Séries lourdes suivies de séries de retour, seuil long et VMA longue. Volume de course maximal.' },
  5: { name: 'Pic & bilan', weeks: [17, 18], color: 'var(--c-violet)', goal: 'Dernière semaine chargée puis affûtage : volume réduit, intensité maintenue, tests finaux.' },
};

const g = (sets, reps, rpe, label) => ({ sets, reps, rpe, label });

// Prescriptions de musculation par semaine et par rôle d'exercice.
// RPE = effort perçu sur 10 (RPE 7 = il te reste ~3 répétitions en réserve).
export const WEEKS = {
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

export const WEEK_TYPE_LABEL = { start: 'Départ', build: 'Charge', deload: 'Récupération', test: 'Tests', taper: 'Affûtage' };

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

export const RUNS = {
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

export const RUN_KIND_LABEL = { EF: 'Endurance', Q: 'Qualité', SL: 'Sortie longue' };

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
export const TEMPLATE = {
  1: { lift: 'LA', run: null, mobility: 'hanches' },
  2: { lift: 'UA', run: 'EF', mobility: 'coureur' },
  3: { lift: 'UB', run: 'Q', mobility: 'coureur' },
  4: { lift: null, run: null, mobility: 'recup', rest: true },
  5: { lift: 'LB', run: null, mobility: 'hanches' },
  6: { lift: 'UC', run: null, mobility: 'haut' },
  0: { lift: null, run: 'SL', mobility: 'coureur' },
};

export const TEMPLATE_RATIONALE = [
  'Lundi jambes lourdes, mercredi qualité : 48 h séparent toujours la séance de jambes et la séance de course intense.',
  'Le footing facile du mardi et la séance de qualité du mercredi se combinent avec le haut du corps, qui n’interfère presque pas avec la course.',
  'Jeudi est un vrai jour de récupération après la journée la plus dure (qualité + haut du corps).',
  'La sortie longue du dimanche tombe 48 h après les jambes du vendredi.',
  'Jours doubles : fais la course en premier si c’est une séance de qualité, ou sépare les deux d’au moins 6 h.',
];

const PHOTO_DAYS = new Set([START, '2026-12-27', '2027-01-24', '2027-02-21', '2027-03-21', END]);
const HOLIDAYS = {
  '2026-12-24': 'Réveillon de Noël', '2026-12-25': 'Noël', '2026-12-31': 'Saint-Sylvestre', '2027-01-01': 'Jour de l’an',
  '2027-03-28': 'Passage à l’heure d’été (dors bien)',
};

// Plan d'une journée, en tenant compte des séances déplacées (settings.overrides).
// override[date] = { lift: {key, week} | null, run: {kind, week} | null }
export function dayPlan(iso, settings) {
  const idx = dayIndex(iso);
  if (idx < 0 || idx >= TOTAL_DAYS) return null;
  const week = weekOf(iso);
  const wd = weekday(iso);
  const info = WEEKS[week];
  let lift = null;
  let run = null;
  let mobility = 'hanches';
  let rest = false;
  if (week === 0) {
    mobility = 'hanches';
  } else {
    const t = TEMPLATE[wd];
    lift = t.lift ? { key: t.lift, week } : null;
    run = t.run ? { kind: t.run, week } : null;
    mobility = t.mobility;
    rest = !!t.rest;
  }
  const ov = settings?.overrides?.[iso];
  if (ov) {
    if ('lift' in ov) lift = ov.lift;
    if ('run' in ov) run = ov.run;
  }
  const runSpec = run ? RUNS[run.week]?.[run.kind] : null;
  const session = lift ? SESSIONS[lift.key] : null;
  const measure = wd === 0; // pesée + mensurations chaque dimanche (et jour 0)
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
    measure, photos, holiday: HOLIDAYS[iso] || null, tasks,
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
