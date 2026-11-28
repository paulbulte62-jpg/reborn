import { state } from '../store.js';
import { h, icon, segmented } from '../ui.js';
import { lineChart, barChart, sparkline } from '../charts.js';
import { buildCtx, exerciseHistory, progressStatus, allExerciseIds, weekSummary, runPace, workoutVolume, globalStats } from '../stats.js';
import { EXERCISES, SESSIONS, MUSCLE_GROUPS, exName } from '../exercises.js';
import { WEEKS, WEEKS_COUNT, weekOf, weekDates } from '../program.js';
import { predictTime, vdot } from '../running.js';
import { fmtDate, fmtNum, fmtDuration, fmtPace, round, mean } from '../util.js';
import { RUN_TYPE_LABEL } from './run.js';

export function render(root, params) {
  const ctx = buildCtx();
  const tab = params.tab || 'muscu';
  root.appendChild(h('div.page-head',
    h('div', h('h1', 'Performances'), h('div.sub', 'Force, volume, records et course à pied, calculés à partir de tes séances enregistrées.')),
    h('div.page-actions', segmented([{ label: 'Musculation', value: 'muscu' }, { label: 'Course à pied', value: 'course' }], tab, (v) => { location.hash = '#/performances/' + v; }))));
  if (tab === 'course') renderRunning(root, ctx);
  else if (params.ex && EXERCISES[params.ex]) renderExercise(root, params.ex, ctx);
  else renderLifting(root, ctx);
}

function metricLabel(def) {
  return def.unit === 's' ? 'Meilleur temps' : def.unit === 'bw' ? '1RM estimé (corps + lest)' : '1RM estimé';
}
function metricFmt(def, v) {
  if (v === null || v === undefined) return '–';
  return def.unit === 's' ? `${fmtNum(v)} s` : `${fmtNum(v, 1)} kg`;
}

