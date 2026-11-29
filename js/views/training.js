import { h, icon } from '../ui.js';
import { buildCtx, weekSummary, dayStatus, STATUS_LABEL } from '../stats.js';
import { WEEKS, WEEKS_COUNT, BLOCS, RUNS, TEMPLATE, TEMPLATE_RATIONALE, MOBILITY, PROGRAM, GOALS, weekOf, weekDates, prescription, RUN_KIND_LABEL, WEEK_TYPE_LABEL, START, END, dayPlan, goalLabel } from '../program.js';
import { SESSIONS, EXERCISES, ROLE_LABEL, ROLE_REST, exName } from '../exercises.js';
import { sessionTotals } from '../running.js';
import { fmtMin } from '../multisport.js';
import { fmtDate, fmtNum } from '../util.js';
import { liftSummary } from './components.js';

const DAY_NAMES = { 1: 'Lundi', 2: 'Mardi', 3: 'Mercredi', 4: 'Jeudi', 5: 'Vendredi', 6: 'Samedi', 0: 'Dimanche' };

export function render(root, params) {
  const ctx = buildCtx();
  const t = ctx.today;
  const curWeek = weekOf(t);
  let wk = params.week ? Number(params.week) : (curWeek && curWeek > 0 ? curWeek : 1);
  if (!(wk >= 1 && wk <= WEEKS_COUNT)) wk = 1;
  const weekNums = Array.from({ length: WEEKS_COUNT }, (_, i) => i + 1);
  const deloads = weekNums.filter((n) => WEEKS[n].type === 'deload' || WEEKS[n].type === 'taper');
  const tests = weekNums.filter((n) => WEEKS[n].testRun || WEEKS[n].type === 'test' || Object.values(RUNS[n] || {}).some((r) => r.isTest));
  const goalTxt = PROGRAM && PROGRAM.goal.type !== 'general' ? ` · objectif ${goalLabel(PROGRAM.goal).toLowerCase()} le ${fmtDate.medium(PROGRAM.goal.date)}` : '';
  const perWeek = [
    PROGRAM?.lifts ? `${PROGRAM.lifts} ${PROGRAM.liftMode === 'renfo' ? 'renforcement' : 'musculation'}` : null,
    PROGRAM?.runs ? `${PROGRAM.runs} course${PROGRAM.runs > 1 ? 's' : ''}` : null,
    PROGRAM?.bikes ? `${PROGRAM.bikes} vélo` : null,
    PROGRAM?.swims ? `${PROGRAM.swims} natation` : null,
  ].filter(Boolean).join(' + ') || 'aucune séance';

  root.appendChild(h('div.page-head',
    h('div', h('h1', 'Semaines et séances'), h('div.sub', `${WEEKS_COUNT} semaines · par semaine : ${perWeek}${goalTxt}`)),
    curWeek > 0 ? h('div.page-actions', h('a.btn', { href: '#/entrainements/' + curWeek }, 'Semaine en cours')) : null));

  // timeline des blocs
  const bar = h('div.bloc-bar', Object.entries(BLOCS).map(([, b]) => h('div', { style: { flex: String(b.weeks[1] - b.weeks[0] + 1), background: b.color }, title: b.name })));
  root.appendChild(h('section.card',
    h('div.card-head', h('h3', 'Périodisation'), h('span.small.muted', `Récupération / affûtage : ${deloads.map((n) => 'S' + n).join(', ') || '–'} · Tests et course : ${tests.map((n) => 'S' + n).join(', ') || '–'}`)),
    bar,
    h('div.grid.cols-3.mt-16', Object.entries(BLOCS).map(([n, b]) => h('div',
      h('div.row', h('span.dot-cat', { style: { background: b.color } }), h('b', `Bloc ${n} · ${b.name}`), h('span.small.muted', `S${b.weeks[0]}–S${b.weeks[1]}`)),
      h('p.small.text2.mt-8', b.goal)))),
  ));

  // sélecteur de semaine
  const chips = h('div.row.wrap', { style: { gap: '6px' } }, weekNums.map((n) => h('a.chip' + (n === wk ? '.on' : ''), { href: '#/entrainements/' + n, title: WEEKS[n].title }, `S${n}${WEEKS[n].type === 'deload' || WEEKS[n].type === 'taper' ? ' ↓' : tests.includes(n) ? ' ★' : ''}`)));
  root.appendChild(h('div.section-title', h('h2', 'Programme semaine par semaine')));
  root.appendChild(chips);
  root.appendChild(weekDetail(wk, ctx));

  // gabarit hebdo + principes
  root.appendChild(h('div.section-title', h('h2', 'Structure et principes')));
  root.appendChild(h('div.grid.cols-2',
    h('section.card',
      h('div.card-head', h('h3', icon('calendar', 18), 'Semaine type')),
      h('table.table', h('tbody', [1, 2, 3, 4, 5, 6, 0].map((d) => {
        const tp = TEMPLATE[d] || {};
        return h('tr', h('td', h('b', DAY_NAMES[d])),
          h('td', tp.lift ? h('span.tag.lift', SESSIONS[tp.lift].name) : null, ' ', tp.run ? h('span.tag.run', RUN_KIND_LABEL[tp.run]) : null, ' ', tp.bike ? h('span.tag.bike', RUN_KIND_LABEL[tp.bike]) : null, ' ', tp.swim ? h('span.tag.swim', RUN_KIND_LABEL[tp.swim]) : null, !tp.lift && !tp.run && !tp.bike && !tp.swim ? h('span.tag.rest', 'Récupération') : null),
          h('td.small.muted', MOBILITY[tp.mobility || 'recup'].name));
      }))),
      h('ul.cues.mt-12', TEMPLATE_RATIONALE.map((r) => h('li', r)))),
    h('section.card',
      h('div.card-head', h('h3', icon('bolt', 18), 'Règles de progression')),
      h('ul.cues',
        h('li', h('b', 'RPE et réserve : '), 'chaque série est prescrite avec un RPE (effort sur 10). RPE 7 = 3 répétitions en réserve. On ne va jamais à l’échec sur les mouvements principaux.'),
        PROGRAM?.liftMode === 'renfo' ? h('li', h('b', 'Renforcement ciblé : '), 'séries longues (12-15) au début, puis 10-12, puis plus lourd (6-8) quand l’objectif approche. Ajoute de la charge (haltère, lest) quand toutes les séries sont faciles au RPE prévu. La pliométrie se fait frais, en qualité, jamais jusqu’à la fatigue.') : null,
        h('li', h('b', 'Double progression : '), 'dans une fourchette (ex. 8-12), augmente d’abord les répétitions. Quand toutes les séries atteignent le haut de la fourchette au RPE prévu, ajoute la plus petite charge possible.'),
        h('li', h('b', 'Suggestions automatiques : '), 'l’application calcule une charge à partir de ta meilleure série de la dernière séance (formule d’Epley ajustée au RPE), plafonnée à +7,5 %.'),
        h('li', h('b', 'Récupération planifiée : '), '3 semaines de charge puis 1 semaine allégée (−10 % de charge, moitié moins de séries). C’est là que le corps assimile le travail.'),
        PROGRAM?.runs ? h('li', h('b', 'Course : '), '80 % du temps en endurance fondamentale, une à deux séances intenses par semaine selon le nombre de sorties. Volume en hausse d’environ 10 % par semaine au maximum, hors récupération.') : null,
        PROGRAM?.bikes ? h('li', h('b', 'Vélo : '), 'surtout de l’endurance (zone 2), une à deux séances de qualité (cadence, force, sweet spot puis seuil) et une sortie longue qui s’allonge progressivement. Les zones se règlent sur ta FTP si tu as un capteur de puissance, sinon sur la FC et le ressenti.') : null,
        PROGRAM?.swims ? h('li', h('b', 'Natation : '), 'la technique d’abord (éducatifs à chaque séance), puis des séries à ta vitesse critique (CSS) et une nage longue. Volume en mètres, en hausse progressive.') : null,
        h('li', h('b', 'Signaux d’alerte : '), 'douleur articulaire ou tendineuse qui persiste plus de 48 h, FC de repos +7 bpm plusieurs jours, sommeil dégradé : allège ou décale (bouton « Déplacer » sur la séance).'),
        h('li', h('b', 'En déficit calorique : '), 'priorité à la qualité et aux protéines. Garder sa force est déjà une victoire.'),
      )),
  ));

  // bibliothèque des séances
  const used = [...new Set(Object.values(TEMPLATE).map((t) => t?.lift).filter(Boolean))];
  if (used.length) {
    root.appendChild(h('div.section-title', h('h2', `Tes ${used.length} séance${used.length > 1 ? 's' : ''} de musculation · prescriptions S${wk}`)));
    root.appendChild(h('div.grid.cols-2', used.map((k) => sessionCard(SESSIONS[k], wk, ctx))));
  }
}

