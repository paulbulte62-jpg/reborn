// Fiche d'une séance d'endurance (course, trail, vélo, natation) : séance
// prévue détaillée + saisie des activités réalisées.
import { put, remove } from '../store.js';
import { h, icon, toast, confirmDialog, numberInput, field, scale } from '../ui.js';
import { buildCtx, activitySport } from '../stats.js';
import { dayPlan, inProgram, RUN_KIND_LABEL, WEEKS, PROGRAM } from '../program.js';
import { ZONES, BIKE_ZONES, SWIM_ZONES, sessionTotals, zonePaceText, zoneHrText, predictTime, bikeZoneText, swimZoneText, fmtPace100 } from '../running.js';
import { fmtMin } from '../multisport.js';
import { fmtDate, fmtNum, fmtDuration, fmtPace, parseDuration, uid } from '../util.js';
import { requestRender } from '../bus.js';
import { SPORT_UI } from './components.js';

export const RUN_TYPES = [
  { v: 'ef', label: 'Endurance fondamentale' },
  { v: 'qualite', label: 'Fractionné / seuil / VMA' },
  { v: 'sl', label: 'Sortie longue' },
  { v: 'test', label: 'Test chrono' },
  { v: 'course', label: 'Course sur route (compétition)' },
  { v: 'trail', label: 'Trail / sortie nature avec dénivelé' },
  { v: 'libre', label: 'Course libre' },
];
export const BIKE_TYPES = [
  { v: 'ef', label: 'Endurance' },
  { v: 'qualite', label: 'Intervalles / seuil' },
  { v: 'sl', label: 'Sortie longue' },
  { v: 'course', label: 'Cyclosportive / course' },
  { v: 'libre', label: 'Sortie libre' },
];
export const SWIM_TYPES = [
  { v: 'ef', label: 'Technique / endurance' },
  { v: 'qualite', label: 'Séries / seuil' },
  { v: 'sl', label: 'Nage longue' },
  { v: 'course', label: 'Compétition / défi' },
  { v: 'libre', label: 'Nage libre' },
];
export const TYPES_BY_SPORT = { run: RUN_TYPES, bike: BIKE_TYPES, swim: SWIM_TYPES };
export const RUN_TYPE_LABEL = Object.fromEntries(RUN_TYPES.map((t) => [t.v, t.label]));
export function typeLabel(a) {
  const list = TYPES_BY_SPORT[activitySport(a)] || RUN_TYPES;
  return list.find((t) => t.v === a.type)?.label || a.type || '';
}
const SPORT_OF_PARAM = { velo: 'bike', natation: 'swim' };

export function render(root, params) {
  const date = params.date;
  const sport = SPORT_OF_PARAM[params.id] || 'run';
  const U = SPORT_UI[sport];
  const ctx = buildCtx();
  const plan = inProgram(date) ? dayPlan(date, ctx.settings) : null;
  const spec = (sport === 'bike' ? plan?.bikeSpec : sport === 'swim' ? plan?.swimSpec : plan?.runSpec) || null;
  const slot = plan?.[sport];
  const tri = spec?.sport === 'tri';
  const acts = (ctx.runs.get(date) || []).filter((a) => tri || activitySport(a) === sport).sort((a, b) => (a.id < b.id ? -1 : 1));
  const perfTab = { run: 'course', bike: 'velo', swim: 'natation' }[sport];

  root.appendChild(h('div.page-head',
    h('div',
      h('a.small.muted', { href: inProgram(date) ? '#/jour/' + date : '#/performances/' + perfTab }, '← ', fmtDate.long(date)),
      h('h1.mt-8', spec ? spec.title : U.label),
      h('div.sub', spec ? `${RUN_KIND_LABEL[spec.kind] || U.label} · ${spec.type} · semaine ${slot?.week ?? plan.week}` : `${U.label} hors programme planifié`)),
    h('div.page-actions', acts.length ? h('span.tag.' + sport, `${acts.length} activité${acts.length > 1 ? 's' : ''} enregistrée${acts.length > 1 ? 's' : ''}`) : h('span.tag', 'Non enregistrée'))));

  const cols = h('div.grid.cols-2');
  root.appendChild(cols);
  if (spec) cols.appendChild(specCard(spec, ctx, sport));
  const right = h('div.stack');
  cols.appendChild(right);
  if (tri) right.appendChild(h('div.explain', 'Enregistre chaque discipline séparément (natation, vélo, course) : tes statistiques et tes records restent justes pour chaque sport.'));
  for (const a of acts) right.appendChild(activityForm(date, a, spec, ctx, activitySport(a)));
  right.appendChild(activityForm(date, null, spec, ctx, sport, acts.length > 0));
  if (spec && !tri) right.appendChild(zonesCard(ctx, sport));
}