// ------------------------------------------------------------------ musculation
function renderLifting(root, ctx) {
  const ids = allExerciseIds();
  const rows = ids.map((id) => {
    const def = EXERCISES[id];
    const hist = exerciseHistory(id, ctx);
    const best = hist.reduce((a, x) => (x.best && (!a || x.best.metric > a.best.metric) ? x : a), null);
    return { id, def, hist, best, status: progressStatus(hist), last: hist[hist.length - 1], prs: hist.filter((x) => x.pr).length };
  });
  const done = [...state.workouts.values()].filter((w) => w.status === 'done');
  // volume hebdo
  const weeks = [];
  for (let n = 1; n <= WEEKS_COUNT; n++) { const s = weekSummary(n, ctx); if (!s.started) break; weeks.push(s); }
  const vChart = h('div'), sChart = h('div');
  const totalVol = done.reduce((a, w) => a + workoutVolume(w).vol, 0);
  const prTotal = rows.reduce((a, r) => a + r.prs, 0);
  const up = rows.filter((r) => r.status.key === 'up').length, flat = rows.filter((r) => r.status.key === 'flat').length, down = rows.filter((r) => r.status.key === 'down').length;
  root.appendChild(h('div.kpis',
    kpi('Séances terminées', fmtNum(done.length), '', `sur ${globalStats(ctx).totalLiftsPlanned} prévues`),
    kpi('Tonnage total', fmtNum(totalVol / 1000, 1), 't', 'Charge × répétitions'),
    kpi('Records personnels', fmtNum(prTotal), '', 'Nouvelles meilleures séries'),
    kpi('Tendance des exercices', `${up}`, 'en progrès', `${flat} stables · ${down} en baisse`)));
  root.appendChild(h('div.grid.cols-2.mt-16',
    h('section.card', h('div.card-head', h('h3', 'Volume hebdomadaire'), h('span.small.muted', 'tonnes soulevées')), vChart),
    h('section.card', h('div.card-head', h('h3', 'Séries validées par semaine')), sChart)));
  barChart(vChart, { categories: weeks.map((w) => 'S' + w.n), catLabel: 'Semaine', series: [{ name: 'Tonnage', color: 'var(--lift)', values: weeks.map((w) => round(w.volume / 1000, 2)), colors: weeks.map((w) => (WEEKS[w.n].type === 'deload' ? 'var(--recov)' : 'var(--lift)')), format: (v) => `${fmtNum(v, 2)} t` }], yFormat: (v) => fmtNum(v, 1), height: 200, empty: 'Termine ta première séance pour voir ton volume.' });
  barChart(sChart, { categories: weeks.map((w) => 'S' + w.n), catLabel: 'Semaine', series: [{ name: 'Séries', color: 'var(--c-yellow)', values: weeks.map((w) => w.hardSets), format: (v) => `${fmtNum(v)} séries` }], height: 200, empty: 'Aucune série validée pour l’instant.' });

  // séries par groupe musculaire (semaine en cours)
  const wk = weekOf(ctx.today);
  if (wk && wk > 0) {
    const dates = weekDates(wk);
    const counts = Object.fromEntries(Object.keys(MUSCLE_GROUPS).map((g) => [g, 0]));
    for (const d of dates) for (const w of ctx.workouts.get(d) || []) for (const ex of w.exercises || []) {
      const n = (ex.sets || []).filter((s) => s.done).length;
      for (const [g, list] of Object.entries(MUSCLE_GROUPS)) if (list.includes(ex.exId)) counts[g] += n;
    }
    const gc = h('div');
    root.appendChild(h('section.card.mt-16', h('div.card-head', h('h3', `Séries par groupe musculaire · semaine ${wk}`), h('span.small.muted', 'Repère hypertrophie : 10 à 20 séries par semaine')), gc));
    barChart(gc, { categories: Object.keys(counts), catLabel: 'Groupe', series: [{ name: 'Séries', color: 'var(--lift)', values: Object.values(counts), format: (v) => `${v} séries` }], height: 190, empty: 'Aucune série validée cette semaine.' });
  }

  root.appendChild(h('div.section-title', h('h2', 'Exercices'), h('span.small.muted', 'Comparaison des 2 dernières séances avec les 2 précédentes (hors semaines allégées)')));
  root.appendChild(h('section.card', h('div.table-scroll', h('table.table',
    h('thead', h('tr', h('th', 'Exercice'), h('th', 'Meilleure perf.'), h('th', 'Dernière séance'), h('th', 'Tendance'), h('th.hide-mobile', 'Évolution'), h('th', 'Records'))),
    h('tbody', rows.map((r) => {
      const st = r.status;
      const vals = r.hist.filter((x) => x.best).map((x) => x.best.metric);
      return h('tr.click', { onclick: () => { location.hash = `#/performances/muscu/${r.id}`; } },
        h('td', h('b', exName(r.id, ctx.settings)), h('div.small.muted', sessionsOf(r.id))),
        h('td', r.best ? metricFmt(r.def, r.best.best.metric) : '–'),
        h('td.small', r.last ? `${fmtDate.short(r.last.date)} · ${setTxt(r.def, r.last.best)}` : h('span.muted', 'Jamais réalisé')),
        h('td', st.key === 'na' ? h('span.small.muted', st.label) : h('span.' + (st.key === 'up' ? 'trend-up' : st.key === 'down' ? 'trend-down' : 'trend-flat'), `${st.key === 'up' ? '▲' : st.key === 'down' ? '▼' : '►'} ${st.label} (${st.pct > 0 ? '+' : ''}${fmtNum(st.pct, 1)} %)`)),
        h('td.hide-mobile', vals.length > 1 ? sparkline(vals.slice(-12), { color: 'var(--lift)', width: 100, height: 28 }) : h('span.small.muted', '–')),
        h('td', r.prs ? `${r.prs}` : '–'));
    })))),
    h('p.small.muted.mt-8', '1RM estimé = charge × (1 + répétitions ÷ 30) (formule d’Epley). Pour les exercices au poids du corps, la charge inclut ton poids (tendance) et le lest.')));
}

