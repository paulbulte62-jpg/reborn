// Blocs partagés entre le dashboard et la fiche journée.
import { state, patchDay, updateSettings } from '../store.js';
import { h, icon, toast, modal, numberInput, scale, progressBar, field, confirmDialog } from '../ui.js';
import { ring } from '../charts.js';
import { dayStatus, STATUS_LABEL, recoveryScore, TASK_LABELS, activitySport, OFF_REASONS } from '../stats.js';
import { SESSIONS } from '../exercises.js';
import { RUN_KIND_LABEL, dayPlan, weekDates, WEEKS, prescription, inProgram, isTracked } from '../program.js';
import { sessionTotals, ZONES, BIKE_ZONES, SWIM_ZONES, zonePaceText, zoneHrText, fmtPace100 } from '../running.js';
import { fmtMin } from '../multisport.js';
import { fmtNum, fmtDate, fmtDuration, fmtPace, round, addDays, todayISO } from '../util.js';
import { requestRender } from '../bus.js';

// ------------------------------------------------------------------ checklist
export function checklistCard(iso, ctx, { compact = false } = {}) {
  const st = dayStatus(iso, ctx);
  if (!st.plan) return h('div');
  const toggle = (item) => {
    const day = state.days.get(iso) || { date: iso };
    const checks = { ...(day.checks || {}) };
    const nv = !item.done;
    if (nv === item.auto) delete checks[item.key]; else checks[item.key] = nv;
    patchDay(iso, { checks });
    requestRender();
  };
  const hints = {
    lift: 'Coché automatiquement quand tu termines la séance',
    run: 'Coché automatiquement quand tu enregistres la course',
    bike: 'Coché automatiquement quand tu enregistres la sortie vélo',
    swim: 'Coché automatiquement quand tu enregistres la séance de natation',
    steps: `Auto : ${fmtNum(ctx.settings.steps.goal)} pas`,
    kcal: 'Auto : dès que des calories sont saisies',
    nutrition: `Auto : calories à ±${ctx.settings.nutrition.kcalTolerance} % et protéines ≥ 90 %`,
    water: `Auto : ${fmtNum(ctx.targets.waterMl / 1000, 1)} L`,
    mobility: 'À cocher toi-même',
    measure: 'Auto : dès qu’un poids est saisi ce jour',
    photos: 'Auto : dès qu’une photo est ajoutée ce jour',
  };
  const labelFor = (key, fallback) => {
    if (key.startsWith('h:')) return fallback;
    if (key === 'lift' && st.plan.session) return `${st.plan.session.renfo ? 'Renforcement' : 'Musculation'} · ${st.plan.session.name}`;
    if (key === 'run' && st.plan.runSpec) return st.plan.runSpec.sport === 'tri' ? 'Triathlon · Jour J' : `Course · ${st.plan.runSpec.type}`;
    if (key === 'bike' && st.plan.bikeSpec) return `Vélo · ${st.plan.bikeSpec.type}`;
    if (key === 'swim' && st.plan.swimSpec) return `Natation · ${st.plan.swimSpec.type}`;
    if (key === 'mobility') return `${st.plan.mobilitySpec.name} (${st.plan.mobilitySpec.min} min)`;
    return TASK_LABELS[key];
  };
  const list = h('div.checklist', st.items.map((it) => h('button.check' + (it.done ? '.done' : ''), { type: 'button', onclick: () => toggle(it), 'aria-pressed': it.done ? 'true' : 'false' },
    h('span.check-box', icon('check', 16)),
    h('span.check-label', labelFor(it.key, it.label), compact ? null : h('div.check-meta', it.habit ? 'Habitude personnelle : à cocher toi-même' : it.overridden ? 'Modifié manuellement' : hints[it.key])),
  )));
  const canValidate = iso <= ctx.today;
  if (st.off) {
    return h('section.card',
      h('div.card-head', h('h3', icon('moon', 18), 'Journée off'), h('span.pill.st-off', OFF_REASONS[st.off] || 'Imprévu')),
      h('div.off-banner',
        h('span', 'Cette journée ne compte pas dans tes statistiques et ne casse pas ta série. Les séances prévues ne sont pas comptées comme manquées.'),
        h('button.btn.sm', { type: 'button', onclick: () => { patchDay(iso, { off: undefined }); toast('Journée de nouveau comptée'); requestRender(); } }, 'Annuler la journée off')),
      h('p.small.muted.mt-12', 'Tu peux quand même noter tes repas, ton poids ou ton ressenti si tu le souhaites.'));
  }
  const validate = async () => {
    if (st.validated) {
      patchDay(iso, { validatedAt: undefined });
      toast('Journée rouverte');
    } else {
      patchDay(iso, { validatedAt: new Date().toISOString() });
      toast(`Journée validée : ${st.rate} % · ${STATUS_LABEL[st.rate >= ctx.settings.status.success ? 'reussie' : st.rate >= ctx.settings.status.partial ? 'partielle' : 'non_realisee']}`);
    }
    requestRender();
  };
  return h('section.card',
    h('div.card-head',
      h('h3', icon('check', 18), 'Checklist du jour'),
      h('div.row', h('span.num.text2', `${st.done}/${st.total} · ${st.rate} %`), h('span.pill.st-' + st.status, STATUS_LABEL[st.status]))),
    progressBar(st.rate, { label: 'Taux de réalisation' }),
    h('div.mt-12', list),
    canValidate
      ? h('div.mt-12.row.between.wrap',
        h('span.small.muted', st.validated ? `Validée le ${new Date(st.day.validatedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Valide ta journée une fois terminée : le taux de réalisation est figé dans tes statistiques (tu peux encore la modifier).'),
        h('button.btn' + (st.validated ? '' : '.primary'), { type: 'button', onclick: validate }, st.validated ? 'Rouvrir la journée' : 'Valider ma journée'))
      : h('p.small.muted.mt-12', 'Journée à venir : la validation sera possible le jour même.'),
    compact || st.validated ? null : h('div.mt-8', h('button.btn.sm.ghost', { type: 'button', onclick: () => offDialog(iso) }, icon('moon', 15), 'Malade, blessé ou en déplacement ? Journée off')),
  );
}

// Journée (ou période) « off » : maladie, blessure, voyage… non comptée dans les statistiques.
export function offDialog(iso) {
  const reason = h('select', Object.entries(OFF_REASONS).map(([k, l]) => h('option', { value: k }, l)));
  const until = h('input', { type: 'date', value: iso, min: iso });
  modal({
    title: 'Journée off',
    body: h('div.stack',
      h('p.text2', 'La vie a parfois d’autres plans. Une journée off ne compte pas dans ta régularité, ne casse pas ta série, et ses séances ne sont pas comptées comme manquées.'),
      h('div.fields', field('Motif', reason), field('Jusqu’au (inclus)', until, 'Laisse la même date pour un seul jour')),
      h('p.small.muted', 'En cas de maladie avec fièvre ou de blessure, le repos fait partie du programme : tu reprendras progressivement.')),
    actions: [{ label: 'Annuler' }, { label: 'Confirmer', primary: true, onClick: () => {
      let end = until.value && until.value >= iso ? until.value : iso;
      let n = 0;
      for (let d = iso; d <= end && n < 60; d = addDays(d, 1)) { if (inProgram(d)) { patchDay(d, { off: reason.value }); n++; } }
      toast(n > 1 ? `${n} journées off enregistrées` : 'Journée off enregistrée');
      requestRender();
    } }],
  });
}

// ------------------------------------------------------------------ séances du jour
export function liftSummary(week, session) {
  const groups = session.exercises.map((e) => prescription(week, e.role)[0]);
  const sets = groups.reduce((a, g) => a + (g?.sets || 0), 0);
  return `${session.exercises.length} exercices · ${sets} séries`;
}

export function sessionCards(iso, ctx) {
  const plan = dayPlan(iso, ctx.settings);
  const out = [];
  if (!plan) return out;
  if (plan.isStart) {
    out.push(h('section.card.session-card.rest',
      h('div.card-head', h('h3', icon('star', 18), 'Jour 0 · Bilan de départ'), h('span.tag.rest', 'Pas de séance')),
      h('ul.cues',
        isTracked(ctx.settings, 'measure', iso) ? h('li', 'Pèse-toi le matin à jeun (après les toilettes) et prends tes mensurations.') : null,
        isTracked(ctx.settings, 'photos', iso) ? h('li', 'Prends tes 3 photos de départ (face, profil, dos) : même lumière, même tenue, même distance.') : null,
        h('li', 'Regarde ta première semaine dans Entraînements et prépare ton matériel.'),
        ctx.settings.program?.runs || !ctx.settings.program ? h('li', 'Si tu les connais : chrono de course récent, FC max et FC de repos dans Paramètres.') : null,
        isTracked(ctx.settings, 'nutrition', iso) ? h('li', 'Commence le suivi de tes repas aujourd’hui pour calibrer tes habitudes.') : null),
      h('div.row.wrap', h('a.btn.sm', { href: '#/evolution' }, 'Mesures & photos'), h('a.btn.sm', { href: '#/parametres' }, 'Paramètres'), h('a.btn.sm', { href: '#/entrainements' }, 'Voir le programme')),
    ));
  }
  if (plan.lift) {
    const s = SESSIONS[plan.lift.key];
    const wo = state.workouts.get(`${iso}_${plan.lift.key}`);
    const status = wo?.status === 'done' ? 'Terminée' : wo ? 'En cours' : 'À faire';
    out.push(h('section.card.session-card',
      h('div.card-head',
        h('div', h('h3', icon('dumbbell', 18), s.name), h('div.sub', s.focus)),
        h('span.tag.lift', status)),
      h('p.small.text2', `${liftSummary(plan.lift.week, s)} · ${WEEKS[plan.lift.week].title}`),
      h('div.presc', s.muscles.map((m) => h('span.chip', m))),
      h('div.row.wrap', h('a.btn.primary.sm', { href: `#/seance/${iso}/${plan.lift.key}` }, wo?.status === 'done' ? 'Voir la séance' : 'Ouvrir la séance'),
        h('button.btn.sm.ghost', { type: 'button', onclick: () => moveDialog(iso, 'lift', ctx) }, icon('move', 16), 'Déplacer')),
    ));
  }
  if (plan.run && plan.runSpec) out.push(enduranceCard(iso, ctx, 'run', plan.runSpec));
  if (plan.bike && plan.bikeSpec) out.push(enduranceCard(iso, ctx, 'bike', plan.bikeSpec));
  if (plan.swim && plan.swimSpec) out.push(enduranceCard(iso, ctx, 'swim', plan.swimSpec));
  if (!plan.lift && !plan.run && !plan.bike && !plan.swim && !plan.isStart) {
    out.push(h('section.card.session-card.rest',
      h('div.card-head', h('h3', icon('moon', 18), 'Jour de récupération'), h('span.tag.rest', 'Repos')),
      h('p.small.text2', `Pas de séance : c’est pendant la récupération que le corps s’adapte. Garde tes ${fmtNum(ctx.settings.steps.goal)} pas, une bonne nutrition et la routine de récupération active.`),
    ));
  }
  return out;
}

