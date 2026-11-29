import { h, icon } from '../ui.js';
import { buildCtx, dayStatus, weekSummary, STATUS_LABEL } from '../stats.js';
import { START, END, TOTAL_DAYS, weekOf, WEEKS, BLOCS, monthsOfProgram, inProgram, RUN_KIND_LABEL, PROGRAM } from '../program.js';
import { SESSIONS } from '../exercises.js';
import { fmtDate, toISO, addDays, weekday, todayISO, fmtNum } from '../util.js';

export function render(root, params) {
  const ctx = buildCtx();
  const months = monthsOfProgram();
  const t = ctx.today;
  let cur = params.month;
  if (!cur) {
    const ref = t < START ? START : t > END ? END : t;
    cur = ref.slice(0, 7);
  }
  let idx = months.findIndex((m) => `${m.y}-${String(m.m + 1).padStart(2, '0')}` === cur);
  if (idx < 0) idx = 0;
  const { y, m } = months[idx];
  const key = (i) => `${months[i].y}-${String(months[i].m + 1).padStart(2, '0')}`;

  root.appendChild(h('div.page-head',
    h('div', h('h1', 'Calendrier'), h('div.sub', `${TOTAL_DAYS} journées, du ${fmtDate.longY(START).toLowerCase()} au ${fmtDate.longY(END).toLowerCase()}`)),
    h('div.month-nav',
      h('a.icon-btn' + (idx === 0 ? '.hidden' : ''), { href: '#/calendrier/' + (idx > 0 ? key(idx - 1) : key(0)), 'aria-label': 'Mois précédent' }, icon('chevronL')),
      h('div.month-title', fmtDate.month(`${y}-${String(m + 1).padStart(2, '0')}-01`)),
      h('a.icon-btn' + (idx === months.length - 1 ? '.hidden' : ''), { href: '#/calendrier/' + (idx < months.length - 1 ? key(idx + 1) : key(idx)), 'aria-label': 'Mois suivant' }, icon('chevronR')),
      inProgram(t) ? h('a.btn.sm', { href: '#/jour/' + t }, 'Aujourd’hui') : null)));

  // grille lundi -> dimanche
  const first = toISO(new Date(Date.UTC(y, m, 1)));
  const last = toISO(new Date(Date.UTC(y, m + 1, 0)));
  const offset = (weekday(first) + 6) % 7; // 0 = lundi
  const startD = addDays(first, -offset);
  const endD = addDays(last, 6 - ((weekday(last) + 6) % 7));
  const grid = h('div.cal-grid');
  const head = h('div.cal-head', h('div', ''), ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((x) => h('div', x)));
  const weeksShown = new Set();
  for (let d = startD; d <= endD; d = addDays(d, 1)) {
    if ((weekday(d) + 6) % 7 === 0) {
      // colonne semaine : semaine du programme du lundi (ou du dimanche pour le jour 0)
      const sunday = addDays(d, 6);
      const wn = weekOf(d) ?? weekOf(sunday);
      if (wn) weeksShown.add(wn);
      const w = wn !== null && wn !== undefined ? WEEKS[wn] : null;
      grid.appendChild(h('div.cal-week', w && wn > 0 ? [h('b', 'S' + wn), h('span.wk-lbl', w.type === 'deload' ? 'Récup.' : w.type === 'test' ? 'Tests' : BLOCS[w.bloc].name)] : ''));
    }
    grid.appendChild(dayCell(d, m, ctx));
  }

  root.appendChild(h('section.card', head, grid,
    h('div.cal-legend',
      h('span', h('span.dot-cat', { style: { background: 'var(--lift)' } }), 'Musculation'),
      PROGRAM?.runs || !PROGRAM ? h('span', h('span.dot-cat', { style: { background: 'var(--run)' } }), 'Course') : null,
      PROGRAM?.bikes ? h('span', h('span.dot-cat', { style: { background: 'var(--bike)' } }), 'Vélo') : null,
      PROGRAM?.swims ? h('span', h('span.dot-cat', { style: { background: 'var(--swim)' } }), 'Natation') : null,
      h('span', h('span.dot-cat', { style: { background: 'var(--recov)' } }), 'Récupération'),
      h('span', h('span.lg-bar', { style: { background: 'var(--good)' } }), 'Réussie'),
      h('span', h('span.lg-bar', { style: { background: 'var(--warning)' } }), 'Partielle'),
      h('span', h('span.lg-bar', { style: { background: 'var(--critical)' } }), 'Non réalisée'),
      h('span', h('span.lg-bar', { style: { background: 'var(--accent)' } }), 'En cours'),
      h('span', h('span.lg-bar', { style: { background: 'repeating-linear-gradient(90deg, var(--muted) 0 4px, transparent 4px 8px)' } }), 'Journée off'))));

  // résumé des semaines du mois
  const rows = [...weeksShown].sort((a, b) => a - b).map((n) => {
    const s = weekSummary(n, ctx);
    return h('a.week-row' + (s.dates.includes(t) ? '.current' : ''), { href: '#/entrainements/' + n },
      h('div', h('div.wk-n', 'S' + n), h('div.wk-d', `${fmtDate.short(s.dates[0])} → ${fmtDate.short(s.dates[s.dates.length - 1])}`)),
      h('div', h('div', WEEKS[n].title), h('div.small.muted', [
        s.liftsPlanned ? `Muscu ${s.liftsDone}/${s.liftsPlanned}` : null,
        s.runsPlanned ? `Course ${s.runsDone}/${s.runsPlanned}${s.km ? ` (${fmtNum(s.km, 1)} km)` : ''}` : null,
        s.bikesPlanned ? `Vélo ${s.bikesDone}/${s.bikesPlanned}${s.bikeKm ? ` (${fmtNum(s.bikeKm, 0)} km)` : ''}` : null,
        s.swimsPlanned ? `Natation ${s.swimsDone}/${s.swimsPlanned}${s.swimM ? ` (${fmtNum(s.swimM)} m)` : ''}` : null,
      ].filter(Boolean).join(' · ') || 'Récupération')),
      h('div', s.regularity !== null ? h('span.num', `${s.regularity} %`) : h('span.small.muted', s.started ? '' : 'À venir')));
  });
  if (rows.length) root.appendChild(h('div.section-title', h('h2', 'Semaines du mois')));
  root.appendChild(h('div', rows));
}

