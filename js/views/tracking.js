// Suivi à la carte et habitudes personnelles : ce que la personne veut voir
// dans sa checklist quotidienne. Utilisé par le questionnaire de départ et par
// Paramètres. L'éditeur modifie directement les objets passés (track, habits,
// steps) puis appelle onChange().
import { h, icon, segmented, toast } from '../ui.js';
import { fmtNum, uid, addDays } from '../util.js';

export const TRACK_ITEMS = [
  { key: 'steps', label: 'Mes pas', desc: 'Un objectif de pas par jour : le moyen le plus simple de bouger plus.' },
  { key: 'nutrition', label: 'Mon alimentation', desc: 'Calories et protéines. Le levier le plus efficace pour changer son poids, mais il demande un peu de saisie.' },
  { key: 'water', label: 'Mon hydratation', desc: 'Un objectif d’eau par jour, en un geste.' },
  { key: 'mobility', label: 'Mobilité et récupération', desc: '10 minutes d’étirements ou de mobilité proposées chaque jour.' },
  { key: 'measure', label: 'Pesée et mensurations', desc: 'Un point chaque dimanche pour suivre ta tendance.' },
  { key: 'photos', label: 'Photos de progression', desc: 'Face, profil, dos : toutes les 4 semaines.' },
];
export const HABIT_IDEAS = ['Au lit avant 23 h', '10 min de lecture', '5 fruits et légumes', 'Pas d’alcool', '5 min de respiration ou méditation', 'Pas d’écran 30 min avant de dormir', 'Marche après le dîner', 'Pas de grignotage'];
export const STEP_GOALS = [6000, 8000, 10000, 12000];
const MAX_HABITS = 6;

// Suivi conseillé selon l'objectif physique (premier lancement)
export function defaultTrack(body) {
  return { steps: true, nutrition: body !== 'maintien', water: false, mobility: false, measure: true, photos: body !== 'maintien' };
}
const isOn = (v) => v !== false;

// opts : { today, started (programme déjà commencé), onChange }
export function trackingEditor(model, { today, started = false, onChange = () => {} } = {}) {
  const root = h('div.stack', { style: { gap: '18px' } });
  const draw = () => {
    root.replaceChildren();
    // ---- éléments suivis
    const rows = TRACK_ITEMS.map((it) => {
      const on = isOn(model.track[it.key]);
      const sw = h('button.switch' + (on ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': it.label, onclick: () => {
        // réactivé en cours de programme : suivi à partir d'aujourd'hui, pour ne pas pénaliser les jours passés
        model.track[it.key] = on ? false : (started ? today : true);
        onChange(); draw();
      } });
      let extra = null;
      if (it.key === 'steps' && on) {
        const custom = !STEP_GOALS.includes(model.steps.goal);
        extra = h('div.mt-8', segmented([...STEP_GOALS, ...(custom ? [model.steps.goal] : [])].map((g) => ({ label: fmtNum(g), value: g })), model.steps.goal, (v) => { model.steps.goal = v; onChange(); draw(); }));
      }
      return h('div.toggle-row', h('div.t-text', h('b', it.label), h('span', it.desc), extra), sw);
    });
    root.append(h('div',
      h('div.row.wrap', { style: { gap: '8px', marginBottom: '6px' } },
        h('button.btn.sm', { type: 'button', onclick: () => { for (const it of TRACK_ITEMS) model.track[it.key] = ['steps', 'measure'].includes(it.key) ? (isOn(model.track[it.key]) ? model.track[it.key] : (started ? today : true)) : false; onChange(); draw(); } }, 'L’essentiel'),
        h('button.btn.sm', { type: 'button', onclick: () => { for (const it of TRACK_ITEMS) if (!isOn(model.track[it.key])) model.track[it.key] = started ? today : true; onChange(); draw(); } }, 'Tout suivre'),
        h('span.small.muted', 'Tes séances sont toujours suivies.')),
      rows));

    // ---- habitudes personnelles
    const active = model.habits.filter((x) => !x.until);
    const add = (label) => {
      const clean = String(label || '').trim().slice(0, 60);
      if (!clean) return;
      if (active.length >= MAX_HABITS) { toast(`${MAX_HABITS} habitudes au maximum : mieux vaut en tenir peu, mais chaque jour.`, 'err', 3500); return; }
      if (active.some((x) => x.label.toLowerCase() === clean.toLowerCase())) return;
      model.habits.push({ id: uid().slice(0, 8), label: clean, since: started ? today : null });
      onChange(); draw();
    };
    const remove = (hb) => {
      // déjà suivie les jours précédents : on garde l'historique, elle s'arrête hier
      if (started && (!hb.since || hb.since < today)) hb.until = addDays(today, -1);
      else model.habits.splice(model.habits.indexOf(hb), 1);
      onChange(); draw();
    };
    const inp = h('input', { type: 'text', placeholder: 'Ton habitude (ex. 20 pompes au réveil)', maxlength: 60, enterkeyhint: 'done' });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(inp.value); } });
    const ideas = HABIT_IDEAS.filter((i) => !active.some((x) => x.label === i));
    root.append(h('div',
      h('h4', 'Mes habitudes personnelles'),
      h('p.small.muted.mt-8', 'Facultatif. Elles s’ajoutent à ta checklist du jour, à cocher toi-même. Commence par une ou deux.'),
      active.length ? h('div.habit-list.mt-12', active.map((hb) => h('div.habit-item', h('span', hb.label), h('button.icon-btn', { type: 'button', 'aria-label': `Retirer ${hb.label}`, onclick: () => remove(hb) }, icon('x', 16))))) : null,
      h('div.row.mt-12', inp, h('button.btn', { type: 'button', onclick: () => add(inp.value) }, icon('plus', 16), 'Ajouter')),
      ideas.length && active.length < MAX_HABITS ? h('div.chips.mt-12', ideas.map((i) => h('button.chip', { type: 'button', onclick: () => add(i) }, '+ ' + i))) : null));
  };
  draw();
  return root;
}
