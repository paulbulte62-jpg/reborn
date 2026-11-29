import { state, updateSettings, serverInfo, importAll, resetAll, ingest, backupNow, exportJson, exportZip, listSnapshots, restoreSnapshot } from '../store.js';
import { h, icon, toast, numberInput, field, confirmDialog, modal } from '../ui.js';
import { buildCtx, bodySnapshot } from '../stats.js';
import { computeTargets, ACTIVITY_LEVELS, adaptiveTdee, LOSS_PACES } from '../nutrition.js';
import { ZONES, zonePaceText, zoneHrText, predictTime, BIKE_ZONES, SWIM_ZONES, fmtPace100 } from '../running.js';
import { EXERCISES } from '../exercises.js';
import { allExerciseIds } from '../stats.js';
import { PROGRAM, GOALS, LEVELS, START, END, WEEKS_COUNT, goalLabel, BODY_GOALS } from '../program.js';
import { programForm, applyFormRefs } from './programsetup.js';
import { trackingEditor } from './tracking.js';
import { fmtNum, fmtDuration, parseDuration, isISODate, round, fmtDate } from '../util.js';
import { requestRender } from '../bus.js';

const set = (fn, msg = 'Paramètre enregistré') => { updateSettings(fn); toast(msg); requestRender(); };

