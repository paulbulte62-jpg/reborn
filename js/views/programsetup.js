// Configuration guidée du programme : objectif physique, objectif sportif,
// séances du ou des sports associés, musculation (complète ou renforcement).
// Utilisé au premier lancement et dans Paramètres → Mon programme.
import { h, icon, field, segmented } from '../ui.js';
import {
  GOALS, LEVELS, LIFT_LEVEL_HELP, RUN_LEVEL_HELP, BIKE_LEVEL_HELP, SWIM_LEVEL_HELP, TRI_FORMATS, BODY_GOALS,
  normalizeProgram, previewProgram, RUN_KIND_LABEL, DEFAULT_PROGRAM, recommendedSessions, renfoFocus, liftKeysFor, programWarnings,
} from '../program.js';
import { SESSIONS, RENFO_LABEL } from '../exercises.js';
import { vdot as calcVdot, predictTime, fmtPace100 } from '../running.js';
import { computeTargets, nutritionForGoal, activityForSessions, LOSS_PACES, withDefaults } from '../nutrition.js';
import { fmtMin } from '../multisport.js';
import { fmtDate, fmtNum, fmtDuration, parseDuration, isISODate, todayISO } from '../util.js';

const DAY_NAMES = { 1: 'Lun', 2: 'Mar', 3: 'Mer', 4: 'Jeu', 5: 'Ven', 6: 'Sam', 0: 'Dim' };
const RENFO_DETAILS = {
  run: 'mollets, fessiers, ischios et gainage : moins de blessures et une foulée plus efficace',
  trail: 'montées, descentes (travail excentrique des quadriceps) et chevilles',
  bike: 'force des jambes, bas du dos et posture sur le vélo',
  swim: 'épaules (coiffe des rotateurs), dos et gainage',
  tri: 'les besoins des trois disciplines en une ou deux séances',
  sante: 'tout le corps avec peu de matériel (haltères, élastique), pour la force, la posture et les os',
};
const GOAL_GROUPS = [
  ['Sans objectif sportif', ['general']],
  ['Course à pied', ['5k', '10k', 'semi', 'marathon', 'trail']],
  ['Vélo', ['velo']],
  ['Natation', ['natation']],
  ['Multisport', ['triathlon']],
];
const SPORT_OF_GOAL = (t) => GOALS[t]?.sport || null; // run | bike | swim | tri | null

function vdotLevel(v) {
  return v < 33 ? 'debutant' : v < 43 ? 'intermediaire' : 'confirme';
}
function cssLevel(css) {
  return css > 135 ? 'debutant' : css > 105 ? 'intermediaire' : 'confirme';
}
const numVal = (inp) => { const n = parseFloat(String(inp.value).replace(',', '.')); return n > 0 ? n : null; };

