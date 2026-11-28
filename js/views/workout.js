import { state, put, remove } from '../store.js';
import { h, icon, toast, confirmDialog, numberInput, field } from '../ui.js';
import { buildCtx, suggestLoad, exerciseHistory, workoutVolume } from '../stats.js';
import { SESSIONS, EXERCISES, ROLE_LABEL, ROLE_REST, exName } from '../exercises.js';
import { prescription, weekOf, WEEKS, inProgram, dayPlan } from '../program.js';
import { fmtDate, fmtNum, debounce } from '../util.js';
import { requestRender } from '../bus.js';

let timer = null;

export function render(root, params) {
  const { date, key } = params;
  const session = SESSIONS[key];
  if (!session || !inProgram(date)) {
    root.appendChild(h('div.card', h('h3', 'Séance introuvable'), h('a.btn', { href: '#/' }, 'Retour')));
    return;
  }
  const ctx = buildCtx();
  const plan = dayPlan(date, ctx.settings);
  const week = plan.lift?.key === key ? plan.lift.week : (weekOf(date) || 1);
  const id = `${date}_${key}`;
  const existing = state.workouts.get(id);
  const wo = existing ? JSON.parse(JSON.stringify(existing)) : {
    date, sessionKey: key, week, status: 'planned',
    exercises: session.exercises.map((e) => ({
      exId: e.ex, role: e.role,
      sets: prescription(week, e.role).flatMap((g) => Array.from({ length: g.sets }, () => ({ w: null, r: null, rpe: null, done: false, target: { reps: g.reps, rpe: g.rpe, label: g.label || null } }))),
    })),
  };
  let saved = !!existing;
  const statusTag = h('span.tag.lift', wo.status === 'done' ? 'Terminée' : wo.status === 'in_progress' ? 'En cours' : 'À faire');
  const save = debounce(() => {
    if (wo.status === 'planned') { wo.status = 'in_progress'; statusTag.textContent = 'En cours'; }
    if (!wo.startedAt) wo.startedAt = new Date().toISOString();
    put('workouts', id, wo);
    saved = true;
  }, 400);

  const winfo = WEEKS[week];
  root.appendChild(h('div.page-head',
    h('div',
      h('a.small.muted', { href: '#/jour/' + date }, '← ', fmtDate.long(date)),
      h('h1.mt-8', session.name),
      h('div.sub', `${session.focus} · Semaine ${week} — ${winfo.title}`)),
    h('div.page-actions', statusTag)));

  root.appendChild(h('div.explain', { style: { marginBottom: '16px' } },
    h('b', 'Consignes de la semaine. '), winfo.note,
    h('div.mt-8', 'RPE = effort ressenti sur 10 : RPE 7 = il te reste 3 répétitions en réserve, RPE 9 = 1 seule. Coche chaque série terminée : le minuteur de repos démarre automatiquement.')));

  const list = h('div');
  wo.exercises.forEach((ex, i) => list.appendChild(exerciseBlock(ex, i, { wo, week, date, ctx, save })));
  root.appendChild(list);

  // fin de séance
  const vol = workoutVolume(wo);
  const durInp = numberInput({ value: wo.durationMin, unit: 'min', inputmode: 'numeric', onChange: (v) => { wo.durationMin = v ?? undefined; save(); } });
  const kcalInp = numberInput({ value: wo.kcal, unit: 'kcal', inputmode: 'numeric', onChange: (v) => { wo.kcal = v === null ? undefined : Math.round(v); save(); } });
  const note = h('textarea', { rows: 2, placeholder: 'Sensations, douleur, matériel…' });
  note.value = wo.note || '';
  note.addEventListener('change', () => { wo.note = note.value.trim() || undefined; save(); });
  root.appendChild(h('section.card.mt-16',
    h('div.card-head', h('h3', icon('check', 18), 'Fin de séance'), h('span.small.text2', `${vol.sets} séries validées · ${fmtNum(vol.vol)} kg soulevés`)),
    h('div.fields', field('Durée', durInp), field('Calories (montre)', kcalInp, 'Facultatif, information seulement')),
    h('div.mt-12', field('Note', note)),
    h('div.row.wrap.mt-16',
      wo.status === 'done'
        ? h('button.btn', { type: 'button', onclick: () => { wo.status = 'in_progress'; wo.completedAt = undefined; put('workouts', id, wo); toast('Séance rouverte'); requestRender(); } }, 'Rouvrir la séance')
        : h('button.btn.primary', { type: 'button', onclick: async () => {
          const done = workoutVolume(wo).sets;
          if (!done) {
            const ok = await confirmDialog({ title: 'Aucune série validée', text: 'Marquer quand même la séance comme terminée ? (par exemple si tu as noté tes séries ailleurs)' });
            if (!ok) return;
          }
          wo.status = 'done';
          wo.completedAt = new Date().toISOString();
          if (!wo.startedAt) wo.startedAt = wo.completedAt;
          put('workouts', id, wo);
          stopTimer();
          toast('Séance terminée, bravo !');
          location.hash = '#/jour/' + date;
        } }, icon('check', 18), 'Terminer la séance'),
      saved ? h('button.btn.ghost', { type: 'button', onclick: async () => {
        const ok = await confirmDialog({ title: 'Effacer la séance', text: 'Supprimer toutes les séries enregistrées pour cette séance ?', danger: true, confirmLabel: 'Effacer' });
        if (!ok) return;
        remove('workouts', id);
        toast('Séance effacée');
        requestRender();
      } }, icon('trash', 16), 'Effacer') : null),
  ));
}

