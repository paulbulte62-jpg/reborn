// Course à pied : VDOT (équations de Daniels & Gilbert), allures d'entraînement,
// zones de fréquence cardiaque, prédictions de chrono.

import { fmtPace } from './util.js';

// Coût en O2 (ml/kg/min) à la vitesse v (m/min)
export function vo2AtSpeed(v) {
  return -4.6 + 0.182258 * v + 0.000104 * v * v;
}
// Fraction de VO2max soutenable pendant t minutes
export function fractionForDuration(tMin) {
  return 0.8 + 0.1894393 * Math.exp(-0.012778 * tMin) + 0.2989558 * Math.exp(-0.1932605 * tMin);
}
// VDOT à partir d'une performance (distance en km, temps en s)
export function vdot(distKm, timeSec) {
  if (!(distKm > 0) || !(timeSec > 0)) return null;
  const tMin = timeSec / 60;
  const v = (distKm * 1000) / tMin;
  return vo2AtSpeed(v) / fractionForDuration(tMin);
}
// vitesse (m/min) correspondant à une fraction de VDOT
export function speedAtFraction(vd, frac) {
  const target = vd * frac;
  const a = 0.000104, b = 0.182258, c = -(4.6 + target);
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}
export function paceAtFraction(vd, frac) {
  return 60000 / speedAtFraction(vd, frac); // s/km
}
// Temps prédit (s) sur une distance pour un VDOT donné (bissection)
export function predictTime(vd, distKm) {
  let lo = 60, hi = 60 * 60 * 8;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const v = vdot(distKm, mid);
    if (v > vd) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Zones d'entraînement : fractions de VO2max (Daniels) et repères FC / RPE.
export const ZONES = {
  E: { name: 'Endurance fondamentale', short: 'EF', frac: [0.62, 0.72], hrmax: [0.65, 0.78], hrr: [0.59, 0.72], rpe: '3-4/10', talk: 'Tu peux tenir une conversation complète.', color: 'var(--c-blue)' },
  M: { name: 'Allure marathon / tempo', short: 'Tempo', frac: [0.78, 0.82], hrmax: [0.8, 0.87], hrr: [0.73, 0.82], rpe: '5-6/10', talk: 'Tu peux dire des phrases courtes.', color: 'var(--c-aqua)' },
  HM: { name: 'Allure semi-marathon', short: 'Semi', frac: [0.83, 0.86], hrmax: [0.85, 0.9], hrr: [0.8, 0.86], rpe: '6-7/10', talk: 'Quelques mots seulement, respiration rythmée.', color: 'var(--c-green)' },
  T: { name: 'Seuil', short: 'Seuil', frac: [0.86, 0.89], hrmax: [0.87, 0.92], hrr: [0.83, 0.88], rpe: '7/10', talk: 'Seulement quelques mots. Effort « confortablement difficile ».', color: 'var(--c-yellow)' },
  I: { name: 'VMA / Intervalles', short: 'VMA', frac: [0.96, 1.0], hrmax: [0.93, 1.0], hrr: [0.92, 1.0], rpe: '8-9/10', talk: 'Impossible de parler. Allure tenable environ 10 min au total.', color: 'var(--c-orange)' },
  R: { name: 'Vitesse (lignes droites)', short: 'Vitesse', frac: [1.05, 1.1], hrmax: null, hrr: null, rpe: '8/10 mais relâché', talk: 'Accélérations courtes, foulée fluide et relâchée.', color: 'var(--c-magenta)' },
};

// Référence d'allure : la plus récente entre la saisie manuelle et les tests enregistrés.
export function runningReference(settings, runs) {
  const cands = [];
  const r = settings?.running || {};
  if (r.refDist > 0 && r.refTime > 0) cands.push({ dist: r.refDist, time: r.refTime, date: r.refDate || '0000-00-00', source: 'Paramètres' });
  for (const run of runs || []) {
    if ((run.type === 'test' || run.type === 'course') && run.distanceKm >= 1.5 && run.durationS > 0) {
      cands.push({ dist: run.distanceKm, time: run.durationS, date: run.date, source: 'Test du ' + run.date.split('-').reverse().join('/') });
    }
  }
  if (!cands.length) return null;
  cands.sort((a, b) => (a.date < b.date ? 1 : -1));
  const best = cands[0];
  return { ...best, vdot: vdot(best.dist, best.time) };
}

export function zonePaces(vd, zoneKey) {
  const z = ZONES[zoneKey];
  if (!vd || !z) return null;
  // fraction haute = allure rapide (s/km plus petit)
  return { fast: paceAtFraction(vd, z.frac[1]), slow: paceAtFraction(vd, z.frac[0]) };
}

export function zonePaceText(vd, zoneKey) {
  const p = zonePaces(vd, zoneKey);
  if (!p) return null;
  return `${fmtPace(p.fast, false)}–${fmtPace(p.slow, false)} /km`;
}

export function zoneHrText(settings, zoneKey) {
  const z = ZONES[zoneKey];
  const r = settings?.running || {};
  if (!z || !z.hrmax || !(r.hrMax > 100)) return null;
  if (r.hrRest > 30 && r.hrRest < r.hrMax) {
    const hrr = r.hrMax - r.hrRest;
    return `${Math.round(r.hrRest + z.hrr[0] * hrr)}–${Math.round(r.hrRest + z.hrr[1] * hrr)} bpm`;
  }
  return `${Math.round(z.hrmax[0] * r.hrMax)}–${Math.round(z.hrmax[1] * r.hrMax)} bpm`;
}

// Durée (s) d'une séance planifiée et distance estimée si allures connues.
export function runTotals(spec, vd) {
  let sec = 0;
  let meters = 0;
  let known = !!vd;
  const add = (s, zone) => {
    sec += s;
    if (vd) {
      const p = zone === 'walk' ? null : zonePaces(vd, zone === 'jog' ? 'E' : zone);
      if (p) {
        const pace = zone === 'jog' ? p.slow * 1.08 : (p.fast + p.slow) / 2;
        meters += (s / pace) * 1000;
      }
    }
  };
  const addDist = (m, zone) => {
    meters += m;
    if (vd) {
      const p = zonePaces(vd, zone);
      sec += (m / 1000) * ((p.fast + p.slow) / 2);
    } else {
      known = false;
    }
  };
  if (spec.warmup) add(spec.warmup.min * 60, 'E');
  for (const b of spec.blocks || []) {
    if (b.steady) add(b.steady.min * 60, b.zone);
    const tk = b.test?.km || b.race?.km;
    if (tk) {
      meters += tk * 1000;
      if (b.target) sec += b.target;
      else if (vd) sec += predictTime(vd, tk); else known = false;
    }
    if (b.reps) {
      const sets = b.sets || 1;
      for (let s = 0; s < sets; s++) {
        for (let i = 0; i < b.reps; i++) {
          if (b.work.m) addDist(b.work.m, b.zone); else add((b.work.min || 0) * 60 + (b.work.sec || 0), b.zone);
          const last = i === b.reps - 1;
          if (!last || b.recAfterLast) add((b.rec.min || 0) * 60 + (b.rec.sec || 0), b.rec.how === 'marche' ? 'walk' : 'jog');
        }
        if (s < sets - 1 && b.between) add(b.between.min * 60, 'jog');
      }
    }
  }
  if (spec.cooldown && !spec.cooldown.walk) add(spec.cooldown.min * 60, 'E');
  return { sec, km: known && meters > 0 ? meters / 1000 : null };
}