export const SPORT_UI = {
  run: { icon: 'run', route: '', label: 'Course', noun: 'cette course', save: 'Enregistrer la course', title: 'Enregistrer ma course', done: 'Course enregistrée' },
  bike: { icon: 'bike', route: '/velo', label: 'Vélo', noun: 'cette sortie vélo', save: 'Enregistrer la sortie', title: 'Enregistrer ma sortie vélo', done: 'Sortie vélo enregistrée' },
  swim: { icon: 'swim', route: '/natation', label: 'Natation', noun: 'cette séance de natation', save: 'Enregistrer la séance', title: 'Enregistrer ma séance de natation', done: 'Séance de natation enregistrée' },
};
export const SPORT_ZONES = { run: ZONES, bike: BIKE_ZONES, swim: SWIM_ZONES };

// Résumé d'une activité enregistrée, selon le sport.
export function activitySummary(a) {
  const sp = activitySport(a);
  const dur = a.durationS ? fmtDuration(a.durationS) : '';
  const dplus = a.elevation ? ` · ${fmtNum(a.elevation)} m D+` : '';
  if (sp === 'swim') return `${fmtNum((a.distanceKm || 0) * 1000)} m en ${dur}${a.distanceKm > 0 && a.durationS ? ` (${fmtPace100(a.durationS / (a.distanceKm * 10))})` : ''}`;
  if (sp === 'bike') return `${fmtNum(a.distanceKm, 1)} km à vélo en ${dur}${a.distanceKm > 0 && a.durationS ? ` (${fmtNum(a.distanceKm / (a.durationS / 3600), 1)} km/h)` : ''}${dplus}`;
  return `${fmtNum(a.distanceKm, 2)} km en ${dur}${a.distanceKm > 0 && a.durationS ? ` (${fmtPace(a.durationS / a.distanceKm)})` : ''}${dplus}`;
}

