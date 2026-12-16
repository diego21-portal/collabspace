'use client';
import { useEffect, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';
import { api, describe, type PageDocument } from './api';

type Identity = { id: string; displayName: string };
type Room = { doc: Y.Doc; provider: HocuspocusProvider; user: { name: string; color: string } };
type Durable = { digest: string; snapshotDigest: string; persistedAt: string; version: number };
const WS = 'ws://127.0.0.1:1235/api/collaboration';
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

export function CollaborativeEditor({ initial, endpoint, onDirty }: { initial: PageDocument; endpoint: string; onDirty: (dirty: boolean) => void }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [connection, setConnection] = useState('connecting');
  const [synced, setSynced] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [durable, setDurable] = useState<Durable | null>(null);
  const [peers, setPeers] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    let provider: HocuspocusProvider | undefined;
    let doc: Y.Doc | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let generation = 0;
    let running = false;
    let synchronized = false;
    async function verify() {
      if (!alive || !doc || !synchronized || running) return;
      running = true;
      const captured = generation;
      try {
        const [saved, hash] = await Promise.all([api<Durable>(`${endpoint}/collaboration`), localDigest(doc)]);
        if (!alive || captured !== generation || !synchronized) return;
        setDurable(saved); setError('');
        const matches = saved.snapshotDigest === hash && !provider?.hasUnsyncedChanges;
        setConfirmed(matches);
        onDirty(!matches);
      } catch (e) {
        if (alive) { setConfirmed(false); setError(describe(e)); onDirty(true); }
      } finally { running = false; }
    }
    void api<Identity>('/auth/me').then(account => {
      if (!alive) return;
      const ydoc = new Y.Doc(); doc = ydoc;
      ydoc.getXmlFragment('default');
      ydoc.on('update', () => {
        generation++;
        if (alive) { setConfirmed(false); onDirty(true); }
      });
      const user = { name: account.displayName, color: colors[parseInt(account.id.slice(0, 2), 16) % colors.length] };
      const hp = new HocuspocusProvider({
        url: WS, name: initial.id, document: ydoc,
        onStatus: ({ status }) => {
          if (!alive) return;
          setConnection(status);
          if (status !== 'connected') { synchronized = false; setSynced(false); setConfirmed(false); }
        },
        onSynced: ({ state }) => {
          if (!alive) return;
          synchronized = state;
          setSynced(state);
          if (state) { setConnection('connected'); setRoom({ doc: ydoc, provider: hp, user }); setError(''); void verify(); }
        },
        onClose: () => {
          if (alive) { synchronized = false; setSynced(false); setConfirmed(false); setConnection('disconnected'); }
        },
        onAuthenticationFailed: () => {
          if (alive) { synchronized = false; setSynced(false); setConfirmed(false); setError('Acceso revocado o sesión vencida. Volvé a iniciar sesión.'); provider?.disconnect(); }
        },
        onAwarenessUpdate: ({ states }) => { if (alive) setPeers(states.filter(state => state.user).length); },
      });
      provider = hp;
      interval = setInterval(() => void verify(), 1500);
    }).catch(e => { if (alive) setError(describe(e)); });
    return () => {
      alive = false;
      if (interval) clearInterval(interval);
      provider?.destroy(); doc?.destroy();
    };
  }, [endpoint, initial.id, onDirty]);
  const online = connection === 'connected' && synced && !error;
  return <section className="editor-card collaborative-card">
    <div className="editor-topline"><span className="tag">COEDICIÓN · Yjs</span><span className={`save-state ${confirmed && online ? '' : 'dirty'}`} role="status" data-testid="durability">{!online ? 'Sin conexión o sincronizando' : confirmed ? 'Persistencia confirmada' : 'Sincronizado · persistencia pendiente'}</span></div>
    <h1 className="collab-title">{initial.title}</h1>
    <div className="collab-metadata"><span>{peers} participantes</span><span>{durable ? `Última persistencia: revisión ${durable.version}` : 'Esperando confirmación del servidor'}</span></div>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {room ? <DocumentEditor room={room} online={online} /> : <p role="status">Conectando al documento privado…</p>}
    {!online && <button className="workspace-secondary" onClick={() => { if (window.confirm('¿Recargar? Los cambios no confirmados podrían perderse.')) window.location.reload(); }}>Recargar conexión</button>}
    <p className="muted collab-help">Los cambios del cuerpo se sincronizan automáticamente. La confirmación compara el estado CRDT persistido, incluidos los borrados, con la réplica local y exige que no queden envíos pendientes. Sin conexión, la edición se pausa; no hay borrador offline durable. El título y la eliminación de páginas colaborativas quedan bloqueados en este corte.</p>
  </section>;
}