export function render(root) {
  const ctx = buildCtx();
  const s = ctx.settings;
  const t = computeTargets(s);
  root.appendChild(h('div.page-head', h('div', h('h1', 'Paramètres'), h('div.sub', 'Toutes les hypothèses du programme sont ici, explicites et modifiables.'))));

  root.appendChild(programCard(ctx));
  root.appendChild(trackingCard(ctx));

  // ---------------------------------------------------------------- profil
  const snap = bodySnapshot(ctx);
  root.appendChild(h('div.grid.cols-2',
    h('section.card',
      h('div.card-head', h('h3', icon('body', 18), 'Profil')),
      h('div.fields',
        field('Prénom', (() => { const inp = h('input', { type: 'text', maxlength: 30, value: s.profile.name || '', placeholder: 'facultatif' }); inp.addEventListener('change', () => set((x) => { x.profile.name = inp.value.trim() || null; })); return inp; })()),
        field('Taille', numberInput({ value: s.profile.heightCm, unit: 'cm', onChange: (v) => set((x) => { if (v) x.profile.heightCm = v; }) })),
        field('Poids de départ', numberInput({ value: s.profile.startWeight, unit: 'kg', onChange: (v) => v && set((x) => { x.profile.startWeight = v; }) })),
        field('Masse grasse de départ', numberInput({ value: s.profile.startBf, unit: '%', onChange: (v) => set((x) => { x.profile.startBf = v; }) })),
        field('Âge', numberInput({ value: s.profile.age, unit: 'ans', inputmode: 'numeric', onChange: (v) => set((x) => { x.profile.age = v ? Math.round(v) : null; }) }), 'Pour la formule Mifflin-St Jeor'),
        field('Sexe', (() => { const sel = h('select', h('option', { value: '' }, 'Non renseigné'), h('option', { value: 'H', selected: s.profile.sex === 'H' }, 'Homme'), h('option', { value: 'F', selected: s.profile.sex === 'F' }, 'Femme')); sel.addEventListener('change', () => set((x) => { x.profile.sex = sel.value || null; })); return sel; })()),
      ),
      h('div.divider'),
      h('h4', 'Poids de référence pour les objectifs'),
      h('div.fields.mt-8',
        field('Poids', numberInput({ value: s.profile.refWeight, unit: 'kg', onChange: (v) => v && set((x) => { x.profile.refWeight = v; }) })),
        field('Masse grasse', numberInput({ value: s.profile.refBf, unit: '%', onChange: (v) => set((x) => { x.profile.refBf = v; }) }))),
      h('p.small.muted.mt-8', 'Les objectifs ne se recalculent pas tout seuls à chaque pesée (trop de bruit). Mets-les à jour toutes les 3 à 4 semaines :'),
      h('button.btn.sm', { type: 'button', disabled: snap.weight === null, onclick: () => set((x) => { x.profile.refWeight = snap.weight; if (snap.bf !== null) x.profile.refBf = snap.bf; }, 'Référence mise à jour') }, `Utiliser ma tendance actuelle${snap.weight !== null ? ` (${fmtNum(snap.weight, 1)} kg${snap.bf !== null ? `, ${fmtNum(snap.bf, 1)} %` : ''})` : ''}`)),
    nutritionCard(ctx, t),
  ));

  // ---------------------------------------------------------------- adaptatif + objectifs
  const adapt = adaptiveTdee({ days: state.days, foodByDate: ctx.food, body: state.body, today: ctx.today });
  root.appendChild(h('div.grid.cols-2.mt-16',
    h('section.card',
      h('div.card-head', h('h3', icon('bolt', 18), 'Dépense réelle estimée (adaptative)')),
      h('p.small.text2', 'Compare tes apports saisis et l’évolution de ta tendance de poids sur 21 jours : Dépense = apport moyen − (variation de poids × 7 700) ÷ jours. C’est la méthode la plus fiable sur la durée, à condition de tout saisir.'),
      adapt.ok
        ? h('div.mt-12',
          h('div.metric-line', h('span.k', 'Apport moyen'), h('span.v', `${fmtNum(adapt.avgIn)} kcal`)),
          h('div.metric-line', h('span.k', `Variation de tendance (${adapt.span} j)`), h('span.v', `${adapt.deltaKg > 0 ? '+' : ''}${fmtNum(adapt.deltaKg, 2)} kg`)),
          h('div.metric-line', h('span.k', 'Dépense estimée'), h('span.v', `${fmtNum(adapt.tdee)} kcal`)),
          h('div.metric-line', h('span.k', 'Dépense théorique actuelle'), h('span.v', `${fmtNum(t.tdee)} kcal`)),
          h('div.row.wrap.mt-12',
            h('button.btn.sm.primary', { type: 'button', onclick: () => set((x) => { x.nutrition.tdeeOverride = adapt.tdee; }, 'Dépense mesurée appliquée') }, 'Utiliser cette dépense'),
            s.nutrition.tdeeOverride ? h('button.btn.sm', { type: 'button', onclick: () => set((x) => { x.nutrition.tdeeOverride = null; }, 'Retour au calcul théorique') }, 'Revenir au calcul théorique') : null))
        : h('p.small.muted.mt-12', `Pas encore assez de données : ${adapt.loggedDays}/${adapt.needDays} jours avec calories et ${adapt.weighIns}/${adapt.needWeighIns} pesées sur les 21 derniers jours.`),
      s.nutrition.tdeeOverride ? h('p.small.mt-8', `Dépense utilisée actuellement : ${fmtNum(s.nutrition.tdeeOverride)} kcal (mesurée).`) : null),
    h('section.card',
      h('div.card-head', h('h3', icon('star', 18), 'Objectifs & statut des journées')),
      h('div.fields',
        field('Objectif de pas', numberInput({ value: s.steps.goal, inputmode: 'numeric', onChange: (v) => v && set((x) => { x.steps.goal = Math.round(v); }) })),
        PROGRAM?.body === 'maintien' ? null : field(PROGRAM?.body === 'prise' ? 'Prise visée / semaine' : 'Perte visée / semaine', numberInput({ value: s.goals.weeklyLossKg, unit: 'kg', placeholder: String(Math.abs(t.weeklyLoss)).replace('.', ','), onChange: (v) => set((x) => { x.goals.weeklyLossKg = v ? Math.abs(v) : null; }) }), 'Vide = déduite des calories'),
        PROGRAM?.body === 'maintien' ? null : field('Poids visé', numberInput({ value: s.goals.targetWeight, unit: 'kg', placeholder: 'facultatif', onChange: (v) => set((x) => { x.goals.targetWeight = v && v >= 35 && v <= 250 ? v : null; }) }), 'La trajectoire s’arrête à ce poids'),
        field('Journée réussie dès', numberInput({ value: s.status.success, unit: '%', inputmode: 'numeric', onChange: (v) => v && set((x) => { x.status.success = Math.min(100, Math.round(v)); }) })),
        field('Journée partielle dès', numberInput({ value: s.status.partial, unit: '%', inputmode: 'numeric', onChange: (v) => v !== null && set((x) => { x.status.partial = Math.min(x.status.success, Math.round(v)); }) })),
        field('Tolérance calories', numberInput({ value: s.nutrition.kcalTolerance, unit: '%', inputmode: 'numeric', onChange: (v) => v && set((x) => { x.nutrition.kcalTolerance = Math.round(v); }) }), 'Pour « objectifs respectés »')),
      h('p.small.muted.mt-8', s.nutrition.deficit > 0 ? `Avec ${fmtNum(s.nutrition.deficit)} kcal de déficit par jour, la perte attendue est d’environ ${fmtNum(t.weeklyLoss, 2)} kg par semaine (${fmtNum(t.weeklyLossPct, 2)} % du poids), soit ${fmtNum(t.weeklyLoss * WEEKS_COUNT, 1)} kg sur ${WEEKS_COUNT} semaines. Au-delà de 1 % par semaine, le risque de perdre du muscle augmente.` : s.nutrition.deficit < 0 ? `Avec ${fmtNum(-s.nutrition.deficit)} kcal de surplus par jour, la prise attendue est d’environ ${fmtNum(-t.weeklyLoss, 2)} kg par semaine, soit ${fmtNum(-t.weeklyLoss * WEEKS_COUNT, 1)} kg sur ${WEEKS_COUNT} semaines. Au-delà de 0,5 % du poids par semaine, l’excédent est surtout stocké en gras.` : 'Calories à l’équilibre : ton poids devrait rester stable. L’application te prévient s’il dérive de plus de 1,5 kg.')),
  ));

  // ---------------------------------------------------------------- course
  root.appendChild(runningCard(ctx));
  if (PROGRAM?.bikes || PROGRAM?.swims || s.bike?.ftp || s.swim?.css) root.appendChild(bikeSwimCard(ctx));

  // ---------------------------------------------------------------- substitutions
  const ids = allExerciseIds();
  root.appendChild(h('section.card.mt-16',
    h('div.card-head', h('h3', icon('dumbbell', 18), 'Remplacer un exercice'), h('span.small.muted', 'Matériel indisponible, gêne articulaire…')),
    h('p.small.text2', 'Écris le nom de l’exercice de remplacement : il s’affichera dans tes séances et l’historique restera rattaché au même créneau. Laisse vide pour garder l’exercice prévu. L’alternative conseillée est indiquée en dessous.'),
    h('div.fields.mt-12', ids.map((id) => {
      const inp = h('input', { type: 'text', placeholder: EXERCISES[id].name, value: s.subs[id] || '' });
      inp.addEventListener('change', () => set((x) => { if (inp.value.trim()) x.subs[id] = inp.value.trim(); else delete x.subs[id]; }));
      return field(EXERCISES[id].name, inp, EXERCISES[id].alt);
    }))));

  // ---------------------------------------------------------------- montre & données
  root.appendChild(h('div.grid.cols-2.mt-16', watchCard(), accessCard()));
  root.appendChild(dataCard());
}