function dayCell(d, month, ctx) {
  const inMonth = Number(d.slice(5, 7)) - 1 === month;
  if (!inProgram(d)) return h('div.cal-day.out', h('div.cal-num', inMonth ? fmtDate.dayNum(d) : ''));
  const st = dayStatus(d, ctx);
  const p = st.plan;
  const items = [];
  if (p.isStart) items.push(h('div.cal-item', h('span.dot-cat', { style: { background: 'var(--accent)' } }), h('span.lbl', 'Bilan départ')));
  if (p.lift) items.push(h('div.cal-item', h('span.dot-cat', { style: { background: 'var(--lift)' } }), h('span.lbl', SESSIONS[p.lift.key].short)));
  if (p.run) items.push(h('div.cal-item', h('span.dot-cat', { style: { background: 'var(--run)' } }), h('span.lbl', p.runSpec?.isRace ? 'Jour J !' : p.runSpec?.isTest ? 'Test 5 km' : RUN_KIND_LABEL[p.run.kind])));
  if (p.bike) items.push(h('div.cal-item', h('span.dot-cat', { style: { background: 'var(--bike)' } }), h('span.lbl', p.bikeSpec?.isRace ? 'Jour J !' : RUN_KIND_LABEL[p.bike.kind])));
  if (p.swim) items.push(h('div.cal-item', h('span.dot-cat', { style: { background: 'var(--swim)' } }), h('span.lbl', p.swimSpec?.isRace ? 'Jour J !' : RUN_KIND_LABEL[p.swim.kind])));
  if (p.rest) items.push(h('div.cal-item', h('span.dot-cat', { style: { background: 'var(--recov)' } }), h('span.lbl', 'Repos')));
  const cls = ['cal-day'];
  if (d === ctx.today) cls.push('today');
  if (p.weekType === 'deload') cls.push('deload');
  if (st.off) cls.push('is-off');
  const label = `${fmtDate.long(d)} : ${STATUS_LABEL[st.status]}${st.counted || st.status === 'en_cours' ? `, ${st.rate} %` : ''}`;
  return h('a.' + cls.join('.'), { href: '#/jour/' + d, title: label, 'aria-label': label, style: inMonth ? {} : { opacity: 0.55 } },
    h('div.cal-num', h('span', fmtDate.dayNum(d)), p.weekType === 'test' && p.runSpec?.isTest ? h('span.tag.test', 'Test') : p.holiday ? h('span.small.muted', '★') : null),
    h('div.cal-items', items),
    h('div.cal-status.' + (st.off ? 'off' : st.counted || st.status === 'en_cours' ? st.status : 'none')),
  );
}

export { todayISO };
