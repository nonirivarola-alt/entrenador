// Persistencia en IndexedDB con versionado de esquema y migraciones de datos.
// Todo queda en el dispositivo. Nada se envía a servidores.

export const DB_NAME = 'entrenador-noni';
export const DB_VERSION = 1;          // versión del esquema IndexedDB (stores/índices)
export const DATA_VERSION = 1;        // versión del modelo de datos (migraciones de contenido)

export const STORES = {
  kv: { keyPath: 'k' },
  cycles: { keyPath: 'id' },
  workouts: { keyPath: 'id', indexes: ['date', 'cycleId'] },
  activities: { keyPath: 'id', indexes: ['date'] },
  symptoms: { keyPath: 'id', indexes: ['date'] },
  checkins: { keyPath: 'date' },
  body: { keyPath: 'id', indexes: ['date'] },
  photos: { keyPath: 'id', indexes: ['date'] },
  weekplans: { keyPath: 'weekStart' },
  changelog: { keyPath: 'id', indexes: ['date'] },
  reports: { keyPath: 'id' },
  customExercises: { keyPath: 'id' },
};

let _db = null;

export function openDb() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      // Migraciones de esquema incrementales: nunca borrar stores con datos.
      for (const [name, def] of Object.entries(STORES)) {
        let st;
        if (!db.objectStoreNames.contains(name)) st = db.createObjectStore(name, { keyPath: def.keyPath });
        else st = req.transaction.objectStore(name);
        for (const ix of def.indexes || []) if (!st.indexNames.contains(ix)) st.createIndex(ix, ix);
      }
    };
    req.onsuccess = () => {
      _db = req.result;
      _db.onversionchange = () => { _db.close(); _db = null; };
      resolve(_db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('La base de datos está abierta en otra pestaña con una versión anterior. Cerrala y recargá.'));
  });
}

function tx(store, mode = 'readonly') {
  return openDb().then((db) => db.transaction(store, mode).objectStore(store));
}
function p(req) { return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); }); }

export async function get(store, key) { return p((await tx(store)).get(key)); }
export async function all(store) { return p((await tx(store)).getAll()); }
export async function put(store, value) {
  const st = await tx(store, 'readwrite');
  await p(st.put(value));
  bumpChange();
  return value;
}
export async function del(store, key) { const st = await tx(store, 'readwrite'); await p(st.delete(key)); bumpChange(); }
export async function clear(store) { const st = await tx(store, 'readwrite'); await p(st.clear()); }

export async function kvGet(k, def = null) { const r = await get('kv', k); return r ? r.v : def; }
export async function kvSet(k, v) { return put('kv', { k, v }); }

let changeCount = 0;
function bumpChange() { changeCount++; }
export function changes() { return changeCount; }

/** Pide almacenamiento persistente (reduce el riesgo de que el navegador borre los datos). */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) {
      const already = await navigator.storage.persisted();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch { /* noop */ }
  return false;
}

export async function storageEstimate() {
  try { return await navigator.storage?.estimate?.(); } catch { return null; }
}

// ---------------- Migraciones de datos ----------------
// Cada migración recibe el volcado completo y lo transforma. Se ejecutan en orden al abrir la app
// y al importar copias de seguridad antiguas. NUNCA borran historial.
export const MIGRATIONS = [
  // { to: 2, run: (dump) => { ...; return dump; } },
];

export function migrateDump(dump) {
  let v = dump.dataVersion || 1;
  for (const m of MIGRATIONS) if (m.to > v) { dump = m.run(dump); v = m.to; }
  dump.dataVersion = v;
  return dump;
}

export async function runMigrations() {
  const v = await kvGet('dataVersion', null);
  if (v == null) { await kvSet('dataVersion', DATA_VERSION); return; }
  if (v >= DATA_VERSION) return;
  // Respaldo automático antes de migrar.
  const dump = await exportAll(false);
  await kvSet('preMigrationBackup', { date: new Date().toISOString(), dump });
  const migrated = migrateDump(dump);
  await importAll(migrated, { replace: true, skipBackupKey: true });
  await kvSet('dataVersion', DATA_VERSION);
}

// ---------------- Exportación / importación ----------------
async function blobToDataUrl(blob) {
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
}
// Decodificación manual (sin fetch: la CSP limita connect-src a 'self').
async function dataUrlToBlob(url) {
  const [head, b64] = url.split(',');
  const mime = (head.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const bin = atob(b64); const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function exportAll(includePhotos = true) {
  const dump = { app: 'entrenador-noni', dataVersion: DATA_VERSION, exportedAt: new Date().toISOString(), stores: {} };
  for (const name of Object.keys(STORES)) {
    if (name === 'photos' && !includePhotos) continue;
    let rows = await all(name);
    if (name === 'kv') rows = rows.filter((r) => r.k !== 'preMigrationBackup');
    if (name === 'photos') rows = await Promise.all(rows.map(async (r) => ({ ...r, blob: undefined, dataUrl: r.blob ? await blobToDataUrl(r.blob) : null })));
    dump.stores[name] = rows;
  }
  return dump;
}

/** Valida estructura de un backup. Devuelve lista de errores (vacía si es válido). */
export function validateDump(dump) {
  const errs = [];
  if (!dump || typeof dump !== 'object') return ['El archivo no contiene un objeto JSON.'];
  if (dump.app !== 'entrenador-noni') errs.push('El archivo no es una copia de seguridad de esta app.');
  if (!dump.stores || typeof dump.stores !== 'object') errs.push('Falta la sección "stores".');
  if (dump.dataVersion > DATA_VERSION) errs.push(`La copia es de una versión más nueva de la app (${dump.dataVersion}). Actualizá la app antes de importar.`);
  for (const [name, rows] of Object.entries(dump.stores || {})) {
    if (!STORES[name]) { errs.push(`Sección desconocida: ${name}`); continue; }
    if (!Array.isArray(rows)) { errs.push(`La sección ${name} no es una lista.`); continue; }
    const kp = STORES[name].keyPath;
    rows.forEach((r, i) => { if (r == null || typeof r !== 'object' || r[kp] == null) errs.push(`${name}[${i}] no tiene clave "${kp}".`); });
    if (errs.length > 20) break;
  }
  return errs;
}

export async function importAll(dump, { replace = false, skipBackupKey = false } = {}) {
  const errs = validateDump(dump);
  if (errs.length) throw new Error(errs.join('\n'));
  dump = migrateDump(JSON.parse(JSON.stringify(dump)));
  if (!skipBackupKey) {
    const before = await exportAll(false);
    await kvSet('preImportBackup', { date: new Date().toISOString(), dump: before });
  }
  const db = await openDb();
  const names = Object.keys(dump.stores);
  if (replace) for (const n of Object.keys(STORES)) await clearKeep(n);
  for (const n of names) {
    const rows = dump.stores[n];
    for (const r of rows) {
      if (n === 'photos' && r.dataUrl) { r.blob = await dataUrlToBlob(r.dataUrl); delete r.dataUrl; }
      await new Promise((res, rej) => { const t = db.transaction(n, 'readwrite'); t.objectStore(n).put(r); t.oncomplete = res; t.onerror = () => rej(t.error); });
    }
  }
  bumpChange();
  return { stores: names.length, rows: names.reduce((a, n) => a + dump.stores[n].length, 0) };
}
async function clearKeep(n) {
  if (n !== 'kv') return clear(n);
  const keep = await get('kv', 'preImportBackup');
  await clear('kv');
  if (keep) await put('kv', keep);
}

export async function wipeAll() {
  for (const n of Object.keys(STORES)) await clear(n);
}