function weekDetail(n, ctx) {
  const w = WEEKS[n];
  const s = weekSummary(n, ctx);
  const runs = RUNS[n] || {};
  const vd = ctx.planVdot;
  const runRow = (k, cls) => {
    const spec = runs[k];
    const tot = sessionTotals(spec, ctx.totalsOpts);
    const val = spec.sport === 'swim' && tot.meters ? `${fmtNum(tot.meters)} m · ≈ ${fmtMin(Math.round(tot.sec / 60))}` : tot.sec ? `≈ ${fmtMin(Math.round(tot.sec / 60))}` : spec.sport === 'tri' ? 'Jour J' : 'chrono';
    return h('div.metric-line', h('span.k', h('span.tag.' + cls, RUN_KIND_LABEL[k]), ' ', spec.title), h('span.v', val));
  };
  const runKinds = ['EF', 'Q', 'EF2', 'Q2', 'EF3', 'SL', 'RACE'].filter((k) => runs[k]);
  const bikeKinds = ['BE', 'BQ', 'BE2', 'BQ2', 'BE3', 'BL', 'BRACE'].filter((k) => runs[k]);
  const swimKinds = ['NE', 'NQ', 'NE2', 'NQ2', 'NE3', 'NL', 'NRACE'].filter((k) => runs[k]);
  const usedLift = Object.values(TEMPLATE).some((t) => t?.lift);
  const roles = PROGRAM?.liftMode === 'renfo' ? ['renfo', 'plyo', 'core'] : ['main', 'sec', 'acc', 'core'];
  return h('section.card.mt-12',
    h('div.card-head',
      h('div', h('h3', `Semaine ${n} · ${w.title}`), h('div.sub', `${fmtDate.medium(s.dates[0])} → ${fmtDate.medium(s.dates[s.dates.length - 1])} · Bloc ${w.bloc} ${BLOCS[w.bloc].name}`)),
      h('span.tag.' + (w.type === 'deload' || w.type === 'taper' ? 'deload' : w.type === 'test' || w.type === 'race' ? 'test' : 'lift'), WEEK_TYPE_LABEL[w.type])),
    h('p.text2', w.note),
    h('div.grid.cols-2.mt-12',
      usedLift ? h('div',
        h('h4', PROGRAM?.liftMode === 'renfo' ? 'Renforcement : séries × répétitions' : 'Musculation : séries × répétitions'),
        h('table.table.compact.mt-8', h('tbody', roles.map((r) => h('tr', h('td', ROLE_LABEL[r]), h('td', prescription(n, r).map((g) => `${g.sets} × ${g.reps}${g.rpe !== '—' ? ` @ RPE ${g.rpe}` : ''}${g.label ? ` (${g.label})` : ''}`).join(' + ')), h('td.small.muted', ROLE_REST[r].text)))))) : null,
      runKinds.length || bikeKinds.length || swimKinds.length ? h('div',
        runKinds.length ? [h('h4', 'Course à pied'), h('div.mt-8', runKinds.map((k) => runRow(k, 'run')))] : null,
        bikeKinds.length ? [h('h4' + (runKinds.length ? '.mt-12' : ''), 'Vélo'), h('div.mt-8', bikeKinds.map((k) => runRow(k, 'bike')))] : null,
        swimKinds.length ? [h('h4' + (runKinds.length || bikeKinds.length ? '.mt-12' : ''), 'Natation'), h('div.mt-8', swimKinds.map((k) => runRow(k, 'swim')))] : null) : null),
    h('h4.mt-16', 'Jours de la semaine'),
    h('div.table-scroll.mt-8', h('table.table.compact', h('tbody', s.dates.map((d) => {
      const st = dayStatus(d, ctx);
      const p = st.plan;
      return h('tr.click', { onclick: () => { location.hash = '#/jour/' + d; } },
        h('td', fmtDate.shortW(d)),
        h('td', p.lift ? h('span.tag.lift', SESSIONS[p.lift.key].short) : null, ' ', p.run ? h('span.tag.run', p.runSpec?.isRace ? 'Jour J !' : p.runSpec?.isTest ? 'Test 5 km' : RUN_KIND_LABEL[p.run.kind]) : null, ' ', p.bike ? h('span.tag.bike', p.bikeSpec?.isRace ? 'Jour J !' : RUN_KIND_LABEL[p.bike.kind]) : null, ' ', p.swim ? h('span.tag.swim', p.swimSpec?.isRace ? 'Jour J !' : RUN_KIND_LABEL[p.swim.kind]) : null, p.rest ? h('span.tag.rest', 'Repos') : null),
        h('td', st.counted || st.status === 'en_cours' ? h('span.pill.st-' + st.status, `${STATUS_LABEL[st.status]} · ${st.rate} %`) : h('span.small.muted', STATUS_LABEL[st.status])));
    })))),
  );
}