const EASY_ZONES = new Set(['E', 'R', 'B1', 'B2', 'S1', 'S2', 'X']);
function enduranceCard(iso, ctx, sport, spec) {
  const U = SPORT_UI[sport];
  const tri = spec.sport === 'tri';
  const tot = sessionTotals(spec, ctx.totalsOpts);
  const logged = (ctx.runs.get(iso) || []).filter((a) => tri || activitySport(a) === sport);
  const Z = SPORT_ZONES[sport];
  const main = (spec.blocks || []).find((b) => b.zone && !EASY_ZONES.has(b.zone)) || (spec.blocks || [])[0];
  return h('section.card.session-card.' + sport,
    h('div.card-head',
      h('div', h('h3', icon(tri ? 'trophy' : U.icon, 18), spec.title), h('div.sub', `${RUN_KIND_LABEL[spec.kind] || U.label} · ${spec.type}`)),
      h('span.tag.' + sport, logged.length ? 'Enregistrée' : 'À faire')),
    h('p.small.text2', spec.objective),
    h('p.small.muted', [
      tot.sec ? `Durée ≈ ${fmtMin(Math.round(tot.sec / 60))}` : null,
      sport === 'swim' && tot.meters ? `${fmtNum(tot.meters)} m` : null,
      sport === 'run' && tot.km ? `≈ ${fmtNum(tot.km, 1)} km` : null,
      main?.zone && Z[main.zone] ? `Zone ${Z[main.zone].name}` : null,
    ].filter(Boolean).join(' · ')),
    logged.length ? h('p.small', logged.map(activitySummary).join(' · ')) : null,
    h('div.row.wrap', h('a.btn.primary.sm', { href: `#/course/${iso}${U.route}` }, logged.length ? 'Détail & modifier' : 'Détail & enregistrer'),
      h('button.btn.sm.ghost', { type: 'button', onclick: () => moveDialog(iso, sport, ctx) }, icon('move', 16), 'Déplacer')),
  );
}

