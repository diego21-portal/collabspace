'use client';
import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';
import { api, ApiError, describe, type PageDocument } from './api';
import { MAX_DRAFT_BYTES, readDrafts, saveDraft, type DraftScope } from '../offline-store';
import { collaborationUrl } from '../../transport';

type Identity = { id: string; displayName: string };
type Room = { doc: Y.Doc; provider: HocuspocusProvider; user: { name: string; color: string } };
type Durable = { digest: string; snapshotDigest: string; persistedAt: string; version: number };
const colors = ['#5144b6', '#126b72', '#9f4035', '#8b4b10', '#22623b'];
async function localDigest(doc: Y.Doc) {
  const bytes = new Uint8Array(Y.encodeSnapshot(Y.snapshot(doc)));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function DocumentEditor({ room, online }: { room: Room; online: boolean }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false, heading: { levels: [1, 2, 3] }, undoRedo: false }),
      Collaboration.configure({ document: room.doc, field: 'default' }),
      CollaborationCaret.configure({ provider: room.provider, user: room.user }),
    ],
    immediatelyRender: false,
    editable: online,
    editorProps: { attributes: { class: 'document-surface', role: 'textbox', 'aria-label': 'Contenido colaborativo', 'aria-multiline': 'true', 'aria-readonly': String(!online), } },
  });
  const active = useEditorState({ editor, selector: ({ editor: e }) => e ? { bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike') } : null });
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;

    editor.setOptions({
      editable: online,
      editorProps: {
        ...editor.options.editorProps,
        attributes: {
          class: 'document-surface',
          role: 'textbox',
          'aria-label': 'Contenido colaborativo',
          'aria-multiline': 'true',
          'aria-readonly': String(!online),
        },
      },
    });
  }, [editor, online]);
  const disabled = !editor || !online;
  return <>
    <div className="editor-toolbar" aria-label="Formato colaborativo">
      <button disabled={disabled} aria-pressed={active?.bold ?? false} onClick={() => editor?.chain().focus().toggleBold().run()}>Negrita</button>
      <button disabled={disabled} aria-pressed={active?.italic ?? false} onClick={() => editor?.chain().focus().toggleItalic().run()}>Cursiva</button>
      <button disabled={disabled} aria-pressed={active?.underline ?? false} onClick={() => editor?.chain().focus().toggleUnderline().run()}>Subrayado</button>
      <button disabled={disabled} aria-pressed={active?.strike ?? false} onClick={() => editor?.chain().focus().toggleStrike().run()}>Tachado</button>
      <button disabled={disabled} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>Título 2</button>
      <button disabled={disabled} onClick={() => editor?.chain().focus().toggleBulletList().run()}>Lista</button>
      <button disabled={disabled} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>Lista numerada</button>
      <button disabled={disabled} onClick={() => editor?.chain().focus().toggleBlockquote().run()}>Cita</button>
      <button disabled={disabled} onClick={() => editor?.chain().focus().toggleCodeBlock().run()}>Código</button>
      <button disabled={disabled} onClick={() => editor?.chain().focus().undo().run()}>Deshacer</button>
      <button disabled={disabled} onClick={() => editor?.chain().focus().redo().run()}>Rehacer</button>
    </div>
    <EditorContent editor={editor} />
  </>;
}

type CacheStatus = 'off' | 'opening' | 'pending' | 'saved' | 'error';
type OfflineActions = { enable: () => Promise<void>; pause: () => Promise<void>; resume: () => Promise<void>; retry: () => void };
const isAccessDenied = (error: unknown) => error instanceof ApiError && [401, 403, 404].includes(error.status);
function readApi<T>(path: string) { return api<T>(path, 'GET', undefined, AbortSignal.timeout(8000)); }

