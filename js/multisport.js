// Séances de vélo, de natation et de trail, et placement multisport dans la semaine.

const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
const r100 = (x) => Math.max(100, Math.round(x / 100) * 100);
export function fmtMin(min) {
  return min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}` : `${min} min`;
}
const BR = (reps, work, rec, zone) => ({ reps, work, rec: { ...rec, how: 'souple' }, zone });

// ------------------------------------------------------------------ vélo
const WARM_B = { min: 15, text: '15 min progressifs en endurance, cadence souple (85-95 tr/min), 3 accélérations de 20 s.' };
const COOL_B = { min: 10, text: '10 min très faciles, pédalage souple.' };
const BIKE_NOTE = 'Sur route ou home-trainer. Hydratation : un bidon par heure, et de quoi manger au-delà de 1 h 30.';

export function bikeEndurance(kind, min, { cadence = false } = {}) {
  const blocks = cadence
    ? [{ steady: { min: Math.max(10, min - 29) }, zone: 'B2' }, BR(5, { min: 1 }, { min: 1 }, 'B2'), { steady: { min: 5 }, zone: 'B2' }]
    : [{ steady: { min: min - 15 }, zone: 'B2' }];
  if (cadence) blocks[1].label = 'Haute cadence (100-110 tr/min)';
  return {
    sport: 'bike', kind, type: 'Endurance vélo', title: `Endurance vélo · ${fmtMin(min)}${cadence ? ' + cadence' : ''}`,
    objective: 'Construire l’endurance de base sur le vélo, sans fatigue : la zone où l’on passe le plus de temps.',
    warmup: { min: 10, text: '10 min progressifs.' }, blocks, cooldown: { min: 5, text: '5 min très faciles.' }, notes: BIKE_NOTE,
  };
}
export function bikeQuality(kind, phase, i, lvl, goal) {
  const deb = lvl === 0;
  const mk = (type, title, objective, block) => ({ sport: 'bike', kind, type, title, objective, warmup: WARM_B, blocks: Array.isArray(block) ? block : [block], cooldown: COOL_B, notes: BIKE_NOTE });
  if (phase === 'base') {
    const l = [
      () => mk('Cadence', `Cadence · ${deb ? 5 : 6} × 2 min`, 'Améliorer la fluidité du coup de pédale à haute fréquence (100-110 tr/min).', BR(deb ? 5 : 6, { min: 2 }, { min: 2 }, 'B3')),
      () => mk('Force', `Force · ${deb ? 4 : 5} × 3 min en braquet dur`, 'Développer la force musculaire : grosse résistance, 50-60 tr/min, assis.', BR(deb ? 4 : 5, { min: 3 }, { min: 3 }, 'B3')),
    ];
    return l[i % l.length]();
  }
  if (phase === 'build') {
    const s = deb ? [[3, 6], [3, 8], [2, 12], [3, 10], [2, 15]] : [[3, 8], [3, 10], [2, 15], [3, 12], [2, 20]];
    const [reps, min] = s[Math.min(i, s.length - 1)];
    return mk('Sweet spot', `Sweet spot · ${reps} × ${min} min`, 'Le meilleur rapport fatigue / progrès : juste sous le seuil (88-94 % FTP).', BR(reps, { min }, { min: Math.max(3, Math.round(min / 3)) }, 'B4'));
  }
  const lists = {
    velo: [() => mk('Seuil', 'Seuil · 2 × 20 min', 'Tenir la puissance seuil : clé des longues montées.', BR(2, { min: 20 }, { min: 5 }, 'B4')), () => mk('PMA', 'PMA · 5 × 4 min', 'Augmenter ta puissance maximale aérobie.', BR(5, { min: 4 }, { min: 4 }, 'B5')), () => mk('Tempo', 'Tempo · 2 × 30 min', 'Endurance à allure soutenue, comme en cyclosportive.', BR(2, { min: 30 }, { min: 5 }, 'B3')), () => mk('Seuil', 'Seuil · 3 × 15 min', 'Seuil fractionné.', BR(3, { min: 15 }, { min: 5 }, 'B4'))],
    triathlon: [() => mk('Seuil', 'Seuil · 3 × 12 min', 'Seuil : la base de la vitesse en triathlon.', BR(3, { min: 12 }, { min: 4 }, 'B4')), () => mk('Allure course', 'Allure triathlon · 2 × 20 min', 'Rouler à l’allure de course, position aéro si possible.', BR(2, { min: 20 }, { min: 5 }, 'B3')), () => mk('PMA', 'PMA · 6 × 3 min', 'Puissance maximale aérobie.', BR(6, { min: 3 }, { min: 3 }, 'B5'))],
    general: [() => mk('Seuil', 'Seuil · 3 × 10 min', 'Développer la puissance au seuil.', BR(3, { min: 10 }, { min: 4 }, 'B4')), () => mk('PMA', 'PMA · 5 × 3 min', 'Puissance maximale aérobie.', BR(5, { min: 3 }, { min: 3 }, 'B5'))],
  };
  const l = lists[goal] || lists.general;
  return l[i % l.length]();
}
export function bikeLong(min, { finish = 0, brick = 0, objective } = {}) {
  const blocks = [{ steady: { min: Math.max(15, min - 10 - finish) }, zone: 'B2' }];
  if (finish) blocks.push({ steady: { min: finish }, zone: 'B3', label: 'Fin à allure tempo' });
  if (brick) blocks.push({ steady: { min: brick }, zone: 'X', label: `Enchaînement course à pied (${brick} min en endurance fondamentale, juste après le vélo)` });
  return {
    sport: 'bike', kind: 'BL', type: 'Sortie longue vélo', title: `Sortie longue vélo · ${fmtMin(min)}${finish ? ` dont ${finish} min tempo` : ''}${brick ? ` + ${brick} min de course` : ''}`,
    objective: objective || 'Allonger le temps en selle : endurance, gestion de l’alimentation et de l’hydratation.',
    warmup: { min: 10, text: '10 min progressifs.' }, blocks, cooldown: null,
    notes: `${BIKE_NOTE} Mange régulièrement (toutes les 30-40 min) dès la première heure.`,
  };
}

// ------------------------------------------------------------------ natation
const DRILLS = { reps: 6, work: { m: 50 }, rec: { sec: 20, how: 'repos' }, zone: 'S1', label: 'Éducatifs (rattrapé, poings fermés, 6 battements)' };
export function swimEndurance(kind, total, lvl) {
  const warm = lvl === 0 ? 200 : 300;
  const cool = 100;
  const drills = lvl === 0 ? { ...DRILLS, reps: 4 } : DRILLS;
  const mainM = Math.max(200, total - warm - cool - drills.reps * 50);
  const rep = lvl === 0 ? 100 : 200;
  const reps = Math.max(2, Math.round(mainM / rep));
  return {
    sport: 'swim', kind, type: 'Endurance natation', title: `Technique & endurance · ${warm + cool + drills.reps * 50 + reps * rep} m`,
    objective: 'Améliorer la technique et l’endurance : nage relâchée, glisse, respiration régulière.',
    warmup: { m: warm, text: `${warm} m faciles en variant les nages.` }, blocks: [drills, { reps, work: { m: rep }, rec: { sec: 20, how: 'repos' }, zone: 'S2' }],
    cooldown: { m: cool, text: `${cool} m très souples.` },
    notes: 'Débutant en crawl : alterne librement crawl et brasse, l’important est la régularité.',
  };
}
export function swimQuality(kind, phase, i, lvl) {
  const base = lvl === 0 ? [[8, 50], [10, 50], [6, 100]] : lvl === 1 ? [[8, 100], [10, 100], [5, 200]] : [[10, 100], [6, 200], [4, 300]];
  const spec = phase === 'specific' ? (lvl === 0 ? [[6, 100], [4, 150]] : [[4, 300], [3, 400], [10, 100]]) : base;
  const [reps, m] = spec[i % spec.length];
  const zone = phase === 'specific' && i % 3 === 2 ? 'S4' : 'S3';
  const warm = lvl === 0 ? 200 : 400;
  return {
    sport: 'swim', kind, type: zone === 'S4' ? 'Vitesse' : 'Seuil', title: `${zone === 'S4' ? 'Vitesse' : 'Seuil (CSS)'} · ${reps} × ${m} m`,
    objective: 'Améliorer ta vitesse critique (CSS) : allure soutenue et régulière sur des répétitions.',
    warmup: { m: warm, text: `${warm} m progressifs, dont 4 × 25 m un peu plus vite.` },
    blocks: [{ ...DRILLS, reps: 4 }, { reps, work: { m }, rec: { sec: m >= 200 ? 30 : 15, how: 'repos' }, zone }],
    cooldown: { m: 200, text: '200 m très souples.' },
  };
}
export function swimLong(total, { openWater = false } = {}) {
  const blocks = total >= 1500 ? [{ reps: 3, work: { m: r100(total / 3) }, rec: { sec: 30, how: 'repos' }, zone: 'S2', label: 'Nage continue' }] : [{ steady: { m: total }, zone: 'S2', label: 'Nage continue' }];
  return {
    sport: 'swim', kind: 'NL', type: 'Nage longue', title: total >= 1500 ? `Nage longue · 3 × ${r100(total / 3)} m` : `Nage longue · ${total} m continus`,
    objective: 'Tenir la distance en continu, à allure régulière : la séance qui prépare ton objectif.',
    warmup: { m: 200, text: '200 m faciles.' }, blocks, cooldown: { m: 100, text: '100 m souples.' },
    notes: openWater ? 'Quand c’est possible (saison), fais-la en eau libre avec combinaison, bouée de sécurité et accompagné : orientation toutes les 6-8 respirations.' : 'Concentre-toi sur une allure que tu pourrais tenir encore 10 minutes.',
  };
}

// ------------------------------------------------------------------ trail
export function trailQuality(kind, phase, i, lvl, R, intervals) {
  const deb = lvl === 0;
  if (phase === 'base') {
    const l = [
      () => intervals(kind, 'Côtes', `Côtes courtes · ${deb ? 6 : 8} × 30 s`, 'Puissance en montée et foulée dynamique. Redescente en trottinant.', R(deb ? 6 : 8, { sec: 30 }, { sec: 90 }, 'I')),
      () => intervals(kind, 'Fartlek nature', `Fartlek nature · ${deb ? 6 : 8} × 1 min`, 'Changements de rythme sur terrain varié.', R(deb ? 6 : 8, { min: 1 }, { sec: 75 }, 'T')),
    ];
    return l[i % l.length]();
  }
  if (phase === 'build') {
    const s = deb ? [[5, 2], [6, 2], [4, 3], [5, 3]] : [[6, 2], [5, 3], [6, 3], [4, 4]];
    const [reps, min] = s[Math.min(i, s.length - 1)];
    return intervals(kind, 'Côtes longues', `Côtes longues · ${reps} × ${min} min`, 'Monter fort et régulier : la base de la performance en trail. Descente en récupération, en soignant les appuis.', R(reps, { min }, { min }, 'T'));
  }
  const l = [
    () => intervals(kind, 'Montée continue', `Montée continue · ${deb ? 15 : 25} min`, 'Effort long en montée, au seuil : bâtons possibles si tu les utiliseras en course.', [{ steady: { min: deb ? 15 : 25 }, zone: 'T', label: 'En montée (ou tapis incliné 8-12 %)' }]),
    () => intervals(kind, 'Seuil', `Seuil · 3 × ${deb ? 6 : 10} min`, 'Seuil sur terrain vallonné.', R(3, { min: deb ? 6 : 10 }, { min: 2 }, 'T')),
    () => intervals(kind, 'Descente technique', `Descentes · ${deb ? 4 : 6} × 2 min`, 'Travail technique de descente : regard loin, petits pas rapides, bras écartés. Remontée en marchant.', R(deb ? 4 : 6, { min: 2 }, { min: 3 }, 'M')),
  ];
  return l[i % l.length]();
}

// ------------------------------------------------------------------ placement multisport
// Recherche locale : on part d'un placement simple puis on déplace les séances
// tant que la pénalité baisse (déterministe).
export function scheduleMulti(sessions, legKeys, blocked = []) {
  // sessions: [{ sport: 'lift'|'run'|'bike'|'swim', key }]
  const DAYS = [1, 2, 3, 4, 5, 6, 0];
  const isLegs = (s) => s.sport === 'lift' && legKeys.has(s.key);
  const hardLeg = (s) => (s.sport === 'run' && ['Q', 'Q2', 'SL', 'RACE'].includes(s.key)) || (s.sport === 'bike' && ['BQ', 'BQ2', 'BL'].includes(s.key));
  const isLong = (s) => (s.sport === 'run' && s.key === 'SL') || (s.sport === 'bike' && s.key === 'BL');
  const n = sessions.length;
  const day = new Array(n).fill(0);
  // placement initial : longues le week-end, le reste réparti
  let cursor = 0;
  const longs = sessions.map((s, i) => (isLong(s) ? i : -1)).filter((i) => i >= 0);
  longs.forEach((i, k) => { day[i] = longs.length === 1 ? 6 : (sessions[i].sport === 'bike' ? 5 : 6); });
  sessions.forEach((s, i) => {
    if (isLong(s)) return;
    for (let t = 0; t < 7; t++) {
      const d = (cursor + t) % 7;
      if (!sessions.some((o, j) => j !== i && day[j] === d && o.sport === s.sport && (j < i || isLong(o)))) { day[i] = d; cursor = d + 1; break; }
    }
  });
  const cost = () => {
    let c = 0;
    const byDay = Array.from({ length: 7 }, () => []);
    sessions.forEach((s, i) => byDay[day[i]].push(s));
    let rest = 0;
    for (let d = 0; d < 7; d++) {
      const S = byDay[d], N = byDay[(d + 1) % 7];
      const sports = S.map((s) => s.sport);
      if (new Set(sports).size !== sports.length) c += 100; // deux séances du même sport le même jour
      if (!S.length) rest++;
      const legs = S.some(isLegs), hard = S.some(hardLeg);
      if (legs && N.some(hardLeg)) c += 10;
      if (hard && N.some(isLegs)) c += 4;
      if (legs && N.some(isLegs)) c += 8;
      else if (S.some((s) => s.sport === 'lift') && N.some((s) => s.sport === 'lift')) c += 1.5;
      const runHard = S.some((s) => s.sport === 'run' && hardLeg(s)), bikeHard = S.some((s) => s.sport === 'bike' && hardLeg(s));
      if (runHard && N.some((s) => s.sport === 'run' && hardLeg(s))) c += 6;
      if (bikeHard && N.some((s) => s.sport === 'bike' && hardLeg(s))) c += 4;
      if ((runHard && N.some((s) => s.sport === 'bike' && hardLeg(s))) || (bikeHard && N.some((s) => s.sport === 'run' && hardLeg(s)))) c += S.some(isLong) && N.some(isLong) ? 1 : 3;
      if (legs && hard) c += 11;
      else if (legs && S.some((s) => s.sport === 'run' || s.sport === 'bike')) c += 5;
      if (runHard && bikeHard) c += 6;
      const cnt = S.length;
      if (cnt > 1) c += (cnt - 1) * 1.5 + (cnt > 2 ? 6 : 0);
      for (const s of S) if (isLong(s) && DAYS[d] !== 0 && DAYS[d] !== 6 && !(blocked.includes(0) && blocked.includes(6))) c += 4;
      if (blocked.includes(DAYS[d])) c += 60 * S.length;
    }
    if (rest === 0) c += n <= 8 ? 6 : 3;
    return c;
  };
  let best = cost();
  for (let iter = 0; iter < 300; iter++) {
    let improved = false;
    for (let i = 0; i < n; i++) {
      for (let d = 0; d < 7; d++) {
        if (d === day[i]) continue;
        const old = day[i];
        day[i] = d;
        const c = cost();
        if (c < best - 1e-9) { best = c; improved = true; } else day[i] = old;
      }
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (day[i] === day[j]) continue;
      [day[i], day[j]] = [day[j], day[i]];
      const c = cost();
      if (c < best - 1e-9) { best = c; improved = true; } else [day[i], day[j]] = [day[j], day[i]];
    }
    if (!improved) break;
  }
  const tpl = {};
  for (let d = 0; d < 7; d++) {
    const wd = DAYS[d];
    const S = sessions.filter((_, i) => day[i] === d);
    const t = { lift: null, run: null, bike: null, swim: null };
    for (const s of S) t[s.sport] = s.key;
    t.mobility = t.lift && legKeys.has(t.lift) ? 'hanches' : t.run || t.bike ? 'coureur' : t.lift ? 'haut' : t.swim ? 'haut' : 'recup';
    t.rest = !S.length;
    tpl[wd] = t;
  }
  return { template: tpl, cost: best };
}
