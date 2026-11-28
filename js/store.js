// Stockage : état en mémoire + persistance via un « backend » :
//  - version PC : serveur local (SQLite) ;
//  - version iPhone : base IndexedDB de l'appareil.
// Chaque modification passe par une file d'attente persistée (localStorage) :
// si le Wi-Fi coupe pendant une saisie sur le téléphone, rien n'est perdu.

import { withDefaults, SEED_FOODS } from './nutrition.js';
import { MODE } from './config.js';
import { createServerBackend } from './backend-server.js';
import { createLocalBackend } from './backend-local.js';

const COLLS = ['days', 'foodlog', 'foods', 'workouts', 'runs', 'body', 'photos'];
const OUTBOX_KEY = MODE === 'local' ? 'reborn_outbox_local_v1' : 'reborn_outbox_v1';

export const state = {
  ready: false,
  rev: 0,
  mode: MODE,
  settings: withDefaults(null),
  settingsSaved: false,
  days: new Map(), foodlog: new Map(), foods: new Map(), workouts: new Map(), runs: new Map(), body: new Map(), photos: new Map(),
  sync: { status: 'idle', pending: 0, error: null, lastOk: null },
  authRequired: false,
};

const listeners = new Set();
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit(kind) {
  for (const fn of listeners) {
    try { fn(kind); } catch (e) { console.error(e); }
  }
}

const backend = MODE === 'local'
  ? createLocalBackend()
  : createServerBackend({ onAuth: () => { state.authRequired = true; emit('auth'); } });
export { backend };

// ------------------------------------------------------------------ file d'attente
function readOutbox() {
  try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]'); } catch { return []; }
}
function writeOutbox(ob) {
  try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(ob)); } catch { /* stockage indisponible : on garde en mémoire */ }
  memOutbox = ob;
}
let memOutbox = readOutbox();
function outbox() { return memOutbox; }

function enqueue(op) {
  const ob = outbox().filter((o) => !(o.coll === op.coll && o.id === op.id));
  ob.push(op);
  writeOutbox(ob);
  state.sync.pending = ob.length;
  scheduleFlush(0);
}

let flushing = false;
let flushTimer = null;
function scheduleFlush(ms) {
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, ms);
}

export async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    while (outbox().length) {
      const op = outbox()[0];
      state.sync.status = 'saving';
      emit('sync');
      let data;
      try {
        data = op.op === 'put' ? await backend.put(op.coll, op.id, op.doc) : await backend.del(op.coll, op.id);
      } catch (e) {
        if (e.status && e.status >= 400 && e.status < 500 && e.status !== 401) {
          console.error('Opération rejetée', op, e);
          writeOutbox(outbox().slice(1)); // donnée invalide : on l'écarte
          state.sync.error = e.message;
          continue;
        }
        throw e;
      }
      if (data?.rev) state.rev = data.rev;
      writeOutbox(outbox().slice(1));
    }
    state.sync = { status: 'ok', pending: 0, error: null, lastOk: Date.now() };
    emit('sync');
  } catch (e) {
    state.sync.status = 'offline';
    state.sync.pending = outbox().length;
    state.sync.error = e.message;
    emit('sync');
    scheduleFlush(5000);
  } finally {
    flushing = false;
  }
}

window.addEventListener('online', () => scheduleFlush(0));

// ------------------------------------------------------------------ chargement
function applyState(data) {
  state.rev = data.rev;
  const c = data.collections || {};
  for (const coll of COLLS) {
    const m = new Map();
    for (const d of c[coll] || []) m.set(d.id, d);
    state[coll] = m;
  }
  const s = (c.settings || []).find((d) => d.id === 'main');
  state.settings = withDefaults(s || null);
  state.settingsSaved = !!s;
  // les opérations encore en attente priment sur l'état enregistré
  for (const op of outbox()) {
    if (op.coll === 'settings') { if (op.op === 'put') { state.settings = withDefaults(op.doc); state.settingsSaved = true; } continue; }
    if (!state[op.coll]) continue;
    if (op.op === 'put') state[op.coll].set(op.id, { ...op.doc, id: op.id });
    else state[op.coll].delete(op.id);
  }
}