// Retourne { el, getValue } ; getValue() -> { program, ref, ftp, swim, goals } ou null si invalide.
export function programForm(settings, { fresh = false } = {}) {
  const base = fresh
    ? { ...DEFAULT_PROGRAM, start: todayISO(), lifts: 0, runs: 0, goal: { ...DEFAULT_PROGRAM.goal } }
    : normalizeProgram(settings?.program);
  const cfg = JSON.parse(JSON.stringify(base));
  if (fresh) cfg.body = null;
  const goalsRef = { pace: settings?.goals?.pace || 'modere', targetWeight: settings?.goals?.targetWeight || null };
  const ref = { dist: settings?.running?.refDist || null, time: settings?.running?.refTime || null };
  const bikeRef = { ftp: settings?.bike?.ftp || null };
  const swimRef = { t400: settings?.swim?.t400 || null, t200: settings?.swim?.t200 || null, css: settings?.swim?.css || null };
  const preview = h('div.prog-preview');

  // ================================================================ 1. objectif physique
  const bodyGrid = h('div.choice-grid');
  const bodyExtra = h('div.mt-12');
  const kcalHint = h('p.kcal-hint.mt-8');
  const paceDesc = h('p.small.muted.mt-8');
  const targetInp = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'facultatif', value: goalsRef.targetWeight ? String(goalsRef.targetWeight).replace('.', ',') : '' });
  targetInp.addEventListener('change', () => { const v = numVal(targetInp); goalsRef.targetWeight = v && v >= 35 && v <= 250 ? Math.round(v * 10) / 10 : null; targetInp.value = goalsRef.targetWeight ? String(goalsRef.targetWeight).replace('.', ',') : ''; refresh(); });
  const targetField = field('Poids visé', h('div.input-unit', targetInp, h('span.unit', 'kg')), 'Facultatif : la trajectoire s’arrête une fois ce poids atteint');
  function renderBody() {
    bodyGrid.replaceChildren(...Object.entries(BODY_GOALS).map(([k, b]) => h('button.choice' + (cfg.body === k ? '.on' : ''), { type: 'button', onclick: () => setBody(k) },
      h('b', b.label), h('span', b.desc))));
    bodyExtra.replaceChildren();
    if (!cfg.body) return;
    if (cfg.body === 'perte') {
      paceDesc.textContent = `Rythme ${LOSS_PACES[goalsRef.pace].label.toLowerCase()} : ${LOSS_PACES[goalsRef.pace].desc}.`;
      bodyExtra.append(h('span.field-label', 'Rythme de perte'),
        h('div.mt-8', segmented(Object.entries(LOSS_PACES).map(([k, p]) => ({ label: p.label, value: k })), goalsRef.pace, (v) => { goalsRef.pace = v; renderBody(); refresh(); })),
        paceDesc, h('div.fields.mt-12', targetField));
    } else if (cfg.body === 'prise') {
      bodyExtra.append(h('p.small.text2', 'Surplus calorique léger (environ +0,2 % du poids par semaine) : assez pour construire du muscle, sans accumuler trop de gras.'), h('div.fields.mt-12', targetField));
    } else {
      bodyExtra.append(h('p.small.text2', 'Calories à l’équilibre : l’application surveille que ton poids reste stable (à ±1,5 kg près) et te prévient s’il dérive.'));
    }
    bodyExtra.append(kcalHint);
  }
  function setBody(k) {
    cfg.body = k;
    applyRecommendations('body');
    renderBody();
    refresh();
  }

  // ================================================================ 2. objectif sportif
  const startInp = h('input', { type: 'date', value: cfg.start });
  startInp.addEventListener('change', () => { if (isISODate(startInp.value)) { cfg.start = startInp.value; refresh(); } });
  const weeksInp = h('input', { type: 'text', inputmode: 'numeric', value: String(cfg.weeks) });
  weeksInp.addEventListener('change', () => { const n = parseInt(weeksInp.value, 10); if (n >= 4 && n <= 30) { cfg.weeks = n; refresh(); } else weeksInp.value = String(cfg.weeks); });
  let goalChosen = !fresh;
  const goalSel = h('select',
    fresh ? h('option', { value: '', selected: true, disabled: true }, '— Choisis ton objectif —') : null,
    GOAL_GROUPS.map(([label, keys]) => h('optgroup', { label }, keys.map((k) => h('option', { value: k, selected: !fresh && k === cfg.goal.type }, GOALS[k].label)))));
  const raceDate = h('input', { type: 'date', value: cfg.goal.date || '' });
  const target = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 3:45:00 (facultatif)', value: cfg.goal.targetTime ? fmtDuration(cfg.goal.targetTime) : '' });
  const distInp = h('input', { type: 'text', inputmode: 'decimal', value: cfg.goal.distanceKm ? String(cfg.goal.distanceKm).replace('.', ',') : '' });
  distInp.addEventListener('change', () => { cfg.goal.distanceKm = numVal(distInp); refresh(); });
  const elevInp = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'facultatif', value: cfg.goal.elevation ? String(cfg.goal.elevation) : '' });
  elevInp.addEventListener('change', () => { const v = numVal(elevInp); cfg.goal.elevation = v ? Math.round(v) : null; refresh(); });
  const metersInp = h('input', { type: 'text', inputmode: 'numeric', value: cfg.goal.meters ? String(cfg.goal.meters) : '' });
  metersInp.addEventListener('change', () => { const v = numVal(metersInp); cfg.goal.meters = v ? Math.round(v) : null; refresh(); });
  const formatSel = h('select', Object.entries(TRI_FORMATS).map(([k, f]) => h('option', { value: k, selected: k === (cfg.goal.format || 'M') }, f.label)));
  formatSel.addEventListener('change', () => { cfg.goal.format = formatSel.value; refresh(); });
  const distField = field('Distance', h('div.input-unit', distInp, h('span.unit', 'km')));
  const elevField = field('Dénivelé positif', h('div.input-unit', elevInp, h('span.unit', 'm D+')), 'Facultatif : adapte les séances en côte');
  const metersField = field('Distance à nager', h('div.input-unit', metersInp, h('span.unit', 'm')));
  const formatField = field('Format', formatSel);
  const targetTimeField = field('Temps visé', target, 'Facultatif : sert à afficher ton allure cible');
  const raceBox = h('div.fields.mt-12', field('Date de l’objectif', raceDate), formatField, distField, metersField, elevField, targetTimeField);
  const weeksBox = h('div.fields.mt-12', field('Durée du programme', h('div.input-unit', weeksInp, h('span.unit', 'semaines')), '4 à 30 semaines'));
  goalSel.addEventListener('change', () => {
    cfg.goal.type = goalSel.value;
    goalChosen = true;
    const g = cfg.goal;
    if (g.type === 'trail' && !(g.distanceKm > 0)) g.distanceKm = 25;
    if (g.type === 'velo' && !(g.distanceKm > 0)) g.distanceKm = 100;
    if (g.type === 'natation' && !(g.meters > 0)) g.meters = 1500;
    if (g.type === 'triathlon' && !TRI_FORMATS[g.format]) g.format = 'M';
    distInp.value = g.distanceKm ? String(g.distanceKm).replace('.', ',') : '';
    metersInp.value = g.meters ? String(g.meters) : '';
    formatSel.value = g.format || 'M';
    applyRecommendations('goal');
    refresh();
  });
  raceDate.addEventListener('change', () => { cfg.goal.date = isISODate(raceDate.value) ? raceDate.value : null; refresh(); });
  target.addEventListener('change', () => { const s = parseDuration(target.value); cfg.goal.targetTime = s || null; if (s) target.value = fmtDuration(s); refresh(); });

  // ================================================================ 3. séances des sports
  const levelHelp = (help, key) => h('p.small.muted.mt-8', help[key]);
  const SPORTS = {
    lifts: { level: 'liftLevel', help: LIFT_LEVEL_HELP },
    runs: { level: 'runLevel', help: RUN_LEVEL_HELP },
    bikes: { level: 'bikeLevel', help: BIKE_LEVEL_HELP },
    swims: { level: 'swimLevel', help: SWIM_LEVEL_HELP },
  };
  const boxes = {};
  for (const [k, sp] of Object.entries(SPORTS)) {
    const helpBox = h('div', levelHelp(sp.help, cfg[sp.level]));
    const segBox = h('div.mt-8');
    const levelBox = h('div.mt-12', h('span.field-label', 'Ton niveau'), segBox, helpBox);
    const countBox = h('div.mt-8');
    boxes[k] = { helpBox, segBox, levelBox, countBox };
  }
  function setLevel(k, v) {
    const sp = SPORTS[k];
    cfg[sp.level] = v;
    boxes[k].segBox.replaceChildren(segmented(Object.entries(LEVELS).map(([key, l]) => ({ label: l.label, value: key })), v, (nv) => { setLevel(k, nv); refresh(); }));
    boxes[k].helpBox.replaceChildren(levelHelp(sp.help, v));
  }
  function setCount(k, n) {
    cfg[k] = n;
    const max = k === 'lifts' && cfg.liftMode === 'renfo' ? 3 : k === 'lifts' && cfg.place === 'maison' ? 4 : 6;
    if (n > max) { n = max; cfg[k] = n; }
    const min = k === 'lifts' ? 1 : 0;
    boxes[k].countBox.replaceChildren(segmented(Array.from({ length: max - min + 1 }, (_, i) => i + min).map((x) => ({ label: String(x), value: x })), n, (v) => { setCount(k, v); refresh(); }));
  }
  for (const k of Object.keys(SPORTS)) setLevel(k, cfg[SPORTS[k].level]);

  // chrono de référence (course)
  const refDist = h('input', { type: 'text', inputmode: 'decimal', value: ref.dist ? String(ref.dist).replace('.', ',') : '5' });
  const refTime = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 27:30', value: ref.time ? fmtDuration(ref.time) : '' });
  const refInfo = h('p.small.text2.mt-8');
  const updRef = () => {
    ref.dist = numVal(refDist);
    ref.time = parseDuration(refTime.value) || null;
    if (ref.dist && ref.time) {
      const v = calcVdot(ref.dist, ref.time);
      const lvl = vdotLevel(v);
      refInfo.textContent = `Niveau estimé : ${LEVELS[lvl].label.toLowerCase()} (VDOT ${fmtNum(v, 1)}). Prédictions : 10 km ${fmtDuration(predictTime(v, 10))}, semi ${fmtDuration(predictTime(v, 21.0975))}, marathon ${fmtDuration(predictTime(v, 42.195))}.`;
      if (cfg.runLevel !== lvl) setLevel('runs', lvl);
    } else refInfo.textContent = 'Le plus précis : un chrono récent (5 km, 10 km…). Sinon, choisis ton niveau ci-dessus.';
    refresh();
  };
  refDist.addEventListener('change', updRef);
  refTime.addEventListener('change', () => { const t = parseDuration(refTime.value); if (t) refTime.value = fmtDuration(t); updRef(); });

  // FTP (vélo)
  const ftpInp = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'facultatif', value: bikeRef.ftp ? String(bikeRef.ftp) : '' });
  ftpInp.addEventListener('change', () => { const v = numVal(ftpInp); bikeRef.ftp = v >= 60 && v <= 600 ? Math.round(v) : null; ftpInp.value = bikeRef.ftp ? String(bikeRef.ftp) : ''; });

  // test CSS (natation)
  const t400 = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 7:20', value: swimRef.t400 ? fmtDuration(swimRef.t400) : '' });
  const t200 = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 3:25', value: swimRef.t200 ? fmtDuration(swimRef.t200) : '' });
  const cssInfo = h('p.small.text2.mt-8');
  const updCss = (silent) => {
    const a = parseDuration(t400.value), b = parseDuration(t200.value);
    if (a) t400.value = fmtDuration(a);
    if (b) t200.value = fmtDuration(b);
    swimRef.t400 = a || null; swimRef.t200 = b || null;
    if (a && b && a > b && (a - b) / 2 >= 50 && (a - b) / 2 <= 240) {
      const css = (a - b) / 2;
      swimRef.css = Math.round(css);
      const lvl = cssLevel(css);
      cssInfo.textContent = `Ta CSS : ${fmtPace100(css)} (niveau ${LEVELS[lvl].label.toLowerCase()}). Les allures de tes séances seront calculées à partir de là.`;
      if (cfg.swimLevel !== lvl) setLevel('swims', lvl);
    } else if (a || b) { swimRef.css = settings?.swim?.css || null; cssInfo.textContent = 'Saisis les deux temps (le 400 m doit être plus long que le 200 m) pour calculer ta CSS.'; }
    else { swimRef.css = null; cssInfo.textContent = 'Facultatif : nage 400 m puis, après 5 à 10 min de récupération, 200 m, les deux à fond. Sinon, choisis ton niveau.'; }
    if (!silent) refresh();
  };
  t400.addEventListener('change', () => updCss());
  t200.addEventListener('change', () => updCss());

  const sportBlock = (k, iconName, titleEl, ...extra) => h('section.card.flat.tight',
    h('div.card-head', h('h3', icon(iconName, 18), titleEl)),
    h('span.field-label', 'Séances par semaine'), boxes[k].countBox, boxes[k].levelBox, ...extra);
  const runTitle = h('span', 'Course à pied');
  const runExtra = h('div', h('div.fields.mt-12', field('Chrono récent : distance', h('div.input-unit', refDist, h('span.unit', 'km'))), field('Temps', refTime)), refInfo);
  const bikeExtra = h('div', h('div.fields.mt-12', field('FTP', h('div.input-unit', ftpInp, h('span.unit', 'W')), 'Seulement si tu as un capteur de puissance ou un home-trainer connecté')));
  const swimExtra = h('div', h('div.fields.mt-12', field('Test : temps sur 400 m', t400), field('Temps sur 200 m', t200)), cssInfo);
  const runBlock = sportBlock('runs', 'run', runTitle, runExtra);
  const bikeBlock = sportBlock('bikes', 'bike', 'Vélo', bikeExtra);
  const swimBlock = sportBlock('swims', 'swim', 'Natation', swimExtra);
  const sportsTitle = h('span');
  const sportsSub = h('p.step-sub');
  const sportsReco = h('div.reco.mt-12');
  const mainSports = h('div.grid.cols-2.mt-12');
  const otherSports = h('div.grid.cols-2.mt-12');
  const otherBox = h('details.mt-12', h('summary.small.muted', 'Ajouter un autre sport (facultatif)'), otherSports);

  // ================================================================ 4. musculation
  const liftGrid = h('div.choice-grid');
  const liftReco = h('div.reco.mt-12');
  const liftSessions = h('p.small.text2.mt-8');
  const placeBox = h('div.mt-8');
  const placeHelp = h('p.small.muted.mt-8');
  const placeWrap = h('div.mt-12', h('span.field-label', 'Où t’entraînes-tu ?'), placeBox, placeHelp);
  function renderPlace() {
    placeBox.replaceChildren(segmented([{ label: 'En salle de sport', value: 'salle' }, { label: 'À la maison', value: 'maison' }], cfg.place, (v) => { cfg.place = v; setCount('lifts', cfg.lifts); renderPlace(); refresh(); }));
    placeHelp.textContent = cfg.place === 'maison' ? 'Séances corps complet avec une paire d’haltères (ou sac à dos lesté) et un élastique. 4 séances par semaine au maximum.' : 'Barres, haltères et machines : le programme le plus complet.';
  }
  renderPlace();
  const liftCountWrap = h('div.mt-12', h('span.field-label', 'Séances par semaine'), boxes.lifts.countBox);
  const liftLevelWrap = boxes.lifts.levelBox;
  let liftOff = cfg.lifts === 0 && !fresh;
  function liftChoices() {
    const focus = renfoFocus(cfg);
    const sport = SPORT_OF_GOAL(cfg.goal.type);
    const completeDesc = cfg.body === 'prise'
      ? 'Tout le corps, orienté prise de muscle (hypertrophie), avec progression des charges. En salle ou à la maison.'
      : sport ? 'Tout le corps, orienté force (charges lourdes, peu de répétitions) pour soutenir ta préparation sans prendre de poids. En salle ou à la maison.'
        : cfg.body === 'maintien' ? 'Tout le corps : force, posture et santé des os, avec progression des charges. En salle ou à la maison.'
          : 'Tout le corps, pour garder ton muscle pendant la perte de poids, avec progression des charges. En salle ou à la maison.';
    const opts = [
      ['complet', 'Programme complet', completeDesc],
      ['renfo', `Renforcement ciblé${sport ? ' ' + RENFO_LABEL[focus] : ''}`, `Séances courtes (30 à 45 min) : ${RENFO_DETAILS[focus]}.`],
      ['aucune', 'Pas de musculation', sport ? 'Uniquement ton sport. Déconseillé : le renforcement réduit nettement le risque de blessure.' : 'Uniquement du cardio. Déconseillé pour garder ton muscle et ta force.'],
    ];
    const cur = liftOff ? 'aucune' : cfg.liftMode;
    liftGrid.replaceChildren(...opts.map(([k, title, desc]) => h('button.choice' + (cur === k ? '.on' : ''), { type: 'button', onclick: () => setLiftMode(k) }, h('b', title), h('span', desc))));
  }
  function setLiftMode(k) {
    if (k === 'aucune') { liftOff = true; cfg.lifts = 0; }
    else {
      const wasOff = liftOff;
      liftOff = false;
      cfg.liftMode = k;
      const rec = recommendedSessions(cfg.body || 'perte', cfg.goal.type);
      if (wasOff || cfg.lifts === 0) cfg.lifts = k === 'renfo' ? 2 : Math.max(2, rec.liftMode === 'complet' ? rec.lifts : 3);
      if (k === 'renfo') cfg.lifts = Math.min(3, cfg.lifts);
      setCount('lifts', cfg.lifts);
    }
    refresh();
  }

  // ================================================================ organisation : jours indisponibles
  const dayChips = h('div.day-chips');
  const dayInfo = h('p.small.muted.mt-8');
  function renderDays() {
    dayChips.replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map((d) => h('button.day-chip' + (cfg.blockedDays.includes(d) ? '.blocked' : ''), { type: 'button', 'aria-pressed': cfg.blockedDays.includes(d) ? 'true' : 'false', onclick: () => {
      if (cfg.blockedDays.includes(d)) cfg.blockedDays = cfg.blockedDays.filter((x) => x !== d);
      else if (cfg.blockedDays.length < 5) cfg.blockedDays = [...cfg.blockedDays, d];
      renderDays(); refresh();
    } }, DAY_NAMES[d])));
    dayInfo.textContent = cfg.blockedDays.length ? `Aucune séance ne sera placée ces jours-là (${7 - cfg.blockedDays.length} jours disponibles).` : 'Tous les jours sont disponibles : les séances sont réparties au mieux, avec du repos.';
  }

  // recommandations selon les objectifs
  function applyRecommendations(why) {
    const body = cfg.body || 'perte';
    const t = goalChosen ? cfg.goal.type : null;
    if (why === 'goal' || (why === 'body' && t)) {
      const rec = recommendedSessions(body, t || 'general');
      const sport = SPORT_OF_GOAL(t);
      const used = ['runs', 'bikes', 'swims'].filter((k) => cfg[k] > 0);
      if (why === 'goal') {
        if (sport) {
          // uniquement les sports de l'objectif
          cfg.runs = rec.runs || 0; cfg.bikes = rec.bikes || 0; cfg.swims = rec.swims || 0;
        } else {
          // sans objectif sportif : un cardio (celui déjà pratiqué si possible) au volume conseillé
          const keep = used[0] || 'runs';
          for (const k of ['runs', 'bikes', 'swims']) cfg[k] = k === keep ? rec.cardio : 0;
        }
      } else if (!sport) {
        // changement d'objectif physique : volume de cardio conseillé, en gardant les cardios choisis
        if (used.length <= 1) { const keep = used[0] || 'runs'; for (const k of ['runs', 'bikes', 'swims']) cfg[k] = k === keep ? rec.cardio : 0; }
      }
      liftOff = false;
      cfg.liftMode = rec.liftMode;
      cfg.lifts = rec.lifts;
      for (const k of ['runs', 'bikes', 'swims', 'lifts']) setCount(k, cfg[k]);
    }
  }

  // ================================================================ aperçu
  function kcalPreview() {
    if (!cfg.body || !settings?.profile) return '';
    const s = withDefaults(JSON.parse(JSON.stringify(settings)));
    const w = s.profile.refWeight || s.profile.startWeight;
    const nf = nutritionForGoal(cfg.body, goalsRef.pace, w);
    s.nutrition.deficit = nf.deficit;
    s.nutrition.proteinPerKg = nf.proteinPerKg;
    s.nutrition.activity = activityForSessions(cfg.lifts + cfg.runs + cfg.bikes + cfg.swims);
    s.nutrition.override = {};
    const t = computeTargets(s);
    const ecart = nf.deficit > 0 ? `déficit de ${fmtNum(t.deficitEff)} kcal${t.floored ? ' (limité pour ne pas descendre sous ton métabolisme de base)' : ''}, soit environ −${fmtNum(t.weeklyLoss, 2)} kg par semaine` : nf.deficit < 0 ? `surplus de ${fmtNum(-nf.deficit)} kcal, soit environ +${fmtNum(-t.weeklyLoss, 2)} kg par semaine` : 'calories à l’équilibre';
    return [h('b', `≈ ${fmtNum(t.kcal)} kcal par jour`), ` (dépense estimée ${fmtNum(t.tdee)} kcal, ${ecart}) · protéines ${t.protein} g. Tout reste modifiable dans Paramètres.`];
  }

  const sec = (n, title, sub, ...content) => h('section.stack', { style: { gap: '10px' } },
    h('div', h('h3.step-title', h('span.step-num', String(n)), title), sub ? (sub instanceof Node ? sub : h('p.step-sub', sub)) : null), ...content);
  const sec1 = sec(1, 'Ton objectif physique', 'Ce que tu veux pour ton corps : il règle tes calories et l’équilibre de tes séances.', bodyGrid, bodyExtra);
  const sec2 = sec(2, 'Ton objectif sportif', 'Une épreuve à préparer, ou simplement être en forme.', field('Objectif', goalSel), raceBox, weeksBox,
    h('div.fields', field('Date de début', startInp, 'Le jour de tes mesures de départ')));
  const sec3 = sec(3, sportsTitle, sportsSub, sportsReco, mainSports, otherBox);
  const sec4 = sec(4, 'Ta musculation', 'Complète, ciblée sur ton sport, ou rien du tout : à toi de choisir.', liftGrid, liftReco, placeWrap, liftCountWrap, liftLevelWrap, liftSessions);
  const secOrg = sec(5, 'Ton organisation', 'Touche les jours où tu ne peux pas t’entraîner : le programme s’adapte.', dayChips, dayInfo);
  const sec5 = sec(6, 'Ta semaine type', null, preview);

  function refresh() {
    const t = cfg.goal.type;
    const sport = goalChosen ? SPORT_OF_GOAL(t) : null;
    raceBox.classList.toggle('hidden', !goalChosen || t === 'general');
    weeksBox.classList.toggle('hidden', !goalChosen || t !== 'general');
    formatField.classList.toggle('hidden', t !== 'triathlon');
    distField.classList.toggle('hidden', t !== 'trail' && t !== 'velo');
    elevField.classList.toggle('hidden', t !== 'trail' && t !== 'velo');
    metersField.classList.toggle('hidden', t !== 'natation');
    kcalHint.replaceChildren(...[kcalPreview()].flat().filter(Boolean));

    // étape 3 : uniquement les sports de l'objectif (les autres en option)
    const main = sport === 'run' ? ['runs'] : sport === 'bike' ? ['bikes'] : sport === 'swim' ? ['swims'] : sport === 'tri' ? ['swims', 'bikes', 'runs'] : ['runs', 'bikes', 'swims'];
    const blocks = { runs: runBlock, bikes: bikeBlock, swims: swimBlock };
    runTitle.textContent = t === 'trail' ? 'Course à pied · orientée trail' : 'Course à pied';
    const rec = recommendedSessions(cfg.body || 'perte', t);
    if (sport) {
      sportsTitle.textContent = sport === 'tri' ? 'Tes séances de triathlon' : 'Tes séances de ' + { run: t === 'trail' ? 'course (programme trail)' : 'course à pied', bike: 'vélo', swim: 'natation' }[sport];
      sportsSub.textContent = 'Le programme est construit pour ton objectif : progression, semaines allégées, affûtage et jour J.';
      sportsReco.textContent = `Conseillé : ${main.map((k) => `${rec[k] || 0} séance${(rec[k] || 0) > 1 ? 's' : ''} de ${{ runs: 'course', bikes: 'vélo', swims: 'natation' }[k]}`).join(', ')} par semaine.`;
    } else {
      sportsTitle.textContent = 'Ton cardio';
      sportsSub.textContent = 'Choisis le ou les cardios que tu aimes : tu peux en combiner plusieurs.';
      sportsReco.textContent = rec.text;
    }
    mainSports.replaceChildren(...main.map((k) => blocks[k]));
    mainSports.className = main.length > 1 ? 'grid cols-2 mt-12' : 'mt-12';
    const others = Object.keys(blocks).filter((k) => !main.includes(k));
    otherSports.replaceChildren(...others.map((k) => blocks[k]));
    otherBox.classList.toggle('hidden', !others.length);
    if (others.some((k) => cfg[k] > 0)) otherBox.open = true;
    for (const k of ['runs', 'bikes', 'swims']) boxes[k].levelBox.classList.toggle('hidden', cfg[k] === 0);
    runExtra.classList.toggle('hidden', cfg.runs === 0);
    bikeExtra.classList.toggle('hidden', cfg.bikes === 0);
    swimExtra.classList.toggle('hidden', cfg.swims === 0);

    // étape 4 : musculation
    liftChoices();
    liftReco.textContent = sport ? rec.text : recommendedSessions(cfg.body || 'perte', 'general').text;
    liftCountWrap.classList.toggle('hidden', liftOff);
    placeWrap.classList.toggle('hidden', liftOff || cfg.liftMode === 'renfo');
    liftLevelWrap.classList.toggle('hidden', liftOff || cfg.liftMode === 'renfo');
    const keys = liftOff ? [] : liftKeysFor(cfgForPreview());
    liftSessions.textContent = keys.length ? `Tes séances : ${[...new Set(keys)].map((k) => SESSIONS[k].name).join(' · ')}.` : '';

    // étape 5 : aperçu
    const p = previewProgram(cfgForPreview(), settings);
    preview.innerHTML = '';
    const errs = p.warnings.filter((w) => w.level === 'error');
    preview.append(
      h('div.row.between.wrap', h('b', `${p.weeks} semaines · ${fmtDate.medium(p.start)} → ${fmtDate.medium(p.end)}`), p.classic ? h('span.chip', 'Programme de référence') : h('span')),
      h('div.week-plan.mt-8', [1, 2, 3, 4, 5, 6, 0].map((d) => {
        const tp = p.template[d] || {};
        return h('div.wp-day', h('span.small.muted', DAY_NAMES[d]),
          tp.lift ? h('span.tag.lift', SESSIONS[tp.lift]?.short || tp.lift) : null,
          tp.run ? h('span.tag.run', RUN_KIND_LABEL[tp.run]) : null,
          tp.bike ? h('span.tag.bike', RUN_KIND_LABEL[tp.bike]) : null,
          tp.swim ? h('span.tag.swim', RUN_KIND_LABEL[tp.swim]) : null,
          !tp.lift && !tp.run && !tp.bike && !tp.swim ? h('span.tag.rest', 'Repos') : null);
      })),
      h('p.small.text2.mt-8', [
        p.deloads.length ? `Semaines allégées : ${p.deloads.map((n) => 'S' + n).join(', ')}.` : null,
        p.tests.length ? `Tests : ${p.tests.map((n) => 'S' + n).join(', ')}.` : null,
        p.maxSL ? `Sortie longue course la plus longue : ${fmtMin(p.maxSL)}.` : null,
        p.maxBL ? `Sortie vélo la plus longue : ${fmtMin(p.maxBL)}.` : null,
        p.maxNL ? `Nage la plus longue : ${fmtNum(p.maxNL)} m.` : null,
      ].filter(Boolean).join(' ')),
      p.blocs.length ? h('p.small.muted', 'Blocs : ' + p.blocs.map((b) => `${b.name} (S${b.weeks[0]}–S${b.weeks[1]})`).join(' · ')) : h('span'),
      h('p.kcal-hint.mt-8', ...[kcalPreview()].flat().filter(Boolean)),
      ...p.warnings.map((w) => h('div.alert.mt-8.' + (w.level === 'error' ? 'warn' : 'info'), icon(w.level === 'error' ? 'alert' : 'info', 17), h('span', w.text))),
    );
    preview.dataset.valid = errs.length ? '0' : '1';
  }
  function cfgForPreview() {
    return { ...cfg, body: cfg.body || 'perte', lifts: liftOff ? 0 : cfg.lifts };
  }
  const errors = () => programWarnings(cfgForPreview()).filter((w) => w.level === 'error').map((w) => w.text);

  const el = h('div.stack', { style: { gap: '22px' } }, sec1, sec2, sec3, sec4, secOrg, sec5);
  renderDays();
  for (const k of Object.keys(SPORTS)) setCount(k, cfg[k] || (k === 'lifts' ? 2 : 0));
  if (fresh) cfg.lifts = 2; // valeur provisoire, remplacée par les recommandations
  updRef();
  updCss(true);
  renderBody();
  refresh();
  return {
    el,
    refresh,
    // sections affichées une par une par le questionnaire de départ ; check() renvoie un message si l'étape est incomplète
    sections: [
      { key: 'body', el: sec1, check: () => (cfg.body ? null : 'Choisis ton objectif physique.') },
      { key: 'goal', el: sec2, check: () => (!goalChosen ? 'Choisis ton objectif sportif (ou « Aucun objectif sportif »).' : errors().find((e) => /date/i.test(e)) || null) },
      { key: 'sports', el: sec3, check: () => errors().find((e) => /prévois au moins/.test(e)) || null },
      { key: 'lift', el: sec4, check: () => errors().find((e) => /au moins une séance/.test(e)) || null },
      { key: 'org', el: secOrg, check: () => errors().find((e) => !/date/i.test(e)) || null },
      { key: 'preview', el: sec5, check: () => errors()[0] || null },
    ],
    getValue() {
      document.activeElement?.blur?.();
      if (!cfg.body) return { error: 'Choisis ton objectif physique.' };
      if (!goalChosen) return { error: 'Choisis ton objectif sportif (ou « Aucun objectif sportif »).' };
      if (preview.dataset.valid !== '1') return null;
      return {
        program: normalizeProgram(cfgForPreview()),
        ref: ref.dist && ref.time ? { ...ref } : null,
        ftp: bikeRef.ftp,
        swim: swimRef.css ? { css: swimRef.css, t400: swimRef.t400, t200: swimRef.t200 } : null,
        goals: { ...goalsRef },
      };
    },
  };
}