// ------------------------------------------------------------------ séance prévue
export function specCard(spec, ctx, sport = 'run') {
  const vd = ctx.runRef?.vdot;
  const tri = spec.sport === 'tri';
  const tot = sessionTotals(spec, ctx.totalsOpts);
  const runInfo = (z) => {
    if (!z || !ZONES[z]) return '';
    const parts = [ZONES[z].name];
    const pace = zonePaceText(vd, z);
    if (pace) parts.push(pace);
    const hr = zoneHrText(ctx.settings, z);
    if (hr) parts.push(hr);
    parts.push('RPE ' + ZONES[z].rpe);
    return parts.join(' · ');
  };
  const zoneInfo = (z) => {
    if (z === 'X') return `Course à pied · ${runInfo('E')}`;
    if (sport === 'bike') return bikeZoneText(ctx.settings, z);
    if (sport === 'swim') return swimZoneText(ctx.settings, z);
    return runInfo(z);
  };
  const talk = (z) => (z === 'X' ? ZONES.E.talk : (sport === 'bike' ? BIKE_ZONES : sport === 'swim' ? SWIM_ZONES : ZONES)[z]?.talk || '');
  const easy = sport === 'bike' ? 'B2' : sport === 'swim' ? 'S1' : 'E';
  const amount = (x) => (x.m ? `${fmtNum(x.m)} m` : `${fmtMin(x.min)}`);
  const steps = [];
  if (spec.warmup) steps.push(h('div.run-step', h('h4', `Échauffement · ${amount(spec.warmup)}`), h('p', spec.warmup.text), tri ? null : h('p.small.muted', zoneInfo(easy))));
  for (const b of spec.blocks || []) {
    if (b.steady) steps.push(h('div.run-step' + (!['E', 'B2', 'S2', 'X'].includes(b.zone) ? '.work' : ''), h('h4', `${b.label || (sport === 'swim' ? 'Nage continue' : sport === 'bike' ? 'Pédalage continu' : 'Course continue')} · ${amount(b.steady)}`), h('p', zoneInfo(b.zone)), h('p.small.muted', talk(b.zone))));
    if (b.test) steps.push(h('div.run-step.work', h('h4', `${b.label} · ${b.test.km} km à fond, mais régulier`), h('p', ctx.runRef ? `Ton chrono prédit d’après ta référence : ${fmtDuration(predictTime(ctx.runRef.vdot, b.test.km))}` : 'Aucune référence : c’est ce test qui va la créer.')));
    if (b.race) {
      const dist = b.race.m ? `${fmtNum(b.race.m)} m` : `${fmtNum(b.race.km, b.race.km % 1 ? 1 : 0)} km`;
      const target = b.target || null;
      let txt;
      if (b.race.m) txt = target ? `Objectif : ${fmtDuration(target)}, soit ${fmtPace100(target / (b.race.m / 100))}.` : 'Départ calme, puis allure régulière que tu peux tenir jusqu’au bout.';
      else if (sport === 'bike' || (tri && b.label?.startsWith('Vélo'))) txt = target ? `Objectif : ${fmtDuration(target)}, soit ${fmtNum(b.race.km / (target / 3600), 1)} km/h de moyenne.` : 'Roule à ton rythme : tempo au maximum dans les bosses, mange et bois toutes les 20-30 min.';
      else {
        const pred = ctx.runRef && spec.type !== 'Trail' ? predictTime(ctx.runRef.vdot, b.race.km) : null;
        txt = [target ? `Objectif : ${fmtDuration(target)}, soit ${fmtPace(target / b.race.km)} de moyenne.` : null, pred ? `Chrono prédit d’après ta référence : ${fmtDuration(pred)} (${fmtPace(pred / b.race.km)}).` : null].filter(Boolean).join(' ') || 'Pars à une allure que tu te sens capable de tenir jusqu’au bout.';
      }
      steps.push(h('div.run-step.work', h('h4', /\d/.test(b.label || '') ? b.label : `${b.label} · ${dist}`), h('p', txt)));
    }
    if (b.reps) {
      const work = b.work.m ? `${b.work.m} m` : b.work.min ? `${b.work.min} min` : `${b.work.sec} s`;
      const rec = b.rec.min ? `${b.rec.min} min` : `${b.rec.sec} s`;
      const title = b.sets ? `${b.sets} × (${b.reps} × ${work} / ${rec})` : `${b.reps} × ${work}`;
      const how = sport === 'swim' ? 'de repos au bord' : sport === 'bike' ? 'en pédalant souplement' : b.rec.how === 'marche' ? 'en marchant' : 'en trottinant';
      steps.push(h('div.run-step' + (['S1', 'S2', 'B2'].includes(b.zone) ? '' : '.work'),
        h('h4', `${b.label || (sport === 'run' ? 'Intervalles' : spec.type)} · ${title}`),
        h('p', zoneInfo(b.zone)),
        h('p.small.muted', `Récupération : ${rec} ${how} entre chaque répétition${b.between ? `, ${b.between.min} min entre les séries` : ''}.`)));
    }
  }
  if (spec.cooldown) steps.push(h('div.run-step', h('h4', `Retour au calme · ${amount(spec.cooldown)}`), h('p', spec.cooldown.text)));
  const chip = [tot.meters ? `${fmtNum(tot.meters)} m` : null, tot.sec ? `≈ ${fmtMin(Math.round(tot.sec / 60))}` : null, sport === 'run' && tot.km ? `≈ ${fmtNum(tot.km, 1)} km` : null].filter(Boolean).join(' · ');
  let refNote = null;
  if (sport === 'run' && !tri) {
    refNote = !vd ? h('p.small.muted.mt-12', 'Les allures en min/km apparaîtront dès que tu auras saisi un chrono de référence (Paramètres) ou réalisé ton test 5 km. En attendant, fie-toi au ressenti (RPE) et à la respiration.') : h('p.small.muted.mt-12', `Allures calculées à partir de : ${ctx.runRef.source} (${fmtNum(ctx.runRef.dist, 1)} km en ${fmtDuration(ctx.runRef.time)}, VDOT ${fmtNum(ctx.runRef.vdot, 1)}).`);
  } else if (sport === 'bike') {
    refNote = h('p.small.muted.mt-12', ctx.settings.bike?.ftp > 50 ? `Puissances calculées à partir de ta FTP : ${fmtNum(ctx.settings.bike.ftp)} W.` : 'Sans FTP renseignée, les zones sont exprimées en % de FTP, en FC (si ta FC max est connue) et au ressenti. Tu peux saisir ta FTP dans Paramètres si tu as un capteur de puissance ou un home-trainer connecté.');
  } else if (sport === 'swim') {
    refNote = h('p.small.muted.mt-12', ctx.settings.swim?.css > 40 ? `Allures calculées à partir de ta CSS : ${fmtPace100(ctx.settings.swim.css)}.` : 'Sans CSS renseignée, nage au ressenti (RPE). Pour obtenir tes allures, fais le test CSS (400 m puis 200 m à fond) et saisis tes temps dans Paramètres.');
  }
  return h('section.card.session-card.' + sport,
    h('div.card-head', h('h3', icon(tri ? 'trophy' : SPORT_UI[sport].icon, 18), 'Séance prévue'), h('span.chip', chip || 'Durée selon ton rythme')),
    h('p', h('b', 'Objectif : '), spec.objective),
    h('div.run-steps.mt-12', steps),
    spec.notes ? h('p.small.text2', spec.notes) : null,
    spec.alt ? h('div.explain.mt-8', h('b', 'Version allégée : '), spec.alt) : null,
    refNote,
  );
}

