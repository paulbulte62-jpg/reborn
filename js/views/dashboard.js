import { updateSettings } from '../store.js';
import { IS_LOCAL } from '../config.js';
import { requestRender } from '../bus.js';
import { state } from '../store.js';
import { h, icon, progressBar } from '../ui.js';
import { lineChart, sparkline } from '../charts.js';
import { buildCtx, globalStats, weekSummary, bodySnapshot, alerts, dayStatus, weekGoals, recoveryScore, plannedWeightAt, STATUS_LABEL, weightDeltaGood, bodyGoal } from '../stats.js';
import { programProgress, weekOf, WEEKS, WEEKS_COUNT, BLOCS, START, END, TOTAL_DAYS, inProgram, dayPlan, weekDates, WEEK_TYPE_LABEL, PROGRAM, isTracked, WEEK1 } from '../program.js';
import { fmtNum, fmtDate, fmtSigned, addDays, diffDays } from '../util.js';
import { guessMeal } from './meal.js';
import { checklistCard, sessionCards, stepsCard, nutritionSummaryCard, waterCard, recoveryCard } from './components.js';

export function render(root) {
  const ctx = buildCtx();
  const t = ctx.today;
  const prog = programProgress(t);
  const g = globalStats(ctx);
  const snap = bodySnapshot(ctx);
  const focusDay = inProgram(t) ? t : t < START ? START : END;
  const week = weekOf(focusDay);
  const winfo = WEEKS[week];

  // ---- en-tête
  root.appendChild(h('div.page-head',
    h('div', h('h1', ctx.settings.profile.name ? `Bonjour ${ctx.settings.profile.name}` : { perte: 'Ma transformation', maintien: 'Ma forme', prise: 'Ma prise de muscle' }[bodyGoal()]), h('div.sub', `${fmtDate.longY(t)} · ${week === 0 ? 'Jour 0' : `Semaine ${week}/${WEEKS_COUNT}`} · Bloc ${winfo.bloc} ${BLOCS[winfo.bloc].name}${winfo.type !== 'build' && winfo.type !== 'start' ? ' · ' + WEEK_TYPE_LABEL[winfo.type] : ''}`)),
    h('div.page-actions', nextAction(focusDay, ctx))));

  const al = alerts(ctx);
  if (al.length) root.appendChild(h('div.stack', { style: { gap: '8px', marginBottom: '16px' } }, al.slice(0, 4).map((a) => h(a.href ? 'a.alert.' + a.tone : 'div.alert.' + a.tone, a.href ? { href: a.href } : {}, icon(a.tone === 'warn' ? 'alert' : a.tone === 'good' ? 'check' : 'info', 18), h('span', a.text)))));

  // ---- installation sur l'écran d'accueil (version iPhone ouverte dans le navigateur)
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  let hideInstall = false;
  try { hideInstall = Number(localStorage.getItem('reborn.installHint') || 0) > Date.now(); } catch { /* stockage indisponible */ }
  if (IS_LOCAL && !standalone && !hideInstall) {
    const box = h('div.alert.warn', { style: { marginBottom: '16px', alignItems: 'center' } }, icon('download', 18),
      h('span', { style: { flex: '1' } }, h('b', 'Installe Reborn sur ton écran d’accueil. '), 'Dans Safari : bouton Partager, puis « Sur l’écran d’accueil ». L’app s’ouvre en plein écran, fonctionne sans internet, et tes données sont mieux protégées par le téléphone.'),
      h('button.btn.sm', { type: 'button', onclick: () => { try { localStorage.setItem('reborn.installHint', String(Date.now() + 3 * 86400000)); } catch { /* ignore */ } box.remove(); } }, 'Plus tard'));
    root.appendChild(box);
  }

  // ---- bien démarrer (premiers jours)
  if (ctx.settings.meta?.guide && t <= addDays(START, 10)) {
    root.appendChild(h('section.card', { style: { marginBottom: '16px' } },
      h('div.card-head', h('h3', icon('star', 18), 'Bien démarrer'), h('button.btn.sm', { type: 'button', onclick: () => { updateSettings((s) => { s.meta = { ...(s.meta || {}), guide: false }; }); requestRender(); } }, 'J’ai compris')),
      h('div.guide-steps',
        h('div.guide-step', h('b', icon('calendar', 16), 'Chaque jour'), 'Ouvre « Ma journée » : tes séances et ta checklist t’attendent, rien d’autre à retenir.'),
        h('div.guide-step', h('b', icon('dumbbell', 16), 'Pendant la séance'), 'Ouvre-la, suis les consignes et coche tes séries : la progression est calculée pour toi.'),
        h('div.guide-step', h('b', icon('plus', 16), 'Dans la journée'), 'Le bouton + enregistre en quelques secondes tes pas, ton poids ou ton eau.'),
        h('div.guide-step', h('b', icon('check', 16), 'Le soir'), 'Valide ta journée. Malade ou en déplacement ? Marque une « journée off », elle ne compte pas.')),
      t < WEEK1 ? h('p.small.muted.mt-12', `Tes séances commencent le ${fmtDate.long(WEEK1).toLowerCase()}. D’ici là : pesée, photos de départ si tu les suis, et repère ta première séance dans Programme.`) : null));
  }

  // ---- ma journée
  const st = dayStatus(focusDay, ctx);
  root.appendChild(h('div.section-title', h('h2', focusDay === t ? 'Ma journée' : `Journée du ${fmtDate.medium(focusDay)}`), h('div.row', h('span.pill.st-' + st.status, STATUS_LABEL[st.status]), h('a.btn.sm', { href: '#/jour/' + focusDay }, 'Fiche complète'))));
  root.appendChild(h('div.grid.cols-3',
    h('div.stack', sessionCards(focusDay, ctx), recoveryCard(focusDay, ctx, { editable: false })),
    h('div.stack', checklistCard(focusDay, ctx, { compact: true })),
    h('div.stack', [isTracked(ctx.settings, 'steps', focusDay) ? stepsCard(focusDay, ctx) : null, isTracked(ctx.settings, 'nutrition', focusDay) ? nutritionSummaryCard(focusDay, ctx) : null, isTracked(ctx.settings, 'water', focusDay) ? waterCard(focusDay, ctx) : null].filter(Boolean)),
  ));

  // ---- mon parcours : progression du programme et indicateurs clés
  root.appendChild(h('div.section-title', h('h2', 'Mon parcours'), h('a.btn.sm', { href: '#/stats' }, 'Statistiques')));
  const heroLabel = !prog.started ? `Départ dans ${diffDays(t, START)} jour${diffDays(t, START) > 1 ? 's' : ''}` : prog.finished ? 'Programme terminé' : `Jour ${prog.dayNumber} sur ${TOTAL_DAYS - 1}`;
  root.appendChild(h('section.card.accent',
    h('div.row.between.wrap.top',
      h('div',
        h('div.stat-label', 'Progression du programme'),
        h('div.hero-num.mt-8', !prog.started ? `J−${diffDays(t, START)}` : `${Math.round(prog.pct)} %`),
        h('div.text2.mt-8', heroLabel)),
      h('div.grid.cols-3.hero-stats', { style: { flex: '1', maxWidth: '560px' } },
        h('div.stat', h('span.stat-label', 'Jours écoulés'), h('span.stat-value', fmtNum(prog.elapsed))),
        h('div.stat', h('span.stat-label', 'Jours restants'), h('span.stat-value', fmtNum(prog.remaining))),
        h('div.stat', h('span.stat-label', 'Série en cours'), h('span.stat-value', fmtNum(g.streak), h('span.u', g.streak > 1 ? 'jours' : 'jour')), h('span.stat-delta', `Record : ${g.bestStreak}`)))),
    h('div.mt-16', progressBar(prog.pct, { label: 'Progression du programme' })),
    h('div.row.between.mt-8.small.muted.hero-dates', h('span', `${fmtDate.shortW(START)} ${START.slice(0, 4)}`), h('span', blocTimeline(week)), h('span', `${fmtDate.shortW(END)} ${END.slice(0, 4)}`)),
  ));

  // ---- indicateurs clés
  const weights = ctx.weightTrend.slice(-21).map((p) => p.y);
  const bfs = ctx.bfTrend.slice(-21).map((p) => p.y);
  root.appendChild(h('div.kpis.mt-16',
    h('a.kpi', { href: '#/evolution' },
      h('div.stat-label', icon('body', 15), 'Poids (tendance)'),
      h('div.stat-value', snap.weight !== null ? fmtNum(snap.weight, 1) : '–', h('span.u', 'kg')),
      h('div.stat-delta', snap.weight !== null ? h('span', h('span' + (weightDeltaGood(snap.deltaWeight) === true ? '.delta-good' : weightDeltaGood(snap.deltaWeight) === false ? '.delta-bad' : ''), fmtSigned(snap.deltaWeight, 1, 'kg')), ` depuis ${fmtNum(snap.startWeight, 1)} kg`) : `Départ : ${fmtNum(snap.startWeight, 1)} kg · aucune pesée`),
      weights.length > 1 ? sparkline(weights, { color: 'var(--bodyc)' }) : null),
    h('a.kpi', { href: '#/evolution' },
      h('div.stat-label', icon('flame', 15), 'Masse grasse (tendance)'),
      h('div.stat-value', snap.bf !== null ? fmtNum(snap.bf, 1) : '–', h('span.u', '%')),
      h('div.stat-delta', snap.bf !== null ? h('span', h('span' + (snap.deltaBf < 0 ? '.delta-good' : snap.deltaBf > 0 ? '.delta-bad' : ''), fmtSigned(snap.deltaBf, 1, 'pt')), ` depuis ${fmtNum(snap.startBf, 1)} %`) : `Départ : ${fmtNum(snap.startBf, 1)} % · aucune mesure`),
      bfs.length > 1 ? sparkline(bfs, { color: 'var(--c-violet)' }) : null),
    h('a.kpi', { href: '#/stats' },
      h('div.stat-label', icon('dumbbell', 15), 'Séances réalisées'),
      h('div.stat-value', fmtNum(g.liftsDone + g.cardioDone), h('span.u', `/ ${g.liftsPlanned + g.cardioPlanned}`)),
      h('div.stat-delta', [
        g.liftsPlanned || PROGRAM?.lifts ? `Muscu ${g.liftsDone}/${g.liftsPlanned}` : null,
        g.runsPlanned || PROGRAM?.runs ? `Course ${g.runsDone}/${g.runsPlanned}` : null,
        g.bikesPlanned || PROGRAM?.bikes ? `Vélo ${g.bikesDone}/${g.bikesPlanned}` : null,
        g.swimsPlanned || PROGRAM?.swims ? `Natation ${g.swimsDone}/${g.swimsPlanned}` : null,
      ].filter(Boolean).join(' · ')),
      h('div.stat-delta.muted', `Programme complet : ${g.totalLiftsPlanned + g.totalCardioPlanned} séances`)),
    h('a.kpi', { href: '#/stats' },
      h('div.stat-label', icon('chart', 15), 'Régularité globale'),
      h('div.stat-value', g.regularity !== null ? fmtNum(g.regularity) : '–', h('span.u', '%')),
      h('div.stat-delta', g.counted.length ? `${g.reussies} réussies · ${g.partielles} partielles · ${g.nonRealisees} non réalisées` : 'Aucune journée comptabilisée'),
      g.counted.length ? h('div.mt-8', progressBar(g.regularity, { small: true, label: 'Régularité' })) : null),
  ));

  // ---- ma semaine
  if (week >= 1 || t < START) {
    const wk = week || 1;
    const s = weekSummary(wk, ctx);
    const goals = weekGoals(s, ctx);
    const strip = h('div.week-strip', weekDates(wk).map((d) => {
      const ds = dayStatus(d, ctx);
      const p = ds.plan;
      return h('a.ws-day' + (d === t ? '.today' : ''), { href: '#/jour/' + d },
        h('span.muted', fmtDate.weekdayShort(d)), h('b', fmtDate.dayNum(d)),
        h('div.ws-icons', p.lift ? h('span.dot-cat', { style: { background: 'var(--lift)' }, title: 'Musculation' }) : null, p.run ? h('span.dot-cat', { style: { background: 'var(--run)' }, title: 'Course' }) : null, p.bike ? h('span.dot-cat', { style: { background: 'var(--bike)' }, title: 'Vélo' }) : null, p.swim ? h('span.dot-cat', { style: { background: 'var(--swim)' }, title: 'Natation' }) : null, p.rest ? h('span.dot-cat', { style: { background: 'var(--recov)' }, title: 'Repos' }) : null),
        h('div.mt-8', h('div.pbar.small', h('div.pbar-fill', { style: { width: (ds.counted || ds.status === 'en_cours' ? ds.rate : 0) + '%', background: ds.status === 'reussie' ? 'var(--good)' : ds.status === 'partielle' ? 'var(--warning)' : ds.status === 'non_realisee' ? 'var(--critical)' : ds.status === 'off' ? 'var(--muted)' : 'var(--accent)' } }))));
    }));
    const wchart = h('div');
    root.appendChild(h('div.section-title', h('h2', `Ma semaine · S${wk} — ${WEEKS[wk].title}`), h('a.btn.sm', { href: '#/entrainements/' + wk }, 'Programme de la semaine')));
    root.appendChild(h('div.grid.cols-3',
      h('section.card.span-2',
        strip,
        h('div.grid.cols-3.mt-16',
          s.liftsPlanned ? stat('Séances muscu', `${s.liftsDone}/${s.liftsPlanned}`) : null,
          s.runsPlanned ? stat('Séances course', `${s.runsDone}/${s.runsPlanned}`) : null,
          s.bikesPlanned ? stat('Séances vélo', `${s.bikesDone}/${s.bikesPlanned}`) : null,
          s.swimsPlanned ? stat('Séances natation', `${s.swimsDone}/${s.swimsPlanned}`) : null,
          s.liftsPlanned || s.volume ? stat('Volume muscu', s.volume ? fmtNum(s.volume / 1000, 1) : '0', 't', 'Charge × répétitions') : null,
          s.runsPlanned || s.km ? stat('Distance courue', fmtNum(s.km || 0, 1), 'km') : null,
          s.bikesPlanned || s.bikeKm ? stat('Distance à vélo', fmtNum(s.bikeKm || 0, 0), 'km') : null,
          s.swimsPlanned || s.swimM ? stat('Distance nagée', fmtNum(s.swimM || 0), 'm') : null,
          stat('Moyenne de pas', s.avgSteps !== null ? fmtNum(s.avgSteps) : '–', '', s.stepsDays ? `${s.stepsDays} jour(s) saisi(s)` : 'Aucune saisie'),
          stat('Moyenne calorique', s.avgKcal !== null ? fmtNum(s.avgKcal) : '–', 'kcal', s.kcalDays ? `${s.kcalDays} jour(s) · objectif ${fmtNum(ctx.targets.kcal)}` : 'Aucune saisie'),
        ),
        h('div.divider'),
        h('div.row.between.wrap', h('h4', 'Évolution du poids'), h('span.small.text2', s.weightDelta !== null ? `Tendance ${fmtSigned(s.weightDelta, 2, 'kg')} sur la semaine` : 'Pas assez de pesées cette semaine')),
        wchart),
      h('section.card',
        h('div.card-head', h('h3', icon('star', 18), 'Objectifs de la semaine')),
        h('div.stack', { style: { gap: '12px' } }, goals.map((gl) => h('div',
          h('div.row.between.small', h('span', gl.label), h('span.num' + (gl.ok ? '.delta-good' : '.text2'), `${gl.value}/${gl.target}`)),
          h('div.mt-8', progressBar(gl.target ? (gl.value / gl.target) * 100 : 0, { small: true, color: gl.ok ? 'var(--good)' : undefined, label: gl.label }))))),
        h('p.small.muted.mt-12', 'Bilan automatique complet chaque dimanche dans Statistiques.')),
    ));
    const from = addDays(t, -30);
    const raw = [...state.body.values()].filter((b) => b.weight > 0 && b.date >= from).map((b) => ({ x: b.date, y: b.weight }));
    const tr = ctx.weightTrend.filter((p) => p.x >= from).map((p) => ({ x: p.x, y: p.y }));
    lineChart(wchart, {
      height: 170,
      series: [
        { name: 'Pesées', color: 'var(--bodyc)', points: raw, style: 'dots', r: 3.5, opacity: 0.55 },
        { name: 'Tendance', color: 'var(--bodyc)', points: tr },
        { name: 'Trajectoire visée', color: '#8a8984', points: raw.length ? [raw[0].x, t].map((d) => ({ x: d, y: plannedWeightAt(d, ctx) })) : [], dash: true, noTip: true, noTable: true },
      ],
      yFormat: (v) => fmtNum(v, 1),
      empty: 'Enregistre ton poids du matin pour voir ta courbe (bouton + ou Évolution physique).',
    });
  }
}