function sessionsOf(id) {
  return Object.values(SESSIONS).filter((s) => s.exercises.some((e) => e.ex === id)).map((s) => s.short).join(', ');
}
function setTxt(def, b) {
  if (!b) return '–';
  if (def.unit === 's') return `${b.r} s`;
  if (def.unit === 'bw') return `${b.r} reps${b.w ? ` +${fmtNum(b.w, 1)} kg` : ''}`;
  return `${fmtNum(b.w, 1)} kg × ${b.r}`;
}

function renderExercise(root, id, ctx) {
  const def = EXERCISES[id];
  const hist = exerciseHistory(id, ctx);
  const st = progressStatus(hist);
  root.appendChild(h('div.row.wrap', { style: { marginBottom: '14px' } }, h('a.btn.sm', { href: '#/performances/muscu' }, icon('chevronL', 16), 'Tous les exercices')));
  root.appendChild(h('section.card',
    h('div.card-head', h('div', h('h2', exName(id, ctx.settings)), h('div.sub', `${def.muscles.join(', ')} · ${sessionsOf(id)}`)), st.key !== 'na' ? h('span.' + (st.key === 'up' ? 'trend-up' : st.key === 'down' ? 'trend-down' : 'trend-flat'), `${st.label} (${st.pct > 0 ? '+' : ''}${fmtNum(st.pct, 1)} %)`) : h('span.small.muted', st.label)),
    hist.length ? null : h('p.muted', 'Aucune série enregistrée pour cet exercice.')));
  if (!hist.length) return;
  const best = hist.reduce((a, x) => (x.best && (!a || x.best.metric > a.best.metric) ? x : a), null);
  const heaviest = hist.reduce((a, x) => (x.topW > (a?.topW || 0) ? x : a), null);
  const bestVol = hist.reduce((a, x) => (x.vol > (a?.vol || 0) ? x : a), null);
  root.appendChild(h('div.kpis.mt-16',
    kpi(metricLabel(def), metricFmt(def, best?.best.metric), '', best ? `${setTxt(def, best.best)} · ${fmtDate.short(best.date)}` : ''),
    def.unit === 'kg' ? kpi('Charge la plus lourde', heaviest ? fmtNum(heaviest.topW, 1) : '–', 'kg', heaviest ? fmtDate.short(heaviest.date) : '') : kpi('Meilleures répétitions', fmtNum(Math.max(...hist.map((x) => x.bestReps))), def.unit === 's' ? 's' : 'reps', ''),
    def.unit === 'kg' ? kpi('Meilleur volume', bestVol ? fmtNum(bestVol.vol) : '–', 'kg', bestVol ? fmtDate.short(bestVol.date) : '') : kpi('Séances', String(hist.length), '', ''),
    kpi('Séances réalisées', String(hist.length), '', `${hist.filter((x) => x.pr).length} record(s)`)));
  const c1 = h('div'), c2 = h('div');
  root.appendChild(h('div.grid.cols-2.mt-16',
    h('section.card', h('div.card-head', h('h3', metricLabel(def)), h('span.small.muted', 'meilleure série de chaque séance')), c1),
    h('section.card', h('div.card-head', h('h3', def.unit === 'kg' ? 'Volume par séance' : 'Répétitions totales par séance')), c2)));
  lineChart(c1, { height: 220, series: [{ name: metricLabel(def), color: 'var(--lift)', points: hist.filter((x) => x.best).map((x) => ({ x: x.date, y: round(x.best.metric, 1), note: `${setTxt(def, x.best)}${x.pr ? ' · record' : ''}${x.deload ? ' · semaine allégée' : ''}` })), style: 'linedots', format: (v) => metricFmt(def, v) }], yFormat: (v) => fmtNum(v, 0) });
  barChart(c2, { categories: hist.map((x) => fmtDate.short(x.date)), catLabel: 'Séance', series: [{ name: def.unit === 'kg' ? 'Volume' : 'Répétitions', color: 'var(--c-yellow)', values: hist.map((x) => (def.unit === 'kg' ? Math.round(x.vol) : x.sets.reduce((a, s) => a + s.r, 0))), format: (v) => (def.unit === 'kg' ? `${fmtNum(v)} kg` : `${fmtNum(v)}`) }], height: 220 });
  root.appendChild(h('section.card.mt-16', h('div.card-head', h('h3', 'Historique détaillé')), h('div.table-scroll', h('table.table.compact',
    h('thead', h('tr', h('th', 'Date'), h('th', 'Sem.'), h('th', 'Séries'), h('th', 'Meilleure'), h('th', ''))),
    h('tbody', hist.slice().reverse().map((x) => h('tr', h('td', fmtDate.shortW(x.date)), h('td', `S${x.week}`), h('td.small', x.sets.map((s) => (def.unit === 's' ? `${s.r} s` : `${fmtNum(s.w || 0, 1)}×${s.r}${s.rpe ? ` @${String(s.rpe).replace('.', ',')}` : ''}`)).join(' · ')), h('td', metricFmt(def, x.best?.metric)), h('td', x.pr ? h('span.pill.st-reussie', 'Record') : x.deload ? h('span.tag.deload', 'Allégée') : ''))))))));
}