export function CollaborativeEditor({ initial, endpoint, onDirty }: { initial: PageDocument; endpoint: string; onDirty: (dirty: boolean) => void }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [connection, setConnection] = useState('connecting');
  const [synced, setSynced] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [durable, setDurable] = useState<Durable | null>(null);
  const [peers, setPeers] = useState(0);
  const [error, setError] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [cacheStatus, setCacheStatus] = useState<CacheStatus>('off');
  const [cacheError, setCacheError] = useState('');
  const [paused, setPaused] = useState(false);
  const [pausePending, setPausePending] = useState(false);
  const [networkOffline, setNetworkOffline] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const actions = useRef<OfflineActions | null>(null);
  useEffect(() => {
    let alive = true;
    let provider: HocuspocusProvider | undefined;
    let doc: Y.Doc | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let generation = 0;
    let running = false;
    let synchronized = false;
    let manualPause = false;
    let pausing = false;
    let accessLost = false;
    let cacheActive = false;
    let cacheFailed = false;
    let enabling = false;
    let writing = false;
    let savedGeneration = -1;
    let checkingConnection = false;
    let retryConnection = false;
    let account: Identity | undefined;
    let scope: DraftScope | undefined;
    const writerId = crypto.randomUUID();

    function disconnect() {
      synchronized = false;
      if (alive) { setSynced(false); setConfirmed(false); setConnection('disconnected'); setPeers(0); }
      provider?.configuration.websocketProvider.disconnect();
    }
    function denyAccess() {
      if (!alive || accessLost) return;
      accessLost = true; retryConnection = false; manualPause = false;
      setPaused(false); setRevoked(true);
      setError('Acceso revocado o sesión vencida. Volvé a iniciar sesión.');
      disconnect();
    }
    async function requireIdentity() {
      const current = await readApi<Identity>('/auth/me');
      if (!account || current.id !== account.id) throw new ApiError(401, 'La cuenta activa cambió.');
    }
    async function reconnect() {
      if (!alive || accessLost || !navigator.onLine || manualPause || !provider || checkingConnection) return;
      checkingConnection = true;
      try {
        await requireIdentity();
        await readApi<Durable>(`${endpoint}/collaboration`);
        if (!alive || accessLost || manualPause || !navigator.onLine) return;
        retryConnection = false;
        setError(''); setConnection('connecting');
        // Provider owns this websocket. Do not create a new Y.Doc on reconnect.
        void provider.configuration.websocketProvider.connect().catch(() => {
          if (alive && !accessLost) retryConnection = true;
        });
      } catch (e) {
        if (isAccessDenied(e)) denyAccess();
        else if (alive && !accessLost) { retryConnection = true; setError(describe(e)); }
      } finally { checkingConnection = false; }
    }
    function offlineEvent() {
      if (!alive) return;
      setNetworkOffline(true); retryConnection = false; disconnect();
    }
    function onlineEvent() {
      if (!alive) return;
      setNetworkOffline(false);
      if (!manualPause) void reconnect();
    }

    // Writes are serialized per tab. The committed generation must equal the
    // current generation before the UI can claim a browser-local save.
    async function persistLocal() {
      if (!alive || !cacheActive || cacheFailed || accessLost || writing || !doc || !scope) return;
      writing = true;
      setCacheStatus('pending');
      try {
        while (alive && !accessLost && cacheActive && savedGeneration !== generation) {
          const captured = generation;
          await saveDraft(scope, writerId, Y.encodeStateAsUpdate(doc));
          savedGeneration = captured;
        }
        if (alive && !accessLost && savedGeneration === generation) setCacheStatus('saved');
      } catch (e) {
        cacheFailed = true;
        if (alive) {
          setCacheStatus('error');
          setCacheError(e instanceof Error ? e.message : 'No se pudo guardar en IndexedDB.');
          onDirty(true);
        }
      } finally { writing = false; }
    }
    async function enableCache() {
      if (!alive || accessLost || !synchronized || enabling || cacheActive || !doc || !scope) return;
      enabling = true; setCacheStatus('opening'); setCacheError('');
      try {
        await requireIdentity();
        await readApi<Durable>(`${endpoint}/collaboration`);
        const old = await readDrafts(scope);
        if (!alive || accessLost || !synchronized || !navigator.onLine) throw new Error('Se perdió la conexión antes de recuperar el borrador.');
        // Check recovery in an isolated replica first. Never replace a live doc
        // with local JSON, and never seed a fresh independent Yjs history.
        const merged = new Y.Doc();
        let state: Uint8Array;
        try {
          merged.getXmlFragment('default');
          Y.applyUpdate(merged, Y.encodeStateAsUpdate(doc));
          for (const row of old) {
            if (!(row.state instanceof ArrayBuffer) || !row.state.byteLength || row.state.byteLength > MAX_DRAFT_BYTES) throw new Error('Copia local inválida.');
            Y.applyUpdate(merged, new Uint8Array(row.state));
          }
          if ([...merged.share.keys()].some(key => key !== 'default')) throw new Error('Copia local con estructura inválida.');
          state = Y.encodeStateAsUpdate(merged);
          if (state.byteLength > MAX_DRAFT_BYTES) throw new Error('La recuperación supera el límite de 512 KiB.');
        } finally { merged.destroy(); }
        // Commit the merged copy before compacting older records or sending it.
        await saveDraft(scope, writerId, state, old);
        if (!alive || accessLost) return;
        await requireIdentity();
        if (!alive || accessLost || !synchronized || !navigator.onLine) throw new Error('Conectate para completar la recuperación. La copia local se conservó.');
        Y.applyUpdate(doc, state, 'local-draft-recovery');
        cacheActive = true; cacheFailed = false; setEnabled(true);
        // Include any remote/local edits that arrived during the IDB transaction.
        await persistLocal();
      } catch (e) {
        if (isAccessDenied(e)) denyAccess();
        if (alive) { setCacheStatus('error'); setCacheError(e instanceof Error ? e.message : 'No se pudo recuperar el borrador.'); }
      } finally { enabling = false; }
    }
    async function verify() {
      if (!alive || accessLost || !doc || !navigator.onLine || running) return;
      if (retryConnection && !manualPause) { void reconnect(); return; }
      // Authorization and WebSocket synchronization are independent. A server
      // can close a revoked socket without delivering an authentication error.
      // Keep checking HTTP access whenever the network is available, even
      // during disconnection or manual pause. Do not confirm remote durability
      // until the replica has actually synchronized again.
      running = true;
      const captured = generation;
      try {
        if (cacheActive || manualPause || !synchronized) await requireIdentity();
        if (!alive || accessLost || !navigator.onLine) return;
        if (!synchronized || manualPause) {
          await readApi<Durable>(`${endpoint}/collaboration`);
          return;
        }
        const [saved, hash] = await Promise.all([readApi<Durable>(`${endpoint}/collaboration`), localDigest(doc)]);
        if (!alive || accessLost || captured !== generation || !synchronized || manualPause || !navigator.onLine) return;
        setDurable(saved); setError('');
        const matches = saved.snapshotDigest === hash && !provider?.hasUnsyncedChanges;
        setConfirmed(matches); onDirty(!matches);
      } catch (e) {
        if (isAccessDenied(e)) denyAccess();
        else if (alive && !accessLost && synchronized) { setConfirmed(false); setError(describe(e)); onDirty(true); }
      } finally { running = false; }
    }

    void readApi<Identity>('/auth/me').then(identity => {
      if (!alive) return;
      account = identity;
      scope = { accountId: identity.id, workspaceId: initial.workspaceId, pageId: initial.id };
      const ydoc = new Y.Doc(); doc = ydoc;
      ydoc.getXmlFragment('default');
      ydoc.on('update', () => {
        generation++;
        if (alive && !accessLost) { setConfirmed(false); onDirty(true); if (cacheActive) void persistLocal(); }
      });
      const user = { name: identity.displayName, color: colors[parseInt(identity.id.slice(0, 2), 16) % colors.length] };
      const hp = new HocuspocusProvider({
        url: collaborationUrl(), name: initial.id, document: ydoc,
        // This is a public identity binding, not a credential. The server
        // checks it against the HttpOnly cookie on every authentication.
        token: identity.id,
        onStatus: ({ status }) => {
          if (!alive || accessLost) return;
          setConnection(status);
          if (status !== 'connected') { synchronized = false; setSynced(false); setConfirmed(false); }
        },
        onSynced: ({ state }) => {
          if (!alive || accessLost || manualPause || !navigator.onLine) return;
          synchronized = state; setSynced(state);
          if (state) { setConnection('connected'); setRoom({ doc: ydoc, provider: hp, user }); setError(''); void verify(); }
        },
        onClose: () => {
          if (alive) { synchronized = false; setSynced(false); setConfirmed(false); setConnection('disconnected'); setPeers(0); }
        },
        onAuthenticationFailed: () => {
          if (alive) denyAccess();
        },
        onAwarenessUpdate: ({ states }) => { if (alive && !accessLost) setPeers(states.filter(state => state.user).length); },
      });
      provider = hp;
      actions.current = {
        enable: enableCache,
        pause: async () => {
          if (!alive || accessLost || !synchronized || !navigator.onLine || pausing || !cacheActive || cacheFailed || writing || savedGeneration !== generation) return;
          pausing = true; setPausePending(true);
          try {
            // An explicit transition to offline mode requires fresh authorization.
            await requireIdentity();
            await readApi<Durable>(`${endpoint}/collaboration`);
            if (!alive || accessLost || !synchronized || !navigator.onLine || !cacheActive || cacheFailed || writing || savedGeneration !== generation) return;
            manualPause = true; retryConnection = false; setPaused(true); disconnect();
          } catch (e) {
            if (isAccessDenied(e)) denyAccess();
            else if (alive && !accessLost) setError(describe(e));
          } finally {
            pausing = false;
            if (alive) setPausePending(false);
          }
        },
        resume: async () => {
          if (!alive || accessLost || !navigator.onLine) return;
          manualPause = false; setPaused(false); await reconnect();
        },
        retry: () => { if (cacheActive && !accessLost) { cacheFailed = false; setCacheError(''); void persistLocal(); } },
      };
      window.addEventListener('offline', offlineEvent);
      window.addEventListener('online', onlineEvent);
      if (!navigator.onLine) offlineEvent();
      interval = setInterval(() => void verify(), 1500);
    }).catch(e => { if (alive) { if (isAccessDenied(e)) denyAccess(); else setError(describe(e)); } });
    return () => {
      alive = false; actions.current = null;
      window.removeEventListener('offline', offlineEvent); window.removeEventListener('online', onlineEvent);
      if (interval) clearInterval(interval);
      provider?.destroy(); doc?.destroy();
    };
  }, [endpoint, initial.id, initial.workspaceId, onDirty]);
  const online = connection === 'connected' && synced && !error && !paused && !networkOffline && !revoked;
  const offlineEditing = enabled && (paused || networkOffline) && cacheStatus !== 'error' && !revoked;
  const canEdit = online || offlineEditing;
  const localLabel = { off: 'Copia local desactivada', opening: 'Abriendo almacenamiento local…', pending: 'Guardando en este navegador…', saved: 'Copia local guardada', error: 'Copia local no confirmada' }[cacheStatus];
  return <section className="editor-card collaborative-card">
    <div className="editor-topline"><span className="tag">COEDICIÓN · Yjs</span><span className={`save-state ${confirmed && online ? '' : 'dirty'}`} role="status" data-testid="durability">{!online ? 'Sin conexión o sincronizando' : confirmed ? 'Persistencia confirmada' : 'Sincronizado · persistencia pendiente'}</span></div>
    <h1 className="collab-title">{initial.title}</h1>
    <div className="collab-metadata"><span>{peers} participantes</span><span>{durable ? `Última persistencia: revisión ${durable.version}` : 'Esperando confirmación del servidor'}</span></div>
    <section className="offline-panel" aria-label="Borrador local">
      <div><strong>Modo offline</strong><p role="status" data-testid="local-durability">{localLabel}</p></div>
      {offlineEditing && <p data-testid="offline-mode">Edición local · pendiente de sincronizar</p>}
      {!enabled && <button className="workspace-secondary" disabled={!online || cacheStatus === 'opening'} onClick={() => void actions.current?.enable()}>Habilitar y recuperar borrador local</button>}
      {enabled && online && <button className="workspace-secondary" disabled={cacheStatus !== 'saved' || pausePending} onClick={() => void actions.current?.pause()}>Trabajar sin conexión</button>}
      {enabled && paused && !revoked && <button className="workspace-secondary" disabled={networkOffline} onClick={() => void actions.current?.resume()}>Volver a conectar</button>}
      {enabled && cacheStatus === 'error' && !revoked && <button className="workspace-secondary" onClick={() => actions.current?.retry()}>Reintentar guardado local</button>}
      {cacheError && <p role="alert" className="workspace-error">{cacheError}</p>}
      <small>Optativo: el contenido se guarda sin cifrado en este perfil del navegador. No lo habilites en dispositivos compartidos. Podés eliminar las copias desde Mis espacios.</small>
    </section>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {room ? <DocumentEditor room={room} online={canEdit} /> : <p role="status">Conectando al documento privado…</p>}
    {!online && !offlineEditing && <button className="workspace-secondary" onClick={() => { if (window.confirm('¿Recargar? Los cambios no confirmados podrían perderse.')) window.location.reload(); }}>Recargar conexión</button>}
    <p className="muted collab-help">La copia local no confirma persistencia en PostgreSQL. Para abrir una página o recuperar una copia tras cerrar el navegador, primero necesitás una sesión y acceso válidos en línea. Los cambios offline se combinan con Yjs al reconectar; sin red no se pueden comprobar revocaciones. El título y la eliminación de páginas colaborativas siguen bloqueados.</p>
  </section>;
}
