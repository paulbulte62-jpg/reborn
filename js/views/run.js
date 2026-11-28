import { state, put, remove } from '../store.js';
import { h, icon, toast, confirmDialog, numberInput, field, scale } from '../ui.js';
import { buildCtx } from '../stats.js';
import { dayPlan, inProgram, RUN_KIND_LABEL, WEEKS } from '../program.js';
import { ZONES, runTotals, zonePaceText, zoneHrText, predictTime } from '../running.js';
import { fmtDate, fmtNum, fmtDuration, fmtPace, parseDuration, uid } from '../util.js';
import { requestRender } from '../bus.js';

export const RUN_TYPES = [
  { v: 'ef', label: 'Endurance fondamentale' },
  { v: 'qualite', label: 'Fractionné / seuil / VMA' },
  { v: 'sl', label: 'Sortie longue' },
  { v: 'test', label: 'Test chrono' },
  { v: 'course', label: 'Course (compétition)' },
  { v: 'libre', label: 'Course libre' },
];
export const RUN_TYPE_LABEL = Object.fromEntries(RUN_TYPES.map((t) => [t.v, t.label]));

export function render(root, params) {
  const date = params.date;
  const ctx = buildCtx();
  const plan = inProgram(date) ? dayPlan(date, ctx.settings) : null;
  const spec = plan?.runSpec || null;
  const runs = (ctx.runs.get(date) || []).slice().sort((a, b) => (a.id < b.id ? -1 : 1));

  root.appendChild(h('div.page-head',
    h('div',
      h('a.small.muted', { href: inProgram(date) ? '#/jour/' + date : '#/performances/course' }, '← ', fmtDate.long(date)),
      h('h1.mt-8', spec ? spec.title : 'Course'),
      h('div.sub', spec ? `${RUN_KIND_LABEL[spec.kind]} · ${spec.type} · semaine ${plan.run.week}` : 'Course hors programme planifié')),
    h('div.page-actions', runs.length ? h('span.tag.run', `${runs.length} course(s) enregistrée(s)`) : h('span.tag', 'Non enregistrée'))));

  const cols = h('div.grid.cols-2');
  root.appendChild(cols);
  if (spec) cols.appendChild(specCard(spec, ctx));
  const right = h('div.stack');
  cols.appendChild(right);
  for (const r of runs) right.appendChild(runForm(date, r, spec, ctx));
  right.appendChild(runForm(date, null, spec, ctx, runs.length > 0));
  if (spec) right.appendChild(zonesCard(ctx));
}