// Ce que la personne suit au quotidien (checklist) et ses habitudes personnelles.
function trackingCard(ctx) {
  const s = ctx.settings;
  const model = { track: { ...(s.track || {}) }, habits: (s.habits || []).map((x) => ({ ...x })), steps: { goal: s.steps.goal } };
  const save = () => { updateSettings((x) => { x.track = { ...model.track }; x.habits = model.habits.map((y) => ({ ...y })); x.steps.goal = model.steps.goal; }); toast('Suivi mis à jour'); };
  return h('details.card.mt-16', { open: (s.habits || []).some((x) => !x.until) || undefined },
    h('summary', h('div.row.between', h('h3.row', icon('check', 18), 'Mon suivi au quotidien et mes habitudes'), h('span.small.muted', 'Ce qui apparaît dans ta checklist'))),
    h('div.mt-12', trackingEditor(model, { today: ctx.today, started: ctx.today >= START, onChange: save })),
    h('p.small.muted.mt-12', 'Un élément réactivé ou une habitude ajoutée compte à partir d’aujourd’hui : tes journées passées ne sont pas pénalisées.'));
}

function programCard(ctx) {
  const p = PROGRAM;
  const goal = p.goal.type !== 'general' ? `${goalLabel(p.goal)} le ${fmtDate.medium(p.goal.date)}${p.goal.targetTime ? ` (objectif ${fmtDuration(p.goal.targetTime)})` : ''}` : goalLabel(p.goal);
  const open = () => {
    const form = programForm(ctx.settings);
    modal({
      title: 'Mon programme', body: form.el, wide: true,
      actions: [{ label: 'Annuler' }, { label: 'Appliquer ce programme', primary: true, onClick: async () => {
        const v = form.getValue();
        if (v?.error) { toast(v.error, 'err', 3500); return false; }
        if (!v) { toast('Corrige d’abord les points signalés en rouge', 'err'); return false; }
        const started = ctx.today >= START && [...state.workouts.values()].length + [...state.runs.values()].length > 0;
        if (started && !(await confirmDialog({ title: 'Recalculer le programme', text: 'Le calendrier, les séances prévues et les statistiques seront recalculés avec cette configuration. Tes séances, courses et mesures déjà enregistrées sont conservées. Les séances déplacées à la main sont réinitialisées.', confirmLabel: 'Recalculer' }))) return false;
        const prevBody = p.body, prevPace = ctx.settings.goals?.pace;
        updateSettings((s) => { applyFormRefs(s, v, ctx.today); });
        toast(v.program.body !== prevBody || (v.program.body === 'perte' && v.goals?.pace !== prevPace) ? 'Programme mis à jour, calories recalculées pour ton objectif' : 'Programme mis à jour');
        requestRender();
      } }],
    });
  };
  return h('section.card.accent',
    h('div.card-head', h('h3', icon('calendar', 18), 'Mon programme'), h('button.btn.primary.sm', { type: 'button', onclick: open }, icon('edit', 16), 'Modifier')),
    h('div.kv',
      h('dt', 'Période'), h('dd', `${fmtDate.medium(START)} → ${fmtDate.medium(END)} (${WEEKS_COUNT} semaines)`),
      h('dt', 'Objectif physique'), h('dd', BODY_GOALS[p.body].short + (p.body === 'perte' ? ` · rythme ${LOSS_PACES[ctx.settings.goals.pace || 'modere'].label.toLowerCase()}` : '') + (ctx.settings.goals.targetWeight ? ` · poids visé ${fmtNum(ctx.settings.goals.targetWeight, 1)} kg` : '')),
      h('dt', 'Objectif sportif'), h('dd', goal),
      h('dt', 'Musculation'), h('dd', p.lifts ? `${p.liftMode === 'renfo' ? 'Renforcement ciblé' : 'Programme complet'} · ${p.lifts} séance(s) par semaine${p.liftMode === 'renfo' ? '' : ` · niveau ${LEVELS[p.liftLevel].label.toLowerCase()}`}` : 'Aucune'),
      h('dt', 'Course à pied'), h('dd', p.runs ? `${p.runs} séance(s) par semaine · niveau ${LEVELS[p.runLevel].label.toLowerCase()}` : 'Aucune'),
      p.lifts && p.liftMode !== 'renfo' ? [h('dt', 'Lieu'), h('dd', p.place === 'maison' ? 'À la maison (haltères, élastique)' : 'En salle de sport')] : null,
      p.blockedDays.length ? [h('dt', 'Jours sans séance'), h('dd', p.blockedDays.map((d) => ({ 1: 'lundi', 2: 'mardi', 3: 'mercredi', 4: 'jeudi', 5: 'vendredi', 6: 'samedi', 0: 'dimanche' })[d]).join(', '))] : null,
      h('dt', 'Vélo'), h('dd', p.bikes ? `${p.bikes} séance(s) par semaine · niveau ${LEVELS[p.bikeLevel].label.toLowerCase()}` : 'Aucun'),
      h('dt', 'Natation'), h('dd', p.swims ? `${p.swims} séance(s) par semaine · niveau ${LEVELS[p.swimLevel].label.toLowerCase()}` : 'Aucune')),
    h('p.small.muted.mt-8', 'Change d’objectif physique (perte, maintien, prise de masse), d’objectif sportif (5 km au marathon, trail, cyclosportive, natation, triathlon), de sports, de nombre de séances ou de type de musculation : tout le programme est recalculé.'));
}