export function mobilityCard(iso, ctx) {
  const plan = dayPlan(iso, ctx.settings);
  if (!plan) return h('div');
  const m = plan.mobilitySpec;
  return h('details.card', { open: window.matchMedia('(min-width: 768px)').matches || undefined },
    h('summary', h('div.row.between', h('h3.row', icon('heart', 18), m.name), h('span.chip', `${m.min} min`))),
    h('ul.cues.mt-12', m.items.map((i) => h('li', i))),
  );
}

// Déplacer une séance (échange avec la séance du même type le jour cible).
export function moveDialog(iso, slot, ctx) {
  const plan = dayPlan(iso, ctx.settings);
  const item = plan[slot];
  if (!item) return;
  const options = [];
  for (let i = -6; i <= 6; i++) {
    if (!i) continue;
    const d = addDays(iso, i);
    if (!inProgram(d)) continue;
    const p = dayPlan(d, ctx.settings);
    const desc = [p.lift ? SESSIONS[p.lift.key].short : null, p.run ? RUN_KIND_LABEL[p.run.kind] : null, p.bike ? RUN_KIND_LABEL[p.bike.kind] : null, p.swim ? RUN_KIND_LABEL[p.swim.kind] : null].filter(Boolean).join(' + ') || 'repos';
    options.push({ d, label: `${fmtDate.shortW(d)} — ${desc}` });
  }
  const sel = h('select', options.map((o) => h('option', { value: o.d }, o.label)));
  const what = slot === 'lift' ? SESSIONS[item.key].name : (plan[slot + 'Spec']?.title || SPORT_UI[slot]?.label || 'Séance');
  const body = h('div.stack',
    h('p', `Déplacer « ${what} » vers :`),
    sel,
    h('p.small.muted', 'Si le jour choisi a déjà une séance du même type, les deux sont échangées. Tes statistiques suivent le nouveau planning.'),
  );
  modal({
    title: 'Déplacer une séance',
    body,
    actions: [
      { label: 'Rétablir la semaine', onClick: async () => {
        const ok = await confirmDialog({ title: 'Rétablir le plan', text: 'Annuler tous les déplacements de cette semaine ?' });
        if (!ok) return false;
        updateSettings((s) => { for (const d of weekDates(plan.week)) delete s.overrides[d]; });
        toast('Plan d’origine rétabli');
        requestRender();
      } },
      { label: 'Remplacer par du repos', onClick: () => {
        updateSettings((s) => { s.overrides[iso] = { ...(s.overrides[iso] || {}), [slot]: null }; });
        toast('Séance retirée de ce jour');
        requestRender();
      } },
      { label: 'Déplacer', primary: true, onClick: () => {
        const target = sel.value;
        const tp = dayPlan(target, ctx.settings);
        updateSettings((s) => {
          s.overrides[target] = { ...(s.overrides[target] || {}), [slot]: item };
          s.overrides[iso] = { ...(s.overrides[iso] || {}), [slot]: tp[slot] || null };
        });
        toast(`Séance déplacée au ${fmtDate.medium(target)}`);
        requestRender();
      } },
    ],
  });
}