export function specCard(spec, ctx) {
  const vd = ctx.runRef?.vdot;
  const tot = runTotals(spec, ctx.planVdot);
  const zoneInfo = (z) => {
    if (!z || !ZONES[z]) return '';
    const parts = [ZONES[z].name];
    const pace = zonePaceText(vd, z);
    if (pace) parts.push(pace);
    const hr = zoneHrText(ctx.settings, z);
    if (hr) parts.push(hr);
    parts.push('RPE ' + ZONES[z].rpe);
    return parts.join(' · ');
  };
  const steps = [];
  if (spec.warmup) steps.push(h('div.run-step', h('h4', `Échauffement · ${spec.warmup.min} min`), h('p', spec.warmup.text), h('p.small.muted', zoneInfo('E'))));
  for (const b of spec.blocks || []) {
    if (b.steady) steps.push(h('div.run-step' + (b.zone !== 'E' ? '.work' : ''), h('h4', `${b.label || 'Course continue'} · ${b.steady.min} min`), h('p', zoneInfo(b.zone)), h('p.small.muted', ZONES[b.zone].talk)));
    if (b.test) steps.push(h('div.run-step.work', h('h4', `${b.label} · ${b.test.km} km à fond, mais régulier`), h('p', ctx.runRef ? `Ton chrono prédit d’après ta référence : ${fmtDuration(predict(ctx.runRef.vdot, b.test.km))}` : 'Aucune référence : c’est ce test qui va la créer.')));
    if (b.race) {
      const pred = ctx.runRef ? predict(ctx.runRef.vdot, b.race.km) : null;
      const target = b.target || null;
      steps.push(h('div.run-step.work', h('h4', `${b.label} · ${fmtNum(b.race.km, b.race.km % 1 ? 1 : 0)} km`),
        h('p', [target ? `Objectif : ${fmtDuration(target)}, soit ${fmtPace(target / b.race.km)} de moyenne.` : null, pred ? `Chrono prédit d’après ta référence : ${fmtDuration(pred)} (${fmtPace(pred / b.race.km)}).` : null].filter(Boolean).join(' ') || 'Pars à une allure que tu te sens capable de tenir jusqu’au bout.')));
    }
    if (b.reps) {
      const work = b.work.m ? `${b.work.m} m` : b.work.min ? `${b.work.min} min` : `${b.work.sec} s`;
      const rec = b.rec.min ? `${b.rec.min} min` : `${b.rec.sec} s`;
      const title = b.sets ? `${b.sets} × (${b.reps} × ${work} / ${rec})` : `${b.reps} × ${work}`;
      steps.push(h('div.run-step.work',
        h('h4', `${b.label || 'Intervalles'} · ${title}`),
        h('p', zoneInfo(b.zone)),
        h('p.small.muted', `Récupération : ${rec} ${b.rec.how === 'marche' ? 'en marchant' : 'en trottinant'} entre chaque répétition${b.between ? `, ${b.between.min} min de trot entre les séries` : ''}.`)));
    }
  }
  if (spec.cooldown) steps.push(h('div.run-step', h('h4', `Retour au calme · ${spec.cooldown.min} min`), h('p', spec.cooldown.text)));
  return h('section.card.session-card.run',
    h('div.card-head', h('h3', icon('run', 18), 'Séance prévue'), h('span.chip', [tot.sec ? `≈ ${Math.round(tot.sec / 60)} min` : null, tot.km ? `≈ ${fmtNum(tot.km, 1)} km` : null].filter(Boolean).join(' · ') || 'Durée selon ton chrono')),
    h('p', h('b', 'Objectif : '), spec.objective),
    h('div.run-steps.mt-12', steps),
    spec.notes ? h('p.small.text2', spec.notes) : null,
    spec.alt ? h('div.explain.mt-8', h('b', 'Version allégée : '), spec.alt) : null,
    !vd ? h('p.small.muted.mt-12', 'Les allures en min/km apparaîtront dès que tu auras saisi un chrono de référence (Paramètres) ou réalisé ton test 5 km. En attendant, fie-toi au ressenti (RPE) et à la respiration.') : h('p.small.muted.mt-12', `Allures calculées à partir de : ${ctx.runRef.source} (${fmtNum(ctx.runRef.dist, 1)} km en ${fmtDuration(ctx.runRef.time)}, VDOT ${fmtNum(ctx.runRef.vdot, 1)}).`),
  );
}

function predict(vd, km) {
  return predictTime(vd, km);
}

export function zonesCard(ctx) {
  const vd = ctx.runRef?.vdot;
  return h('section.card',
    h('div.card-head', h('h3', icon('heart', 18), 'Tes zones')),
    h('div.table-scroll', h('table.table.compact.zone-tbl',
      h('thead', h('tr', h('th', 'Zone'), h('th', 'Allure'), h('th', 'FC'), h('th', 'Ressenti'))),
      h('tbody', Object.entries(ZONES).map(([k, z]) => h('tr', h('td', z.name), h('td', zonePaceText(vd, k) || '–'), h('td', zoneHrText(ctx.settings, k) || (z.hrmax ? `${Math.round(z.hrmax[0] * 100)}–${Math.round(z.hrmax[1] * 100)} % FCmax` : '–')), h('td', `RPE ${z.rpe}`)))))),
    !ctx.settings.running.hrMax ? h('p.small.muted.mt-8', 'Renseigne ta FC max (et ta FC de repos) dans Paramètres pour afficher les zones en battements par minute.') : null,
  );
}

function defaultType(spec) {
  if (!spec) return 'libre';
  if (spec.isRace) return 'course';
  if (spec.isTest) return 'test';
  return spec.kind === 'EF' ? 'ef' : spec.kind === 'SL' ? 'sl' : 'qualite';
}

