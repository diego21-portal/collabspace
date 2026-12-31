'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, describe } from '../[workspaceId]/api';
import { accessDenied, downloadBlob } from '../resource-client';

type Hit = { kind: 'PAGE' | 'TASK' | 'DIAGRAM' | 'FILE'; id: string; workspaceId: string; workspaceName: string; title: string };
type SearchResult = { viewerId: string; results: Hit[] };
const names = { PAGE: 'Documento', TASK: 'Tarea', DIAGRAM: 'Nodo de pizarra', FILE: 'Archivo' };
function href(hit: Hit) {
  const root = `/workspaces/${encodeURIComponent(hit.workspaceId)}`;
  if (hit.kind === 'PAGE') return `${root}?page=${encodeURIComponent(hit.id)}`;
  if (hit.kind === 'TASK') return `${root}/kanban`;
  if (hit.kind === 'DIAGRAM') return `${root}/whiteboard`;
  return `${root}/files`;
}
export function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(false);
  const pending = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const q = query.trim();
    setResult(null); setError('');
    if (q.length < 2 || q.length > 80) { setError('Ingresá entre 2 y 80 caracteres.'); return; }
    pending.current = true; setBusy(true);
    try {
      const data = await api<SearchResult>(`/search?q=${encodeURIComponent(q)}`, 'GET', undefined, AbortSignal.timeout(15000));
      if (mounted.current) setResult(data);
    } catch (reason) { if (mounted.current) setError(describe(reason)); }
    finally { pending.current = false; if (mounted.current) setBusy(false); }
  }
  async function exportJson(hit: Hit) {
    if (!result || pending.current || (hit.kind !== 'PAGE' && hit.kind !== 'DIAGRAM')) return;
    pending.current = true; setBusy(true); setError('');
    try {
      const signal = AbortSignal.timeout(15000);
      const root = `/workspaces/${encodeURIComponent(hit.workspaceId)}/export`;
      const path = hit.kind === 'PAGE' ? `${root}/pages/${hit.id}` : `${root}/whiteboard`;
      const data = await api<object>(`${path}?viewerId=${encodeURIComponent(result.viewerId)}`, 'GET', undefined, signal);
      if (mounted.current) downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${hit.kind.toLowerCase()}-${hit.kind === 'PAGE' ? hit.id : hit.workspaceId}.json`);
    } catch (reason) { if (mounted.current) { setError(describe(reason)); if (accessDenied(reason)) setResult(null); } }
    finally { pending.current = false; if (mounted.current) setBusy(false); }
  }
  return <main className="resources-main"><header className="workspace-top"><Link href="/workspaces">← Mis espacios</Link><span>Search · v1.0.0</span></header><div className="resources-content">
    <div className="resources-heading"><div><p className="eyebrow">COLLABSPACE SEARCH</p><h1>Búsqueda global</h1><p className="muted">Documentos, tareas, nodos de diagramas y nombres de archivos de tus espacios.</p></div></div>
    <section className="resources-panel"><form onSubmit={search}><label htmlFor="global-query">Buscar recursos</label><input id="global-query" value={query} onChange={event => setQuery(event.target.value)} minLength={2} maxLength={80} required disabled={busy}/><button disabled={busy}>Buscar</button></form><p className="muted">Busca texto persistido y nombres, no borradores ni contenido binario. Hasta 50 resultados en tus 100 espacios más recientes.</p></section>
    {busy && <p role="status">Procesando…</p>}{error && <p role="alert" className="workspace-error">{error}</p>}
    {result && <section className="resources-panel" aria-label="Resultados de búsqueda"><h2>Resultados ({result.results.length})</h2>{result.results.length === 0 && <p>Sin resultados.</p>}{result.results.map(hit => <article key={`${hit.kind}:${hit.workspaceId}:${hit.id}`} className="resources-row" aria-label={hit.title}><div><p className="muted">{names[hit.kind]} · {hit.workspaceName}</p><h3>{hit.title}</h3></div><div className="resources-actions"><Link href={href(hit)}>Abrir {names[hit.kind].toLowerCase()}</Link>{(hit.kind === 'PAGE' || hit.kind === 'DIAGRAM') && <button disabled={busy} className="workspace-secondary" onClick={() => void exportJson(hit)}>Exportar JSON</button>}</div></article>)}</section>}
  </div></main>;
}
