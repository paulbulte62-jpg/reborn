// Moteur de calcul : statut des journées, régularité, séries, résumés
// hebdomadaires, records, progression, badges, bilans et alertes.
// Tout est recalculé à partir des données brutes : modifier une journée
// passée met automatiquement toutes les statistiques à jour.

import { state, foodByDate, runsByDate, workoutsByDate } from './store.js';
import { START, END, TOTAL_DAYS, WEEKS, WEEKS_COUNT, BLOCS, dayPlan, weekDates, weekOf, weekEnd, prescription, inProgram, RUNS, configureProgram, PROGRAM, LEVEL_VDOT, GOALS, TEMPLATE, isTracked, habitsOn } from './program.js';
import { computeTargets, dayNutrition, nutritionRespected, trend, trendAt } from './nutrition.js';
import { EXERCISES, SESSIONS } from './exercises.js';
import { runningReference, SWIM_LEVEL_CSS } from './running.js';
import { addDays, todayISO, diffDays, mean, round, sum, fmtNum, clamp, fmtDate, fmtSigned } from './util.js';

export const TASK_LABELS = {
  lift: 'Musculation terminée',
  run: 'Course terminée',
  bike: 'Vélo terminé',
  swim: 'Natation terminée',
  steps: 'Objectif de pas atteint',
  kcal: 'Calories renseignées',
  nutrition: 'Objectifs nutritionnels respectés',
  water: 'Hydratation suffisante',
  mobility: 'Mobilité / récupération faite',
  measure: 'Pesée + mensurations',
  photos: 'Photos de progression',
};

export const STATUS_LABEL = {
  reussie: 'Réussie', partielle: 'Partielle', non_realisee: 'Non réalisée', en_cours: 'En cours', future: 'À venir', hors: 'Hors programme', off: 'Journée off',
};
// Motifs d'une journée « off » (elle ne compte pas dans les statistiques)
export const OFF_REASONS = { maladie: 'Maladie', blessure: 'Blessure', voyage: 'Voyage / vacances', imprevu: 'Imprévu' };

export function buildCtx(today = todayISO()) {
  const settings = state.settings;
  configureProgram(settings);
  const targets = computeTargets(settings);
  const ctx = {
    today, settings, targets,
    food: foodByDate(), runs: runsByDate(), workouts: workoutsByDate(),
    days: state.days, body: state.body, photos: state.photos,
    cache: new Map(),
  };
  const weights = [...state.body.values()].filter((b) => b.weight > 0).map((b) => ({ x: b.date, y: b.weight }));
  ctx.weightTrend = trend(weights, 7);
  const bfs = [...state.body.values()].filter((b) => b.bf > 0).map((b) => ({ x: b.date, y: b.bf }));
  ctx.bfTrend = trend(bfs, 10);
  ctx.photoDates = new Set([...state.photos.values()].map((p) => p.date));
  ctx.runRef = runningReference(settings, [...state.runs.values()]);
  // VDOT servant seulement à estimer durées et distances des séances (pas à afficher des allures)
  ctx.planVdot = ctx.runRef?.vdot || LEVEL_VDOT[PROGRAM?.runLevel || 'intermediaire'];
  ctx.swimCss = settings.swim?.css > 40 ? settings.swim.css : SWIM_LEVEL_CSS[PROGRAM?.swimLevel || 'intermediaire'];
  ctx.totalsOpts = { vdot: ctx.planVdot, css: ctx.swimCss };
  return ctx;
}

// Sport d'une activité enregistrée (les anciennes courses n'ont pas de champ sport).
export function activitySport(a) {
  return a.sport === 'bike' || a.sport === 'swim' ? a.sport : 'run';
}

// ------------------------------------------------------------------ journée
function autoTask(key, iso, plan, ctx, day, nut) {
  const s = ctx.settings;
  switch (key) {
    case 'lift': return (ctx.workouts.get(iso) || []).some((w) => w.status === 'done');
    case 'run': {
      const acts = ctx.runs.get(iso) || [];
      if (plan.runSpec?.sport === 'tri') return acts.length > 0;
      return acts.some((a) => activitySport(a) === 'run');
    }
    case 'bike': return (ctx.runs.get(iso) || []).some((a) => activitySport(a) === 'bike');
    case 'swim': return (ctx.runs.get(iso) || []).some((a) => activitySport(a) === 'swim');
    case 'steps': return (day?.steps || 0) >= s.steps.goal;
    case 'kcal': return nut.kcal > 0;
    case 'nutrition': return nutritionRespected(nut, ctx.targets, s.nutrition.kcalTolerance);
    case 'water': return (day?.waterMl || 0) >= ctx.targets.waterMl;
    case 'mobility': return false;
    case 'measure': return (ctx.body.get(iso)?.weight || 0) > 0;
    case 'photos': return ctx.photoDates.has(iso);
    default: return false;
  }
}

export function dayStatus(iso, ctx) {
  if (ctx.cache.has(iso)) return ctx.cache.get(iso);
  const plan = dayPlan(iso, ctx.settings);
  if (!plan) return { plan: null, status: 'hors', items: [], rate: null };
  const day = ctx.days.get(iso);
  const nut = dayNutrition(day, ctx.food.get(iso));
  const items = plan.tasks.map((key) => {
    const auto = autoTask(key, iso, plan, ctx, day, nut);
    const ov = day?.checks?.[key];
    const done = typeof ov === 'boolean' ? ov : auto;
    return { key, label: TASK_LABELS[key] || plan.habitLabels?.[key] || key, done, auto, habit: key.startsWith('h:'), overridden: typeof ov === 'boolean' && ov !== auto };
  });
  const done = items.filter((i) => i.done).length;
  const total = items.length;
  const rate = total ? Math.round((done / total) * 100) : 0;
  const validated = !!day?.validatedAt;
  const th = ctx.settings.status;
  const off = day?.off || null;
  let status;
  if (off) status = 'off';
  else if (iso > ctx.today) status = 'future';
  else if (iso === ctx.today && !validated) status = 'en_cours';
  else status = rate >= th.success ? 'reussie' : rate >= th.partial ? 'partielle' : 'non_realisee';
  const counted = !off && (iso < ctx.today || (iso === ctx.today && validated));
  const res = { iso, plan, day, nut, items, done, total, rate, status, validated, counted, off };
  ctx.cache.set(iso, res);
  return res;
}