function nutritionCard(ctx, t) {
  const s = ctx.settings;
  const n = s.nutrition;
  const formula = h('select',
    h('option', { value: 'katch', selected: n.formula !== 'mifflin' }, 'Katch-McArdle (masse maigre)'),
    h('option', { value: 'mifflin', selected: n.formula === 'mifflin', disabled: !(s.profile.age && s.profile.sex) }, 'Mifflin-St Jeor (âge, sexe)'));
  formula.addEventListener('change', () => set((x) => { x.nutrition.formula = formula.value; }));
  const act = h('select', ACTIVITY_LEVELS.map((a) => h('option', { value: a.v, selected: Math.abs(a.v - n.activity) < 0.001 }, a.label)));
  act.addEventListener('change', () => set((x) => { x.nutrition.activity = parseFloat(act.value); }));
  const ov = (k, label, unit, auto) => field(label, numberInput({ value: n.override[k], unit, placeholder: `auto ${fmtNum(auto)}`, onChange: (v) => set((x) => { if (v) x.nutrition.override[k] = v; else delete x.nutrition.override[k]; }) }));
  return h('section.card',
    h('div.card-head', h('h3', icon('apple', 18), 'Nutrition : hypothèses et objectifs')),
    h('div.grid.cols-2',
      h('div.stat', h('span.stat-label', 'Objectif calorique'), h('span.stat-value', fmtNum(t.kcal), h('span.u', 'kcal'))),
      h('div.stat', h('span.stat-label', n.deficit >= 0 ? 'Déficit' : 'Surplus'), h('span.stat-value', fmtNum(Math.abs(n.deficit)), h('span.u', `kcal (${Math.abs(t.deficitPct)} %)`)))),
    h('div.small.text2.mt-8', `Protéines ${t.protein} g · Glucides ${t.carbs} g · Lipides ${t.fat} g · Fibres ${t.fiber} g · Eau ${fmtNum(t.waterMl / 1000, 1)} L`),
    h('details.mt-12', h('summary.small.muted', 'Voir le détail du calcul'), h('ul.cues.mt-8', t.lines.map((l) => h('li', l)))),
    h('div.divider'),
    h('div.fields',
      field('Formule du métabolisme', formula),
      field('Niveau d’activité', act),
      field('Écart calorique', numberInput({ value: n.deficit, unit: 'kcal', inputmode: 'numeric', onChange: (v) => v !== null && set((x) => { x.nutrition.deficit = Math.max(-600, Math.min(1000, Math.round(v))); }) }), PROGRAM?.body === 'prise' ? 'Négatif = surplus. Conseillé : −150 à −350' : PROGRAM?.body === 'maintien' ? '0 = maintien' : 'Déficit conseillé : 300 à 600 (négatif = surplus)'),
      field('Protéines', numberInput({ value: n.proteinPerKg, unit: 'g/kg', onChange: (v) => v && set((x) => { x.nutrition.proteinPerKg = v; }) }), '1,6 à 2,2 en déficit'),
      field('Lipides', numberInput({ value: n.fatPerKg, unit: 'g/kg', onChange: (v) => v && set((x) => { x.nutrition.fatPerKg = v; }) }), 'Minimum 0,6'),
      field('Fibres', numberInput({ value: n.fiberPer1000, unit: 'g/1000', onChange: (v) => v && set((x) => { x.nutrition.fiberPer1000 = v; }) })),
      field('Eau', numberInput({ value: n.waterMl, unit: 'ml', inputmode: 'numeric', onChange: (v) => v && set((x) => { x.nutrition.waterMl = Math.round(v); }) }))),
    n.deficit > 700 ? h('div.alert.warn.mt-12', icon('alert', 18), h('span', `Déficit élevé : avec ${(PROGRAM?.lifts || 0) + (PROGRAM?.runs || 0) + (PROGRAM?.bikes || 0) + (PROGRAM?.swims || 0)} séances par semaine, au-delà de 600-700 kcal la récupération, la force et la masse musculaire en pâtissent.`)) : null,
    h('h4.mt-16', 'Forcer une valeur (vide = calcul automatique)'),
    h('div.fields.mt-8', ov('kcal', 'Calories', 'kcal', t.kcalAuto), ov('protein', 'Protéines', 'g', Math.round((n.proteinPerKg * (s.profile.refWeight || s.profile.startWeight)) / 5) * 5), ov('carbs', 'Glucides', 'g', t.carbs), ov('fat', 'Lipides', 'g', t.fat), ov('fiber', 'Fibres', 'g', t.fiber)),
  );
}

