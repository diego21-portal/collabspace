'use client';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { JSONContent } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { api, ApiError, describe } from './api';

type Comment = { id: string; authorName: string; body: string; createdAt: string; resolvedAt: string | null; canResolve: boolean };
type Version = { id: string; label: string; title: string; authorName: string; sourceVersion: number; createdAt: string };
type VersionDetail = Version & { content: JSONContent };
type Review = { currentRevision: number; comments: Comment[]; versions: Version[] };
const date = (value: string) => new Date(value).toLocaleString('es-AR');

function VersionPreview({ version }: { version: VersionDetail }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false, heading: { levels: [1, 2, 3] } })],
    content: version.content,
    editable: false,
    immediatelyRender: false,
    editorProps: { attributes: { class: 'version-document document-surface', role: 'document', 'aria-label': 'Contenido de la versión' } },
  });
  return <section className="version-preview" aria-label="Vista de versión">
    <h3>{version.title}</h3>
    <p className="muted">{version.label} · Revisión {version.sourceVersion} · Solo lectura</p>
    <EditorContent editor={editor} />
  </section>;
}
function ReviewBody({ endpoint, dirty }: { endpoint: string; dirty: boolean }) {
  const [data, setData] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [body, setBody] = useState('');
  const [label, setLabel] = useState('');
  const [preview, setPreview] = useState<VersionDetail | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    void api<Review>(`${endpoint}/review`, 'GET', undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])).then(result => {
      if (alive) { setData(result); setLoading(false); }
    }).catch(e => { if (alive) { setError(describe(e)); setLoading(false); } });
    return () => { alive = false; controller.abort(); };
  }, [endpoint]);
  async function reload() {
    const result = await api<Review>(`${endpoint}/review`, 'GET', undefined, AbortSignal.timeout(8000));
    setData(result);
  }
  async function run(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError(''); setNotice('');
    try { await work(); }
    catch (e) {
      if (e instanceof ApiError && [401, 404].includes(e.status)) { setData(null); setPreview(null); }
      setError(describe(e));
    } finally { pending.current = false; setBusy(false); }
  }
  function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim()) return;
    void run(async () => {
      await api(`${endpoint}/comments`, 'POST', { body: body.trim() }, AbortSignal.timeout(8000));
      setBody(''); setNotice('Comentario publicado.'); await reload();
    });
  }
  function submitVersion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (dirty || !label.trim()) return;
    void run(async () => {
      await api(`${endpoint}/versions`, 'POST', { label: label.trim() }, AbortSignal.timeout(8000));
      setLabel(''); setNotice('Versión guardada.'); await reload();
    });
  }
  return <div className="review-body">
    <div className="review-header"><p className="muted">Comentarios e historial requieren conexión con la API. Las versiones capturan la última revisión persistida en el servidor, no un borrador local.</p><button className="workspace-secondary" disabled={busy || loading} onClick={() => void run(reload)}>Actualizar revisión</button></div>
    {loading && <p role="status">Cargando comentarios e historial…</p>}
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {data && <div className="review-grid">
      <section aria-label="Comentarios de página">
        <h3>Comentarios <span className="tag">{data.comments.length}</span></h3>
        <form onSubmit={submitComment}><label htmlFor="review-comment">Nuevo comentario</label><textarea id="review-comment" value={body} onChange={event => setBody(event.target.value)} maxLength={2000} required disabled={busy} rows={3} /><button disabled={busy || !body.trim()}>Publicar comentario</button></form>
        {!data.comments.length && <p className="muted">Todavía no hay comentarios.</p>}
        <div className="review-list">{data.comments.map(comment => <article className="review-item" key={comment.id}>
          <div className="review-header"><strong>{comment.authorName}</strong><span className="tag">{comment.resolvedAt ? 'Resuelto' : 'Abierto'}</span></div>
          <small>{date(comment.createdAt)}</small><p className="review-comment-body">{comment.body}</p>
          {comment.canResolve && <button className="workspace-secondary" disabled={busy} onClick={() => void run(async () => { await api(`${endpoint}/comments/${comment.id}`, 'PATCH', { resolved: !comment.resolvedAt }, AbortSignal.timeout(8000)); await reload(); })}>{comment.resolvedAt ? 'Reabrir comentario' : 'Resolver comentario'}</button>}
        </article>)}</div>
      </section>
      <section aria-label="Historial de versiones">
        <h3>Historial <span className="tag">{data.versions.length}</span></h3>
        <p className="muted">Revisión persistida al consultar: {data.currentRevision}. Una versión por revisión; máximo 100.</p>
        <form onSubmit={submitVersion}><label htmlFor="review-version-label">Nombre de la versión</label><input id="review-version-label" value={label} onChange={event => setLabel(event.target.value)} maxLength={80} required disabled={busy} /><button disabled={busy || dirty || !label.trim()}>Guardar versión persistida</button></form>
        {dirty && <p className="muted">Guardá o sincronizá los cambios antes de crear una versión.</p>}
        {!data.versions.length && <p className="muted">Todavía no hay versiones guardadas.</p>}
        <div className="review-list">{data.versions.map(version => <article className="review-item" key={version.id}>
          <strong>{version.label}</strong><p>Revisión {version.sourceVersion} · {version.authorName}</p><small>{date(version.createdAt)}</small>
          <button className="workspace-secondary" disabled={busy} aria-label={`Ver versión ${version.label}`} onClick={() => void run(async () => setPreview(await api<VersionDetail>(`${endpoint}/versions/${version.id}`, 'GET', undefined, AbortSignal.timeout(8000))))}>Ver versión</button>
        </article>)}</div>
      </section>
    </div>}
    {preview && <VersionPreview key={preview.id} version={preview} />}
  </div>;
}
export function PageReview({ endpoint, dirty }: { endpoint: string; dirty: boolean }) {
  const [open, setOpen] = useState(false);
  return <section className="editor-card page-review" aria-label="Revisión del documento">
    <div className="review-header"><div><p className="eyebrow">DOCUMENT REVIEW</p><h2>Comentarios e historial</h2></div><button className="workspace-secondary" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? 'Cerrar revisión' : 'Abrir revisión'}</button></div>
    {open && <ReviewBody endpoint={endpoint} dirty={dirty} />}
  </section>;
}
