"use client";
import { useEffect, useRef, useState } from 'react';
import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';

// El prototipo trabaja con operaciones explícitas (no reemplaza el documento entero).
// El editor rico y los cursores compartidos quedan para v0.3/v0.4.
export function Lab() {
  const documentRef = useRef<Y.Doc | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('connecting');
  const [synced, setSynced] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const doc = new Y.Doc();
    documentRef.current = doc;
    const entries = doc.getArray<string>('notes');
    const refresh = () => setNotes(entries.toArray().filter((entry): entry is string => typeof entry === 'string'));
    entries.observe(refresh);
    const provider = new HocuspocusProvider({
      url: 'ws://127.0.0.1:1234', name: 'collabspace-lab', document: doc,
      onStatus: ({ status: next }) => { setStatus(next); if (next !== 'connected') setSynced(false); },
      onSynced: ({ state }) => { setSynced(state); if (state) setReady(true); },
      onAuthenticationFailed: () => { setStatus('rejected'); setSynced(false); },
    });
    return () => { entries.unobserve(refresh); provider.destroy(); doc.destroy(); documentRef.current = null; };
  }, []);

  function addNote() {
    const value = draft.trim();
    const doc = documentRef.current;
    if (!doc || !ready || !value || value.length > 280) return;
    doc.getArray<string>('notes').push([value]);
    setDraft('');
  }
  const connected = status === 'connected' && synced;
  const label = connected ? 'Conectado · sincronización inicial completa' : status === 'rejected' ? 'Conexión rechazada' : ready ? 'Reconectando · cambios locales en memoria' : 'Esperando al servidor de colaboración';
  return <section className="lab-card" aria-labelledby="lab-title">
    <div className="lab-head"><div><p className="eyebrow">DOCUMENTO CRDT</p><h2 id="lab-title">Notas compartidas</h2></div><span className={`status ${connected ? 'online' : ''}`} role="status">{label}</span></div>
    <p className="muted">Abrí esta misma dirección en otra pestaña. Las notas de ambas sesiones deberían aparecer en ambas pantallas.</p>
    <form onSubmit={event => { event.preventDefault(); addNote(); }}>
      <label htmlFor="note">Nueva nota</label><div className="input-row"><input id="note" value={draft} onChange={event => setDraft(event.target.value)} maxLength={280} placeholder="Escribí una idea…" disabled={!ready} /><button disabled={!ready || !draft.trim()} type="submit">Agregar nota</button></div>
    </form>
    <div className="note-header"><span>Contenido del documento</span><span>{notes.length} notas</span></div>
    {notes.length === 0 ? <p className="empty">Todavía no hay notas. Agregá la primera desde cualquiera de las pestañas.</p> : <ol className="notes">{notes.map((note, index) => <li key={index}>{note}</li>)}</ol>}
    <p className="warning">Prototipo sin autenticación ni almacenamiento durable. Usá solo datos ficticios; el contenido puede perderse al cerrar o reiniciar servicios. El estado de conexión no confirma guardado.</p>
  </section>;
}