function runningCard(ctx) {
  const s = ctx.settings;
  const r = s.running;
  const ref = ctx.runRef;
  const timeInp = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'mm:ss', value: r.refTime ? fmtDuration(r.refTime) : '' });
  timeInp.addEventListener('change', () => {
    const v = parseDuration(timeInp.value);
    if (timeInp.value.trim() && !v) { timeInp.classList.add('invalid'); return; }
    set((x) => { x.running.refTime = v || null; if (!x.running.refDate) x.running.refDate = ctx.today; });
  });
  const dateInp = h('input', { type: 'date', value: r.refDate || '' });
  dateInp.addEventListener('change', () => set((x) => { x.running.refDate = isISODate(dateInp.value) ? dateInp.value : null; }));
  return h('section.card.mt-16',
    h('div.card-head', h('h3', icon('run', 18), 'Course à pied : référence et zones')),
    h('div.grid.cols-2',
      h('div',
        h('p.small.text2', 'Un chrono récent (5 ou 10 km, ou 3 km) permet de calculer tes allures d’entraînement (méthode VDOT de Jack Daniels). Les tests chrono et courses sur route que tu enregistres remplacent automatiquement cette valeur s’ils sont plus récents.'),
        h('div.fields.mt-12',
          field('Distance du chrono', numberInput({ value: r.refDist, unit: 'km', onChange: (v) => set((x) => { x.running.refDist = v || null; }) })),
          field('Temps', timeInp, 'ex. 27:30'),
          field('Date', dateInp),
          field('FC max', numberInput({ value: r.hrMax, unit: 'bpm', inputmode: 'numeric', onChange: (v) => set((x) => { x.running.hrMax = v ? Math.round(v) : null; }) }), 'Mesurée de préférence'),
          field('FC de repos', numberInput({ value: r.hrRest, unit: 'bpm', inputmode: 'numeric', onChange: (v) => set((x) => { x.running.hrRest = v ? Math.round(v) : null; }) }), 'Le matin au réveil')),
        ref ? h('div.explain.mt-12', `Référence utilisée : ${ref.source}, ${fmtNum(ref.dist, 1)} km en ${fmtDuration(ref.time)} → VDOT ${fmtNum(ref.vdot, 1)}. Prédictions : 5 km ${fmtDuration(predictTime(ref.vdot, 5))}, 10 km ${fmtDuration(predictTime(ref.vdot, 10))}.`) : h('p.small.muted.mt-12', 'Aucune référence : les séances s’affichent avec le ressenti (RPE) et la respiration jusqu’à ton premier test chrono.')),
      h('div.table-scroll', h('table.table.compact',
        h('thead', h('tr', h('th', 'Zone'), h('th', 'Allure'), h('th', 'FC'), h('th', 'RPE'))),
        h('tbody', Object.entries(ZONES).map(([k, z]) => h('tr', h('td', z.name), h('td', zonePaceText(ref?.vdot, k) || '–'), h('td', zoneHrText(s, k) || (z.hrmax ? `${Math.round(z.hrmax[0] * 100)}–${Math.round(z.hrmax[1] * 100)} %` : '–')), h('td', z.rpe))))))));
}