// ------------------------------------------------------------------ zones
export function zonesCard(ctx, sport = 'run') {
  if (sport === 'bike') {
    const ftp = ctx.settings.bike?.ftp > 50 ? ctx.settings.bike.ftp : null;
    const hm = ctx.settings.running?.hrMax;
    return h('section.card',
      h('div.card-head', h('h3', icon('heart', 18), 'Tes zones vélo')),
      h('div.table-scroll', h('table.table.compact.zone-tbl',
        h('thead', h('tr', h('th', 'Zone'), h('th', ftp ? 'Puissance' : '% FTP'), h('th', 'FC'), h('th', 'Ressenti'))),
        h('tbody', Object.values(BIKE_ZONES).map((z) => h('tr', h('td', z.name),
          h('td', ftp ? `${Math.round(z.ftp[0] * ftp)}–${Math.round(z.ftp[1] * ftp)} W` : `${Math.round(z.ftp[0] * 100)}–${Math.round(z.ftp[1] * 100)} %`),
          h('td', hm > 100 ? `${Math.round(z.hrmax[0] * hm)}–${Math.round(z.hrmax[1] * hm)} bpm` : `${Math.round(z.hrmax[0] * 100)}–${Math.round(z.hrmax[1] * 100)} % FCmax`),
          h('td', `RPE ${z.rpe}`)))))),
      h('p.small.muted.mt-8', 'FTP : puissance que tu peux tenir environ 1 h. Test simple : 20 min à fond après un bon échauffement, FTP ≈ 95 % de la puissance moyenne.'),
    );
  }
  if (sport === 'swim') {
    const css = ctx.settings.swim?.css > 40 ? ctx.settings.swim.css : null;
    return h('section.card',
      h('div.card-head', h('h3', icon('heart', 18), 'Tes zones natation')),
      h('div.table-scroll', h('table.table.compact.zone-tbl',
        h('thead', h('tr', h('th', 'Zone'), h('th', 'Allure /100 m'), h('th', 'Ressenti'))),
        h('tbody', Object.values(SWIM_ZONES).map((z) => h('tr', h('td', z.name),
          h('td', css ? `${fmtPace100(css + z.css[0]).replace(' /100 m', '')} à ${fmtPace100(css + z.css[1]).replace(' /100 m', '')}` : `CSS ${z.css[0] >= 0 ? '+' : '−'}${Math.abs(z.css[0])} à ${z.css[1] >= 0 ? '+' : '−'}${Math.abs(z.css[1])} s`),
          h('td', `RPE ${z.rpe}`)))))),
      h('p.small.muted.mt-8', 'CSS (vitesse critique) : l’allure que tu peux tenir environ 30 min. Elle se calcule avec un 400 m et un 200 m nagés à fond.'),
    );
  }
  const vd = ctx.runRef?.vdot;
  return h('section.card',
    h('div.card-head', h('h3', icon('heart', 18), 'Tes zones')),
    h('div.table-scroll', h('table.table.compact.zone-tbl',
      h('thead', h('tr', h('th', 'Zone'), h('th', 'Allure'), h('th', 'FC'), h('th', 'Ressenti'))),
      h('tbody', Object.entries(ZONES).map(([k, z]) => h('tr', h('td', z.name), h('td', zonePaceText(vd, k) || '–'), h('td', zoneHrText(ctx.settings, k) || (z.hrmax ? `${Math.round(z.hrmax[0] * 100)}–${Math.round(z.hrmax[1] * 100)} % FCmax` : '–')), h('td', `RPE ${z.rpe}`)))))),
    !ctx.settings.running.hrMax ? h('p.small.muted.mt-8', 'Renseigne ta FC max (et ta FC de repos) dans Paramètres pour afficher les zones en battements par minute.') : null,
  );
}

