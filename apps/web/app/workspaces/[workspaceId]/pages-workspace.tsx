'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, describe, type PageDocument, type PageMeta, type Workspace } from './api';
import { RichEditor } from './rich-editor';
import { CollaborativeEditor } from './collaborative-editor';
import { PageReview } from './page-review';

function Tree({ pages, parent = null, selected, disabled, choose }: { pages: PageMeta[]; parent?: string | null; selected: string | null; disabled: boolean; choose: (id: string) => void }) {
  const children = pages.filter(p => p.parentId === parent);
  if (!children.length) return null;
  return <ul className="page-tree">{children.map(page => <li key={page.id}><button disabled={disabled} aria-current={page.id === selected ? 'page' : undefined} onClick={() => choose(page.id)}><span aria-hidden="true">▤</span> {page.title}</button><Tree pages={pages} parent={page.id} selected={selected} disabled={disabled} choose={choose} /></li>)}</ul>;
}
export function PagesWorkspace({ workspaceId, initialPageId }: { workspaceId: string; initialPageId?: string }) {
  const base = `/workspaces/${encodeURIComponent(workspaceId)}`;
  const pagesEndpoint = `${base}/pages`;
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [pages, setPages] = useState<PageMeta[]>([]);
  const [selected, setSelected] = useState<PageDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [editorEpoch, setEditorEpoch] = useState(0);
  const [message, setMessage] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [parentId, setParentId] = useState('');
  useEffect(() => {
    let alive = true;
    void Promise.all([api<Workspace>(base), api<PageMeta[]>(pagesEndpoint)]).then(async ([space, list]) => {
      if (!alive) return;
      const page = initialPageId && list.some(row => row.id === initialPageId) ? await api<PageDocument>(`${pagesEndpoint}/${initialPageId}`) : null;
      if (alive) { setWorkspace(space); setPages(list); setSelected(page); if (initialPageId && !page) setMessage('Página no encontrada.'); setLoading(false); }
    }).catch(error => { if (alive) { setMessage(describe(error)); setLoading(false); } });
    return () => { alive = false; };
  }, [base, pagesEndpoint, initialPageId]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function mayNavigate() { return !busy && (!dirty || window.confirm('Hay cambios sin guardar. ¿Descartarlos?')); }
  async function choose(id: string) {
    if (selected?.id === id || !mayNavigate()) return;
    setBusy(true); setMessage('');
    try { const page = await api<PageDocument>(`${pagesEndpoint}/${id}`); setSelected(page); setDirty(false); }
    catch (e) { setMessage(describe(e)); }
    finally { setBusy(false); }
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!mayNavigate()) return;
    setBusy(true); setMessage('');
    try {
      const page = await api<PageDocument>(pagesEndpoint, 'POST', { title: newTitle.trim(), parentId: parentId || null });
      setPages(old => [...old, page]); setSelected(page); setDirty(false); setNewTitle('');
    } catch (e) { setMessage(describe(e)); }
    finally { setBusy(false); }
  }
  async function refresh() {
    if (!mayNavigate()) return;
    setBusy(true); setMessage('');
    try {
      const list = await api<PageMeta[]>(pagesEndpoint);
      const current = selected && list.some(p => p.id === selected.id) ? await api<PageDocument>(`${pagesEndpoint}/${selected.id}`) : null;
      setPages(list); setSelected(current); setDirty(false); setEditorEpoch(n => n + 1);
    } catch (e) { setMessage(describe(e)); }
    finally { setBusy(false); }
  }
  return <div className="pages-layout">
    <aside className="pages-sidebar"><Link className="brand" href="/workspaces" onClick={e => { if (!mayNavigate()) e.preventDefault(); }}><span className="mark">C</span><div>CollabSpace<small>Pages & Editor</small></div></Link>
      <Link href="/workspaces" onClick={e => { if (!mayNavigate()) e.preventDefault(); }}>← Mis espacios</Link>
      <Link href={`${base}/kanban`} onClick={e => { if (!mayNavigate()) e.preventDefault(); }}>▦ Tablero Kanban</Link>
      <Link href={`${base}/whiteboard`} onClick={e => { if (!mayNavigate()) e.preventDefault(); }}>◇ Pizarra interactiva</Link>
      <Link href={`${base}/files`} onClick={e => { if (!mayNavigate()) e.preventDefault(); }}>Archivos del espacio</Link>
      <Link href="/workspaces/search" onClick={e => { if (!mayNavigate()) e.preventDefault(); }}>Búsqueda global</Link>
      <p className="section-label">{workspace?.name ?? 'ESPACIO'}</p>
      {workspace && <><Tree pages={pages} selected={selected?.id ?? null} disabled={busy} choose={id => void choose(id)} />{!pages.length && <p className="tree-empty">Todavía no hay páginas.</p>}
      <form className="new-page-form" onSubmit={create}><label htmlFor="new-page-title">Nueva página</label><input id="new-page-title" value={newTitle} onChange={e => setNewTitle(e.target.value)} required maxLength={120} placeholder="Título" disabled={busy}/><label htmlFor="parent-page">Ubicación</label><select id="parent-page" value={parentId} onChange={e => setParentId(e.target.value)} disabled={busy}><option value="">Raíz del espacio</option>{pages.filter(p => p.depth < 7).map(p => <option value={p.id} key={p.id}>{'—'.repeat(p.depth)} {p.title}</option>)}</select><button disabled={busy}>Crear página</button></form></>}
      <p className="side-note">v1.0.0 · workspace<br/>Hasta 500 páginas y 8 niveles</p>
    </aside>
    <main className="pages-main"><header className="workspace-top"><span>{workspace?.name ?? 'CollabSpace'} / {selected?.title ?? 'Páginas'}</span><button className="workspace-secondary" disabled={busy || !workspace} onClick={() => void refresh()}>Recargar</button></header><div className="pages-content">
      {loading && <p role="status">Cargando espacio…</p>}
      {message && <p role="alert" className="workspace-error">{message}</p>}
      {!loading && !workspace && <p>Iniciá sesión desde <Link href="/workspaces">Mis espacios</Link> o comprobá tus permisos.</p>}
      {workspace && (selected ? <div inert={busy}><>{selected.collaborative ? <CollaborativeEditor key={`${selected.id}:${editorEpoch}`} initial={selected} endpoint={`${pagesEndpoint}/${selected.id}`} onDirty={setDirty} /> : <RichEditor key={`${selected.id}:${editorEpoch}`} initial={selected} endpoint={`${pagesEndpoint}/${selected.id}`} onDirty={setDirty} onBusy={setBusy} hasChildren={pages.some(p => p.parentId === selected.id)} onSaved={page => { setPages(old => old.map(p => p.id === page.id ? page : p)); setSelected(page); }} onDeleted={() => { setPages(old => old.filter(p => p.id !== selected.id)); if (parentId === selected.id) setParentId(''); setSelected(null); setDirty(false); }} />}</><PageReview key={selected.id} endpoint={`${pagesEndpoint}/${selected.id}`} dirty={dirty} /></div> : <section className="editor-card"><p className="eyebrow">DOCUMENT WORKSPACE</p><h1>Tu espacio de ideas.</h1><p>Creá una página o elegí una del árbol. Escribí, organizá y guardá documentos privados.</p><p className="muted">Tiptap · ProseMirror · PostgreSQL</p></section>)}
    </div></main>
  </div>;
}