export function programDates() {
  const out = [];
  for (let i = 0; i < TOTAL_DAYS; i++) out.push(addDays(START, i));
  return out;
}

// ------------------------------------------------------------------ séances
export function workoutVolume(w) {
  let vol = 0, sets = 0;
  for (const ex of w.exercises || []) {
    const def = EXERCISES[ex.exId];
    for (const s of ex.sets || []) {
      if (!s.done) continue;
      sets++;
      if (def?.unit === 'kg' && s.w > 0 && s.r > 0) vol += s.w * s.r * (def.perHand ? 2 : 1);
    }
  }
  return { vol, sets };
}

export function runPace(r) {
  return r.distanceKm > 0 && r.durationS > 0 ? r.durationS / r.distanceKm : null;
}

// ------------------------------------------------------------------ semaine
export function weekSummary(n, ctx) {
  const dates = weekDates(n);
  const statuses = dates.map((d) => dayStatus(d, ctx));
  const counted = statuses.filter((s) => s.counted);
  const act = statuses.filter((s) => !s.off);
  const liftsPlanned = act.filter((s) => s.plan.lift).length;
  const runsPlanned = act.filter((s) => s.plan.run).length;
  const liftsDone = statuses.filter((s) => s.items.find((i) => i.key === 'lift')?.done).length;
  const runsDone = statuses.filter((s) => s.items.find((i) => i.key === 'run')?.done).length;
  const bikesPlanned = act.filter((s) => s.plan.bike).length;
  const bikesDone = statuses.filter((s) => s.items.find((i) => i.key === 'bike')?.done).length;
  const swimsPlanned = act.filter((s) => s.plan.swim).length;
  const swimsDone = statuses.filter((s) => s.items.find((i) => i.key === 'swim')?.done).length;
  let bikeKm = 0, swimM = 0, cardioSec = 0;
  let volume = 0, hardSets = 0, km = 0, runSec = 0;
  for (const d of dates) {
    for (const w of ctx.workouts.get(d) || []) { const v = workoutVolume(w); volume += v.vol; hardSets += v.sets; }
    for (const r of ctx.runs.get(d) || []) {
      const sp = activitySport(r);
      cardioSec += r.durationS || 0;
      if (sp === 'run') { km += r.distanceKm || 0; runSec += r.durationS || 0; }
      else if (sp === 'bike') bikeKm += r.distanceKm || 0;
      else swimM += (r.distanceKm || 0) * 1000;
    }
  }
  const stepsVals = dates.map((d) => ctx.days.get(d)?.steps).filter((v) => v > 0);
  const kcalVals = statuses.map((s) => s.nut.kcal).filter((v) => v > 0);
  const protVals = statuses.filter((s) => s.nut.kcal > 0).map((s) => s.nut.protein || 0);
  const waterVals = dates.map((d) => ctx.days.get(d)?.waterMl).filter((v) => v > 0);
  const sleepVals = dates.map((d) => ctx.days.get(d)?.sleepH).filter((v) => v > 0);
  const fatigueVals = dates.map((d) => ctx.days.get(d)?.fatigue).filter((v) => v > 0);
  const weighIns = dates.map((d) => ctx.body.get(d)?.weight).filter((v) => v > 0);
  const end = dates[dates.length - 1];
  const prevEnd = addDays(dates[0], -1);
  const tEnd = end <= ctx.today ? trendAt(ctx.weightTrend, end) : trendAt(ctx.weightTrend, ctx.today);
  const tPrev = trendAt(ctx.weightTrend, prevEnd);
  const weightDelta = tEnd && tPrev && tEnd.x > prevEnd ? tEnd.y - tPrev.y : null;
  return {
    n, dates, statuses, info: WEEKS[n], offDays: statuses.filter((s) => s.off).length,
    regularity: counted.length ? Math.round(mean(counted.map((s) => s.rate))) : null,
    countedDays: counted.length,
    reussies: counted.filter((s) => s.status === 'reussie').length,
    partielles: counted.filter((s) => s.status === 'partielle').length,
    nonRealisees: counted.filter((s) => s.status === 'non_realisee').length,
    liftsPlanned, liftsDone, runsPlanned, runsDone, bikesPlanned, bikesDone, swimsPlanned, swimsDone,
    cardioPlanned: runsPlanned + bikesPlanned + swimsPlanned, cardioDone: runsDone + bikesDone + swimsDone,
    bikeKm: round(bikeKm, 1), swimM: Math.round(swimM), cardioSec,
    volume: Math.round(volume), hardSets, km: round(km, 1), runSec,
    avgSteps: stepsVals.length ? Math.round(mean(stepsVals)) : null, stepsDays: stepsVals.length,
    stepsGoalDays: stepsVals.filter((v) => v >= ctx.settings.steps.goal).length,
    avgKcal: kcalVals.length ? Math.round(mean(kcalVals)) : null, kcalDays: kcalVals.length,
    avgProtein: protVals.length ? Math.round(mean(protVals)) : null,
    avgWater: waterVals.length ? Math.round(mean(waterVals)) : null,
    avgSleep: sleepVals.length ? round(mean(sleepVals), 1) : null,
    avgFatigue: fatigueVals.length ? round(mean(fatigueVals), 1) : null,
    weighIns: weighIns.length, avgWeight: weighIns.length ? round(mean(weighIns), 1) : null,
    trendEnd: tEnd ? round(tEnd.y, 1) : null, weightDelta: weightDelta !== null ? round(weightDelta, 2) : null,
    started: dates[0] <= ctx.today, finished: end < ctx.today,
  };
}

