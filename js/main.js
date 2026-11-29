// Point d'entrée : navigation, mise en page, synchronisation, saisie rapide.
import { state, load, onChange, checkRemote, patchDay, put, pendingCount, updateSettings, importAll } from './store.js';
import { h, icon, clear, modal, toast, numberInput, scale, field } from './ui.js';
import { todayISO, fmtDate, fmtNum } from './util.js';
import { inProgram, START, END, configureProgram, isTracked, habitsOn } from './program.js';
import { setRenderer, requestRender } from './bus.js';
import { IS_LOCAL } from './config.js';
import { mountOnboarding } from './views/onboarding.js';

import * as Dashboard from './views/dashboard.js';
import * as Calendar from './views/calendar.js';
import * as Day from './views/day.js';
import * as Training from './views/training.js';
import * as Workout from './views/workout.js';
import * as RunView from './views/run.js';
import * as Nutrition from './views/nutrition.js';
import * as Body from './views/body.js';
import * as Perf from './views/performance.js';
import * as Stats from './views/stats.js';
import * as Settings from './views/settings.js';

const NAV = [
  { href: '#/', key: 'dashboard', label: 'Dashboard', icon: 'home' },
  { href: '#/calendrier', key: 'calendrier', label: 'Calendrier', icon: 'calendar' },
  { href: '#/entrainements', key: 'entrainements', label: 'Entraînements', icon: 'dumbbell' },
  { href: '#/nutrition', key: 'nutrition', label: 'Nutrition', icon: 'apple' },
  { href: '#/evolution', key: 'evolution', label: 'Évolution physique', icon: 'body' },
  { href: '#/performances', key: 'performances', label: 'Performances', icon: 'trophy' },
  { href: '#/stats', key: 'stats', label: 'Statistiques', icon: 'chart' },
  { href: '#/parametres', key: 'parametres', label: 'Paramètres', icon: 'settings' },
];

const ROUTES = [
  { re: /^\/?$/, nav: 'dashboard', view: Dashboard, title: 'Dashboard' },
  { re: /^\/calendrier(?:\/(\d{4}-\d{2}))?$/, nav: 'calendrier', view: Calendar, title: 'Calendrier', params: ['month'] },
  { re: /^\/jour\/(\d{4}-\d{2}-\d{2})$/, nav: 'calendrier', view: Day, title: 'Journée', params: ['date'] },
  { re: /^\/entrainements(?:\/(\d+))?$/, nav: 'entrainements', view: Training, title: 'Entraînements', params: ['week'] },
  { re: /^\/seance\/(\d{4}-\d{2}-\d{2})\/([A-Z]{2})$/, nav: 'entrainements', view: Workout, title: 'Séance', params: ['date', 'key'] },
  { re: /^\/course\/(\d{4}-\d{2}-\d{2})(?:\/([\w-]+))?$/, nav: 'performances', view: RunView, title: 'Activité', params: ['date', 'id'] },
  { re: /^\/nutrition(?:\/(\d{4}-\d{2}-\d{2}))?$/, nav: 'nutrition', view: Nutrition, title: 'Nutrition', params: ['date'] },
  { re: /^\/evolution$/, nav: 'evolution', view: Body, title: 'Évolution physique' },
  { re: /^\/performances(?:\/(muscu|course|velo|natation))?(?:\/([\w]+))?$/, nav: 'performances', view: Perf, title: 'Performances', params: ['tab', 'ex'] },
  { re: /^\/stats$/, nav: 'stats', view: Stats, title: 'Statistiques' },
  { re: /^\/parametres$/, nav: 'parametres', view: Settings, title: 'Paramètres' },
];

const main = document.getElementById('main');
let current = null;

