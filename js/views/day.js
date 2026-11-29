import { state, put } from '../store.js';
import { h, icon, numberInput, field, toast } from '../ui.js';
import { buildCtx, dayStatus, STATUS_LABEL } from '../stats.js';
import { inProgram, START, END, TOTAL_DAYS, WEEKS, WEEKS_COUNT, BLOCS, WEEK_TYPE_LABEL, isTracked } from '../program.js';
import { fmtDate, addDays } from '../util.js';
import { checklistCard, sessionCards, stepsCard, nutritionSummaryCard, waterCard, recoveryCard, mobilityCard, dayNoteCard } from './components.js';
import { requestRender } from '../bus.js';

export function render(root, params) {
  const iso = params.date;
  if (!inProgram(iso)) {
    root.appendChild(h('div.card', h('h3', 'Hors programme'), h('p.muted', `Cette date est en dehors du programme (${fmtDate.longY(START).toLowerCase()} → ${fmtDate.longY(END).toLowerCase()}).`), h('a.btn', { href: '#/jour/' + START }, 'Aller au jour 0')));
    return;
  }
  const ctx = buildCtx();
  const st = dayStatus(iso, ctx);
  const p = st.plan;
  const w = WEEKS[p.week];
  const prev = addDays(iso, -1), next = addDays(iso, 1);

  root.appendChild(h('div.page-head',
    h('div',
      h('div.row.wrap', { style: { gap: '8px', marginBottom: '6px' } },
        h('span.chip', p.week === 0 ? 'Jour 0' : `Semaine ${p.week}`),
        h('span.chip', `Bloc ${p.bloc} · ${BLOCS[p.bloc].name}`),
        p.weekType !== 'build' ? h('span.tag.' + (p.weekType === 'deload' ? 'deload' : 'test'), WEEK_TYPE_LABEL[p.weekType]) : null,
        p.moved ? h('span.tag', 'Planning modifié') : null),
      h('h1', fmtDate.longY(iso)),
      h('div.sub', `Jour ${p.index} sur ${TOTAL_DAYS - 1}${iso === ctx.today ? ' · aujourd’hui' : iso < ctx.today ? '' : ' · à venir'}`)),
    h('div.page-actions',
      h('span.pill.st-' + st.status, STATUS_LABEL[st.status] + (st.counted || st.status === 'en_cours' ? ` · ${st.rate} %` : '')),
      h('a.icon-btn' + (inProgram(prev) ? '' : '.hidden'), { href: '#/jour/' + prev, 'aria-label': 'Jour précédent' }, icon('chevronL')),
      h('a.icon-btn' + (inProgram(next) ? '' : '.hidden'), { href: '#/jour/' + next, 'aria-label': 'Jour suivant' }, icon('chevronR')))));

  if (p.holiday || w.note) {
    root.appendChild(h('div.explain', { style: { marginBottom: '16px' } },
      h('b', `${w.title}. `), w.note, p.holiday ? h('div.mt-8', `★ ${p.holiday} : si tu dois décaler une séance, utilise « Déplacer » sur la carte de la séance.`) : null,
      iso === END ? h('div.mt-8', (p.runSpec?.isRace || p.bikeSpec?.isRace || p.swimSpec?.isRace) ? 'Jour J ! Pesée et photos finales quand tu veux : bravo pour cette préparation.' : `Dernier jour : test final, pesée, mensurations et photos finales. Bravo pour ces ${WEEKS_COUNT} semaines.`) : null));
  }

  const tr = (k) => isTracked(ctx.settings, k, iso);
  const right = [tr('steps') ? stepsCard(iso, ctx) : null, tr('water') ? waterCard(iso, ctx) : null, tr('nutrition') ? nutritionSummaryCard(iso, ctx) : null].filter(Boolean);
  root.appendChild(h('div.grid.' + (right.length ? 'cols-3' : 'cols-2'),
    h('div.stack', sessionCards(iso, ctx), tr('mobility') ? mobilityCard(iso, ctx) : null),
    h('div.stack', checklistCard(iso, ctx), bodyCard(iso, ctx)),
    right.length ? h('div.stack', right) : null,
  ));
  root.appendChild(h('div.grid.cols-2.mt-16', recoveryCard(iso, ctx), h('div.stack', dayNoteCard(iso), watchCard(iso, ctx))));
}

function bodyCard(iso, ctx) {
  const b = state.body.get(iso) || {};
  const save = (k, v) => { put('body', iso, { ...(state.body.get(iso) || { date: iso }), date: iso, [k]: v ?? undefined }); toast('Mesure enregistrée'); requestRender(); };
  const plan = dayStatus(iso, ctx).plan;
  return h('section.card',
    h('div.card-head', h('h3', icon('body', 18), plan.measure ? 'Pesée + mensurations' : 'Pesée du matin'), h('a.btn.sm', { href: '#/evolution' }, 'Évolution')),
    h('div.fields',
      field('Poids', numberInput({ value: b.weight, unit: 'kg', onChange: (v) => save('weight', v) })),
      field('Masse grasse', numberInput({ value: b.bf, unit: '%', onChange: (v) => save('bf', v) })),
      plan.measure ? field('Tour de taille', numberInput({ value: b.waist, unit: 'cm', onChange: (v) => save('waist', v) })) : null,
    ),
    h('p.small.muted.mt-8', plan.measure ? 'Dimanche : complète aussi poitrine, bras, cuisses et hanches dans Évolution physique.' : 'À jeun, après les toilettes, même balance : la tendance compte, pas le chiffre du jour.'),
  );
}

function watchCard(iso, ctx) {
  const d = state.days.get(iso) || {};
  const sport = [...(ctx.runs.get(iso) || []), ...(ctx.workouts.get(iso) || [])].reduce((a, x) => a + (x.kcal || 0), 0);
  return h('section.card',
    h('div.card-head', h('h3', icon('heart', 18), 'Données de la montre'), h('span.chip', 'Saisie manuelle')),
    h('div.fields',
      field('Dépense totale (montre)', numberInput({ value: d.kcalWatchTotal, unit: 'kcal', inputmode: 'numeric', onChange: (v) => { put('days', iso, { ...(state.days.get(iso) || { date: iso }), kcalWatchTotal: v === null ? undefined : Math.round(v) }); requestRender(); } }), 'Calories actives + repos de la journée'),
    ),
    h('p.small.muted.mt-8', `Calories des séances enregistrées : ${sport ? sport + ' kcal' : 'aucune'}. Elles sont déjà incluses dans la dépense totale de la montre : ne les additionne pas, et ne les « remange » pas, ton objectif calorique tient déjà compte de l’entraînement.`),
  );
}
