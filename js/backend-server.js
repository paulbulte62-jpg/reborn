// Stockage sur le serveur local du PC (SQLite), via l'API JSON de server.py.

export function createServerBackend({ onAuth } = {}) {
  async function api(method, path, body) {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (res.status === 401) {
      onAuth?.();
      throw Object.assign(new Error('Accès non autorisé'), { status: 401 });
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || `Erreur ${res.status}`), { status: res.status });
    return data;
  }
  const link = (href) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = '';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  return {
    mode: 'server',
    async init() {},
    state: () => api('GET', '/api/state'),
    rev: async () => (await api('GET', '/api/rev')).rev,
    put: (coll, id, doc) => api('PUT', `/api/doc/${coll}/${encodeURIComponent(id)}`, { doc }),
    del: (coll, id) => api('DELETE', `/api/doc/${coll}/${encodeURIComponent(id)}`),
    uploadPhoto: (p) => api('POST', '/api/photos', p),
    deletePhoto: (id) => api('DELETE', `/api/doc/photos/${encodeURIComponent(id)}`),
    photoSrc: (doc) => `photos/${encodeURIComponent(doc.file)}`,
    info: () => api('GET', '/api/info'),
    importAll: (data) => api('POST', '/api/import', { confirm: 'REMPLACER', data }),
    reset: () => api('POST', '/api/reset', { confirm: 'SUPPRIMER' }),
    ingest: (source, records) => api('POST', '/api/ingest', { source, records }),
    backup: () => api('POST', '/api/backup', {}),
    exportJson: async () => { link('api/export.json'); return 'downloaded'; },
    exportZip: async () => { link('api/export.zip'); return 'downloaded'; },
    snapshots: async () => [],
  };
}