// ------------------------------------------------------------------ global
export function globalStats(ctx) {
  const all = programDates().map((d) => dayStatus(d, ctx));
  const counted = all.filter((s) => s.counted);
  const upToToday = all.filter((s) => s.iso <= ctx.today && !s.off);
  const liftsPlanned = upToToday.filter((s) => s.plan.lift).length;
  const runsPlanned = upToToday.filter((s) => s.plan.run).length;
  let liftsDone = 0, runsDone = 0, bikesDone = 0, swimsDone = 0;
  const bikesPlanned = upToToday.filter((s) => s.plan.bike).length;
  const swimsPlanned = upToToday.filter((s) => s.plan.swim).length;
  for (const s of upToToday) {
    if (s.items.find((i) => i.key === 'lift')?.done) liftsDone++;
    if (s.items.find((i) => i.key === 'run')?.done) runsDone++;
    if (s.items.find((i) => i.key === 'bike')?.done) bikesDone++;
    if (s.items.find((i) => i.key === 'swim')?.done) swimsDone++;
  }
  // séries : journées réussies consécutives
  let best = 0, cur = 0;
  for (const s of all) {
    if (!s.counted) continue; // les journées off ne comptent pas et ne cassent pas la série
    if (s.status === 'reussie') { cur++; best = Math.max(best, cur); } else cur = 0;
  }
  let current = 0;
  for (let i = all.length - 1; i >= 0; i--) {
    const s = all[i];
    if (s.iso > ctx.today) continue;
    if (s.off) continue;
    if (s.iso === ctx.today && !s.validated) continue; // aujourd'hui ne casse pas la série tant qu'elle n'est pas finie
    if (s.status === 'reussie') current++; else break;
  }
  return {
    all, counted,
    regularity: counted.length ? Math.round(mean(counted.map((s) => s.rate))) : null,
    reussies: counted.filter((s) => s.status === 'reussie').length,
    partielles: counted.filter((s) => s.status === 'partielle').length,
    nonRealisees: counted.filter((s) => s.status === 'non_realisee').length,
    liftsPlanned, liftsDone, runsPlanned, runsDone, bikesPlanned, bikesDone, swimsPlanned, swimsDone,
    cardioPlanned: runsPlanned + bikesPlanned + swimsPlanned, cardioDone: runsDone + bikesDone + swimsDone,
    offDays: all.filter((s) => s.off && s.iso <= ctx.today).length,
    totalCardioPlanned: all.filter((s) => s.plan.run).length + all.filter((s) => s.plan.bike).length + all.filter((s) => s.plan.swim).length,
    totalLiftsPlanned: all.filter((s) => s.plan.lift).length,
    totalRunsPlanned: all.filter((s) => s.plan.run).length,
    streak: current, bestStreak: best,
    km: round(sum([...state.runs.values()].filter((r) => activitySport(r) === 'run').map((r) => r.distanceKm || 0)), 1),
    bikeKm: round(sum([...state.runs.values()].filter((r) => activitySport(r) === 'bike').map((r) => r.distanceKm || 0)), 1),
    swimKm: round(sum([...state.runs.values()].filter((r) => activitySport(r) === 'swim').map((r) => r.distanceKm || 0)), 1),
    totalSteps: sum([...state.days.values()].filter((d) => inProgram(d.date)).map((d) => d.steps || 0)),
  };
}

// ------------------------------------------------------------------ poids & corps
export function bodySnapshot(ctx) {
  const p = ctx.settings.profile;
  const lastW = ctx.weightTrend[ctx.weightTrend.length - 1] || null;
  const lastBf = ctx.bfTrend[ctx.bfTrend.length - 1] || null;
  const firstW = ctx.weightTrend[0] || null;
  const curWeight = lastW ? lastW.y : null;
  const curBf = lastBf ? lastBf.y : null;
  return {
    startWeight: p.startWeight, startBf: p.startBf,
    weight: curWeight !== null ? round(curWeight, 1) : null, weightDate: lastW?.x || null, lastRaw: lastW?.raw ?? null,
    bf: curBf !== null ? round(curBf, 1) : null,
    deltaWeight: curWeight !== null ? round(curWeight - p.startWeight, 1) : null,
    deltaBf: curBf !== null && p.startBf ? round(curBf - p.startBf, 1) : null,
    leanStart: p.startBf ? round(p.startWeight * (1 - p.startBf / 100), 1) : null,
    lean: curWeight !== null && curBf !== null ? round(curWeight * (1 - curBf / 100), 1) : null,
    firstDate: firstW?.x || null,
  };
}

// Objectif physique courant : perte, maintien ou prise
export function bodyGoal() {
  return PROGRAM?.body || 'perte';
}

// Variation de poids visée par semaine (positive = perte, négative = prise, 0 = maintien)
export function weeklyLossTarget(ctx) {
  const b = bodyGoal();
  if (b === 'maintien') return 0;
  const v = ctx.settings.goals.weeklyLossKg ? Math.abs(ctx.settings.goals.weeklyLossKg) : Math.abs(ctx.targets.weeklyLoss);
  return b === 'prise' ? -v : v;
}

export function plannedWeightAt(iso, ctx) {
  const days = clamp(diffDays(START, iso), 0, TOTAL_DAYS);
  const start = ctx.settings.profile.startWeight;
  let w = start - (weeklyLossTarget(ctx) * days) / 7;
  const tw = ctx.settings.goals.targetWeight;
  if (tw > 0 && bodyGoal() === 'perte' && tw < start) w = Math.max(w, tw);
  if (tw > 0 && bodyGoal() === 'prise' && tw > start) w = Math.min(w, tw);
  return w;
}

// Un écart de poids est-il dans le bon sens pour l'objectif ? (true / false / null si neutre)
export function weightDeltaGood(delta) {
  if (delta === null || delta === undefined || delta === 0) return null;
  const b = bodyGoal();
  if (b === 'maintien') return Math.abs(delta) <= 1.5;
  return b === 'prise' ? delta > 0 : delta < 0;
}

// ------------------------------------------------------------------ musculation
export function e1rm(w, r) {
  if (!(w > 0) || !(r > 0)) return null;
  return r === 1 ? w : w * (1 + r / 30);
}

function bodyweightAt(iso, ctx) {
  const t = trendAt(ctx.weightTrend, iso);
  return t ? t.y : ctx.settings.profile.refWeight || ctx.settings.profile.startWeight;
}

