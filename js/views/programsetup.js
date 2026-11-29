// Configuration du programme : sports, nombre de séances, niveaux, objectif.
// Utilisé au premier lancement et dans Paramètres → Mon programme.
import { h, icon, field, segmented } from '../ui.js';
import { GOALS, LEVELS, LIFT_LEVEL_HELP, RUN_LEVEL_HELP, BIKE_LEVEL_HELP, SWIM_LEVEL_HELP, TRI_FORMATS, normalizeProgram, previewProgram, RUN_KIND_LABEL, DEFAULT_PROGRAM } from '../program.js';
import { SESSIONS } from '../exercises.js';
import { vdot as calcVdot, predictTime, fmtPace100 } from '../running.js';
import { fmtMin } from '../multisport.js';
import { fmtDate, fmtNum, fmtDuration, parseDuration, isISODate, todayISO } from '../util.js';

const DAY_NAMES = { 1: 'Lun', 2: 'Mar', 3: 'Mer', 4: 'Jeu', 5: 'Ven', 6: 'Sam', 0: 'Dim' };

function vdotLevel(v) {
  return v < 33 ? 'debutant' : v < 43 ? 'intermediaire' : 'confirme';
}
function cssLevel(css) {
  return css > 135 ? 'debutant' : css > 105 ? 'intermediaire' : 'confirme';
}
const numVal = (inp) => { const n = parseFloat(String(inp.value).replace(',', '.')); return n > 0 ? n : null; };

// Sports minimum selon l'objectif (ajustés automatiquement quand on choisit l'objectif)
const GOAL_MIN = {
  '5k': { runs: 2 }, '10k': { runs: 3 }, semi: { runs: 3 }, marathon: { runs: 3 }, trail: { runs: 3 },
  velo: { bikes: 3 }, natation: { swims: 3 }, triathlon: { swims: 2, bikes: 2, runs: 2 },
};