function exerciseBlock(ex, i, env) {
  const { wo, week, date, ctx, save } = env;
  const def = EXERCISES[ex.exId];
  const groups = prescription(week, ex.role);
  const sug = suggestLoad(ex.exId, week, ex.role, date, ctx);
  const rest = ROLE_REST[ex.role];
  const presc = groups.map((g) => `${g.sets} × ${g.reps}${g.rpe && g.rpe !== '—' ? ` @ RPE ${g.rpe}` : ''}${g.label ? ` (${g.label})` : ''}`).join(' + ');
  const allDone = () => ex.sets.length && ex.sets.every((s) => s.done);
  const block = h('div.ex' + (allDone() ? '.done' : ''));
  const body = h('div.ex-body');
  const head = h('div.ex-head', { onclick: () => body.classList.toggle('hidden') },
    h('div.ex-index', String(i + 1)),
    h('div.grow',
      h('div.ex-title', exName(ex.exId, ctx.settings)),
      h('div.ex-sub', `${ROLE_LABEL[ex.role]} · ${def.muscles.join(', ')}`)),
    h('span.small.text2.hide-mobile', presc));
  const unitW = def.unit === 'bw' ? 'Lest (kg)' : def.unit === 's' ? '' : def.perHand ? 'kg / haltère' : 'kg';
  const unitR = def.unit === 's' ? 'Secondes' : def.perSide ? 'Reps / côté' : 'Reps';
  const setsBox = h('div.sets');
  const sessionNote = env.wo && SESSIONS[wo.sessionKey].exercises.find((e) => e.ex === ex.exId)?.note;

  const renderSets = () => {
    setsBox.innerHTML = '';
    setsBox.appendChild(h('div.set-row.set-head', h('span', '#'), h('span', unitW || '—'), h('span', unitR), h('span', 'RPE'), h('span', '')));
    let lastLabel = null;
    ex.sets.forEach((s, k) => {
      if (s.target?.label && s.target.label !== lastLabel) setsBox.appendChild(h('div.set-label', s.target.label));
      lastLabel = s.target?.label || lastLabel;
      const row = h('div.set-row' + (s.done ? '.done' : ''));
      const phW = sug?.weight ? String(sug.weight).replace('.', ',') : (def.unit === 'bw' ? '0' : '');
      const phR = s.target?.reps ? String(s.target.reps).replace(' s', '') : '';
      const wIn = def.unit === 's' ? h('span.muted.small', { style: { textAlign: 'center' } }, '—') : numberInput({ value: s.w, placeholder: phW, onChange: (v) => { s.w = v; save(); } });
      const rIn = numberInput({ value: s.r, placeholder: phR, inputmode: 'numeric', onChange: (v) => { s.r = v === null ? null : Math.round(v); save(); } });
      const rpe = h('select', { 'aria-label': 'RPE' }, h('option', { value: '' }, '–'), [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => h('option', { value: v, selected: s.rpe === v }, String(v).replace('.', ','))));
      rpe.addEventListener('change', () => { s.rpe = rpe.value ? parseFloat(rpe.value) : null; save(); });
      const chk = h('button.set-check', { type: 'button', 'aria-label': `Valider la série ${k + 1}` }, icon('check', 18));
      chk.addEventListener('click', () => {
        if (!s.done) {
          // valeurs par défaut = suggestion / cible si non saisies
          if (def.unit !== 's' && (s.w === null || s.w === undefined)) s.w = sug?.weight ?? (def.unit === 'bw' ? 0 : null);
          if (s.r === null || s.r === undefined) {
            const m = String(s.target?.reps || '').match(/\d+/g);
            s.r = m ? parseInt(m[m.length - 1], 10) : null;
          }
          if (s.r === null || (def.unit === 'kg' && !(s.w > 0))) {
            toast('Indique la charge et les répétitions', 'err');
            return;
          }
          s.done = true;
          startTimer(rest.sec);
        } else {
          s.done = false;
        }
        save();
        renderSets();
        block.classList.toggle('done', allDone());
      });
      row.append(h('span.set-n', String(k + 1)), wIn, rIn, rpe, chk);
      setsBox.appendChild(row);
    });
    setsBox.appendChild(h('div.row.mt-8',
      h('button.btn.sm.ghost', { type: 'button', onclick: () => { const lastS = ex.sets[ex.sets.length - 1]; ex.sets.push({ w: lastS?.w ?? null, r: null, rpe: null, done: false, target: lastS?.target || { reps: groups[0]?.reps, rpe: groups[0]?.rpe } }); save(); renderSets(); } }, icon('plus', 16), 'Série'),
      ex.sets.length > 1 ? h('button.btn.sm.ghost', { type: 'button', onclick: () => { ex.sets.pop(); save(); renderSets(); block.classList.toggle('done', allDone()); } }, icon('minus', 16), 'Série') : null));
  };
  renderSets();

  const hist = exerciseHistory(ex.exId, ctx).filter((x) => x.date < date).slice(-3).reverse();
  appendAll(body,
    h('div.presc', h('span.chip.on', presc), h('span.chip', `Repos ${rest.text}`)),
    sug ? h('div.suggest', sug.text) : null,
    sessionNote ? h('p.small.text2', sessionNote) : null,
    setsBox,
    h('details.mt-12', h('summary.small.muted', 'Consignes techniques et alternative'),
      h('ul.cues', def.cues.map((c) => h('li', c))),
      h('p.small.muted', `Matériel : ${def.equip}. Alternative : ${def.alt}`),
      ctx.settings.subs?.[ex.exId] ? h('p.small.text2', `Tu as remplacé cet exercice par « ${ctx.settings.subs[ex.exId]} » (Paramètres).`) : null),
    hist.length ? h('details', h('summary.small.muted', 'Dernières séances'),
      h('table.table.compact.mt-8', h('tbody', hist.map((x) => h('tr', h('td', fmtDate.short(x.date)), h('td', x.sets.map((s) => def.unit === 's' ? `${s.r} s` : `${fmtNum(s.w || 0, 1)}×${s.r}`).join(' · ')))))))
      : null,
  );
  block.append(head, body);
  return block;
}