function sessionCard(s, wk, ctx) {
  return h('section.card.session-card',
    h('div.card-head', h('div', h('h3', icon('dumbbell', 18), s.name), h('div.sub', s.focus)), h('span.small.muted', liftSummary(wk, s))),
    h('div.presc', s.muscles.map((m) => h('span.chip', m))),
    h('div.table-scroll', h('table.table.compact',
      h('thead', h('tr', h('th', 'Exercice'), h('th', 'Prescription'), h('th', 'Repos'))),
      h('tbody', s.exercises.map((e) => {
        const def = EXERCISES[e.ex];
        const g = prescription(wk, e.role);
        return h('tr',
          h('td', h('details', h('summary', h('b', exName(e.ex, ctx.settings)), h('div.small.muted', `${ROLE_LABEL[e.role]} · ${def.muscles.join(', ')}`)), h('ul.cues', def.cues.map((c) => h('li', c))), h('p.small.muted', 'Alternative : ' + def.alt))),
          h('td.small', g.map((x) => `${x.sets} × ${x.reps}${x.rpe !== '—' ? ` @ ${x.rpe}` : ''}`).join(' + ')),
          h('td.small.muted', ROLE_REST[e.role].text));
      })))),
  );
}

export { START, END, dayPlan, fmtNum };