// La prochaine chose à faire aujourd'hui, en un bouton.
function nextAction(iso, ctx) {
  const st = dayStatus(iso, ctx);
  const p = st.plan;
  const todo = (k) => st.items.some((i) => i.key === k && !i.done);
  let a = null;
  if (st.off || iso !== ctx.today) a = null;
  else if (p.lift && todo('lift')) a = { label: p.session.name, href: `#/seance/${iso}/${p.lift.key}`, ico: 'dumbbell' };
  else if (p.run && todo('run')) a = { label: p.runSpec.title, href: `#/course/${iso}`, ico: 'run' };
  else if (p.bike && todo('bike')) a = { label: p.bikeSpec.title, href: `#/course/${iso}/velo`, ico: 'bike' };
  else if (p.swim && todo('swim')) a = { label: p.swimSpec.title, href: `#/course/${iso}/natation`, ico: 'swim' };
  else if (todo('kcal')) a = { label: 'Saisir mon repas', href: `#/repas/${iso}/${guessMeal()}`, ico: 'apple' };
  else if (todo('measure')) a = { label: 'Me peser', href: '#/evolution', ico: 'body' };
  if (!a) return h('a.btn', { href: '#/jour/' + iso }, icon('calendar', 18), 'Fiche du jour');
  return h('a.btn.primary.next-action', { href: a.href }, icon(a.ico, 18), h('span', a.label), icon('chevronR', 16));
}

function stat(label, value, unit = '', sub) {
  return h('div.stat', h('span.stat-label', label), h('span.stat-value', value, unit ? h('span.u', unit) : null), sub ? h('span.stat-delta.muted', sub) : null);
}

function blocTimeline(week) {
  if (!week) return `Bloc 1 · ${BLOCS[1]?.name || ''}`;
  const b = WEEKS[week].bloc;
  return `Semaine ${week} · ${BLOCS[b].name}`;
}

export { dayPlan };
