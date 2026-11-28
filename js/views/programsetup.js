// Configuration du programme : sports, nombre de séances, niveaux, objectif.
// Utilisé au premier lancement et dans Paramètres → Mon programme.
import { h, icon, field, segmented } from '../ui.js';
import { GOALS, LEVELS, LIFT_LEVEL_HELP, RUN_LEVEL_HELP, normalizeProgram, previewProgram, RUN_KIND_LABEL, DEFAULT_PROGRAM } from '../program.js';
import { SESSIONS } from '../exercises.js';
import { vdot as calcVdot, predictTime } from '../running.js';
import { fmtDate, fmtNum, fmtDuration, parseDuration, isISODate, todayISO } from '../util.js';

const DAY_NAMES = { 1: 'Lun', 2: 'Mar', 3: 'Mer', 4: 'Jeu', 5: 'Ven', 6: 'Sam', 0: 'Dim' };

function vdotLevel(v) {
  return v < 33 ? 'debutant' : v < 43 ? 'intermediaire' : 'confirme';
}

// Retourne { el, getValue } ; getValue() -> { program, ref } ou null si invalide.
export function programForm(settings, { fresh = false } = {}) {
  const base = fresh
    ? { ...DEFAULT_PROGRAM, start: todayISO(), lifts: 3, runs: 3, goal: { type: 'general', date: null, targetTime: null } }
    : normalizeProgram(settings?.program);
  const cfg = JSON.parse(JSON.stringify(base));
  const ref = { dist: settings?.running?.refDist || null, time: settings?.running?.refTime || null };
  const preview = h('div.prog-preview');

  const startInp = h('input', { type: 'date', value: cfg.start });
  startInp.addEventListener('change', () => { if (isISODate(startInp.value)) { cfg.start = startInp.value; refresh(); } });
  const weeksInp = h('input', { type: 'text', inputmode: 'numeric', value: String(cfg.weeks) });
  weeksInp.addEventListener('change', () => { const n = parseInt(weeksInp.value, 10); if (n >= 4 && n <= 30) { cfg.weeks = n; refresh(); } else weeksInp.value = String(cfg.weeks); });
  const goalSel = h('select', Object.entries(GOALS).map(([k, g]) => h('option', { value: k, selected: k === cfg.goal.type }, g.label)));
  const raceDate = h('input', { type: 'date', value: cfg.goal.date || '' });
  const target = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 3:45:00 (facultatif)', value: cfg.goal.targetTime ? fmtDuration(cfg.goal.targetTime) : '' });
  const raceBox = h('div.fields.mt-12', field('Date de la course', raceDate), field('Temps visé', target, 'Facultatif : sert à afficher ton allure cible'));
  const weeksBox = h('div', field('Durée du programme', h('div.input-unit', weeksInp, h('span.unit', 'semaines')), '4 à 30 semaines'));
  goalSel.addEventListener('change', () => { cfg.goal.type = goalSel.value; refresh(); });
  raceDate.addEventListener('change', () => { cfg.goal.date = isISODate(raceDate.value) ? raceDate.value : null; refresh(); });
  target.addEventListener('change', () => { const s = parseDuration(target.value); cfg.goal.targetTime = s || null; if (s) target.value = fmtDuration(s); refresh(); });

  const levelHelp = (help, key) => h('p.small.muted.mt-8', help[key]);
  const liftHelp = h('div');
  const runHelp = h('div');
  const liftLevelSeg = () => segmented(Object.entries(LEVELS).map(([k, l]) => ({ label: l.label, value: k })), cfg.liftLevel, (v) => { cfg.liftLevel = v; liftHelp.replaceChildren(levelHelp(LIFT_LEVEL_HELP, v)); refresh(); });
  const runLevelSeg = () => segmented(Object.entries(LEVELS).map(([k, l]) => ({ label: l.label, value: k })), cfg.runLevel, (v) => { cfg.runLevel = v; runHelp.replaceChildren(levelHelp(RUN_LEVEL_HELP, v)); refresh(); });
  liftHelp.append(levelHelp(LIFT_LEVEL_HELP, cfg.liftLevel));
  runHelp.append(levelHelp(RUN_LEVEL_HELP, cfg.runLevel));
  const countSeg = (key) => segmented([0, 1, 2, 3, 4, 5, 6].map((n) => ({ label: String(n), value: n })), cfg[key], (v) => { cfg[key] = v; refresh(); });
  const liftLevelBox = h('div.mt-12', h('span.field-label', 'Ton niveau'), h('div.mt-8', liftLevelSeg()), liftHelp);
  const runLevelBox = h('div.mt-12', h('span.field-label', 'Ton niveau'), h('div.mt-8', runLevelSeg()), runHelp);

  // chrono de référence
  const refDist = h('input', { type: 'text', inputmode: 'decimal', value: ref.dist ? String(ref.dist).replace('.', ',') : '5' });
  const refTime = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 27:30', value: ref.time ? fmtDuration(ref.time) : '' });
  const refInfo = h('p.small.text2.mt-8');
  const updRef = () => {
    const d = parseFloat(String(refDist.value).replace(',', '.'));
    const t = parseDuration(refTime.value);
    ref.dist = d > 0 ? d : null;
    ref.time = t || null;
    if (ref.dist && ref.time) {
      const v = calcVdot(ref.dist, ref.time);
      const lvl = vdotLevel(v);
      refInfo.textContent = `Niveau estimé : ${LEVELS[lvl].label.toLowerCase()} (VDOT ${fmtNum(v, 1)}). Prédictions : 10 km ${fmtDuration(predictTime(v, 10))}, semi ${fmtDuration(predictTime(v, 21.0975))}, marathon ${fmtDuration(predictTime(v, 42.195))}.`;
      if (cfg.runLevel !== lvl) { cfg.runLevel = lvl; runLevelBox.querySelector('.segmented').replaceWith(runLevelSeg()); runHelp.replaceChildren(levelHelp(RUN_LEVEL_HELP, lvl)); }
    } else refInfo.textContent = 'Le plus précis : un chrono récent (5 km, 10 km…). Sinon, choisis ton niveau ci-dessus.';
    refresh();
  };
  refDist.addEventListener('change', updRef);
  refTime.addEventListener('change', () => { const t = parseDuration(refTime.value); if (t) refTime.value = fmtDuration(t); updRef(); });

  const liftBlock = h('section.card.flat.tight',
    h('div.card-head', h('h3', icon('dumbbell', 18), 'Musculation')),
    h('span.field-label', 'Séances par semaine'), h('div.mt-8', countSeg('lifts')), liftLevelBox);
  const runBlock = h('section.card.flat.tight',
    h('div.card-head', h('h3', icon('run', 18), 'Course à pied')),
    h('span.field-label', 'Séances par semaine'), h('div.mt-8', countSeg('runs')), runLevelBox,
    h('div.fields.mt-12', field('Chrono récent : distance', h('div.input-unit', refDist, h('span.unit', 'km'))), field('Temps', refTime)),
    refInfo);

  function refresh() {
    raceBox.classList.toggle('hidden', cfg.goal.type === 'general');
    weeksBox.classList.toggle('hidden', cfg.goal.type !== 'general');
    liftLevelBox.classList.toggle('hidden', cfg.lifts === 0);
    runLevelBox.classList.toggle('hidden', cfg.runs === 0);
    const p = previewProgram(cfg, settings);
    preview.innerHTML = '';
    const errs = p.warnings.filter((w) => w.level === 'error');
    preview.append(
      h('div.row.between.wrap', h('b', `${p.weeks} semaines · ${fmtDate.medium(p.start)} → ${fmtDate.medium(p.end)}`), p.classic ? h('span.chip', 'Programme de référence') : null),
      h('div.week-plan.mt-8', [1, 2, 3, 4, 5, 6, 0].map((d) => {
        const t = p.template[d] || {};
        return h('div.wp-day', h('span.small.muted', DAY_NAMES[d]),
          t.lift ? h('span.tag.lift', SESSIONS[t.lift]?.short || t.lift) : null,
          t.run ? h('span.tag.run', RUN_KIND_LABEL[t.run]) : null,
          !t.lift && !t.run ? h('span.tag.rest', 'Repos') : null);
      })),
      h('p.small.text2.mt-8', [
        p.deloads.length ? `Semaines allégées : ${p.deloads.map((n) => 'S' + n).join(', ')}.` : null,
        p.tests.length ? `Tests : ${p.tests.map((n) => 'S' + n).join(', ')}.` : null,
        p.maxSL ? `Sortie longue la plus longue : ${p.maxSL >= 60 ? `${Math.floor(p.maxSL / 60)} h ${String(p.maxSL % 60).padStart(2, '0')}` : `${p.maxSL} min`}.` : null,
      ].filter(Boolean).join(' ')),
      p.blocs.length ? h('p.small.muted', 'Blocs : ' + p.blocs.map((b) => `${b.name} (S${b.weeks[0]}–S${b.weeks[1]})`).join(' · ')) : null,
      ...p.warnings.map((w) => h('div.alert.mt-8.' + (w.level === 'error' ? 'warn' : 'info'), icon(w.level === 'error' ? 'alert' : 'info', 17), h('span', w.text))),
    );
    preview.dataset.valid = errs.length ? '0' : '1';
  }

  const el = h('div.stack',
    h('div.fields', field('Date de début', startInp, 'Le jour de tes mesures de départ')),
    field('Objectif', goalSel),
    raceBox, weeksBox,
    h('div.grid.cols-2', liftBlock, runBlock),
    h('div', h('h4', 'Aperçu de ta semaine type'), h('div.mt-8', preview)),
  );
  updRef();
  refresh();
  return {
    el,
    getValue() {
      document.activeElement?.blur?.();
      if (preview.dataset.valid !== '1') return null;
      return { program: normalizeProgram(cfg), ref: ref.dist && ref.time ? { ...ref } : null };
    },
  };
}
