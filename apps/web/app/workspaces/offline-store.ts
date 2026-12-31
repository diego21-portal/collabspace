/** Browser-local, opt-in CRDT snapshots. No credentials or session tokens are stored. */
const DB_NAME = 'collabspace-drafts-v1';
const STORE = 'snapshots';
export const MAX_DRAFT_BYTES = 512 * 1024;
const MAX_PER_DOCUMENT = 16;
const MAX_TOTAL = 128;
export type DraftScope = { accountId: string; workspaceId: string; pageId: string };
export type DraftRecord = {
  id: string; scope: string; accountId: string; revision: string;
  state: ArrayBuffer; updatedAt: number;
};
const scopeKey = (scope: DraftScope) => JSON.stringify([scope.accountId, scope.workspaceId, scope.pageId]);

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB no está disponible.')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    let finished = false;
    const timer = setTimeout(() => { finished = true; reject(new Error('IndexedDB no respondió.')); }, 5000);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: 'id' });
      store.createIndex('scope', 'scope');
      store.createIndex('accountId', 'accountId');
    };
    request.onerror = () => { clearTimeout(timer); finished = true; reject(request.error); };
    request.onblocked = () => { clearTimeout(timer); finished = true; reject(new Error('Cerrá otras pestañas de CollabSpace e intentá nuevamente.')); };
    request.onsuccess = () => {
      clearTimeout(timer);
      if (finished) { request.result.close(); return; }
      finished = true;
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

async function transaction<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore, setResult: (value: T) => void, fail: (error: Error) => void) => void): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      // Success is the transaction commit, not a successful individual put().
      const tx = db.transaction(STORE, mode, mode === 'readwrite' ? { durability: 'strict' } : undefined);
      let result: T;
      let failure: Error | undefined;
      const timer = setTimeout(() => { failure = new Error('La transacción local excedió su tiempo límite.'); try { tx.abort(); } catch { reject(failure); } }, 8000);
      tx.oncomplete = () => { clearTimeout(timer); resolve(result); };
      tx.onabort = () => { clearTimeout(timer); reject(failure ?? tx.error ?? new Error('No se pudo guardar la copia local.')); };
      tx.onerror = () => { /* The transaction abort reports the actual error. */ };
      const fail = (error: Error) => { failure = error; tx.abort(); };
      try { work(tx.objectStore(STORE), value => { result = value; }, fail); }
      catch (error) { fail(error instanceof Error ? error : new Error(String(error))); }
    });
  } finally { db.close(); }
}

export function readDrafts(scope: DraftScope): Promise<DraftRecord[]> {
  return transaction('readonly', (store, done) => {
    const request = store.index('scope').getAll(scopeKey(scope));
    request.onsuccess = () => done(request.result as DraftRecord[]);
  });
}

/** Each tab has its own record. A recovered record is compacted only if its
 * revision still matches; concurrent writers can never be silently overwritten. */
export function saveDraft(scope: DraftScope, writerId: string, bytes: Uint8Array, recovered: readonly DraftRecord[] = []): Promise<void> {
  if (!bytes.byteLength || bytes.byteLength > MAX_DRAFT_BYTES) return Promise.reject(new Error('El estado local supera el límite de 512 KiB.'));
  const key = scopeKey(scope);
  const record: DraftRecord = {
    id: JSON.stringify([key, writerId]), scope: key, accountId: scope.accountId,
    revision: crypto.randomUUID(), state: new Uint8Array(bytes).buffer, updatedAt: Date.now(),
  };
  const superseded = new Map(recovered.map(row => [row.id, row.revision]));
  return transaction('readwrite', (store, done, fail) => {
    const existing = store.get(record.id);
    existing.onsuccess = () => {
      if (existing.result && !recovered.length) { store.put(record); done(undefined); return; }
      const rows = store.index('scope').getAll(key);
      const count = store.count();
      let scoped: DraftRecord[] | undefined;
      let total: number | undefined;
      function commit() {
        if (!scoped || total === undefined) return;
        const removable = scoped.filter(row => row.id !== record.id && superseded.get(row.id) === row.revision);
        const extra = scoped.some(row => row.id === record.id) ? 0 : 1;
        if (scoped.length - removable.length + extra > MAX_PER_DOCUMENT || total - removable.length + extra > MAX_TOTAL) {
          fail(new Error('Almacenamiento de borradores lleno. Recuperá o eliminá copias locales antes de continuar.')); return;
        }
        for (const row of removable) store.delete(row.id);
        store.put(record); done(undefined);
      }
      rows.onsuccess = () => { scoped = rows.result as DraftRecord[]; commit(); };
      count.onsuccess = () => { total = count.result; commit(); };
    };
  });
}

/** Explicit privacy action. Caller must warn about unsynchronized changes. */
export function clearAccountDrafts(accountId: string): Promise<number> {
  return transaction('readwrite', (store, done) => {
    const request = store.index('accountId').getAllKeys(accountId);
    request.onsuccess = () => {
      for (const key of request.result) store.delete(key);
      done(request.result.length);
    };
  });
}