function bikeSwimCard(ctx) {
  const s = ctx.settings;
  const ftp = s.bike?.ftp > 50 ? s.bike.ftp : null;
  const css = s.swim?.css > 40 ? s.swim.css : null;
  const t400 = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 7:20', value: s.swim?.t400 ? fmtDuration(s.swim.t400) : '' });
  const t200 = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'ex. 3:25', value: s.swim?.t200 ? fmtDuration(s.swim.t200) : '' });
  const saveCss = () => {
    const a = parseDuration(t400.value), b = parseDuration(t200.value);
    if (!t400.value.trim() && !t200.value.trim()) { set((x) => { x.swim = { css: null, t400: null, t200: null }; }); return; }
    if (!(a && b && a > b) || (a - b) / 2 < 50 || (a - b) / 2 > 240) { toast('Saisis un 400 m plus long que le 200 m (ex. 7:20 et 3:25)', 'err', 3500); return; }
    set((x) => { x.swim = { t400: a, t200: b, css: Math.round((a - b) / 2) }; });
  };
  t400.addEventListener('change', saveCss);
  t200.addEventListener('change', saveCss);
  return h('section.card.mt-16',
    h('div.card-head', h('h3', icon('bike', 18), 'Vélo & natation : références et zones')),
    h('div.grid.cols-2',
      h('div',
        h('h4', 'Vélo'),
        h('p.small.text2', 'La FTP (puissance tenable environ 1 h) règle tes zones en watts. Test : 20 min à fond après un bon échauffement, FTP ≈ 95 % de la puissance moyenne. Sans capteur de puissance, laisse vide : les zones utilisent ta FC max et le ressenti.'),
        h('div.fields.mt-12', field('FTP', numberInput({ value: s.bike?.ftp, unit: 'W', inputmode: 'numeric', onChange: (v) => set((x) => { x.bike = { ...(x.bike || {}), ftp: v >= 60 && v <= 600 ? Math.round(v) : null }; }) }), 'Facultatif')),
        h('div.table-scroll.mt-12', h('table.table.compact',
          h('thead', h('tr', h('th', 'Zone'), h('th', ftp ? 'Puissance' : '% FTP'), h('th', 'RPE'))),
          h('tbody', Object.values(BIKE_ZONES).map((z) => h('tr', h('td', z.name), h('td', ftp ? `${Math.round(z.ftp[0] * ftp)}–${Math.round(z.ftp[1] * ftp)} W` : `${Math.round(z.ftp[0] * 100)}–${Math.round(z.ftp[1] * 100)} %`), h('td', z.rpe))))))),
      h('div',
        h('h4', 'Natation'),
        h('p.small.text2', 'La CSS (vitesse critique) règle tes allures aux 100 m. Test : 400 m à fond, 5 à 10 min de récupération, puis 200 m à fond. CSS = (temps 400 m − temps 200 m) ÷ 2.'),
        h('div.fields.mt-12', field('Temps sur 400 m', t400), field('Temps sur 200 m', t200)),
        css ? h('div.explain.mt-12', `Ta CSS : ${fmtPace100(css)}.`) : h('p.small.muted.mt-12', 'Sans test, les séances se font au ressenti (RPE).'),
        h('div.table-scroll.mt-12', h('table.table.compact',
          h('thead', h('tr', h('th', 'Zone'), h('th', 'Allure /100 m'), h('th', 'RPE'))),
          h('tbody', Object.values(SWIM_ZONES).map((z) => h('tr', h('td', z.name), h('td', css ? `${fmtPace100(css + z.css[0]).replace(' /100 m', '')} à ${fmtPace100(css + z.css[1]).replace(' /100 m', '')}` : '–'), h('td', z.rpe)))))))));
}

function watchCard() {
  const fileInp = h('input', { type: 'file', accept: '.csv,text/csv', class: 'hidden' });
  fileInp.addEventListener('change', async () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      const records = parseWatchCsv(text);
      if (!records.length) { toast('Aucune ligne exploitable dans ce fichier', 'err', 4000); return; }
      const ok = await confirmDialog({ title: 'Importer les données de la montre', text: `${records.length} journée(s) trouvée(s), du ${fmtDate.short(records[0].date)} au ${fmtDate.short(records[records.length - 1].date)}. Les valeurs importées remplacent la saisie manuelle des mêmes champs.` });
      if (!ok) return;
      const res = await ingest('import CSV', records);
      toast(`${res.updated} journée(s) mise(s) à jour`);
      requestRender();
    } catch (e) { toast('Import impossible : ' + e.message, 'err', 4000); }
    fileInp.value = '';
  });
  return h('section.card',
    h('div.card-head', h('h3', icon('heart', 18), 'Montre connectée')),
    h('p.small.text2', 'Aucune connexion directe n’est active : Apple Santé et Garmin Connect ne proposent pas d’accès simple depuis une application locale sans compte développeur. Tu saisis donc pas, calories totales et FC à la main (moins d’une minute par jour), et l’application est prête pour une intégration future :'),
    h('ul.cues',
      h('li', h('b', 'Import CSV : '), 'une ligne par jour, colonnes ', h('span.code', 'date;pas;calories_totales;fc_repos;sommeil_h'), ' (séparateur ; ou ,). Pratique avec un export Garmin Connect retravaillé dans Excel.'),
      h('li', h('b', 'Point d’entrée prévu : '), h('span.code', 'POST /api/ingest'), ' accepte des mesures quotidiennes (pas, dépense totale, FC de repos, sommeil) avec leur source : un futur connecteur n’aura qu’à l’appeler.'),
      h('li', 'Chaque valeur importée garde la trace de sa source.')),
    h('div.row.wrap', h('button.btn', { type: 'button', onclick: () => fileInp.click() }, icon('upload', 18), 'Importer un CSV'), fileInp));
}