// Historique d'un exercice : une entrée par séance contenant des séries validées.
export function exerciseHistory(exId, ctx) {
  const def = EXERCISES[exId];
  const out = [];
  for (const w of state.workouts.values()) {
    for (const ex of w.exercises || []) {
      if (ex.exId !== exId) continue;
      const sets = (ex.sets || []).filter((s) => s.done && (s.r > 0));
      if (!sets.length) continue;
      let best = null, topW = 0, vol = 0, bestReps = 0;
      for (const s of sets) {
        let metric;
        if (def?.unit === 's') metric = s.r;
        else if (def?.unit === 'bw') metric = e1rm(bodyweightAt(w.date, ctx) + (s.w || 0), s.r);
        else metric = e1rm(s.w || 0, s.r);
        if (metric && (!best || metric > best.metric)) best = { metric, w: s.w || 0, r: s.r, rpe: s.rpe };
        topW = Math.max(topW, s.w || 0);
        bestReps = Math.max(bestReps, s.r);
        if (def?.unit === 'kg') vol += (s.w || 0) * s.r * (def.perHand ? 2 : 1);
      }
      out.push({ date: w.date, week: w.week ?? weekOf(w.date), workoutId: w.id, sets, best, topW, vol, bestReps, deload: ['deload'].includes(WEEKS[w.week ?? weekOf(w.date)]?.type), role: ex.role });
    }
  }
  out.sort((a, b) => (a.date < b.date ? -1 : 1));
  // records
  let max = 0;
  for (const h of out) {
    h.pr = !!(h.best && h.best.metric > max + 1e-9 && max > 0);
    if (h.best) max = Math.max(max, h.best.metric);
  }
  return out;
}

export function progressStatus(hist) {
  const h = hist.filter((x) => !x.deload && x.best);
  if (h.length < 3) return { key: 'na', label: 'Pas assez de données', pct: null };
  const recent = Math.max(...h.slice(-2).map((x) => x.best.metric));
  const prev = Math.max(...h.slice(-4, -2).map((x) => x.best.metric));
  const pct = ((recent - prev) / prev) * 100;
  if (pct > 2) return { key: 'up', label: 'Progresse', pct };
  if (pct < -2) return { key: 'down', label: 'Régresse', pct };
  return { key: 'flat', label: 'Stagne', pct };
}