// Retourne { el, getValue } ; getValue() -> { program, ref, ftp, swim } ou null si invalide.
export function programForm(settings, { fresh = false } = {}) {
  const base = fresh
    ? { ...DEFAULT_PROGRAM, start: todayISO(), lifts: 3, runs: 3, goal: { ...DEFAULT_PROGRAM.goal } }
    : normalizeProgram(settings?.program);
  const cfg = JSON.parse(JSON.stringify(base));
  const ref = { dist: settings?.running?.refDist || null, time: settings?.running?.refTime || null };
  const bikeRef = { ftp: settings?.bike?.ftp || null };
  const swimRef = { t400: settings?.swim?.t400 || null, t200: settings?.swim?.t200 || null, css: settings?.swim?.css || null };
  const preview = h('div.prog-preview');

  const startInp = h('input', { type: 'date', value: cfg.start });
  startInp.addEventListener('change', () => { if (isISODate(startInp.value)) { cfg.start = startInp.value; refresh(); } });
  const weeksInp = h('input', { type: 'text', inputmode: 'numeric', value: String(cfg.weeks) });
  weeksInp.addEventListener('change', () => { const n = parseInt(weeksInp.value, 10); if (n >= 4 && n <= 30) { cfg.weeks = n; refresh(); } else weeksInp.value = String(cfg.weeks); });
  const goalSel = h('select', Object.entries(GOALS).map(([k, g]) => h('option', { value: k, selected: k === cfg.goal.type }, g.label)));
  const raceDate = h('input', { type: 'date', value: cfg.goal.date || '' });
  const target = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 3:45:00 (facultatif)', value: cfg.goal.targetTime ? fmtDuration(cfg.goal.targetTime) : '' });
  // champs propres à l'objectif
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
  const targetField = field('Temps visé', target, 'Facultatif : sert à afficher ton allure cible');
  const raceBox = h('div.fields.mt-12', field('Date de l’objectif', raceDate), formatField, distField, metersField, elevField, targetField);
  const weeksBox = h('div', field('Durée du programme', h('div.input-unit', weeksInp, h('span.unit', 'semaines')), '4 à 30 semaines'));
  goalSel.addEventListener('change', () => {
    cfg.goal.type = goalSel.value;
    const g = cfg.goal;
    if (g.type === 'trail' && !(g.distanceKm > 0)) g.distanceKm = 25;
    if (g.type === 'velo' && !(g.distanceKm > 0)) g.distanceKm = 100;
    if (g.type === 'natation' && !(g.meters > 0)) g.meters = 1500;
    if (g.type === 'triathlon' && !TRI_FORMATS[g.format]) g.format = 'M';
    distInp.value = g.distanceKm ? String(g.distanceKm).replace('.', ',') : '';
    metersInp.value = g.meters ? String(g.meters) : '';
    formatSel.value = g.format || 'M';
    for (const [k, min] of Object.entries(GOAL_MIN[g.type] || {})) if (cfg[k] < min) setCount(k, min);
    refresh();
  });
  raceDate.addEventListener('change', () => { cfg.goal.date = isISODate(raceDate.value) ? raceDate.value : null; refresh(); });
  target.addEventListener('change', () => { const s = parseDuration(target.value); cfg.goal.targetTime = s || null; if (s) target.value = fmtDuration(s); refresh(); });

  // niveaux et nombres de séances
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
    boxes[k].countBox.replaceChildren(segmented([0, 1, 2, 3, 4, 5, 6].map((x) => ({ label: String(x), value: x })), n, (v) => { setCount(k, v); refresh(); }));
  }
  for (const k of Object.keys(SPORTS)) { setLevel(k, cfg[SPORTS[k].level]); setCount(k, cfg[k]); }

  // chrono de référence (course)
  const refDist = h('input', { type: 'text', inputmode: 'decimal', value: ref.dist ? String(ref.dist).replace('.', ',') : '5' });
  const refTime = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 27:30', value: ref.time ? fmtDuration(ref.time) : '' });
  const refInfo = h('p.small.text2.mt-8');
  const updRef = () => {
    const d = numVal(refDist);
    const t = parseDuration(refTime.value);
    ref.dist = d;
    ref.time = t || null;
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
  const updCss = () => {
    const a = parseDuration(t400.value), b = parseDuration(t200.value);
    if (a) t400.value = fmtDuration(a);
    if (b) t200.value = fmtDuration(b);
    swimRef.t400 = a || null; swimRef.t200 = b || null;
    if (a && b && a > b) {
      const css = (a - b) / 2;
      if (css >= 50 && css <= 240) {
        swimRef.css = Math.round(css);
        const lvl = cssLevel(css);
        cssInfo.textContent = `Ta CSS : ${fmtPace100(css)} (niveau ${LEVELS[lvl].label.toLowerCase()}). Les allures de tes séances seront calculées à partir de là.`;
        if (cfg.swimLevel !== lvl) setLevel('swims', lvl);
        refresh();
        return;
      }
    }
    if (a || b) { swimRef.css = settings?.swim?.css || null; cssInfo.textContent = 'Saisis les deux temps (le 400 m doit être plus long que le 200 m) pour calculer ta CSS.'; }
    else { swimRef.css = null; cssInfo.textContent = 'Facultatif : nage 400 m puis, après 5 à 10 min de récupération, 200 m, les deux à fond. Sinon, choisis ton niveau.'; }
  };
  t400.addEventListener('change', updCss);
  t200.addEventListener('change', updCss);

  const block = (k, iconName, title, ...extra) => h('section.card.flat.tight',
    h('div.card-head', h('h3', icon(iconName, 18), title)),
    h('span.field-label', 'Séances par semaine'), boxes[k].countBox, boxes[k].levelBox, ...extra);
  const runExtra = h('div', h('div.fields.mt-12', field('Chrono récent : distance', h('div.input-unit', refDist, h('span.unit', 'km'))), field('Temps', refTime)), refInfo);
  const bikeExtra = h('div', h('div.fields.mt-12', field('FTP', h('div.input-unit', ftpInp, h('span.unit', 'W')), 'Seulement si tu as un capteur de puissance ou un home-trainer connecté')));
  const swimExtra = h('div', h('div.fields.mt-12', field('Test : temps sur 400 m', t400), field('Temps sur 200 m', t200)), cssInfo);
  const liftBlock = block('lifts', 'dumbbell', 'Musculation');
  const runBlock = block('runs', 'run', 'Course à pied & trail', runExtra);
  const bikeBlock = block('bikes', 'bike', 'Vélo', bikeExtra);
  const swimBlock = block('swims', 'swim', 'Natation', swimExtra);

  function refresh() {
    const t = cfg.goal.type;
    raceBox.classList.toggle('hidden', t === 'general');
    weeksBox.classList.toggle('hidden', t !== 'general');
    formatField.classList.toggle('hidden', t !== 'triathlon');
    distField.classList.toggle('hidden', t !== 'trail' && t !== 'velo');
    elevField.classList.toggle('hidden', t !== 'trail' && t !== 'velo');
    metersField.classList.toggle('hidden', t !== 'natation');
    for (const k of Object.keys(SPORTS)) boxes[k].levelBox.classList.toggle('hidden', cfg[k] === 0);
    runExtra.classList.toggle('hidden', cfg.runs === 0);
    bikeExtra.classList.toggle('hidden', cfg.bikes === 0);
    swimExtra.classList.toggle('hidden', cfg.swims === 0);
    const p = previewProgram(cfg, settings);
    preview.innerHTML = '';
    const errs = p.warnings.filter((w) => w.level === 'error');
    preview.append(
      h('div.row.between.wrap', h('b', `${p.weeks} semaines · ${fmtDate.medium(p.start)} → ${fmtDate.medium(p.end)}`), p.classic ? h('span.chip', 'Programme de référence') : null),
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
      ...p.warnings.map((w) => h('div.alert.mt-8.' + (w.level === 'error' ? 'warn' : 'info'), icon(w.level === 'error' ? 'alert' : 'info', 17), h('span', w.text))),
    );
    preview.dataset.valid = errs.length ? '0' : '1';
  }

  const el = h('div.stack',
    h('div.fields', field('Date de début', startInp, 'Le jour de tes mesures de départ')),
    field('Objectif', goalSel),
    raceBox, weeksBox,
    h('p.small.muted', 'Choisis 0 séance pour un sport que tu ne pratiques pas.'),
    h('div.grid.cols-2', liftBlock, runBlock, bikeBlock, swimBlock),
    h('div', h('h4', 'Aperçu de ta semaine type'), h('div.mt-8', preview)),
  );
  updRef();
  updCss();
  refresh();
  return {
    el,
    getValue() {
      document.activeElement?.blur?.();
      if (preview.dataset.valid !== '1') return null;
      return {
        program: normalizeProgram(cfg),
        ref: ref.dist && ref.time ? { ...ref } : null,
        ftp: bikeRef.ftp,
        swim: swimRef.css ? { css: swimRef.css, t400: swimRef.t400, t200: swimRef.t200 } : null,
      };
    },
  };
}

// Enregistre dans les paramètres les références saisies dans le formulaire.
export function applyFormRefs(s, v, today) {
  if (v.ref) { s.running.refDist = v.ref.dist; s.running.refTime = v.ref.time; if (!s.running.refDate) s.running.refDate = today; }
  s.bike = { ...(s.bike || {}), ftp: v.ftp || null };
  if (v.swim) s.swim = { ...(s.swim || {}), ...v.swim };
}
