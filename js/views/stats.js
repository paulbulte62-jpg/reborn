import { state } from '../store.js';
import { h, icon, progressBar } from '../ui.js';
import { lineChart, barChart } from '../charts.js';
import { buildCtx, globalStats, weekSummary, weeklyReview, badges, milestones, STATUS_LABEL, programDates, dayStatus, habitStats } from '../stats.js';
import { WEEKS, WEEKS_COUNT, WEEK1, BLOCS, START, END, weekDates, weekOf, weekEnd, inProgram, PROGRAM } from '../program.js';
import { fmtDate, fmtNum, fmtSigned, weekday, addDays } from '../util.js';

export function render(root) {
  const ctx = buildCtx();
  const g = globalStats(ctx);
  root.appendChild(h('div.page-head', h('div', h('h1', 'Statistiques'), h('div.sub', 'Régularité, bilans hebdomadaires, badges et objectifs intermédiaires. Tout est recalculé dès que tu modifies une journée.'))));

  root.appendChild(h('div.kpis',
    kpi('Régularité globale', g.regularity !== null ? `${g.regularity}` : '–', '%', `${g.counted.length} journée(s) comptabilisée(s)`),
    kpi('Journées', `${g.reussies}`, 'réussies', `${g.partielles} partielles · ${g.nonRealisees} non réalisées`),
    kpi('Série en cours', `${g.streak}`, g.streak > 1 ? 'jours' : 'jour', `Record : ${g.bestStreak} jours`),
    kpi('Séances réalisées', `${g.liftsDone + g.cardioDone}`, `/ ${g.liftsPlanned + g.cardioPlanned}`, [
      PROGRAM?.lifts || g.liftsPlanned ? `Muscu ${g.liftsDone}/${g.liftsPlanned}` : null,
      PROGRAM?.runs || g.runsPlanned ? `Course ${g.runsDone}/${g.runsPlanned}` : null,
      PROGRAM?.bikes || g.bikesPlanned ? `Vélo ${g.bikesDone}/${g.bikesPlanned}` : null,
      PROGRAM?.swims || g.swimsPlanned ? `Natation ${g.swimsDone}/${g.swimsPlanned}` : null,
    ].filter(Boolean).join(' · '))));
  root.appendChild(h('p.small.muted.mt-8', `Règles : une journée est réussie à partir de ${ctx.settings.status.success} % des tâches cochées, partielle à partir de ${ctx.settings.status.partial} %. Les journées passées comptent même sans validation ; aujourd’hui compte une fois validée. Seuils modifiables dans Paramètres.`));

  // régularité hebdo
  const weeks = [];
  for (let n = 1; n <= WEEKS_COUNT; n++) weeks.push(weekSummary(n, ctx));
  const started = weeks.filter((w) => w.started);
  const regChart = h('div');
  root.appendChild(h('div.grid.cols-2.mt-16',
    h('section.card', h('div.card-head', h('h3', 'Régularité hebdomadaire'), h('span.small.muted', 'moyenne des taux quotidiens')), regChart),
    h('section.card', h('div.card-head', h('h3', 'Toutes les journées'), legend()), heatmap(ctx))));
  barChart(regChart, {
    categories: started.map((w) => 'S' + w.n), catLabel: 'Semaine',
    series: [{ name: 'Régularité', color: 'var(--accent)', values: started.map((w) => w.regularity ?? NaN), format: (v) => `${fmtNum(v)} %` }],
    refLines: [{ y: ctx.settings.status.success, label: 'réussite' }], yFormat: (v) => `${fmtNum(v)}`, height: 210,
    empty: 'Les premières statistiques apparaîtront à la fin de ta première journée.',
  });

  // bilans hebdo
  const reviewWeeks = started.filter((w) => w.countedDays > 0).map((w) => w.n).reverse();
  root.appendChild(h('div.section-title', h('h2', 'Bilans hebdomadaires'), h('span.small.muted', 'Générés automatiquement à partir de tes données, chaque dimanche')));
  if (!reviewWeeks.length) root.appendChild(h('section.card', h('p.muted', `Ton premier bilan apparaîtra dès la fin de ta première journée de la semaine 1 (bilan complet le ${fmtDate.long(weekEnd(1)).toLowerCase()}).`)));
  for (const n of reviewWeeks.slice(0, WEEKS_COUNT)) root.appendChild(reviewCard(n, ctx, n === reviewWeeks[0]));

  // tableau hebdo
  root.appendChild(h('div.section-title', h('h2', 'Tableau des semaines')));
  const hasRun = !!PROGRAM?.runs || weeks.some((w) => w.runsPlanned || w.km);
  const hasBike = !!PROGRAM?.bikes || weeks.some((w) => w.bikesPlanned || w.bikeKm);
  const hasSwim = !!PROGRAM?.swims || weeks.some((w) => w.swimsPlanned || w.swimM);
  root.appendChild(h('section.card', h('div.table-scroll', h('table.table.compact',
    h('thead', h('tr', ['Sem.', 'Régul.', 'R/P/N', 'Muscu', hasRun ? 'Course' : null, hasRun ? 'Km' : null, hasBike ? 'Vélo' : null, hasSwim ? 'Natation' : null, 'Volume', 'Pas moy.', 'kcal moy.', 'Prot. moy.', 'Sommeil', 'Δ poids'].filter(Boolean).map((x) => h('th', x)))),
    h('tbody', weeks.map((w) => h('tr.click' + (w.started ? '' : '.muted'), { onclick: () => { location.hash = '#/entrainements/' + w.n; } },
      h('td', h('b', 'S' + w.n), WEEKS[w.n].type === 'deload' ? h('span.small.muted', ' ↓') : WEEKS[w.n].type === 'test' ? h('span.small.muted', ' ★') : null),
      h('td', w.regularity !== null ? `${w.regularity} %` : '–'),
      h('td', w.countedDays ? `${w.reussies}/${w.partielles}/${w.nonRealisees}` : '–'),
      h('td', `${w.liftsDone}/${w.liftsPlanned}`), hasRun ? h('td', `${w.runsDone}/${w.runsPlanned}`) : null,
      hasRun ? h('td', w.km ? fmtNum(w.km, 1) : '–') : null,
      hasBike ? h('td', `${w.bikesDone}/${w.bikesPlanned}${w.bikeKm ? ` · ${fmtNum(w.bikeKm, 0)} km` : ''}`) : null,
      hasSwim ? h('td', `${w.swimsDone}/${w.swimsPlanned}${w.swimM ? ` · ${fmtNum(w.swimM)} m` : ''}`) : null,
      h('td', w.volume ? `${fmtNum(w.volume / 1000, 1)} t` : '–'),
      h('td', w.avgSteps !== null ? fmtNum(w.avgSteps) : '–'), h('td', w.avgKcal !== null ? fmtNum(w.avgKcal) : '–'), h('td', w.avgProtein !== null ? `${w.avgProtein} g` : '–'),
      h('td', w.avgSleep !== null ? `${fmtNum(w.avgSleep, 1)} h` : '–'), h('td', w.weightDelta !== null ? fmtSigned(w.weightDelta, 2) : '–')))))),
    h('p.small.muted.mt-8', 'R/P/N = journées réussies / partielles / non réalisées.')));

  // récupération & ressenti
  const sleepC = h('div'), feelC = h('div');
  const days = [...state.days.values()].filter((d) => d.date >= START && d.date <= END);
  root.appendChild(h('div.grid.cols-2.mt-16',
    h('section.card', h('div.card-head', h('h3', 'Sommeil')), sleepC),
    h('section.card', h('div.card-head', h('h3', 'Ressenti'), h('span.small.muted', 'échelle 1 à 5')), feelC)));
  lineChart(sleepC, { height: 190, series: [{ name: 'Sommeil', color: 'var(--c-violet)', points: days.filter((d) => d.sleepH > 0).map((d) => ({ x: d.date, y: d.sleepH })), style: 'linedots', r: 3, format: (v) => `${fmtNum(v, 1)} h` }], refLines: [{ y: 7.5, label: '7 h 30' }], yFormat: (v) => fmtNum(v, 1), empty: 'Renseigne ton sommeil dans la fiche du jour.' });
  const sc = (k, name, color) => ({ name, color, points: days.filter((d) => d[k] > 0).map((d) => ({ x: d.date, y: d[k] })), style: 'linedots', r: 3, format: (v) => `${v}/5` });
  lineChart(feelC, { height: 190, yMin: 1, yMax: 5, series: [sc('fatigue', 'Fatigue', 'var(--c-orange)'), sc('soreness', 'Courbatures', 'var(--c-magenta)'), sc('motivation', 'Motivation', 'var(--c-aqua)')], yFormat: (v) => fmtNum(v), empty: 'Renseigne fatigue, courbatures et motivation dans la fiche du jour.' });

  // habitudes personnelles
  const habits = habitStats(ctx);
  if (habits.length) {
    root.appendChild(h('div.section-title', h('h2', 'Mes habitudes'), h('span.small.muted', 'Les journées off ne comptent pas')));
    root.appendChild(h('section.card', h('div.table-scroll', h('table.table',
      h('thead', h('tr', h('th', 'Habitude'), h('th', 'Série en cours'), h('th', '7 derniers jours'), h('th', '30 derniers jours'))),
      h('tbody', habits.map((hb) => h('tr',
        h('td', h('b', hb.label), hb.since ? h('div.small.muted', `depuis le ${fmtDate.short(hb.since)}`) : null),
        h('td', hb.days ? `${hb.streak} jour${hb.streak > 1 ? 's' : ''}` : '–'),
        h('td', hb.rate7 !== null ? h('div', `${hb.rate7} %`, h('div.mt-8', progressBar(hb.rate7, { small: true, label: hb.label }))) : '–'),
        h('td', hb.rate30 !== null ? `${hb.rate30} %` : '–'))))))));
  }

  // jalons
  const ms = milestones(ctx);
  root.appendChild(h('div.section-title', h('h2', 'Objectifs intermédiaires')));
  root.appendChild(h('div.grid.cols-3', ms.list.map((m) => h('section.card.tight',
    h('div.row.between', h('b', m.label), h('span.small.muted', fmtDate.short(m.date))),
    h('div.metric-line.mt-8', h('span.k', 'Tendance de poids visée'), h('span.v', `${m.body === 'prise' ? '≥' : m.body === 'maintien' ? '≈' : '≤'} ${fmtNum(m.target, 1)} kg`)),
    h('div.metric-line', h('span.k', 'Tendance réelle'), h('span.v', m.actual !== null ? `${fmtNum(m.actual, 1)} kg` : '–')),
    h('div.metric-line', h('span.k', 'Régularité du bloc (objectif 80 %)'), h('span.v', m.regularity !== null ? `${m.regularity} %` : '–')),
    h('div.mt-8', !m.done ? h('span.pill.st-future', 'À venir') : h('span.pill.' + (m.reached && (m.regularity ?? 0) >= 80 ? 'st-reussie' : 'st-partielle'), m.reached && (m.regularity ?? 0) >= 80 ? 'Atteint' : 'Partiellement atteint'))))));

  // badges
  const bl = badges(ctx, g);
  root.appendChild(h('div.section-title', h('h2', 'Badges'), h('span.small.muted', `${bl.filter((b) => b.unlocked).length} / ${bl.length} débloqués`)));
  root.appendChild(h('div.badge-grid', bl.map((b) => h('div.badge' + (b.unlocked ? '.on' : ''),
    h('div.badge-ico', icon(b.unlocked ? 'star' : 'trophy', 18)), h('div.badge-name', b.name), h('div.badge-desc', b.desc), b.progress ? h('div.badge-prog', b.progress) : null))));
}