// ------------------------------------------------------------------ course
function renderRunning(root, ctx) {
  const runs = [...state.runs.values()].filter((r) => r.distanceKm > 0 && r.durationS > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const km = runs.reduce((a, r) => a + r.distanceKm, 0);
  const ef = runs.filter((r) => r.type === 'ef');
  const efPace = ef.length ? mean(ef.slice(-4).map(runPace)) : null;
  const ref = ctx.runRef;
  root.appendChild(h('div.row.wrap', { style: { marginBottom: '14px' } }, h('a.btn.sm.primary', { href: `#/course/${ctx.today}` }, icon('plus', 16), 'Enregistrer une course')));
  root.appendChild(h('div.kpis',
    kpi('Distance totale', fmtNum(km, 1), 'km', `${runs.length} course(s)`),
    kpi('Allure EF récente', efPace ? fmtPace(efPace, false) : '–', '/km', ef.length ? `moyenne des ${Math.min(4, ef.length)} dernières EF` : 'Aucune endurance fondamentale'),
    kpi('VDOT (niveau)', ref ? fmtNum(ref.vdot, 1) : '–', '', ref ? ref.source : 'Saisis un chrono ou fais le test'),
    kpi('Prédictions', ref ? fmtDuration(predictTime(ref.vdot, 5)) : '–', '5 km', ref ? `10 km ${fmtDuration(predictTime(ref.vdot, 10))} · semi ${fmtDuration(predictTime(ref.vdot, 21.0975))}` : 'Calculées depuis ton VDOT')));
  const weeks = [];
  for (let n = 1; n <= WEEKS_COUNT; n++) { const s = weekSummary(n, ctx); if (!s.started) break; weeks.push(s); }
  const kmChart = h('div'), paceChart = h('div'), effChart = h('div');
  root.appendChild(h('div.grid.cols-2.mt-16',
    h('section.card', h('div.card-head', h('h3', 'Kilomètres par semaine')), kmChart),
    h('section.card', h('div.card-head', h('h3', 'Allure des sorties'), h('span.small.muted', 'plus bas = plus rapide')), paceChart)));
  barChart(kmChart, { categories: weeks.map((w) => 'S' + w.n), catLabel: 'Semaine', series: [{ name: 'Distance', color: 'var(--run)', values: weeks.map((w) => w.km), format: (v) => `${fmtNum(v, 1)} km` }], yFormat: (v) => fmtNum(v, 0), height: 200, empty: 'Enregistre ta première course pour voir tes kilomètres.' });
  const byType = (t, color, name) => ({ name, color, points: runs.filter((r) => r.type === t).map((r) => ({ x: r.date, y: runPace(r), note: `${fmtNum(r.distanceKm, 2)} km en ${fmtDuration(r.durationS)}${r.avgHr ? ` · ${r.avgHr} bpm` : ''}` })), style: 'linedots', format: (v) => fmtPace(v) });
  lineChart(paceChart, { height: 200, series: [byType('ef', 'var(--c-blue)', 'Endurance'), byType('sl', 'var(--c-aqua)', 'Sortie longue'), byType('qualite', 'var(--c-orange)', 'Qualité'), byType('test', 'var(--c-yellow)', 'Test')], yFormat: (v) => fmtPace(v, false), empty: 'Aucune course enregistrée.' });
  const withHr = runs.filter((r) => r.avgHr > 0 && (r.type === 'ef' || r.type === 'sl'));
  root.appendChild(h('section.card.mt-16', h('div.card-head', h('h3', 'Efficacité aérobie'), h('span.small.muted', 'vitesse (m/min) ÷ FC moyenne × 100 · plus haut = mieux')), effChart,
    h('p.small.muted.mt-8', 'Sur les sorties faciles : si tu cours plus vite pour la même fréquence cardiaque, ton endurance progresse. Nécessite la FC moyenne.')));
  lineChart(effChart, { height: 180, series: [{ name: 'Efficacité', color: 'var(--c-violet)', points: withHr.map((r) => ({ x: r.date, y: round(((r.distanceKm * 1000) / (r.durationS / 60) / r.avgHr) * 100, 1) })), style: 'linedots' }], yFormat: (v) => fmtNum(v, 0), empty: 'Renseigne la FC moyenne de tes sorties faciles pour suivre cet indicateur.' });

  const tests = runs.filter((r) => r.type === 'test');
  if (tests.length) {
    root.appendChild(h('section.card.mt-16', h('div.card-head', h('h3', icon('trophy', 18), 'Tests chrono')), h('table.table.compact',
      h('thead', h('tr', h('th', 'Date'), h('th', 'Distance'), h('th', 'Temps'), h('th', 'Allure'), h('th', 'VDOT'), h('th', 'Prédiction 10 km'))),
      h('tbody', tests.map((r) => { const v = vdot(r.distanceKm, r.durationS); return h('tr', h('td', fmtDate.short(r.date)), h('td', `${fmtNum(r.distanceKm, 2)} km`), h('td', fmtDuration(r.durationS)), h('td', fmtPace(runPace(r))), h('td', fmtNum(v, 1)), h('td', fmtDuration(predictTime(v, 10)))); })))));
  }
  root.appendChild(h('div.section-title', h('h2', 'Historique des sorties')));
  root.appendChild(h('section.card', runs.length ? h('div.table-scroll', h('table.table',
    h('thead', h('tr', h('th', 'Date'), h('th', 'Type'), h('th', 'Distance'), h('th', 'Durée'), h('th', 'Allure'), h('th', 'Vitesse'), h('th', 'FC'), h('th', 'kcal'))),
    h('tbody', runs.slice().reverse().map((r) => h('tr.click', { onclick: () => { location.hash = '#/course/' + r.date; } },
      h('td', fmtDate.shortW(r.date)), h('td', RUN_TYPE_LABEL[r.type] || r.type), h('td', `${fmtNum(r.distanceKm, 2)} km`), h('td', fmtDuration(r.durationS)), h('td', fmtPace(runPace(r))), h('td', `${fmtNum(3600 / runPace(r), 1)} km/h`), h('td', r.avgHr ? `${r.avgHr}` : '–'), h('td', r.kcal ? fmtNum(r.kcal) : '–')))))) : h('p.muted', 'Aucune course enregistrée pour l’instant.')));
}

function kpi(label, value, unit, sub) {
  return h('div.kpi', h('div.stat-label', label), h('div.stat-value', value, unit ? h('span.u', unit) : null), sub ? h('div.stat-delta', sub) : null);
}
