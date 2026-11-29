// Questionnaire de départ : une question par écran, tout ce dont l'application
// a besoin pour construire le programme, les calories et le suivi.
// Aucune donnée n'est enregistrée avant la dernière étape.
import { state, updateSettings, importAll } from '../store.js';
import { h, icon, toast, numberInput, field, segmented } from '../ui.js';
import { withDefaults } from '../nutrition.js';
import { todayISO } from '../util.js';
import { programForm, applyFormRefs } from './programsetup.js';
import { trackingEditor, defaultTrack } from './tracking.js';

let wizard = null; // conservé entre deux rendus tant que le questionnaire n'est pas terminé

export function mountOnboarding(main, onDone) {
  if (!wizard) wizard = build(onDone);
  if (wizard.el.parentNode !== main) { main.replaceChildren(wizard.el); window.scrollTo(0, 0); }
}

function build(onDone) {
  const draft = withDefaults(JSON.parse(JSON.stringify(state.settings)));
  const p = draft.profile;
  const model = { track: null, habits: [], steps: { goal: draft.steps.goal || 10000 } };
  let trackTouched = false;
  const form = programForm(draft, { fresh: true });
  const sec = Object.fromEntries(form.sections.map((s) => [s.key, s]));

  // ---------------------------------------------------------------- étape : bienvenue
  const nameInp = h('input', { type: 'text', placeholder: 'Ton prénom (facultatif)', maxlength: 30, autocomplete: 'given-name', value: p.name || '' });
  nameInp.addEventListener('change', () => { p.name = nameInp.value.trim() || null; });
  const fileInp = h('input', { type: 'file', accept: '.json,application/json', class: 'hidden' });
  fileInp.addEventListener('change', async () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.collections) throw new Error('fichier non reconnu');
      await importAll(data);
      toast('Sauvegarde restaurée');
      wizard = null;
      onDone();
    } catch (e) { toast('Import impossible : ' + e.message, 'err', 4000); }
  });
  const welcome = h('div.stack',
    h('p.text2', 'Reborn construit ton programme sur mesure : tes séances, tes calories et ton suivi quotidien, selon tes objectifs et ton emploi du temps.'),
    h('div.guide-steps',
      h('div.guide-step', h('b', icon('check', 16), '2 minutes'), 'Quelques questions simples, une par écran.'),
      h('div.guide-step', h('b', icon('calendar', 16), 'Un plan clair'), 'Chaque jour, tu sais exactement quoi faire.'),
      h('div.guide-step', h('b', icon('edit', 16), 'Tout se modifie'), 'Tu peux changer chaque réponse plus tard dans Paramètres.')),
    field('Comment t’appelles-tu ?', nameInp),
    h('p.small.muted', 'Tes données restent sur ton appareil. Rien n’est envoyé sur internet.'),
    h('button.btn.sm.ghost', { type: 'button', onclick: () => fileInp.click() }, icon('upload', 16), 'J’ai déjà une sauvegarde à restaurer'), fileInp);

  // ---------------------------------------------------------------- étape : toi
  const sexBox = h('div');
  const drawSex = () => sexBox.replaceChildren(segmented([{ label: 'Homme', value: 'H' }, { label: 'Femme', value: 'F' }, { label: 'Ne pas préciser', value: '' }], p.sex || '', (v) => { p.sex = v || null; drawSex(); }));
  drawSex();
  const you = h('div.stack',
    h('p.text2', 'Ces mesures servent de point de départ pour tes calories, tes courbes et tes objectifs.'),
    h('div.fields',
      field('Taille', numberInput({ value: p.heightCm, unit: 'cm', inputmode: 'numeric', onChange: (x) => { p.heightCm = x; } })),
      field('Poids actuel', numberInput({ value: p.startWeight, unit: 'kg', onChange: (x) => { p.startWeight = x; p.refWeight = x; } })),
      field('Âge', numberInput({ value: p.age, unit: 'ans', inputmode: 'numeric', onChange: (x) => { p.age = x ? Math.round(x) : null; } }), 'Conseillé : calories plus précises'),
      field('Masse grasse', numberInput({ value: p.startBf, unit: '%', onChange: (x) => { p.startBf = x || null; p.refBf = x || null; } }), 'Facultatif, si ta balance la donne')),
    h('div.field', h('span.field-label', 'Sexe'), sexBox, h('span.field-hint', 'Sert uniquement au calcul du métabolisme.')));
  const checkYou = () => {
    if (!(p.heightCm > 100 && p.heightCm < 250)) return 'Indique ta taille en centimètres.';
    if (!(p.startWeight > 30 && p.startWeight < 300)) return 'Indique ton poids en kilos.';
    if (p.age && (p.age < 12 || p.age > 100)) return 'Vérifie ton âge.';
    if (p.startBf && (p.startBf < 3 || p.startBf > 60)) return 'Vérifie ta masse grasse (en %), ou laisse vide.';
    // avec l'âge et le sexe, on utilise la formule la plus fiable sans masse grasse
    draft.nutrition.formula = !p.startBf && p.age && p.sex ? 'mifflin' : 'katch';
    return null;
  };

  // ---------------------------------------------------------------- étape : suivi et habitudes
  const trackBox = h('div');
  const prepareTrack = () => {
    const v = form.getValue();
    const body = v?.program?.body || 'perte';
    if (!model.track || !trackTouched) model.track = defaultTrack(body);
    trackBox.replaceChildren(
      h('p.text2', 'Choisis ce que tu veux suivre chaque jour. Moins il y en a, plus c’est facile de tenir : tu pourras en ajouter plus tard.'),
      trackingEditor(model, { today: todayISO(), started: false, onChange: () => { trackTouched = true; } }));
  };

  // ---------------------------------------------------------------- étapes
  const steps = [
    { title: `Bienvenue${p.name ? ' ' + p.name : ''} !`, el: welcome, check: () => null },
    { title: 'Parle-moi de toi', el: you, check: checkYou, leave: () => form.refresh() },
    { title: 'Ton objectif physique', el: sec.body.el, check: sec.body.check },
    { title: 'Ton objectif sportif', el: sec.goal.el, check: sec.goal.check },
    { title: 'Tes séances', el: sec.sports.el, check: sec.sports.check },
    { title: 'Ta musculation', el: sec.lift.el, check: sec.lift.check },
    { title: 'Ton organisation', el: sec.org.el, check: sec.org.check },
    { title: 'Ton suivi au quotidien', el: trackBox, check: () => null, enter: prepareTrack },
    { title: 'Ton programme est prêt', el: sec.preview.el, check: sec.preview.check, enter: () => form.refresh(), last: true },
  ];
  let i = 0;
  const bar = h('div');
  const count = h('span.wizard-count');
  const title = h('h2');
  const body = h('div.wizard-body');
  const back = h('button.btn', { type: 'button', onclick: () => go(i - 1) }, icon('chevronL', 16), 'Retour');
  const next = h('button.btn.primary', { type: 'button', onclick: () => advance() });
  const el = h('div.view', h('div.card.wizard',
    h('div.wizard-top', h('div.brand-mark', 'R'), h('div.wizard-progress', bar), count),
    title, body,
    h('div.wizard-nav', back, next)));

  function go(n) {
    i = Math.max(0, Math.min(steps.length - 1, n));
    const st = steps[i];
    st.enter?.();
    bar.style.width = `${Math.round(((i + 1) / steps.length) * 100)}%`;
    count.textContent = `${i + 1} / ${steps.length}`;
    title.textContent = i === 0 ? `Bienvenue${p.name ? ' ' + p.name : ''} !` : st.title;
    body.replaceChildren(st.el);
    back.classList.toggle('hidden', i === 0);
    next.replaceChildren(...(st.last ? [icon('check', 18), 'Créer mon programme'] : i === 0 ? ['Commencer'] : ['Continuer', icon('chevronR', 16)]));
    window.scrollTo(0, 0);
  }
  function advance() {
    document.activeElement?.blur?.();
    const st = steps[i];
    const err = st.check?.();
    if (err) { toast(err, 'err', 3500); return; }
    st.leave?.();
    if (!st.last) { go(i + 1); return; }
    const v = form.getValue();
    if (v?.error) { toast(v.error, 'err', 3500); return; }
    if (!v) { toast('Corrige d’abord les points signalés en rouge', 'err'); return; }
    if (!model.track) model.track = defaultTrack(v.program.body);
    updateSettings((s) => {
      s.profile = { ...s.profile, name: p.name || null, heightCm: p.heightCm, startWeight: p.startWeight, refWeight: p.startWeight, startBf: p.startBf || null, refBf: p.startBf || null, age: p.age || null, sex: p.sex || null };
      s.nutrition.formula = draft.nutrition.formula;
      s.steps = { ...s.steps, goal: model.steps.goal };
      s.track = { ...model.track };
      s.habits = model.habits.map((x) => ({ ...x }));
      applyFormRefs(s, v, todayISO(), { fresh: true });
      s.meta = { ...(s.meta || {}), guide: true };
      delete s.meta.onboarding;
    });
    wizard = null;
    toast(`Programme créé${p.name ? ', ' + p.name : ''} : c’est parti !`);
    location.hash = '#/';
    onDone();
  }
  go(0);
  return { el };
}
