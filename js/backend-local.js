// Stockage sur l'appareil (version iPhone) : IndexedDB, sans serveur.
// Mêmes collections et même format d'export que la version PC, pour pouvoir
// passer de l'une à l'autre avec un simple fichier de sauvegarde.

import { toCsv, workoutsSetsCsv, makeZip, saveFile, blobToDataURL, dataURLToBlob } from './exporter.js';

const DB_NAME = 'reborn';
const DB_VERSION = 1;
const COLLECTIONS = ['settings', 'days', 'foodlog', 'foods', 'workouts', 'runs', 'body', 'photos'];
const ID_RE = /^[A-Za-z0-9_\-:.]{1,100}$/;
const SNAPSHOTS_KEPT = 14;

function req(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction annulée'));
  });
}
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function stamp() {
  return new Date().toISOString().slice(0, 19);
}

export function createLocalBackend() {
  let db = null;
  const urls = new Map(); // photo id -> object URL

  async function open() {
    if (db) return db;
    db = await new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs', { keyPath: 'k' });
        if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs');
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
        if (!d.objectStoreNames.contains('snapshots')) d.createObjectStore('snapshots', { keyPath: 'id' });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error || new Error('Stockage indisponible'));
      r.onblocked = () => reject(new Error('Stockage bloqué : ferme les autres onglets Reborn'));
    });
    return db;
  }

  async function bump(tx) {
    const meta = tx.objectStore('meta');
    const rev = ((await req(meta.get('rev'))) || 0) + 1;
    meta.put(rev, 'rev');
    return rev;
  }

  async function allDocs() {
    const d = await open();
    const rows = await req(d.transaction('docs').objectStore('docs').getAll());
    const out = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
    for (const r of rows) if (out[r.coll]) out[r.coll].push({ ...r.data, id: r.id });
    return out;
  }

  async function loadPhotoUrls() {
    const d = await open();
    const tx = d.transaction('blobs');
    const store = tx.objectStore('blobs');
    const keys = await req(store.getAllKeys());
    for (const k of keys) {
      if (urls.has(k)) continue;
      const blob = await req(store.get(k));
      if (blob) urls.set(k, URL.createObjectURL(blob));
    }
  }

  async function snapshot(label) {
    const d = await open();
    const collections = await allDocs();
    const tx = d.transaction('snapshots', 'readwrite');
    const s = tx.objectStore('snapshots');
    s.put({ id: `${stamp()}_${label}`, label, createdAt: new Date().toISOString(), counts: Object.fromEntries(Object.entries(collections).map(([k, v]) => [k, v.length])), collections });
    await txDone(tx);
    const tx2 = d.transaction('snapshots', 'readwrite');
    const s2 = tx2.objectStore('snapshots');
    const keys = (await req(s2.getAllKeys())).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - SNAPSHOTS_KEPT))) s2.delete(k);
    await txDone(tx2);
  }

  async function replaceAll(collections, photoData) {
    const d = await open();
    const tx = d.transaction(['docs', 'blobs', 'meta'], 'readwrite');
    const docs = tx.objectStore('docs');
    const blobs = tx.objectStore('blobs');
    docs.clear();
    if (photoData !== undefined) blobs.clear();
    const now = stamp();
    for (const [coll, list] of Object.entries(collections || {})) {
      if (!COLLECTIONS.includes(coll) || !Array.isArray(list)) continue;
      for (const doc of list) {
        if (!doc || !ID_RE.test(String(doc.id || ''))) continue;
        docs.put({ k: `${coll}|${doc.id}`, coll, id: String(doc.id), data: { ...doc, updatedAt: doc.updatedAt || now } });
      }
    }
    const rev = await bump(tx);
    await txDone(tx);
    if (photoData) {
      for (const [id, dataUrl] of Object.entries(photoData)) {
        try {
          const blob = await dataURLToBlob(dataUrl);
          const t2 = d.transaction('blobs', 'readwrite');
          t2.objectStore('blobs').put(blob, id);
          await txDone(t2);
        } catch { /* photo illisible ignorée */ }
      }
    }
    for (const u of urls.values()) URL.revokeObjectURL(u);
    urls.clear();
    await loadPhotoUrls();
    return { ok: true, rev };
  }

  async function exportData(withPhotos) {
    const d = await open();
    const collections = await allDocs();
    const rev = (await req(d.transaction('meta').objectStore('meta').get('rev'))) || 0;
    const data = { rev, collections, exportedAt: stamp(), app: 'Reborn (iPhone)' };
    if (withPhotos) {
      data.photoData = {};
      const store = d.transaction('blobs').objectStore('blobs');
      const keys = await req(store.getAllKeys());
      for (const k of keys) {
        const blob = await req(d.transaction('blobs').objectStore('blobs').get(k));
        if (blob) data.photoData[k] = await blobToDataURL(blob);
      }
    }
    return data;
  }

  return {
    mode: 'local',
    async init() {
      await open();
      try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* non supporté */ }
      // copie de sécurité interne quotidienne
      const d = await open();
      const keys = await req(d.transaction('snapshots').objectStore('snapshots').getAllKeys());
      const has = await req(d.transaction('docs').objectStore('docs').count());
      const t = today();
      if (has && !keys.some((k) => String(k).startsWith(t))) await snapshot('auto');
      await loadPhotoUrls();
    },
    async state() {
      const d = await open();
      const rev = (await req(d.transaction('meta').objectStore('meta').get('rev'))) || 0;
      return { rev, collections: await allDocs() };
    },
    async rev() {
      const d = await open();
      return (await req(d.transaction('meta').objectStore('meta').get('rev'))) || 0;
    },
    async put(coll, id, doc) {
      if (!COLLECTIONS.includes(coll) || !ID_RE.test(id)) throw Object.assign(new Error('Document invalide'), { status: 400 });
      const d = await open();
      const tx = d.transaction(['docs', 'meta'], 'readwrite');
      const data = { ...doc, id, updatedAt: stamp() };
      tx.objectStore('docs').put({ k: `${coll}|${id}`, coll, id, data });
      const rev = await bump(tx);
      await txDone(tx);
      return { ok: true, rev, doc: data };
    },
    async del(coll, id) {
      const d = await open();
      const tx = d.transaction(['docs', 'meta'], 'readwrite');
      tx.objectStore('docs').delete(`${coll}|${id}`);
      const rev = await bump(tx);
      await txDone(tx);
      return { ok: true, rev };
    },
    async uploadPhoto({ date, view, dataUrl, w, h }) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !['face', 'profil', 'dos'].includes(view)) throw new Error('Photo invalide');
      const blob = await dataURLToBlob(dataUrl);
      const rnd = Math.random().toString(16).slice(2, 8);
      const id = `${date}_${view}_${rnd}`;
      const d = await open();
      const t1 = d.transaction('blobs', 'readwrite');
      t1.objectStore('blobs').put(blob, id);
      await txDone(t1);
      urls.set(id, URL.createObjectURL(blob));
      const res = await this.put('photos', id, { date, view, file: `${id}.jpg`, bytes: blob.size, w, h });
      return { ok: true, rev: res.rev, doc: res.doc };
    },
    async deletePhoto(id) {
      const d = await open();
      const t1 = d.transaction('blobs', 'readwrite');
      t1.objectStore('blobs').delete(id);
      await txDone(t1);
      if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
      return this.del('photos', id);
    },
    photoSrc: (doc) => urls.get(doc.id) || '',
    async info() {
      let estimate = null, persisted = null;
      try { estimate = await navigator.storage?.estimate?.(); } catch { /* */ }
      try { persisted = await navigator.storage?.persisted?.(); } catch { /* */ }
      const d = await open();
      const snaps = await req(d.transaction('snapshots').objectStore('snapshots').getAllKeys());
      return { mode: 'local', version: '1.4.0', usage: estimate?.usage ?? null, quota: estimate?.quota ?? null, persisted, snapshots: snaps.length, standalone: window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true };
    },
    async importAll(data) {
      if (!data?.collections) throw new Error('Fichier non reconnu');
      await snapshot('avant-import');
      return replaceAll(data.collections, data.photoData || undefined);
    },
    async reset() {
      await snapshot('avant-reinitialisation');
      const r = await replaceAll({}, {});
      return { ...r, backup: 'copie interne avant réinitialisation' };
    },
    async ingest(source, records) {
      const allowed = { steps: 'int', kcalWatchTotal: 'int', restingHr: 'int', sleepH: 'float', waterMl: 'int' };
      let updated = 0;
      const all = await allDocs();
      const days = new Map(all.days.map((x) => [x.id, x]));
      for (const rec of records || []) {
        if (!rec || !/^\d{4}-\d{2}-\d{2}$/.test(rec.date)) continue;
        const day = { ...(days.get(rec.date) || { date: rec.date }) };
        const sources = { ...(day.sources || {}) };
        let changed = false;
        for (const [f, kind] of Object.entries(allowed)) {
          const v = parseFloat(String(rec[f] ?? '').replace(/\s/g, '').replace(',', '.'));
          if (!Number.isFinite(v)) continue;
          day[f] = kind === 'int' ? Math.round(v) : Math.round(v * 10) / 10;
          sources[f] = String(source || 'import').slice(0, 40);
          changed = true;
        }
        if (changed) { day.sources = sources; delete day.id; await this.put('days', rec.date, day); updated++; }
      }
      return { ok: true, updated, rev: await this.rev() };
    },
    async backup() {
      await snapshot('manuel');
      return { ok: true, file: 'copie interne' };
    },
    async snapshots() {
      const d = await open();
      const all = await req(d.transaction('snapshots').objectStore('snapshots').getAll());
      return all.map((s) => ({ id: s.id, label: s.label, createdAt: s.createdAt, counts: s.counts })).sort((a, b) => (a.id < b.id ? 1 : -1));
    },
    async restoreSnapshot(id) {
      const d = await open();
      const s = await req(d.transaction('snapshots').objectStore('snapshots').get(id));
      if (!s) throw new Error('Copie introuvable');
      await snapshot('avant-restauration');
      return replaceAll(s.collections); // les photos (fichiers) sont conservées
    },
    async exportJson() {
      const data = await exportData(true);
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      return saveFile(blob, `reborn-sauvegarde-${today()}.json`);
    },
    async exportZip() {
      const data = await exportData(false);
      const files = [{ name: 'reborn.json', data: JSON.stringify(data, null, 1) }];
      for (const [coll, docs] of Object.entries(data.collections)) if (docs.length) files.push({ name: `csv/${coll}.csv`, data: toCsv(docs) });
      if (data.collections.workouts.length) files.push({ name: 'csv/series_musculation.csv', data: workoutsSetsCsv(data.collections.workouts) });
      const d = await open();
      const keys = await req(d.transaction('blobs').objectStore('blobs').getAllKeys());
      for (const k of keys) {
        const blob = await req(d.transaction('blobs').objectStore('blobs').get(k));
        if (blob) files.push({ name: `photos/${k}.jpg`, data: new Uint8Array(await blob.arrayBuffer()) });
      }
      files.push({ name: 'LISEZMOI.txt', data: 'Export Reborn (iPhone). csv/ = tableaux lisibles dans Excel (separateur ;). photos/ = photos de progression. Pour restaurer, utilise plutot le fichier de sauvegarde JSON.\n' });
      return saveFile(makeZip(files), `reborn-export-${today()}.zip`);
    },
  };
}