// Enregistre dans les paramètres les choix du formulaire : références sportives,
// objectif de poids, calories et protéines (recalculées si l'objectif change).
export function applyFormRefs(s, v, today, { fresh = false } = {}) {
  const prev = normalizeProgram(s.program);
  const prevPace = s.goals?.pace || 'modere';
  if (v.ref) { s.running.refDist = v.ref.dist; s.running.refTime = v.ref.time; if (!s.running.refDate) s.running.refDate = today; }
  s.bike = { ...(s.bike || {}), ftp: v.ftp || null };
  if (v.swim) s.swim = { ...(s.swim || {}), ...v.swim };
  if (v.goals) s.goals = { ...(s.goals || {}), pace: v.goals.pace, targetWeight: v.goals.targetWeight };
  const body = v.program.body;
  if (fresh || body !== prev.body || (body === 'perte' && v.goals?.pace !== prevPace)) {
    const w = s.profile?.refWeight || s.profile?.startWeight;
    const nf = nutritionForGoal(body, v.goals?.pace, w);
    s.nutrition.deficit = nf.deficit;
    s.nutrition.proteinPerKg = nf.proteinPerKg;
    s.goals.weeklyLossKg = null;
  }
  const total = (p) => p.lifts + p.runs + p.bikes + p.swims;
  if (fresh || total(v.program) !== total(prev)) s.nutrition.activity = activityForSessions(total(v.program));
  s.program = v.program;
  s.overrides = {};
}