function kpi(label, value, unit, sub) {
  return h('div.kpi', h('div.stat-label', label), h('div.stat-value', value, unit ? h('span.u', unit) : null), sub ? h('div.stat-delta', sub) : null);
}

function legend() {
  return h('div.row.wrap.small.muted', { style: { gap: '10px' } },
    [['reussie', 'Réussie'], ['partielle', 'Partielle'], ['non_realisee', 'Non réalisée'], ['off', 'Off'], ['future', 'À venir']].map(([k, l]) => h('span.row', { style: { gap: '5px' } }, h('span.heat-cell.' + k, { style: { width: '10px', height: '10px', borderRadius: '3px' } }), l)));
}

function heatmap(ctx) {
  const rows = [];
  // une ligne par semaine (lundi -> dimanche), semaine 0 = jours de préparation
  for (let n = WEEK1 > START ? 0 : 1; n <= WEEKS_COUNT; n++) {
    const monday = addDays(WEEK1, (n - 1) * 7);
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(monday, i);
      cells.push(inProgram(d) ? cell(d, ctx) : h('span', { style: { width: '18px' } }));
    }
    rows.push(h('div.row', { style: { gap: '8px' } }, h('span.small.muted', { style: { width: '28px' } }, 'S' + n), h('div.heat', cells)));
  }
  return h('div.stack', { style: { gap: '4px' } }, h('div.row', { style: { gap: '8px' } }, h('span', { style: { width: '28px' } }), h('div.heat.small.muted', ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => h('span', { style: { textAlign: 'center', fontSize: '10.5px' } }, x)))), rows);
}