function midOf(range) {
  const m = String(range).match(/(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?/);
  if (!m) return null;
  const a = parseFloat(m[1].replace(',', '.'));
  const b = m[2] ? parseFloat(m[2].replace(',', '.')) : a;
  return (a + b) / 2;
}
function roundTo(v, inc) {
  if (!inc) return Math.round(v);
  return Math.floor(v / inc + 1e-9) * inc;
}

// Charge suggérée pour la prochaine séance (formule d'Epley ajustée au RPE).
export function suggestLoad(exId, week, role, date, ctx) {
  const def = EXERCISES[exId];
  const groups = prescription(week, role);
  const g0 = groups[0];
  if (!def || !g0) return null;
  const hist = exerciseHistory(exId, ctx).filter((h) => h.date < date);
  const rpeT = midOf(g0.rpe) || 7;
  if (role === 'plyo') return { text: 'Pliométrie : qualité et réactivité avant tout, arrête la série dès que les contacts au sol ralentissent.' };
  if (!hist.length) {
    if (def.unit === 's') return { text: `Tiens ${g0.reps} en gardant une position parfaite.` };
    return { text: `Première fois : choisis une charge qui te laisse environ ${Math.round(10 - rpeT)} répétitions en réserve (RPE ${g0.rpe}).`, first: true };
  }
  const last = hist[hist.length - 1];
  const b = last.best;
  const lastTxt = def.unit === 's' ? `${b.r} s` : def.unit === 'bw' ? `${b.r} reps${b.w ? ` (+${fmtNum(b.w, 1)} kg)` : ''}` : `${fmtNum(b.w, 1)} kg × ${b.r}`;
  const base = { last, lastTxt };
  if (def.unit !== 'kg') return { ...base, text: `Dernière fois : ${lastTxt}. Vise au moins autant, avec une technique propre.` };
  const isDeload = WEEKS[week]?.type === 'deload';
  if (isDeload) {
    const w = Math.round((last.topW * 0.9) / def.inc) * def.inc;
    return { ...base, weight: w, text: `Semaine allégée : environ ${fmtNum(w, 1)} kg (−10 % de ta dernière charge, ${fmtNum(last.topW, 1)} kg).` };
  }
  const lastWeek = last.week;
  const lastG = prescription(lastWeek, role)[0];
  const rirLast = 10 - (b.rpe || midOf(lastG?.rpe) || 8);
  const e1Adj = b.w * (1 + (b.r + Math.max(0, rirLast)) / 30);
  const repsT = midOf(g0.reps) || 8;
  const rirT = 10 - rpeT;
  let w = e1Adj / (1 + (repsT + rirT) / 30);
  w = Math.min(w, last.topW * 1.075);
  w = roundTo(w, def.inc);
  if (w <= 0) return { ...base, text: `Dernière fois : ${lastTxt}.` };
  return { ...base, weight: w, text: `Suggestion : ${fmtNum(w, 1)} kg${def.perHand ? ' par haltère' : ''} pour ${g0.reps} reps à RPE ${g0.rpe} (dernière fois ${lastTxt}${b.rpe ? ` à RPE ${b.rpe}` : ''}).` };
}

// Exercices du programme en cours, plus ceux déjà réalisés
export function allExerciseIds() {
  const ids = [];
  const keys = [...new Set(Object.values(TEMPLATE || {}).map((t) => t?.lift).filter(Boolean))];
  for (const k of keys) for (const e of SESSIONS[k]?.exercises || []) if (!ids.includes(e.ex)) ids.push(e.ex);
  for (const w of state.workouts.values()) for (const ex of w.exercises || []) if (EXERCISES[ex.exId] && !ids.includes(ex.exId)) ids.push(ex.exId);
  return ids;
}

export function prCount(ctx) {
  let n = 0;
  for (const id of allExerciseIds()) n += exerciseHistory(id, ctx).filter((h) => h.pr).length;
  return n;
}

// ------------------------------------------------------------------ récupération
export function recoveryScore(iso, ctx) {
  const d = ctx.days.get(iso);
  if (!d) return null;
  const comps = [];
  if (d.sleepH > 0) comps.push({ w: 30, v: clamp((d.sleepH - 5) / 3, 0, 1), label: 'Sommeil' });
  if (d.sleepQuality > 0) comps.push({ w: 15, v: (d.sleepQuality - 1) / 4, label: 'Qualité du sommeil' });
  if (d.fatigue > 0) comps.push({ w: 20, v: (5 - d.fatigue) / 4, label: 'Fatigue' });
  if (d.soreness > 0) comps.push({ w: 15, v: (5 - d.soreness) / 4, label: 'Courbatures' });
  if (d.motivation > 0) comps.push({ w: 10, v: (d.motivation - 1) / 4, label: 'Motivation' });
  if (d.restingHr > 0) {
    const prev = [];
    for (let i = 1; i <= 14 && prev.length < 7; i++) {
      const p = ctx.days.get(addDays(iso, -i));
      if (p?.restingHr > 0) prev.push(p.restingHr);
    }
    if (prev.length >= 3) {
      const base = mean(prev);
      comps.push({ w: 10, v: clamp(1 - (d.restingHr - base) / 8, 0, 1), label: `FC repos (${d.restingHr} vs ${Math.round(base)} habituel)` });
    }
  }
  if (comps.length < 2 || !comps.some((c) => c.label === 'Sommeil' || c.label === 'Fatigue')) return null;
  const score = Math.round((sum(comps.map((c) => c.w * c.v)) / sum(comps.map((c) => c.w))) * 100);
  let level, advice;
  if (score >= 70) { level = 'good'; advice = 'Feu vert : fais la séance comme prévu.'; }
  else if (score >= 50) { level = 'warn'; advice = 'Prudence : garde tes charges mais vise un RPE plus bas d’un point, et retire une série sur les accessoires si besoin.'; }
  else { level = 'low'; advice = 'Récupération prioritaire : remplace la séance de qualité par un footing facile ou décale-la, et allège la musculation (−30 % de séries). Dors tôt.'; }
  return { score, level, advice, comps };
}

// ------------------------------------------------------------------ objectifs hebdo
export function weekGoals(sum_, ctx) {
  const g = [];
  if (sum_.liftsPlanned) g.push({ label: 'Séances de musculation', value: sum_.liftsDone, target: sum_.liftsPlanned, ok: sum_.liftsDone >= sum_.liftsPlanned });
  if (sum_.runsPlanned) g.push({ label: 'Séances de course', value: sum_.runsDone, target: sum_.runsPlanned, ok: sum_.runsDone >= sum_.runsPlanned });
  if (sum_.bikesPlanned) g.push({ label: 'Séances de vélo', value: sum_.bikesDone, target: sum_.bikesPlanned, ok: sum_.bikesDone >= sum_.bikesPlanned });
  if (sum_.swimsPlanned) g.push({ label: 'Séances de natation', value: sum_.swimsDone, target: sum_.swimsPlanned, ok: sum_.swimsDone >= sum_.swimsPlanned });
  const last = sum_.dates[sum_.dates.length - 1];
  const days = sum_.dates.length - (sum_.offDays || 0);
  const tr = (k) => isTracked(ctx.settings, k, last);
  if (tr('steps') && days > 0) g.push({ label: `Jours à ${fmtNum(ctx.settings.steps.goal)} pas`, value: sum_.stepsGoalDays, target: days, ok: sum_.stepsGoalDays >= days });
  if (tr('nutrition') && days > 0) g.push({ label: 'Jours avec calories renseignées', value: sum_.kcalDays, target: days, ok: sum_.kcalDays >= days });
  if (tr('measure')) g.push({ label: 'Pesées dans la semaine', value: sum_.weighIns, target: Math.min(4, sum_.dates.length), ok: sum_.weighIns >= Math.min(4, sum_.dates.length) });
  // habitudes personnelles : jours cochés dans la semaine
  for (const hb of habitsOn(ctx.settings, last)) {
    const key = 'h:' + hb.id;
    const st = sum_.statuses.filter((x) => !x.off && x.items.some((i) => i.key === key));
    if (st.length) g.push({ label: hb.label, value: st.filter((x) => x.items.find((i) => i.key === key).done).length, target: st.length, ok: st.every((x) => x.items.find((i) => i.key === key).done) });
  }
  return g;
}

// ------------------------------------------------------------------ bilan hebdo
export function weeklyReview(n, ctx) {
  const s = weekSummary(n, ctx);
  const prev = n > 1 ? weekSummary(n - 1, ctx) : null;
  const msgs = [];
  const w = ctx.settings.profile.refWeight || ctx.settings.profile.startWeight;
  if (s.countedDays === 0) return { s, msgs: [{ tone: 'info', text: 'Pas encore de journée comptabilisée cette semaine.' }] };
  if (s.liftsPlanned + s.cardioPlanned > 0 && s.liftsDone === s.liftsPlanned && s.cardioDone === s.cardioPlanned) msgs.push({ tone: 'good', text: 'Toutes les séances prévues ont été réalisées. Excellent travail.' });
  else if (s.finished) msgs.push({ tone: 'info', text: `Séances réalisées : ${[s.liftsPlanned ? `${s.liftsDone}/${s.liftsPlanned} musculation` : null, s.runsPlanned ? `${s.runsDone}/${s.runsPlanned} course` : null, s.bikesPlanned ? `${s.bikesDone}/${s.bikesPlanned} vélo` : null, s.swimsPlanned ? `${s.swimsDone}/${s.swimsPlanned} natation` : null].filter(Boolean).join(', ')}.` });
  if (s.regularity !== null && s.regularity < 60) msgs.push({ tone: 'warn', text: 'Régularité inférieure à 60 % : simplifie la semaine prochaine en priorisant les séances principales, les pas et les protéines.' });
  const body = bodyGoal();
  if (s.weightDelta !== null && body === 'prise') {
    const gain = (s.weightDelta / w) * 100;
    if (gain > 0.5) msgs.push({ tone: 'warn', text: `Prise rapide (+${fmtNum(gain, 1)} % du poids en une semaine) : au-delà de 0,25 à 0,5 %, c’est surtout du gras. Retire environ 150 kcal si cela se confirme.` });
    else if (s.weightDelta <= 0 && prev?.weightDelta !== null && prev?.weightDelta <= 0 && s.kcalDays >= 5) msgs.push({ tone: 'warn', text: 'Poids stable ou en baisse depuis 2 semaines : ajoute environ 150 kcal (glucides) pour relancer la prise de masse.' });
    else if (s.weightDelta > 0) msgs.push({ tone: 'good', text: `Tendance de poids : +${fmtNum(s.weightDelta, 2)} kg sur la semaine, une prise de masse progressive.` });
  } else if (s.weightDelta !== null && body === 'maintien') {
    if (Math.abs(s.weightDelta) > 0.6 && prev?.weightDelta !== null && Math.sign(prev?.weightDelta || 0) === Math.sign(s.weightDelta) && Math.abs(prev?.weightDelta || 0) > 0.3) msgs.push({ tone: 'warn', text: `Ton poids ${s.weightDelta > 0 ? 'monte' : 'baisse'} depuis 2 semaines (${fmtSigned(s.weightDelta, 2, 'kg')} cette semaine) : ${s.weightDelta > 0 ? 'retire' : 'ajoute'} environ 150 kcal par jour pour revenir à l’équilibre.` });
    else msgs.push({ tone: 'good', text: `Poids stable (${fmtSigned(s.weightDelta, 2, 'kg')} sur la semaine) : objectif de maintien respecté.` });
  } else if (s.weightDelta !== null) {
    const pct = (-s.weightDelta / w) * 100;
    if (pct > 1) msgs.push({ tone: 'warn', text: `Perte rapide (${fmtNum(pct, 1)} % du poids en une semaine). Au-delà de 1 %/semaine, le risque de perdre du muscle augmente : ajoute environ 150 kcal (glucides) si cela se confirme la semaine suivante. Les premières semaines incluent souvent de l’eau et du glycogène.` });
    else if (s.weightDelta >= 0 && prev?.weightDelta !== null && prev?.weightDelta >= 0 && s.kcalDays >= 5) msgs.push({ tone: 'warn', text: 'Tendance de poids stable depuis 2 semaines alors que tes calories sont renseignées : vérifie la précision de la saisie (huiles, sauces, boissons), puis réduis de 100 à 150 kcal ou ajoute des pas.' });
    else if (s.weightDelta < 0) msgs.push({ tone: 'good', text: `Tendance de poids : ${fmtNum(s.weightDelta, 2)} kg sur la semaine (${fmtNum(pct, 2)} % du poids).` });
  } else if (s.weighIns < 3 && isTracked(ctx.settings, 'measure', s.dates[s.dates.length - 1])) {
    msgs.push({ tone: 'info', text: 'Pèse-toi au moins 4 matins par semaine (après les toilettes, avant de manger) pour obtenir une tendance fiable.' });
  }
  if (s.offDays) msgs.push({ tone: 'info', text: `${s.offDays} journée${s.offDays > 1 ? 's' : ''} off cette semaine : non comptée${s.offDays > 1 ? 's' : ''} dans ta régularité.` });
  if (s.avgProtein !== null && s.avgProtein < ctx.targets.protein * 0.85) msgs.push({ tone: 'warn', text: `Protéines moyennes : ${s.avgProtein} g pour un objectif de ${ctx.targets.protein} g. ${body === 'prise' ? 'Sans elles, le surplus calorique se transforme surtout en gras.' : 'C’est le levier n° 1 pour garder ton muscle' + (body === 'perte' ? ' en déficit.' : '.')}` });
  if (s.avgSleep !== null && s.avgSleep < 6.5) msgs.push({ tone: 'warn', text: `Sommeil moyen de ${fmtNum(s.avgSleep, 1)} h : vise 7 h 30 ou plus, la récupération${body === 'perte' ? ' et la perte de gras' : ' et la progression'} en dépendent.` });
  if (s.avgFatigue !== null && s.avgFatigue >= 4) msgs.push({ tone: 'warn', text: 'Fatigue élevée en moyenne : n’hésite pas à alléger une séance ou à anticiper la prochaine semaine de récupération.' });
  if (s.avgSteps !== null && s.avgSteps < ctx.settings.steps.goal * 0.8) msgs.push({ tone: 'info', text: `Moyenne de ${fmtNum(s.avgSteps)} pas : une marche de 20 min après le dîner ajoute environ 2 500 pas.` });
  const next = WEEKS[n + 1];
  if (next) {
    if (next.type === 'deload') msgs.push({ tone: 'info', text: 'Semaine prochaine : récupération. Charges et volume réduits, garde les pas et la nutrition.' });
    else if (next.type === 'test') msgs.push({ tone: 'info', text: 'Semaine prochaine : tests. Dors bien et arrive reposé.' });
    else if (WEEKS[n].bloc !== next.bloc) msgs.push({ tone: 'info', text: `Semaine prochaine : début du bloc ${BLOCS[next.bloc].name}.` });
  }
  return { s, prev, msgs };
}

// ------------------------------------------------------------------ badges
export function badges(ctx, g = globalStats(ctx)) {
  const B = [];
  const add = (id, name, desc, unlocked, progress) => B.push({ id, name, desc, unlocked: !!unlocked, progress });
  const validatedDays = [...state.days.values()].filter((d) => d.validatedAt && inProgram(d.date)).length;
  add('first_day', 'Premier pas', 'Valider ta première journée', validatedDays > 0, `${validatedDays} journée(s) validée(s)`);
  let fullWeek = false;
  for (let n = 1; n <= WEEKS_COUNT; n++) {
    const s = weekSummary(n, ctx);
    if (s.finished && s.liftsDone === s.liftsPlanned && s.cardioDone === s.cardioPlanned && s.liftsPlanned + s.cardioPlanned > 0) { fullWeek = true; break; }
  }
  add('week_full', 'Semaine parfaite', 'Réaliser toutes les séances prévues d’une semaine', fullWeek);
  for (const k of [7, 14, 30, 60]) add('streak' + k, `Série de ${k}`, `${k} journées réussies d’affilée`, g.bestStreak >= k, `Record : ${g.bestStreak}`);
  if (!PROGRAM || PROGRAM.runs > 0 || g.km > 0) for (const k of [50, 100, 200]) add('km' + k, `${k} km`, `Courir ${k} km au total`, g.km >= k, `${fmtNum(g.km, 1)} / ${k} km`);
  if (PROGRAM?.bikes > 0 || g.bikeKm > 0) for (const k of [200, 500, 1000]) add('bike' + k, `${k} km à vélo`, `Rouler ${k} km au total`, g.bikeKm >= k, `${fmtNum(g.bikeKm, 0)} / ${k} km`);
  if (PROGRAM?.swims > 0 || g.swimKm > 0) for (const k of [10, 25, 50]) add('swim' + k, `${k} km nagés`, `Nager ${k} km au total`, g.swimKm >= k, `${fmtNum(g.swimKm, 1)} / ${k} km`);
  const trk = (k) => isTracked(ctx.settings, k, ctx.today > END ? END : ctx.today < START ? START : ctx.today);
  if (trk('steps') || g.totalSteps > 0) {
    add('steps500k', '500 000 pas', 'Cumuler 500 000 pas', g.totalSteps >= 500000, `${fmtNum(g.totalSteps)} pas`);
    add('steps1m', 'Million de pas', 'Cumuler 1 000 000 de pas', g.totalSteps >= 1000000, `${fmtNum(g.totalSteps)} pas`);
  }
  const liftsTotal = [...state.workouts.values()].filter((w) => w.status === 'done').length;
  const allLifts = g.totalLiftsPlanned;
  if (allLifts > 0) {
    const steps = [...[25, 50].filter((k) => k < allLifts), allLifts];
    for (const k of steps) add('lifts' + k, `${k} séances`, k === allLifts ? 'Toutes les séances de musculation du programme' : `${k} séances de musculation terminées`, liftsTotal >= k, `${liftsTotal} / ${k}`);
  }
  if (g.totalRunsPlanned > 0) add('runs_all', 'Toutes les courses', 'Réaliser toutes les courses du programme', g.runsDone >= g.totalRunsPlanned, `${g.runsDone} / ${g.totalRunsPlanned}`);
  const prs = prCount(ctx);
  if (allLifts > 0 || prs > 0) {
    add('pr1', 'Premier record', 'Battre un record personnel', prs >= 1, `${prs} record(s)`);
    add('pr10', '10 records', 'Battre 10 records personnels', prs >= 10, `${prs} / 10`);
  }
  const runLen = (pred) => {
    let best = 0, cur = 0;
    for (const s of g.all) {
      if (s.iso > ctx.today) break;
      if (pred(s)) { cur++; best = Math.max(best, cur); } else cur = 0;
    }
    return best;
  };
  const water = runLen((s) => (s.day?.waterMl || 0) >= ctx.targets.waterMl);
  if (trk('water') || water >= 7) add('water7', 'Hydratation ×7', '7 jours d’affilée à l’objectif d’eau', water >= 7, `Record : ${water} j`);
  const prot = runLen((s) => (s.nut.protein || 0) >= ctx.targets.protein);
  if (trk('nutrition') || prot >= 7) add('protein7', 'Protéines ×7', '7 jours d’affilée à l’objectif de protéines', prot >= 7, `Record : ${prot} j`);
  // habitudes personnelles : 7, 21 puis 66 jours d'affilée (le temps moyen pour qu'une habitude devienne automatique)
  for (const hb of habitStats(ctx)) {
    for (const k of [7, 21, 66]) add(`habit_${hb.id}_${k}`, `${hb.label} ×${k}`, `${k} jours d’affilée`, hb.streak >= k, `Série en cours : ${hb.streak} j`);
  }
  const snap = bodySnapshot(ctx);
  const bg = bodyGoal();
  if (bg === 'perte') for (const k of [2, 5, 8]) add('loss' + k, `−${k} kg`, `Tendance de poids à −${k} kg du départ`, snap.deltaWeight !== null && snap.deltaWeight <= -k, snap.deltaWeight !== null ? `${fmtNum(snap.deltaWeight, 1)} kg` : 'Aucune pesée');
  else if (bg === 'prise') for (const k of [1, 2, 4]) add('gain' + k, `+${k} kg`, `Tendance de poids à +${k} kg du départ`, snap.deltaWeight !== null && snap.deltaWeight >= k, snap.deltaWeight !== null ? `${fmtSigned(snap.deltaWeight, 1, 'kg')}` : 'Aucune pesée');
  else {
    const wk = Math.floor(Math.max(0, diffDays(START, ctx.today)) / 7);
    const stable = snap.deltaWeight !== null && Math.abs(snap.deltaWeight) <= 1.5;
    for (const k of [4, 8, 12]) add('stable' + k, `Stable ${k} sem.`, `Poids à ±1,5 kg du départ après ${k} semaines`, stable && wk >= k, snap.deltaWeight !== null ? `${fmtSigned(snap.deltaWeight, 1, 'kg')} · semaine ${wk}` : 'Aucune pesée');
  }
  for (const [b, info] of Object.entries(BLOCS)) {
    const weeks = []; for (let n = info.weeks[0]; n <= info.weeks[1]; n++) weeks.push(weekSummary(n, ctx));
    const done = weeks.every((w) => w.finished);
    const reg = mean(weeks.flatMap((w) => w.statuses.filter((s) => s.counted).map((s) => s.rate)));
    add('bloc' + b, `Bloc ${info.name}`, `Terminer le bloc ${b} avec au moins 80 % de régularité`, done && reg >= 80, done ? `${Math.round(reg || 0)} %` : 'En cours ou à venir');
  }
  const tests = [...state.runs.values()].filter((r) => activitySport(r) === 'run' && r.type === 'test' && r.distanceKm > 0 && r.durationS > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  let faster = false;
  for (let i = 1; i < tests.length; i++) if (runPace(tests[i]) < runPace(tests[i - 1])) faster = true;
  add('faster', 'Plus rapide', 'Améliorer ton allure entre deux tests', faster, `${tests.length} test(s)`);
  const race = PROGRAM && PROGRAM.goal.type !== 'general' && PROGRAM.goal.date === END;
  add('finisher', race ? 'Finisher' : 'Jusqu’au bout', race ? `Terminer ton ${GOALS[PROGRAM.goal.type].short.toLowerCase()} (${fmtDate.medium(END)})` : `Aller au bout des ${WEEKS_COUNT} semaines (${fmtDate.medium(END)})`, ctx.today >= END && g.regularity !== null, ctx.today >= END ? 'Terminé' : `${Math.max(0, diffDays(ctx.today, END))} jours restants`);
  return B;
}

// ------------------------------------------------------------------ jalons
export function milestones(ctx) {
  const ms = [];
  const snap = bodySnapshot(ctx);
  for (const [, b] of Object.entries(BLOCS)) {
    const n = b.weeks[1];
    const date = weekEnd(n);
    const target = round(plannedWeightAt(date, ctx), 1);
    const t = date <= ctx.today ? trendAt(ctx.weightTrend, date) : null;
    const actual = t && t.x >= addDays(date, -10) ? round(t.y, 1) : null;
    const weeks = []; for (let k = b.weeks[0]; k <= n; k++) weeks.push(weekSummary(k, ctx));
    const counted = weeks.flatMap((w) => w.statuses.filter((s) => s.counted));
    const reg = counted.length ? Math.round(mean(counted.map((s) => s.rate))) : null;
    const bg = bodyGoal();
    const reached = actual !== null && (bg === 'prise' ? actual >= target - 0.3 : bg === 'maintien' ? Math.abs(actual - target) <= 1.5 : actual <= target + 0.3);
    ms.push({ n, date, target, actual, done: date < ctx.today, reached, regularity: reg, body: bg, label: n === WEEKS_COUNT ? 'Fin du programme' : `Fin du bloc ${b.name}` });
  }
  return { list: ms, snap };
}

// ------------------------------------------------------------------ habitudes personnelles
export function habitStats(ctx) {
  const out = [];
  for (const hb of ctx.settings.habits || []) {
    if (!hb?.id || hb.until) continue;
    const key = 'h:' + hb.id;
    const days = [];
    for (let d = ctx.today; inProgram(d) && (!hb.since || d >= hb.since) && days.length < 60; d = addDays(d, -1)) {
      const st = dayStatus(d, ctx);
      if (st.off) continue;
      const it = st.items.find((i) => i.key === key);
      if (it) days.push({ d, done: it.done });
    }
    const past = days.filter((x) => x.d < ctx.today || x.done);
    let streak = 0;
    for (const x of past) { if (x.done) streak++; else break; }
    const rate = (n) => { const l = past.slice(0, n); return l.length ? Math.round((l.filter((x) => x.done).length / l.length) * 100) : null; };
    out.push({ id: hb.id, label: hb.label, since: hb.since || null, streak, rate7: rate(7), rate30: rate(30), days: past.length, doneToday: days[0]?.d === ctx.today ? days[0].done : false });
  }
  return out;
}

// ------------------------------------------------------------------ alertes
export function alerts(ctx) {
  const out = [];
  const t = ctx.today;
  if (t < START) out.push({ tone: 'info', text: `Le programme commence le ${fmtDate.long(START).toLowerCase()} : mesures et photos de départ.`, href: '#/jour/' + START });
  if (t > END) out.push({ tone: 'good', text: 'Programme terminé ! Consulte ton bilan complet dans Statistiques.', href: '#/stats' });
  const y = addDays(t, -1);
  if (inProgram(y)) {
    const s = dayStatus(y, ctx);
    if (!s.validated && !s.off) out.push({ tone: 'warn', text: `Journée d’hier non validée (${s.rate} % des tâches cochées). Complète-la si tu as oublié des infos.`, href: '#/jour/' + y });
  }
  if (inProgram(t)) {
    const plan = dayPlan(t, ctx.settings);
    const todayOff = ctx.days.get(t)?.off;
    if (todayOff) out.push({ tone: 'info', text: `Journée off (${(OFF_REASONS[todayOff] || 'imprévu').toLowerCase()}) : elle ne compte pas dans tes statistiques et ne casse pas ta série. Repose-toi.`, href: '#/jour/' + t });
    else {
      let n = 0, reason = null;
      for (let d = addDays(t, -1); inProgram(d) && ctx.days.get(d)?.off; d = addDays(d, -1)) { n++; reason = reason || ctx.days.get(d).off; }
      if (n >= 3) out.push({ tone: 'info', text: `Reprise après ${n} jours off : ${reason === 'maladie' || reason === 'blessure' ? 'reprends en douceur pendant 3 à 4 jours (charges à −10 ou −20 %, endurance plus courte et facile), et stoppe si les symptômes reviennent.' : 'reprends ta première séance un cran en dessous (−10 % de charge ou d’allure), le rythme revient en quelques jours.'}`, href: '#/jour/' + t });
    }
    if (plan.measure && !(ctx.body.get(t)?.weight > 0)) out.push({ tone: 'info', text: 'Aujourd’hui : pesée du matin et mensurations hebdomadaires.', href: '#/evolution' });
    if (plan.photos && !ctx.photoDates.has(t)) out.push({ tone: 'info', text: 'Aujourd’hui : photos de progression (face, profil, dos), même lumière et même tenue.', href: '#/evolution' });
    const lastWeigh = ctx.weightTrend[ctx.weightTrend.length - 1];
    if (isTracked(ctx.settings, 'measure', t) && t > addDays(START, 2) && (!lastWeigh || diffDays(lastWeigh.x, t) >= 3)) out.push({ tone: 'info', text: lastWeigh ? `Dernière pesée il y a ${diffDays(lastWeigh.x, t)} jours : pèse-toi demain matin pour garder une tendance fiable.` : 'Aucune pesée enregistrée : commence par ton poids du matin.', href: '#/evolution' });
    const rec = recoveryScore(t, ctx);
    if (rec && rec.level === 'low') out.push({ tone: 'warn', text: `Récupération basse (${rec.score}/100) : ${rec.advice}`, href: '#/jour/' + t });
    for (let i = 1; i <= 2; i++) {
      const p = dayPlan(addDays(t, i), ctx.settings);
      const big = [p?.runSpec, p?.bikeSpec, p?.swimSpec].find((x) => x?.isTest);
    if (big) out.push({ tone: 'info', text: `${i === 1 ? 'Demain' : 'Après-demain'} : ${big.title}. Dors bien et hydrate-toi.`, href: '#/jour/' + p.date });
    }
  }
  if (state.sync.status === 'offline') out.push({ tone: 'warn', text: state.mode === 'local' ? `Enregistrement impossible sur l’appareil : ${state.sync.pending} modification(s) en attente, nouvel essai automatique.` : `Serveur injoignable : ${state.sync.pending} modification(s) en attente, envoi automatique dès le retour de la connexion.` });
  if (state.mode === 'local' && t >= addDays(START, 2)) {
    const last = ctx.settings.meta?.lastExportAt;
    const days = last ? diffDays(last.slice(0, 10), t) : null;
    if (days === null || days >= 7) out.push({ tone: 'warn', text: last ? `Dernière sauvegarde il y a ${days} jours : exporte tes données vers iCloud Drive (Paramètres → Données).` : 'Aucune sauvegarde : exporte tes données vers iCloud Drive une fois par semaine (Paramètres → Données).', href: '#/parametres' });
  }
  return out;
}

export { RUNS };