function runForm(date, run, spec, ctx, collapsed = false) {
  const isNew = !run;
  const r = run ? { ...run } : { date, type: defaultType(spec), planKey: spec ? `${spec.kind}` : null, source: 'manuel' };
  const out = h('div.small.text2');
  const update = () => {
    const pace = r.distanceKm > 0 && r.durationS > 0 ? r.durationS / r.distanceKm : null;
    out.textContent = pace ? `Allure moyenne ${fmtPace(pace)} · vitesse ${fmtNum(3600 / pace, 1)} km/h` : 'Saisis distance et durée pour calculer allure et vitesse.';
  };
  const type = h('select', RUN_TYPES.map((t) => h('option', { value: t.v, selected: r.type === t.v }, t.label)));
  type.addEventListener('change', () => { r.type = type.value; });
  const dur = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'mm:ss ou h:mm:ss', value: r.durationS ? fmtDuration(r.durationS) : '' });
  dur.addEventListener('change', () => {
    const s = parseDuration(dur.value);
    if (dur.value.trim() && !s) { dur.classList.add('invalid'); return; }
    dur.classList.remove('invalid');
    r.durationS = s || undefined;
    if (s) dur.value = fmtDuration(s);
    update();
  });
  const fields = h('div.fields',
    field('Type', type),
    field('Distance', numberInput({ value: r.distanceKm, unit: 'km', onChange: (v) => { r.distanceKm = v ?? undefined; update(); } })),
    field('Durée', dur, 'ex. 32:15'),
    field('FC moyenne', numberInput({ value: r.avgHr, unit: 'bpm', inputmode: 'numeric', onChange: (v) => { r.avgHr = v === null ? undefined : Math.round(v); } }), 'Si disponible'),
    field('Calories', numberInput({ value: r.kcal, unit: 'kcal', inputmode: 'numeric', onChange: (v) => { r.kcal = v === null ? undefined : Math.round(v); } }), 'Selon la montre'),
  );
  const note = h('textarea', { rows: 2, placeholder: 'Sensations, parcours, météo…' });
  note.value = r.note || '';
  note.addEventListener('change', () => { r.note = note.value.trim() || undefined; });
  update();
  const body = h('div', fields,
    h('div.field.mt-12', h('span.field-label', 'Effort ressenti (RPE 1 → 10)'), scale({ value: r.rpe, min: 1, max: 10, onChange: (v) => { r.rpe = v ?? undefined; }, ariaLabel: 'RPE' })),
    h('div.mt-12', field('Note', note)),
    h('div.mt-8', out),
    h('div.row.wrap.mt-12',
      h('button.btn.primary', { type: 'button', onclick: () => {
        if (!(r.distanceKm > 0) || !(r.durationS > 0)) { toast('Distance et durée sont nécessaires', 'err'); return; }
        const id = run?.id || `${date}_${uid()}`;
        put('runs', id, { ...r, date });
        toast(r.type === 'test' ? 'Test enregistré : allures mises à jour' : 'Course enregistrée');
        requestRender();
      } }, icon('check', 18), isNew ? 'Enregistrer la course' : 'Mettre à jour'),
      !isNew ? h('button.btn.ghost', { type: 'button', onclick: async () => {
        if (!(await confirmDialog({ title: 'Supprimer la course', text: 'Supprimer cette course de ton historique ?', danger: true, confirmLabel: 'Supprimer' }))) return;
        remove('runs', run.id);
        toast('Course supprimée');
        requestRender();
      } }, icon('trash', 16), 'Supprimer') : null));
  if (collapsed) {
    const d = h('details.card', h('summary', h('b', 'Ajouter une autre course ce jour')), h('div.mt-12', body));
    return d;
  }
  return h('section.card',
    h('div.card-head', h('h3', icon(isNew ? 'plus' : 'edit', 18), isNew ? 'Enregistrer ma course' : `${RUN_TYPE_LABEL[r.type] || 'Course'} · ${fmtNum(r.distanceKm, 2)} km`), !isNew && r.source && r.source !== 'manuel' ? h('span.chip', r.source) : null),
    body);
}

export { WEEKS };