function appendAll(node, ...children) {
  for (const c of children) if (c) node.appendChild(c);
}

// ------------------------------------------------------------------ minuteur de repos
function startTimer(sec) {
  stopTimer();
  let endAt = Date.now() + sec * 1000;
  const time = h('span.timer-time', fmt(sec));
  const box = h('div.timer', icon('timer', 20), h('div', h('div.small.muted', 'Repos'), time),
    h('button.btn.sm', { type: 'button', onclick: () => { endAt += 30000; box.classList.remove('over'); } }, '+30 s'),
    h('button.icon-btn', { type: 'button', 'aria-label': 'Arrêter le minuteur', onclick: stopTimer }, icon('x', 18)));
  document.body.appendChild(box);
  requestAnimationFrame(() => box.classList.add('show'));
  const id = setInterval(() => {
    const left = Math.ceil((endAt - Date.now()) / 1000);
    time.textContent = fmt(left);
    if (left <= 0 && !box.classList.contains('over')) {
      box.classList.add('over');
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* pas de vibration */ }
    }
    if (left < -60) stopTimer();
  }, 1000);
  timer = { box, id };
}
function stopTimer() {
  if (!timer) return;
  clearInterval(timer.id);
  const b = timer.box;
  b.classList.remove('show');
  setTimeout(() => b.remove(), 300);
  timer = null;
}
function fmt(s) {
  const neg = s < 0;
  const a = Math.abs(s);
  return `${neg ? '+' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
}
window.addEventListener('hashchange', stopTimer);
