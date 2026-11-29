import { state, put, remove, uploadPhoto, deletePhoto, photoSrc } from '../store.js';
import { h, icon, toast, numberInput, field, confirmDialog, segmented, resizeImage, modal } from '../ui.js';
import { lineChart, barChart } from '../charts.js';
import { buildCtx, bodySnapshot, plannedWeightAt, weekSummary, milestones, weeklyLossTarget, bodyGoal, weightDeltaGood } from '../stats.js';
import { trend, trendAt } from '../nutrition.js';
import { START, END, WEEKS_COUNT, weekOf, weekEnd, photoDays } from '../program.js';
import { fmtDate, fmtNum, fmtSigned, todayISO, isISODate, mean, round, diffDays } from '../util.js';
import { requestRender } from '../bus.js';

const MEASURES = [
  { k: 'waist', label: 'Tour de taille', hint: 'Au niveau du nombril, ventre relâché' },
  { k: 'chest', label: 'Tour de poitrine', hint: 'Sous les aisselles, sur les pectoraux' },
  { k: 'arm', label: 'Tour de bras', hint: 'Biceps contracté, point le plus large' },
  { k: 'thigh', label: 'Tour de cuisse', hint: 'Point le plus large, debout' },
  { k: 'hips', label: 'Tour de hanches', hint: 'Point le plus large des fessiers' },
];
let measureSel = 'waist';
let entryDate = null;
let photoDate = null;
let cmp = { a: null, b: null, view: 'face' };