export function parseWatchCsv(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
  const head = lines[0].split(sep).map((x) => x.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const col = (...names) => head.findIndex((x) => names.some((n) => x === n || x.includes(n)));
  const ci = { date: col('date'), steps: col('pas', 'steps'), kcal: col('calories_totales', 'calories totales', 'total calories', 'kcal'), hr: col('fc_repos', 'fc repos', 'resting'), sleep: col('sommeil', 'sleep') };
  if (ci.date < 0) throw new Error('colonne « date » introuvable');
  const out = [];
  for (const l of lines.slice(1)) {
    const c = l.split(sep).map((x) => x.trim().replace(/^"|"$/g, ''));
    let d = c[ci.date];
    const m = d && d.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) d = `${m[3]}-${m[2]}-${m[1]}`;
    if (!isISODate(d)) continue;
    const num = (i) => (i >= 0 && c[i] ? parseFloat(c[i].replace(/\s/g, '').replace(',', '.')) : null);
    const rec = { date: d };
    if (num(ci.steps) > 0) rec.steps = Math.round(num(ci.steps));
    if (num(ci.kcal) > 0) rec.kcalWatchTotal = Math.round(num(ci.kcal));
    if (num(ci.hr) > 0) rec.restingHr = Math.round(num(ci.hr));
    if (num(ci.sleep) > 0) rec.sleepH = round(num(ci.sleep), 1);
    if (Object.keys(rec).length > 1) out.push(rec);
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

function deviceCard() {
  const box = h('div', h('p.small.muted', 'Chargement…'));
  const last = state.settings.meta?.lastExportAt;
  Promise.all([serverInfo(), listSnapshots()]).then(([info, snaps]) => {
    box.innerHTML = '';
    const mb = (b) => (b === null || b === undefined ? '–' : `${fmtNum(b / 1048576, 1)} Mo`);
    box.append(
      h('p.small.text2', 'Cette version fonctionne entièrement sur ton appareil : aucune connexion internet ni PC nécessaire. Tes données ne quittent jamais le téléphone, sauf quand tu les exportes.'),
      h('div.kv.mt-12',
        h('dt', 'Installée sur l’écran d’accueil'), h('dd', info.standalone ? 'Oui' : 'Non : dans Safari, Partager → Sur l’écran d’accueil'),
        h('dt', 'Stockage protégé'), h('dd', info.persisted ? 'Oui (le système ne l’effacera pas)' : info.persisted === false ? 'Non garanti : installe l’app sur l’écran d’accueil et exporte régulièrement' : 'Inconnu'),
        h('dt', 'Espace utilisé'), h('dd', mb(info.usage)),
        h('dt', 'Dernière sauvegarde'), h('dd', last ? new Date(last).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Jamais'),
        h('dt', 'Version'), h('dd', info.version)),
      h('h4.mt-16', 'Copies de sécurité internes'),
      h('p.small.muted', 'Une copie automatique par jour (et avant chaque import ou réinitialisation), 14 conservées. Elles protègent contre une erreur de manipulation, pas contre la suppression de l’app : pour ça, exporte vers iCloud Drive.'),
      snaps.length ? h('div.table-scroll', h('table.table.compact', h('tbody', snaps.map((sn) => h('tr',
        h('td', new Date(sn.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })),
        h('td.small.muted', sn.label),
        h('td.small', `${sn.counts?.days || 0} j · ${sn.counts?.workouts || 0} séances`),
        h('td', h('button.btn.sm', { type: 'button', onclick: async () => {
          const ok = await confirmDialog({ title: 'Restaurer cette copie', text: `Revenir à l’état du ${new Date(sn.createdAt).toLocaleString('fr-FR')} ? L’état actuel est d’abord copié.`, danger: true, confirmLabel: 'Restaurer' });
          if (!ok) return;
          try { await restoreSnapshot(sn.id); toast('Copie restaurée'); requestRender(); } catch (e) { toast('Échec : ' + e.message, 'err'); }
        } }, 'Restaurer'))))))) : h('p.small.muted', 'Aucune copie pour l’instant (la première est créée demain au lancement).'));
  }).catch((e) => { box.innerHTML = ''; box.appendChild(h('p.small.muted', 'Informations indisponibles : ' + e.message)); });
  return h('section.card', h('div.card-head', h('h3', icon('body', 18), 'Stockage sur cet appareil')), box);
}

function accessCard() {
  if (state.mode === 'local') return deviceCard();
  const box = h('div', h('p.small.muted', 'Chargement…'));
  serverInfo().then((info) => {
    box.innerHTML = '';
    if (!info.local) {
      box.appendChild(h('p.small.text2', 'Cet appareil est autorisé. Les liens d’accès sont visibles uniquement sur le PC qui héberge Reborn.'));
      return;
    }
    box.append(
      h('p.small.text2', 'Sur ton téléphone, connecté au même Wi-Fi que ce PC, ouvre une fois ce lien (il contient ta clé d’accès personnelle), puis « Ajouter à l’écran d’accueil » :'),
      ...(info.lan?.length ? info.lan.map((u) => h('p', h('span.code', u))) : [h('p.small.muted', 'Aucune adresse réseau détectée (Wi-Fi désactivé ?).')]),
      h('p.small.muted', 'Au premier lancement, Windows peut demander d’autoriser Python sur les réseaux privés : accepte. Le PC doit rester allumé avec Reborn lancé pour que le téléphone y accède.'),
      h('div.kv.mt-12', h('dt', 'Données'), h('dd', h('span.code', info.dataDir)), h('dt', 'Sauvegardes'), h('dd', `${info.backups} fichier(s) dans data/backups (une par jour, 30 conservées)`), h('dt', 'Version'), h('dd', info.version)));
  }).catch(() => { box.innerHTML = ''; box.appendChild(h('p.small.muted', 'Informations indisponibles.')); });
  return h('section.card', h('div.card-head', h('h3', icon('wifiOff', 18), 'Accès depuis le téléphone')), box);
}

function dataCard() {
  const importInp = h('input', { type: 'file', accept: '.json,application/json', class: 'hidden' });
  importInp.addEventListener('change', async () => {
    const f = importInp.files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.collections) throw new Error('fichier non reconnu');
      const counts = Object.entries(data.collections).map(([k, v]) => `${k} : ${v.length}`).join(', ');
      const photos = data.photoData ? Object.keys(data.photoData).length : 0;
      const ok = await confirmDialog({ title: 'Restaurer une sauvegarde', text: `Toutes les données actuelles seront remplacées par celles du fichier (${counts}${photos ? `, ${photos} photo(s)` : ', sans photos'}). Une copie de sécurité des données actuelles est faite automatiquement avant.`, danger: true, requireText: 'REMPLACER', confirmLabel: 'Remplacer' });
      if (!ok) return;
      await importAll(data);
      toast('Sauvegarde restaurée');
      requestRender();
    } catch (e) { toast('Import impossible : ' + e.message, 'err', 4000); }
    importInp.value = '';
  });
  const local = state.mode === 'local';
  const run = (fn, okMsg) => async () => {
    try {
      const r = await fn();
      if (r === 'cancelled') return;
      toast(okMsg);
      requestRender();
    } catch (e) { toast('Échec : ' + e.message, 'err', 4000); }
  };
  return h('section.card.mt-16',
    h('div.card-head', h('h3', icon('download', 18), 'Données')),
    h('p.small.text2', local
      ? 'Sauvegarde complète = un fichier JSON avec toutes tes données et tes photos. Sur iPhone, choisis « Enregistrer dans Fichiers » puis iCloud Drive. Ce fichier se restaure ici ou dans la version PC.'
      : 'Tout est enregistré dans un fichier SQLite sur ce PC (dossier data). Une sauvegarde automatique est créée chaque jour au lancement du serveur. L’export JSON contient aussi les photos et s’importe dans la version iPhone.'),
    h('div.row.wrap.mt-12',
      h('button.btn' + (local ? '.primary' : ''), { type: 'button', onclick: run(exportJson, 'Sauvegarde exportée') }, icon('download', 18), local ? 'Sauvegarde complète (JSON + photos)' : 'Export JSON (données + photos)'),
      h('button.btn', { type: 'button', onclick: run(exportZip, 'Export ZIP créé') }, icon('download', 18), 'Export tableur (ZIP : CSV + photos)'),
      h('button.btn', { type: 'button', onclick: async () => { try { const r = await backupNow(); toast('Copie de sécurité créée : ' + r.file); requestRender(); } catch (e) { toast('Échec : ' + e.message, 'err'); } } }, icon('sync', 18), local ? 'Copie interne maintenant' : 'Sauvegarder maintenant'),
      h('button.btn', { type: 'button', onclick: () => importInp.click() }, icon('upload', 18), 'Restaurer une sauvegarde JSON'), importInp),
    h('div.divider'),
    h('div.row.between.wrap',
      h('div', h('b', 'Réinitialiser toutes les données'), h('p.small.muted', local ? 'Efface journées, séances, courses, repas, mesures et photos. Une copie interne est conservée (sans les photos) : exporte d’abord si tu veux tout garder.' : 'Efface journées, séances, courses, repas, mesures et photos. Une copie de sécurité est conservée dans data/backups.')),
      h('button.btn.danger', { type: 'button', onclick: async () => {
        const ok = await confirmDialog({ title: 'Tout réinitialiser', text: 'Cette action efface toutes tes données de suivi et tes paramètres. Une copie de sécurité est créée avant, mais l’application repartira de zéro.', danger: true, requireText: 'SUPPRIMER', confirmLabel: 'Tout effacer' });
        if (!ok) return;
        try { const r = await resetAll(); toast('Données réinitialisées (copie : ' + r.backup + ')', 'ok', 4000); location.hash = '#/'; requestRender(); } catch (e) { toast('Échec : ' + e.message, 'err'); }
      } }, icon('trash', 18), 'Réinitialiser')));
}

export { modal };