// ------------------------------------------------------------------ pas
export function stepsCard(iso, ctx) {
  const day = state.days.get(iso) || {};
  const goal = ctx.settings.steps.goal;
  const steps = day.steps || 0;
  const pct = goal ? (steps / goal) * 100 : 0;
  const box = h('div.ring-box', ring(pct, { size: 92, stroke: 8, color: 'var(--steps)' }), h('div.ring-text', h('div', `${Math.round(Math.min(pct, 999))} %`, h('small', 'objectif'))));
  return h('section.card',
    h('div.card-head', h('h3', icon('steps', 18), 'Pas'), steps >= goal ? h('span.pill.st-reussie', 'Objectif atteint') : h('span.chip', `Objectif ${fmtNum(goal)}`)),
    h('div.row', box,
      h('div.grow.stack', { style: { gap: '8px' } },
        h('div.stat-value', fmtNum(steps), h('span.u', 'pas')),
        h('div.small.muted', steps >= goal ? `+${fmtNum(steps - goal)} au-delà de l’objectif` : `Encore ${fmtNum(goal - steps)} pas`),
        numberInput({ value: day.steps, inputmode: 'numeric', placeholder: 'Saisir les pas', onChange: (v) => { patchDay(iso, { steps: v === null ? undefined : Math.round(v) }); requestRender(); } }),
        day.sources?.steps ? h('div.small.muted', `Source : ${day.sources.steps}`) : null,
      )),
  );
}