export function render(root) {
  const ctx = buildCtx();
  const snap = bodySnapshot(ctx);
  const entries = [...state.body.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
  entryDate = entryDate && isISODate(entryDate) ? entryDate : ctx.today;

  root.appendChild(h('div.page-head',
    h('div', h('h1', 'Évolution physique'), h('div.sub', 'Les tendances lissées comptent plus que les variations du jour (eau, sel, glycogène, balance).'))));

  // ---- résumé
  const lastMeasure = (k) => entries.find((e) => e[k] > 0);
  const firstMeasure = (k) => [...entries].reverse().find((e) => e[k] > 0);
  const waistL = lastMeasure('waist'), waistF = firstMeasure('waist');
  root.appendChild(h('div.kpis',
    kpi('Poids (tendance)', snap.weight, 'kg', snap.weight !== null ? `${fmtSigned(snap.deltaWeight, 1, 'kg')} depuis le départ (${fmtNum(snap.startWeight, 1)})` : `Départ déclaré : ${fmtNum(snap.startWeight, 1)} kg`, snap.deltaWeight),
    kpi('Masse grasse (tendance)', snap.bf, '%', snap.bf !== null ? `${fmtSigned(snap.deltaBf, 1, 'pt')} depuis ${fmtNum(snap.startBf, 1)} %` : `Départ déclaré : ${fmtNum(snap.startBf, 1)} %`, snap.deltaBf),
    kpi('Masse maigre estimée', snap.lean, 'kg', snap.lean !== null ? `${fmtSigned(snap.lean - snap.leanStart, 1, 'kg')} depuis ${fmtNum(snap.leanStart, 1)} kg` : 'Poids + masse grasse requis', null),
    kpi('Tour de taille', waistL?.waist ?? null, 'cm', waistL && waistF && waistL.date !== waistF.date ? `${fmtSigned(waistL.waist - waistF.waist, 1, 'cm')} depuis le ${fmtDate.short(waistF.date)}` : 'Mesure chaque dimanche', waistL && waistF ? waistL.waist - waistF.waist : null),
  ));

  // ---- saisie + graphique poids
  const wChart = h('div');
  root.appendChild(h('div.grid.cols-3.mt-16',
    entryCard(ctx),
    h('section.card.span-2',
      h('div.card-head', h('h3', 'Poids'), h('span.small.muted', weeklyLossTarget(ctx) === 0 ? 'Objectif : poids stable' : `Trajectoire visée : ${weeklyLossTarget(ctx) > 0 ? '−' : '+'}${fmtNum(Math.abs(weeklyLossTarget(ctx)), 2)} kg/semaine${ctx.settings.goals.targetWeight ? ` jusqu’à ${fmtNum(ctx.settings.goals.targetWeight, 1)} kg` : ''}`)),
      wChart)));
  const rawW = entries.filter((e) => e.weight > 0).map((e) => ({ x: e.date, y: e.weight }));
  const endD = ctx.today < END ? ctx.today : END;
  lineChart(wChart, {
    height: 260,
    series: [
      { name: 'Pesées', color: 'var(--bodyc)', points: rawW, style: 'dots', r: 3.5, opacity: 0.5, format: (v) => `${fmtNum(v, 1)} kg` },
      { name: 'Tendance', color: 'var(--bodyc)', points: ctx.weightTrend.map((p) => ({ x: p.x, y: p.y })), format: (v) => `${fmtNum(v, 1)} kg` },
      { name: 'Trajectoire visée', color: '#8a8984', dash: true, points: [START, rawW.length ? (endD > START ? endD : END) : END].map((d) => ({ x: d, y: plannedWeightAt(d, ctx) })), noTip: true, noTable: true },
    ],
    xDomain: rawW.length ? undefined : [START, END],
    yFormat: (v) => fmtNum(v, 1),
    empty: 'Aucune pesée pour l’instant. Saisis ton poids du matin à gauche.',
  });

  // ---- masse grasse & masse maigre
  const bfChart = h('div'), leanChart = h('div');
  root.appendChild(h('div.grid.cols-2.mt-16',
    h('section.card', h('div.card-head', h('h3', 'Masse grasse'), h('span.small.muted', 'Balance : valeur indicative')), bfChart),
    h('section.card', h('div.card-head', h('h3', 'Masse maigre estimée'), h('span.small.muted', 'Poids × (1 − masse grasse)')), leanChart, h('p.small.muted.mt-8', 'Estimation, pas une mesure du muscle : elle inclut eau, os et organes, et hérite de l’imprécision de la balance. Regarde la tendance sur plusieurs semaines.'))));
  const rawBf = entries.filter((e) => e.bf > 0).map((e) => ({ x: e.date, y: e.bf }));
  lineChart(bfChart, {
    height: 210,
    series: [
      { name: 'Mesures', color: 'var(--c-violet)', points: rawBf, style: 'dots', r: 3.5, opacity: 0.5, format: (v) => `${fmtNum(v, 1)} %` },
      { name: 'Tendance', color: 'var(--c-violet)', points: ctx.bfTrend.map((p) => ({ x: p.x, y: p.y })), format: (v) => `${fmtNum(v, 1)} %` },
    ],
    yFormat: (v) => fmtNum(v, 1),
    empty: 'Aucune mesure de masse grasse.',
  });
  const lean = ctx.bfTrend.map((p) => {
    const w = trendAt(ctx.weightTrend, p.x);
    return w && diffDays(w.x, p.x) <= 7 ? { x: p.x, y: round(w.y * (1 - p.y / 100), 1) } : null;
  }).filter(Boolean);
  lineChart(leanChart, {
    height: 210,
    series: [{ name: 'Masse maigre estimée', color: 'var(--c-aqua)', points: lean, style: 'linedots', r: 3, format: (v) => `${fmtNum(v, 1)} kg` }],
    refLines: snap.leanStart ? [{ y: snap.leanStart, label: `départ ${fmtNum(snap.leanStart, 1)} kg` }] : [],
    yFormat: (v) => fmtNum(v, 1),
    empty: 'Saisis poids et masse grasse le même jour pour voir l’estimation.',
  });

  // ---- mensurations
  const mChart = h('div');
  const seg = segmented(MEASURES.map((m) => ({ label: m.label.replace('Tour de ', '').replace(/^./, (c) => c.toUpperCase()), value: m.k })), measureSel, (v) => { measureSel = v; drawMeasure(); });
  const deltaTbl = h('div.table-scroll', h('table.table.compact',
    h('thead', h('tr', h('th', 'Mensuration'), h('th', 'Première'), h('th', 'Dernière'), h('th', 'Évolution'))),
    h('tbody', MEASURES.map((m) => {
      const f = firstMeasure(m.k), l = lastMeasure(m.k);
      return h('tr', h('td', m.label), h('td', f ? `${fmtNum(f[m.k], 1)} cm` : '–'), h('td', l ? `${fmtNum(l[m.k], 1)} cm` : '–'), h('td', f && l && f.date !== l.date ? fmtSigned(l[m.k] - f[m.k], 1, 'cm') : '–'));
    }))));
  root.appendChild(h('section.card.mt-16', h('div.card-head', h('h3', 'Mensurations'), seg), mChart, h('div.mt-12', deltaTbl)));
  function drawMeasure() {
    const m = MEASURES.find((x) => x.k === measureSel);
    const pts = entries.filter((e) => e[m.k] > 0).map((e) => ({ x: e.date, y: e[m.k] }));
    lineChart(mChart, { height: 200, series: [{ name: m.label, color: 'var(--c-blue)', points: pts, style: 'linedots', format: (v) => `${fmtNum(v, 1)} cm` }], yFormat: (v) => fmtNum(v, 1), empty: `Aucune mesure de ${m.label.toLowerCase()}.` });
  }
  drawMeasure();

  // ---- comparaison des semaines
  const weeks = [];
  for (let n = 1; n <= WEEKS_COUNT; n++) {
    const s = weekSummary(n, ctx);
    if (!s.started) break;
    const waist = entries.filter((e) => e.waist > 0 && s.dates.includes(e.date)).map((e) => e.waist);
    const bf = entries.filter((e) => e.bf > 0 && s.dates.includes(e.date)).map((e) => e.bf);
    weeks.push({ n, s, waist: waist.length ? waist[waist.length - 1] : null, bf: bf.length ? round(mean(bf), 1) : null });
  }
  const wkChart = h('div');
  root.appendChild(h('div.grid.cols-2.mt-16',
    h('section.card', h('div.card-head', h('h3', 'Variation hebdomadaire de la tendance'), h('span.small.muted', 'kg par semaine')), wkChart),
    h('section.card', h('div.card-head', h('h3', 'Comparaison des semaines')),
      weeks.length ? h('div.table-scroll', h('table.table.compact',
        h('thead', h('tr', h('th', 'Sem.'), h('th', 'Pesées'), h('th', 'Poids moyen'), h('th', 'Tendance'), h('th', 'Δ'), h('th', 'MG moy.'), h('th', 'Taille'))),
        h('tbody', weeks.slice().reverse().map((w) => h('tr', h('td', 'S' + w.n), h('td', w.s.weighIns), h('td', w.s.avgWeight !== null ? fmtNum(w.s.avgWeight, 1) : '–'), h('td', w.s.trendEnd !== null ? fmtNum(w.s.trendEnd, 1) : '–'), h('td', w.s.weightDelta !== null ? fmtSigned(w.s.weightDelta, 2) : '–'), h('td', w.bf !== null ? fmtNum(w.bf, 1) : '–'), h('td', w.waist !== null ? fmtNum(w.waist, 1) : '–'))))))
        : h('p.muted', 'Disponible dès la première semaine.'))));
  barChart(wkChart, {
    categories: weeks.map((w) => 'S' + w.n), catLabel: 'Semaine',
    series: [{ name: 'Variation', color: 'var(--bodyc)', values: weeks.map((w) => w.s.weightDelta ?? NaN), colors: weeks.map((w) => (w.s.weightDelta > 0 ? 'var(--serious)' : 'var(--bodyc)')), format: (v) => fmtSigned(v, 2, 'kg') }],
    refLines: [{ y: -weeklyLossTarget(ctx), label: 'visé' }],
    yFormat: (v) => fmtNum(v, 1), height: 200, empty: 'Il faut au moins 2 semaines de pesées.',
  });

  // ---- jalons
  const ms = milestones(ctx);
  root.appendChild(h('section.card.mt-16',
    h('div.card-head', h('h3', icon('star', 18), 'Objectifs intermédiaires de poids'), h('span.small.muted', bodyGoal() === 'maintien' ? 'Objectif : rester à ±1,5 kg de ton poids de départ' : `Calculés depuis ton poids de départ et la ${bodyGoal() === 'prise' ? 'prise' : 'perte'} visée`)),
    h('div.table-scroll', h('table.table.compact',
      h('thead', h('tr', h('th', 'Jalon'), h('th', 'Date'), h('th', 'Tendance visée'), h('th', 'Tendance réelle'), h('th', 'Statut'))),
      h('tbody', ms.list.map((m) => h('tr', h('td', m.label), h('td', fmtDate.short(m.date)), h('td', `${m.body === 'prise' ? '≥' : m.body === 'maintien' ? '≈' : '≤'} ${fmtNum(m.target, 1)} kg`), h('td', m.actual !== null ? `${fmtNum(m.actual, 1)} kg` : '–'),
        h('td', !m.done ? h('span.small.muted', 'À venir') : m.actual === null ? h('span.small.muted', 'Pas de pesée') : h('span.pill.' + (m.reached ? 'st-reussie' : 'st-partielle'), m.reached ? 'Atteint' : 'Pas encore')))))))));

  // ---- photos
  root.appendChild(photosSection(ctx));

  // ---- historique
  root.appendChild(h('div.section-title', h('h2', 'Historique des mesures')));
  root.appendChild(h('section.card', entries.length ? h('div.table-scroll', h('table.table.compact',
    h('thead', h('tr', h('th', 'Date'), h('th', 'Poids'), h('th', 'MG %'), MEASURES.map((m) => h('th', m.label.replace('Tour de ', ''))), h('th', 'Note'), h('th', ''))),
    h('tbody', entries.map((e) => h('tr', h('td', fmtDate.shortW(e.date)), h('td', e.weight ? fmtNum(e.weight, 1) : '–'), h('td', e.bf ? fmtNum(e.bf, 1) : '–'), MEASURES.map((m) => h('td', e[m.k] ? fmtNum(e[m.k], 1) : '–')), h('td.small.muted', e.note || ''),
      h('td', h('div.row', h('button.icon-btn', { type: 'button', 'aria-label': 'Modifier', onclick: () => { entryDate = e.date; requestRender(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, icon('edit', 16)),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Supprimer', onclick: async () => { if (await confirmDialog({ title: 'Supprimer la mesure', text: `Supprimer les mesures du ${fmtDate.medium(e.date)} ?`, danger: true, confirmLabel: 'Supprimer' })) { remove('body', e.date); requestRender(); } } }, icon('trash', 16))))))))) : h('p.muted', 'Aucune mesure enregistrée.')));
}

function kpi(label, value, unit, sub, delta) {
  return h('div.kpi', h('div.stat-label', label), h('div.stat-value', value !== null && value !== undefined ? fmtNum(value, 1) : '–', h('span.u', unit)), h('div.stat-delta' + (label.startsWith('Poids') ? (weightDeltaGood(delta) === true ? '.delta-good' : weightDeltaGood(delta) === false ? '.delta-bad' : '') : label.startsWith('Masse maigre') ? (delta > 0 ? '.delta-good' : '') : delta < 0 ? '.delta-good' : ''), sub));
}

function entryCard(ctx) {
  const date = entryDate;
  const e = state.body.get(date) || { date };
  const v = { ...e };
  const dateInp = h('input', { type: 'date', value: date, min: '2026-11-01', max: '2027-12-31' });
  dateInp.addEventListener('change', () => { if (isISODate(dateInp.value)) { entryDate = dateInp.value; requestRender(); } });
  const note = h('input', { type: 'text', placeholder: 'ex. après une soirée salée', value: e.note || '' });
  return h('section.card',
    h('div.card-head', h('h3', icon('plus', 18), state.body.has(date) ? 'Modifier la mesure' : 'Nouvelle mesure')),
    field('Date', dateInp),
    h('div.fields.mt-12',
      field('Poids', numberInput({ value: e.weight, unit: 'kg', onChange: (x) => { v.weight = x; } })),
      field('Masse grasse', numberInput({ value: e.bf, unit: '%', onChange: (x) => { v.bf = x; } })),
      MEASURES.map((m) => field(m.label, numberInput({ value: e[m.k], unit: 'cm', onChange: (x) => { v[m.k] = x; } }), m.hint))),
    h('div.mt-12', field('Note', note)),
    h('button.btn.primary.block.mt-16', { type: 'button', onclick: () => {
      document.activeElement?.blur?.();
      const doc = { date };
      for (const k of ['weight', 'bf', ...MEASURES.map((m) => m.k)]) if (v[k] > 0) doc[k] = v[k];
      if (note.value.trim()) doc.note = note.value.trim();
      if (Object.keys(doc).length === 1) { toast('Saisis au moins une valeur', 'err'); return; }
      put('body', date, doc);
      toast('Mesures enregistrées');
      entryDate = todayISO();
      requestRender();
    } }, icon('check', 18), 'Enregistrer'),
    h('p.small.muted.mt-12', 'Protocole : pesée chaque matin (ou au moins 4 fois par semaine) au réveil, après les toilettes. Mensurations le dimanche matin, ruban à plat, sans serrer.'));
}

// ------------------------------------------------------------------ photos
function photosSection(ctx) {
  const photos = [...state.photos.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
  const dates = [...new Set(photos.map((p) => p.date))].sort();
  photoDate = photoDate && isISODate(photoDate) ? photoDate : ctx.today;
  const views = [{ k: 'face', label: 'Face' }, { k: 'profil', label: 'Profil' }, { k: 'dos', label: 'Dos' }];
  const dateInp = h('input', { type: 'date', value: photoDate });
  dateInp.addEventListener('change', () => { if (isISODate(dateInp.value)) { photoDate = dateInp.value; requestRender(); } });
  const slots = h('div.photo-grid', views.map((vw) => {
    const existing = photos.filter((p) => p.date === photoDate && p.view === vw.k);
    const input = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        toast('Envoi de la photo…');
        const img = await resizeImage(file);
        await uploadPhoto({ date: photoDate, view: vw.k, dataUrl: img.dataUrl, w: img.w, h: img.h });
        toast('Photo enregistrée');
        requestRender();
      } catch (e) { toast('Échec de l’envoi : ' + e.message, 'err', 4000); }
    });
    const p = existing[existing.length - 1];
    return h('label.photo-slot', input,
      p ? h('img', { src: photoSrc(p), alt: `${vw.label} du ${fmtDate.medium(p.date)}`, loading: 'lazy' }) : h('div', icon('camera', 26), h('div', `Ajouter · ${vw.label}`)),
      p ? h('div.photo-cap', vw.label) : null,
      p ? h('button.icon-btn.photo-del', { type: 'button', 'aria-label': 'Supprimer la photo', onclick: async (ev) => { ev.preventDefault(); ev.stopPropagation(); if (await confirmDialog({ title: 'Supprimer la photo', text: 'Cette photo sera définitivement supprimée.', danger: true, confirmLabel: 'Supprimer' })) { await deletePhoto(p.id); toast('Photo supprimée'); requestRender(); } } }, icon('trash', 16)) : null);
  }));

  // comparaison
  if (!cmp.a || !dates.includes(cmp.a)) cmp.a = dates[0] || null;
  if (!cmp.b || !dates.includes(cmp.b)) cmp.b = dates[dates.length - 1] || null;
  if (cmp.a === cmp.b && dates.length > 1) { cmp.a = dates[0]; cmp.b = dates[dates.length - 1]; }
  const selA = h('select', dates.map((d) => h('option', { value: d, selected: d === cmp.a }, fmtDate.numeric(d))));
  const selB = h('select', dates.map((d) => h('option', { value: d, selected: d === cmp.b }, fmtDate.numeric(d))));
  const cmpBox = h('div');
  const drawCmp = () => {
    cmpBox.innerHTML = '';
    const pick = (d) => photos.filter((p) => p.date === d && p.view === cmp.view)[0];
    const pa = pick(cmp.a), pb = pick(cmp.b);
    const wa = state.body.get(cmp.a)?.weight, wb = state.body.get(cmp.b)?.weight;
    cmpBox.appendChild(h('div.compare',
      h('figure', pa ? h('img', { src: photoSrc(pa), alt: 'Photo A' }) : h('div.photo-slot', 'Pas de photo'), h('figcaption', `${cmp.a ? fmtDate.medium(cmp.a) : '–'}${wa ? ` · ${fmtNum(wa, 1)} kg` : ''}`)),
      h('figure', pb ? h('img', { src: photoSrc(pb), alt: 'Photo B' }) : h('div.photo-slot', 'Pas de photo'), h('figcaption', `${cmp.b ? fmtDate.medium(cmp.b) : '–'}${wb ? ` · ${fmtNum(wb, 1)} kg` : ''}`))));
  };
  selA.addEventListener('change', () => { cmp.a = selA.value; drawCmp(); });
  selB.addEventListener('change', () => { cmp.b = selB.value; drawCmp(); });
  drawCmp();

  return h('div',
    h('div.section-title', h('h2', 'Photos de progression'), h('span.small.muted', `Prévues : ${photoDays().map((d) => fmtDate.short(d)).join(', ')}`)),
    h('div.grid.cols-2',
      h('section.card', h('div.card-head', h('h3', icon('camera', 18), 'Ajouter des photos'), h('div', { style: { maxWidth: '170px' } }, dateInp)), slots,
        h('p.small.muted.mt-12', `Même endroit, même lumière, même tenue, même heure (le matin). ${state.mode === 'local' ? 'Les photos restent sur cet appareil (incluses dans la sauvegarde JSON).' : 'Les photos restent sur ton PC, dans le dossier data/photos.'}`)),
      h('section.card', h('div.card-head', h('h3', 'Comparer deux dates'), segmented([{ label: 'Face', value: 'face' }, { label: 'Profil', value: 'profil' }, { label: 'Dos', value: 'dos' }], cmp.view, (v) => { cmp.view = v; drawCmp(); })),
        dates.length >= 1 ? h('div.fields', field('Date A', selA), field('Date B', selB)) : null,
        dates.length ? h('div.mt-12', cmpBox) : h('p.muted', 'Ajoute des photos pour pouvoir les comparer.'))));
}

export { weekOf, weekEnd, trend, modal };