function cell(d, ctx) {
  const st = dayStatus(d, ctx);
  const cls = st.off ? 'off' : st.counted ? st.status : d === ctx.today ? 'en_cours' : 'future';
  return h('a.heat-cell.' + cls + (d === ctx.today ? '.today' : ''), { href: '#/jour/' + d, title: `${fmtDate.long(d)} · ${STATUS_LABEL[st.status]}${st.counted ? ` · ${st.rate} %` : ''}` });
}

function reviewCard(n, ctx, open) {
  const { s, msgs } = weeklyReview(n, ctx);
  const det = h('details.card.mt-12' + (open ? '' : ''), { open: open || undefined },
    h('summary', h('div.row.between.wrap', h('div', h('b', `Semaine ${n} · ${WEEKS[n].title}`), h('div.small.muted', `${fmtDate.short(s.dates[0])} → ${fmtDate.short(s.dates[s.dates.length - 1])}${s.finished ? '' : ' · en cours'}`)),
      h('div.row', s.regularity !== null ? h('span.num', `${s.regularity} %`) : null, h('span.small.muted', `${s.liftsDone + s.cardioDone}/${s.liftsPlanned + s.cardioPlanned} séances`)))),
    h('div.grid.cols-4.mt-12',
      mini('Régularité', s.regularity !== null ? `${s.regularity} %` : '–'),
      s.liftsPlanned || PROGRAM?.lifts ? mini('Musculation', `${s.liftsDone}/${s.liftsPlanned}`) : null,
      s.runsPlanned || PROGRAM?.runs ? mini('Course', `${s.runsDone}/${s.runsPlanned} · ${fmtNum(s.km || 0, 1)} km`) : null,
      s.bikesPlanned || PROGRAM?.bikes ? mini('Vélo', `${s.bikesDone}/${s.bikesPlanned} · ${fmtNum(s.bikeKm || 0, 0)} km`) : null,
      s.swimsPlanned || PROGRAM?.swims ? mini('Natation', `${s.swimsDone}/${s.swimsPlanned} · ${fmtNum(s.swimM || 0)} m`) : null,
      mini('Poids (tendance)', s.weightDelta !== null ? fmtSigned(s.weightDelta, 2, 'kg') : '–'),
      mini('Pas moyens', s.avgSteps !== null ? fmtNum(s.avgSteps) : '–'),
      mini('Calories moyennes', s.avgKcal !== null ? `${fmtNum(s.avgKcal)} kcal` : '–'),
      mini('Protéines moyennes', s.avgProtein !== null ? `${s.avgProtein} g` : '–'),
      mini('Sommeil moyen', s.avgSleep !== null ? `${fmtNum(s.avgSleep, 1)} h` : '–')),
    h('div.stack.mt-12', { style: { gap: '6px' } }, msgs.map((m) => h('div.alert.' + m.tone, icon(m.tone === 'warn' ? 'alert' : m.tone === 'good' ? 'check' : 'info', 17), h('span', m.text)))));
  return det;
}

function mini(label, value) {
  return h('div.stat', h('span.stat-label', label), h('span', { style: { fontWeight: 650, fontSize: '16px' } }, value));
}

export { BLOCS, weekOf, weekday, addDays, programDates, progressBar };