// ------------------------------------------------------------------ hydratation
export function waterCard(iso, ctx) {
  const day = state.days.get(iso) || {};
  const goal = ctx.targets.waterMl;
  const ml = day.waterMl || 0;
  const add = (d) => { patchDay(iso, { waterMl: Math.max(0, ml + d) }); requestRender(); };
  return h('section.card',
    h('div.card-head', h('h3', icon('drop', 18), 'Hydratation'), ml >= goal ? h('span.pill.st-reussie', 'Objectif atteint') : h('span.chip', `Objectif ${fmtNum(goal / 1000, 1)} L`)),
    h('div.row.between', h('div.stat-value', fmtNum(ml / 1000, 2), h('span.u', 'L')), h('span.small.muted', `${Math.round((ml / goal) * 100)} %`)),
    h('div.mt-8', progressBar((ml / goal) * 100, { color: 'var(--water)', label: 'Hydratation' })),
    h('div.water-btns.mt-12',
      h('button.btn.sm', { type: 'button', onclick: () => add(250) }, '+ 250 ml'),
      h('button.btn.sm', { type: 'button', onclick: () => add(500) }, '+ 500 ml'),
      h('button.btn.sm', { type: 'button', onclick: () => add(750) }, '+ 750 ml'),
      h('button.btn.sm.ghost', { type: 'button', onclick: () => add(-250), disabled: ml <= 0 }, '− 250 ml')),
    h('p.small.muted.mt-8', 'Ajoute environ 0,5 L par heure d’entraînement.'),
  );
}

// ------------------------------------------------------------------ nutrition (résumé)
export function macroRows(nut, t) {
  const rows = [
    ['Protéines', nut.protein, t.protein, 'var(--c-blue)'],
    ['Glucides', nut.carbs, t.carbs, 'var(--c-yellow)'],
    ['Lipides', nut.fat, t.fat, 'var(--c-magenta)'],
    ['Fibres', nut.fiber, t.fiber, 'var(--c-aqua)'],
  ];
  return rows.map(([k, v, target, color]) => h('div.macro',
    h('span', h('span.dot-cat', { style: { background: color, marginRight: '7px' } }), k),
    progressBar(target ? ((v || 0) / target) * 100 : 0, { color, small: true, label: k }),
    h('span.v', `${v === null || v === undefined ? '–' : fmtNum(v, 0)} / ${fmtNum(target)} g`)));
}

export function nutritionSummaryCard(iso, ctx) {
  const st = dayStatus(iso, ctx);
  const nut = st.nut;
  const t = ctx.targets;
  const kcal = nut.kcal || 0;
  const pct = (kcal / t.kcal) * 100;
  const diff = nut.kcal > 0 ? nut.kcal - t.kcal : null;
  const day = st.day || {};
  return h('section.card',
    h('div.card-head', h('h3', icon('apple', 18), 'Nutrition'), h('a.btn.sm', { href: `#/nutrition/${iso}` }, 'Saisir')),
    h('div.row',
      h('div.ring-box', ring(pct, { size: 92, stroke: 8, color: pct > 105 ? 'var(--serious)' : 'var(--nutri)' }), h('div.ring-text', h('div', fmtNum(kcal), h('small', `/ ${fmtNum(t.kcal)}`)))),
      h('div.grow',
        h('div.metric-line', h('span.k', 'Consommées'), h('span.v', nut.kcal > 0 ? `${fmtNum(nut.kcal)} kcal` : 'non renseigné')),
        h('div.metric-line', h('span.k', 'Écart à l’objectif'), h('span.v' + (diff === null ? '' : Math.abs(diff) <= t.kcal * 0.1 ? '.delta-good' : '.delta-bad'), diff === null ? '–' : `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${fmtNum(Math.abs(diff))} kcal`)),
        day.kcalWatchTotal ? h('div.metric-line', h('span.k', 'Bilan selon la montre'), h('span.v', `${fmtNum(nut.kcal - day.kcalWatchTotal)} kcal`)) : null,
      )),
    h('div.mt-12', macroRows(nut, t)),
  );
}