// ------------------------------------------------------------------ saisie
function defaultType(spec, sport) {
  if (!spec || spec.sport === 'tri') return 'libre';
  if (spec.isRace) return sport === 'run' && PROGRAM?.goal?.type === 'trail' ? 'trail' : 'course';
  if (spec.isTest) return 'test';
  if (/^(EF|BE|NE)/.test(spec.kind)) return 'ef';
  if (['SL', 'BL', 'NL'].includes(spec.kind)) return sport === 'run' && PROGRAM?.goal?.type === 'trail' ? 'trail' : 'sl';
  return 'qualite';
}

function activityForm(date, act, spec, ctx, sport, collapsed = false) {
  const isNew = !act;
  const tri = spec?.sport === 'tri';
  const r = act ? { ...act } : { date, sport, type: defaultType(spec, sport), planKey: spec ? `${spec.kind}` : null, source: 'manuel' };
  if (!r.sport) r.sport = 'run';
  const wrap = h('div');
  const build = () => {
    wrap.replaceChildren();
    const sp = r.sport;
    const types = TYPES_BY_SPORT[sp];
    if (!types.some((t) => t.v === r.type)) r.type = types[0].v;
    const out = h('div.small.text2');
    const update = () => {
      const ok = r.distanceKm > 0 && r.durationS > 0;
      if (!ok) { out.textContent = sp === 'swim' ? 'Saisis distance et durée pour calculer ton allure aux 100 m.' : 'Saisis distance et durée pour calculer allure et vitesse.'; return; }
      if (sp === 'swim') out.textContent = `Allure moyenne ${fmtPace100(r.durationS / (r.distanceKm * 10))}`;
      else if (sp === 'bike') out.textContent = `Vitesse moyenne ${fmtNum(r.distanceKm / (r.durationS / 3600), 1)} km/h`;
      else { const pace = r.durationS / r.distanceKm; out.textContent = `Allure moyenne ${fmtPace(pace)} · vitesse ${fmtNum(3600 / pace, 1)} km/h`; }
    };
    const sportSel = h('select', ['run', 'bike', 'swim'].map((v) => h('option', { value: v, selected: sp === v }, { run: 'Course à pied / trail', bike: 'Vélo', swim: 'Natation' }[v])));
    sportSel.addEventListener('change', () => { r.sport = sportSel.value; build(); });
    const type = h('select', types.map((t) => h('option', { value: t.v, selected: r.type === t.v }, t.label)));
    type.addEventListener('change', () => { r.type = type.value; build(); });
    const dur = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'mm:ss ou h:mm:ss', value: r.durationS ? fmtDuration(r.durationS) : '' });
    dur.addEventListener('change', () => {
      const s = parseDuration(dur.value);
      if (dur.value.trim() && !s) { dur.classList.add('invalid'); return; }
      dur.classList.remove('invalid');
      r.durationS = s || undefined;
      if (s) dur.value = fmtDuration(s);
      update();
    });
    const distance = sp === 'swim'
      ? field('Distance', numberInput({ value: r.distanceKm ? Math.round(r.distanceKm * 1000) : null, unit: 'm', inputmode: 'numeric', onChange: (v) => { r.distanceKm = v ? v / 1000 : undefined; update(); } }))
      : field('Distance', numberInput({ value: r.distanceKm, unit: 'km', onChange: (v) => { r.distanceKm = v ?? undefined; update(); } }));
    const fields = h('div.fields',
      field('Sport', sportSel),
      field('Type', type),
      distance,
      field('Durée', dur, sp === 'swim' ? 'ex. 42:30' : 'ex. 32:15 ou 1:45:00'),
      sp !== 'swim' ? field('Dénivelé positif', numberInput({ value: r.elevation, unit: 'm D+', inputmode: 'numeric', onChange: (v) => { r.elevation = v === null ? undefined : Math.round(v); } }), sp === 'run' && r.type !== 'trail' ? 'Facultatif' : 'Selon la montre ou le parcours') : null,
      sp === 'bike' ? field('Puissance moyenne', numberInput({ value: r.avgPower, unit: 'W', inputmode: 'numeric', onChange: (v) => { r.avgPower = v === null ? undefined : Math.round(v); } }), 'Si tu as un capteur') : null,
      field('FC moyenne', numberInput({ value: r.avgHr, unit: 'bpm', inputmode: 'numeric', onChange: (v) => { r.avgHr = v === null ? undefined : Math.round(v); } }), 'Si disponible'),
      field('Calories', numberInput({ value: r.kcal, unit: 'kcal', inputmode: 'numeric', onChange: (v) => { r.kcal = v === null ? undefined : Math.round(v); } }), 'Selon la montre'),
    );
    const note = h('textarea', { rows: 2, placeholder: sp === 'swim' ? 'Bassin, nages, sensations…' : 'Sensations, parcours, météo…' });
    note.value = r.note || '';
    note.addEventListener('change', () => { r.note = note.value.trim() || undefined; });
    update();
    const noun = SPORT_UI[sp].noun;
    wrap.append(...[fields,
      sp === 'run' && (r.type === 'test' || r.type === 'course') ? h('p.small.muted.mt-8', 'Les tests chrono et les courses sur route servent à recalculer tes allures. Un trail se saisit avec le type « Trail » pour ne pas fausser ce calcul.') : null,
      h('div.field.mt-12', h('span.field-label', 'Effort ressenti (RPE 1 → 10)'), scale({ value: r.rpe, min: 1, max: 10, onChange: (v) => { r.rpe = v ?? undefined; }, ariaLabel: 'RPE' })),
      h('div.mt-12', field('Note', note)),
      h('div.mt-8', out),
      h('div.row.wrap.mt-12',
        h('button.btn.primary', { type: 'button', onclick: () => {
          if (!(r.distanceKm > 0) || !(r.durationS > 0)) { toast('Distance et durée sont nécessaires', 'err'); return; }
          const id = act?.id || `${date}_${uid()}`;
          const doc = { ...r, date };
          if (doc.sport === 'swim') { delete doc.elevation; delete doc.avgPower; }
          if (doc.sport === 'run') delete doc.avgPower;
          put('runs', id, doc);
          toast(doc.sport === 'run' && doc.type === 'test' ? 'Test enregistré : allures mises à jour' : SPORT_UI[doc.sport].done);
          requestRender();
        } }, icon('check', 18), isNew ? SPORT_UI[sp].save : 'Mettre à jour'),
        !isNew ? h('button.btn.ghost', { type: 'button', onclick: async () => {
          if (!(await confirmDialog({ title: 'Supprimer l’activité', text: `Supprimer ${noun} de ton historique ?`, danger: true, confirmLabel: 'Supprimer' }))) return;
          remove('runs', act.id);
          toast('Activité supprimée');
          requestRender();
        } }, icon('trash', 16), 'Supprimer') : null)].filter(Boolean));
  };
  build();
  if (collapsed) {
    return h('details.card', h('summary', h('b', tri ? 'Ajouter une autre discipline' : `Ajouter une autre activité ce jour`)), h('div.mt-12', wrap));
  }
  const sp = activitySport(r);
  const dist = sp === 'swim' ? `${fmtNum((r.distanceKm || 0) * 1000)} m` : `${fmtNum(r.distanceKm, sp === 'bike' ? 1 : 2)} km`;
  return h('section.card',
    h('div.card-head', h('h3', icon(isNew ? 'plus' : 'edit', 18), isNew ? (tri ? 'Enregistrer une discipline' : SPORT_UI[sport].title) : `${SPORT_UI[sp].label} · ${typeLabel(r)} · ${dist}`), !isNew && r.source && r.source !== 'manuel' ? h('span.chip', r.source) : null),
    wrap);
}

export { WEEKS };