export async function load() {
  await backend.init();
  await flush();
  const data = await backend.state();
  applyState(data);
  state.authRequired = false;
  if (!state.settingsSaved) {
    // premier lancement : paramètres par défaut (tes données de départ réelles)
    saveSettings(state.settings);
    if (state.foods.size === 0) for (const f of SEED_FOODS) put('foods', f.id, f);
  }
  state.ready = true;
  emit('load');
}

// Vérifie si les données ont changé ailleurs (téléphone <-> PC).
export async function checkRemote() {
  if (MODE === 'local' || outbox().length) return false;
  try {
    const rev = await backend.rev();
    if (rev !== state.rev) {
      applyState(await backend.state());
      emit('remote');
      return true;
    }
  } catch { /* hors ligne */ }
  return false;
}

async function reloadAll() {
  writeOutbox([]);
  applyState(await backend.state());
  emit('remote');
}

// ------------------------------------------------------------------ écriture
export function put(coll, id, doc) {
  const clean = JSON.parse(JSON.stringify(doc));
  delete clean.updatedAt;
  clean.id = id;
  state[coll].set(id, clean);
  enqueue({ op: 'put', coll, id, doc: clean, t: Date.now() });
  emit('local');
  return clean;
}

export function patch(coll, id, changes, base = {}) {
  const cur = state[coll].get(id) || { ...base };
  const next = { ...cur, ...changes };
  for (const [k, v] of Object.entries(changes)) if (v === undefined) delete next[k];
  return put(coll, id, next);
}

export function remove(coll, id) {
  state[coll].delete(id);
  enqueue({ op: 'del', coll, id, t: Date.now() });
  emit('local');
}

export function saveSettings(s) {
  state.settings = withDefaults(s);
  state.settingsSaved = true;
  const doc = JSON.parse(JSON.stringify(state.settings));
  enqueue({ op: 'put', coll: 'settings', id: 'main', doc, t: Date.now() });
  emit('local');
}

export function updateSettings(fn) {
  const s = JSON.parse(JSON.stringify(state.settings));
  fn(s);
  saveSettings(s);
}

export function patchDay(date, changes) {
  return patch('days', date, changes, { date });
}

// ------------------------------------------------------------------ photos & administration
export async function uploadPhoto(p) {
  const data = await backend.uploadPhoto(p);
  state.photos.set(data.doc.id, data.doc);
  state.rev = data.rev;
  emit('local');
  return data.doc;
}
export async function deletePhoto(id) {
  const data = await backend.deletePhoto(id);
  state.photos.delete(id);
  state.rev = data.rev;
  emit('local');
}
export function photoSrc(doc) {
  return backend.photoSrc(doc);
}
export async function serverInfo() {
  return backend.info();
}
export async function importAll(data) {
  await flush();
  const res = await backend.importAll(data);
  await reloadAll();
  return res;
}
export async function resetAll() {
  await flush();
  const res = await backend.reset();
  writeOutbox([]);
  await load();
  return res;
}
export async function ingest(source, records) {
  await flush();
  const res = await backend.ingest(source, records);
  applyState(await backend.state());
  emit('remote');
  return res;
}
export async function backupNow() {
  await flush();
  return backend.backup();
}
export async function exportJson() {
  await flush();
  const r = await backend.exportJson();
  if (r !== 'cancelled') updateSettings((s) => { s.meta = { ...(s.meta || {}), lastExportAt: new Date().toISOString() }; });
  return r;
}
export async function exportZip() {
  await flush();
  return backend.exportZip();
}
export async function listSnapshots() {
  return backend.snapshots();
}
export async function restoreSnapshot(id) {
  await flush();
  const res = await backend.restoreSnapshot(id);
  await reloadAll();
  return res;
}
export function pendingCount() {
  return outbox().length;
}

// ------------------------------------------------------------------ index utiles
export function foodByDate() {
  const m = new Map();
  for (const f of state.foodlog.values()) {
    if (!m.has(f.date)) m.set(f.date, []);
    m.get(f.date).push(f);
  }
  return m;
}
export function runsByDate() {
  const m = new Map();
  for (const r of state.runs.values()) {
    if (!m.has(r.date)) m.set(r.date, []);
    m.get(r.date).push(r);
  }
  return m;
}
export function workoutsByDate() {
  const m = new Map();
  for (const w of state.workouts.values()) {
    if (!m.has(w.date)) m.set(w.date, []);
    m.get(w.date).push(w);
  }
  return m;
}