function parseRoute() {
  const hash = decodeURIComponent(location.hash.replace(/^#/, '')) || '/';
  for (const r of ROUTES) {
    const m = hash.match(r.re);
    if (m) {
      const params = {};
      (r.params || []).forEach((p, i) => { if (m[i + 1]) params[p] = m[i + 1]; });
      return { ...r, params };
    }
  }
  return { ...ROUTES[0], params: {} };
}

function needsOnboarding() {
  const p = state.settings.profile;
  return !(p.startWeight > 0 && p.heightCm > 0) || state.settings.meta?.onboarding === 'program';
}

export function render({ keepScroll = false } = {}) {
  if (!state.ready) return;
  if (needsOnboarding()) {
    // premier lancement : questionnaire pas à pas (rien n'est enregistré avant la fin)
    ['sidebar', 'tabbar', 'topbar'].forEach((id) => clear(document.getElementById(id)));
    document.querySelector('.fab')?.remove();
    document.body.classList.add('onboarding');
    mountOnboarding(main, () => render());
    return;
  }
  document.body.classList.remove('onboarding');
  configureProgram(state.settings);
  const route = parseRoute();
  const y = window.scrollY;
  const same = current && current.re === route.re && JSON.stringify(current.params) === JSON.stringify(route.params);
  current = route;
  renderNav(route.nav);
  document.body.classList.toggle('no-fab', route.view === Workout);
  document.querySelector('.topbar-title') && (document.querySelector('.topbar-title').textContent = route.title);
  clear(main);
  const view = h('div.view');
  main.appendChild(view);
  try {
    route.view.render(view, route.params, { rerender: () => render({ keepScroll: true }) });
  } catch (e) {
    console.error(e);
    view.appendChild(h('div.card', h('h3', 'Erreur d’affichage'), h('p.muted', String(e.message || e))));
  }
  document.title = `${route.title} · Reborn`;
  if (keepScroll || same) window.scrollTo(0, y);
  else window.scrollTo(0, 0);
}

// ------------------------------------------------------------------ navigation
function renderNav(active) {
  const sb = document.getElementById('sidebar');
  clear(sb);
  sb.append(
    h('a.brand', { href: '#/' }, h('div.brand-mark', 'R'), h('div', h('div.brand-name', 'REBORN'), h('div.brand-sub', `${fmtDate.short(START)} → ${fmtDate.short(END)}`))),
    h('nav.nav', NAV.map((n) => h('a' + (n.key === active ? '.active' : ''), { href: n.href, title: n.label }, icon(n.icon, 20), h('span', n.label)))),
    h('div.sidebar-foot',
      h('button.btn.primary.quick-btn', { type: 'button', onclick: openQuickAdd, title: 'Saisie rapide' }, icon('plus', 18), h('span', 'Saisie rapide')),
      syncIndicator()),
  );
  const tb = document.getElementById('tabbar');
  clear(tb);
  const tabs = [NAV[0], NAV[1], NAV[2], NAV[3]];
  for (const n of tabs) tb.appendChild(h('a' + (n.key === active ? '.active' : ''), { href: n.href }, icon(n.icon, 22), n.key === 'entrainements' ? 'Séances' : n.label));
  const moreActive = ['evolution', 'performances', 'stats', 'parametres'].includes(active);
  tb.appendChild(h('button' + (moreActive ? '.active' : ''), { type: 'button', onclick: openMore }, icon('more', 22), 'Plus'));
  const top = document.getElementById('topbar');
  clear(top);
  top.append(h('a.brand', { href: '#/' }, h('div.brand-mark', 'R')), h('div.topbar-title', ''), syncIndicator(true));
  let fab = document.querySelector('.fab');
  if (!fab) {
    fab = h('button.fab', { type: 'button', 'aria-label': 'Saisie rapide', onclick: openQuickAdd }, icon('plus', 26));
    document.body.appendChild(fab);
  }
}

function syncIndicator(compact = false) {
  const st = state.sync.status;
  const pending = pendingCount();
  const cls = st === 'offline' ? 'offline' : pending ? 'saving' : '';
  const label = st === 'offline' ? (IS_LOCAL ? `Erreur d’enregistrement · ${pending} en attente` : `Hors ligne · ${pending} en attente`) : pending ? 'Enregistrement…' : IS_LOCAL ? 'Enregistré sur l’appareil' : 'Données enregistrées';
  return h('div.sync' + (cls ? '.' + cls : ''), { title: label, 'aria-live': 'polite' }, h('span.sync-dot'), compact ? null : h('span.sync-label', label));
}

function refreshSync() {
  document.querySelectorAll('.sync').forEach((n) => {
    const compact = !n.querySelector('.sync-label');
    n.replaceWith(syncIndicator(compact));
  });
}

function openMore() {
  const items = NAV.slice(4);
  const m = modal({
    title: 'Plus',
    body: h('div.stack', items.map((n) => h('a.btn.block', { href: n.href, style: { justifyContent: 'flex-start' }, onclick: () => m.close() }, icon(n.icon, 20), n.label))),
  });
}

// ------------------------------------------------------------------ saisie rapide
export function openQuickAdd() {
  const date = todayISO();
  const day = state.days.get(date) || {};
  const body = state.body.get(date) || {};
  const save = (changes) => { patchDay(date, changes); toast('Enregistré'); };
  let waterOut;
  const water = () => (state.days.get(date)?.waterMl || 0);
  const addWater = (ml) => {
    const v = Math.max(0, water() + ml);
    patchDay(date, { waterMl: v });
    waterOut.textContent = `${fmtNum(v / 1000, 2)} L`;
  };
  const tr = (k) => isTracked(state.settings, k, date);
  const habits = habitsOn(state.settings, date);
  const habitRow = (hb) => {
    const key = 'h:' + hb.id;
    const btn = h('button.check' + (state.days.get(date)?.checks?.[key] ? '.done' : ''), { type: 'button', onclick: () => {
      const cur = state.days.get(date) || { date };
      const checks = { ...(cur.checks || {}) };
      if (checks[key]) delete checks[key]; else checks[key] = true;
      patchDay(date, { checks });
      btn.classList.toggle('done', !!checks[key]);
    } }, h('span.check-box', icon('check', 16)), h('span.check-label', hb.label));
    return btn;
  };
  const content = h('div.stack',
    h('p.muted.small', `${fmtDate.long(date)}${inProgram(date) ? '' : ' (hors programme)'} · chaque champ est enregistré dès que tu le quittes.`),
    habits.length && inProgram(date) ? h('div.checklist', habits.map(habitRow)) : null,
    h('div.fields',
      tr('steps') ? field('Pas', numberInput({ value: day.steps, inputmode: 'numeric', placeholder: String(state.settings.steps.goal), onChange: (v) => save({ steps: v === null ? undefined : Math.round(v) }) })) : null,
      field('Poids du matin', numberInput({ value: body.weight, unit: 'kg', placeholder: 'kg', onChange: (v) => { put('body', date, { ...(state.body.get(date) || { date }), date, weight: v ?? undefined }); toast('Poids enregistré'); } })),
    ),
    tr('water') ? h('div.field', h('span.field-label', 'Eau'),
      h('div.row.wrap', waterOut = h('b', `${fmtNum(water() / 1000, 2)} L`),
        h('div.water-btns', [250, 500, 750].map((ml) => h('button.btn.sm', { type: 'button', onclick: () => addWater(ml) }, `+${ml} ml`)), h('button.btn.sm.ghost', { type: 'button', onclick: () => addWater(-250) }, '−250')))) : null,
    h('div.fields',
      tr('nutrition') ? field('Calories (total du jour)', numberInput({ value: day.kcalIn, inputmode: 'numeric', unit: 'kcal', onChange: (v) => save({ kcalIn: v === null ? undefined : Math.round(v) }) }), 'Ignoré si tu détailles tes aliments') : null,
      tr('nutrition') ? field('Protéines', numberInput({ value: day.protein, unit: 'g', onChange: (v) => save({ protein: v ?? undefined }) })) : null,
      field('Sommeil', numberInput({ value: day.sleepH, unit: 'h', placeholder: '7,5', onChange: (v) => save({ sleepH: v ?? undefined }) })),
    ),
    h('div.field', h('span.field-label', 'Fatigue (1 = en forme, 5 = épuisé)'), scale({ value: day.fatigue, onChange: (v) => save({ fatigue: v ?? undefined }), ariaLabel: 'Fatigue' })),
  );
  modal({
    title: 'Saisie rapide',
    body: content,
    onClose: () => render({ keepScroll: true }),
    actions: [{ label: 'Ouvrir ma journée', onClick: () => { location.hash = '#/jour/' + (inProgram(date) ? date : START); } }, { label: 'Terminé', primary: true }],
  });
}

// ------------------------------------------------------------------ accès protégé
function renderLock() {
  clear(main);
  let inp;
  main.appendChild(h('div.lock-screen.card',
    h('div.brand-mark', { style: { margin: '0 auto 14px' } }, 'R'),
    h('h2', 'Accès protégé'),
    h('p.muted', 'Ce téléphone doit être autorisé une première fois. Ouvre le lien affiché dans la fenêtre du serveur Reborn sur ton PC, ou saisis la clé d’accès :'),
    h('div.row.mt-12', inp = h('input', { type: 'text', placeholder: 'clé d’accès', autocapitalize: 'off', autocomplete: 'off' }),
      h('button.btn.primary', { type: 'button', onclick: () => { if (inp.value.trim()) location.href = '/auth?key=' + encodeURIComponent(inp.value.trim()); } }, 'Valider')),
  ));
}

// ------------------------------------------------------------------ démarrage
async function boot() {
  try {
    await load();
  } catch (e) {
    if (e.status === 401) { renderLock(); return; }
    clear(main);
    main.appendChild(IS_LOCAL
      ? h('div.lock-screen.card', h('h2', 'Stockage indisponible'),
        h('p.muted', `Reborn n’arrive pas à ouvrir le stockage de l’appareil (${e.message}). En navigation privée, le stockage est désactivé : ouvre l’application depuis l’écran d’accueil ou un onglet normal.`),
        h('button.btn.primary.mt-12', { type: 'button', onclick: () => location.reload() }, 'Réessayer'))
      : h('div.lock-screen.card', h('h2', 'Serveur injoignable'),
        h('p.muted', 'Reborn n’arrive pas à joindre le serveur local. Vérifie que la fenêtre « Lancer Reborn » est ouverte sur ton PC et que ton téléphone est sur le même Wi-Fi.'),
        h('button.btn.primary.mt-12', { type: 'button', onclick: () => location.reload() }, 'Réessayer')));
    return;
  }
  render();
}

// Version iPhone : fonctionnement hors ligne (cache des fichiers de l'application).
if (IS_LOCAL && 'serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'activated' && navigator.serviceWorker.controller) toast('Nouvelle version installée : elle sera active à la prochaine ouverture.', 'ok', 5000);
        });
      });
    }).catch((e) => console.warn('Service worker non enregistré', e));
  });
}

window.addEventListener('hashchange', () => render());
setRenderer(render);
onChange((kind) => {
  if (kind === 'sync' || kind === 'local') refreshSync();
  if (kind === 'auth') renderLock();
  if (kind === 'remote') requestRender();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && state.ready) checkRemote(); });
setInterval(() => { if (!document.hidden && state.ready) checkRemote(); }, 30000);
// changement de jour pendant que l'application est ouverte
let lastDay = todayISO();
setInterval(() => { const t = todayISO(); if (t !== lastDay) { lastDay = t; render({ keepScroll: true }); } }, 60000);

boot();