// ------------------------------------------------------------------ récupération
export function recoveryCard(iso, ctx, { editable = true } = {}) {
  const day = state.days.get(iso) || {};
  const rec = recoveryScore(iso, ctx);
  const save = (k, v) => { patchDay(iso, { [k]: v ?? undefined }); requestRender(); };
  const scoreBox = rec
    ? h('div.row',
      h('div.ring-box', ring(rec.score, { size: 72, stroke: 7, color: rec.level === 'good' ? 'var(--good)' : rec.level === 'warn' ? 'var(--warning)' : 'var(--critical)' }), h('div.ring-text', String(rec.score))),
      h('div.grow', h('b', rec.level === 'good' ? 'Bonne récupération' : rec.level === 'warn' ? 'Récupération moyenne' : 'Récupération basse'), h('p.small.text2', rec.advice)))
    : h('p.small.muted', 'Renseigne au moins ton sommeil ou ta fatigue (et un autre indicateur) pour obtenir ton indicateur de récupération.');
  if (!editable) return h('section.card', h('div.card-head', h('h3', icon('moon', 18), 'Récupération')), scoreBox);
  return h('section.card',
    h('div.card-head', h('h3', icon('moon', 18), 'Récupération & ressenti')),
    scoreBox,
    h('div.divider'),
    h('div.fields',
      field('Sommeil', numberInput({ value: day.sleepH, unit: 'h', placeholder: '7,5', onChange: (v) => save('sleepH', v) })),
      field('FC au repos', numberInput({ value: day.restingHr, unit: 'bpm', inputmode: 'numeric', onChange: (v) => save('restingHr', v === null ? null : Math.round(v)) }), 'Le matin, au réveil'),
    ),
    h('div.stack.mt-12', { style: { gap: '10px' } },
      h('div.switch-row', h('span.small.text2', 'Qualité du sommeil (1 mauvaise → 5 excellente)'), scale({ value: day.sleepQuality, onChange: (v) => save('sleepQuality', v), ariaLabel: 'Qualité du sommeil' })),
      h('div.switch-row', h('span.small.text2', 'Fatigue (1 en forme → 5 épuisé)'), scale({ value: day.fatigue, onChange: (v) => save('fatigue', v), ariaLabel: 'Fatigue' })),
      h('div.switch-row', h('span.small.text2', 'Courbatures (1 aucune → 5 fortes)'), scale({ value: day.soreness, onChange: (v) => save('soreness', v), ariaLabel: 'Courbatures' })),
      h('div.switch-row', h('span.small.text2', 'Motivation (1 faible → 5 très forte)'), scale({ value: day.motivation, onChange: (v) => save('motivation', v), ariaLabel: 'Motivation' })),
    ),
    rec ? h('details.mt-12', h('summary.small.muted', 'Comment ce score est calculé'), h('p.small.text2.mt-8', 'Moyenne pondérée : sommeil (30 %, 8 h = maximum), qualité du sommeil (15 %), fatigue (20 %), courbatures (15 %), motivation (10 %), écart de FC de repos à ta moyenne des 7 derniers relevés (10 %, +8 bpm = minimum). Seuls les éléments renseignés comptent.'),
      h('ul.cues', rec.comps.map((c) => h('li', `${c.label} : ${Math.round(c.v * 100)} / 100`)))) : null,
  );
}

export function dayNoteCard(iso) {
  const day = state.days.get(iso) || {};
  const ta = h('textarea', { rows: 3, placeholder: 'Ressenti, douleur, contexte, victoire du jour…' });
  ta.value = day.note || '';
  ta.addEventListener('change', () => { patchDay(iso, { note: ta.value.trim() || undefined }); toast('Note enregistrée'); });
  return h('section.card', h('div.card-head', h('h3', icon('note', 18), 'Notes personnelles')), ta);
}

export { todayISO, round, zonePaceText, zoneHrText };
