'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, describe } from '../api';
import { accessDenied, downloadBlob, resourceRequest } from '../../resource-client';

type StoredFile = { id: string; name: string; size: number; sha256: string; createdAt: string; canDelete: boolean };
type FileList = { viewerId: string; workspaceName: string; files: StoredFile[]; usedBytes: number; maxBytes: number; maxFiles: number };
const mib = (bytes: number) => (bytes / (1024 * 1024)).toFixed(2);

export function WorkspaceFiles({ workspaceId }: { workspaceId: string }) {
  const base = `/workspaces/${encodeURIComponent(workspaceId)}`;
  const endpoint = `${base}/files`;
  const [list, setList] = useState<FileList | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(false);
  const pending = useRef(false);
  const refresh = useCallback(async () => {
    if (!mounted.current || pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try {
      const result = await api<FileList>(endpoint, 'GET', undefined, AbortSignal.timeout(10000));
      if (mounted.current) setList(result);
    } catch (reason) {
      if (mounted.current) { setError(describe(reason)); if (accessDenied(reason)) setList(null); }
    } finally {
      pending.current = false;
      if (mounted.current) { setBusy(false); setLoading(false); }
    }
  }, [endpoint]);
  useEffect(() => {
    mounted.current = true;
    const timer = setTimeout(() => void refresh(), 0);
    return () => { mounted.current = false; clearTimeout(timer); };
  }, [refresh]);
  async function run(operation: () => Promise<void>) {
    if (!list || pending.current || !mounted.current) return;
    pending.current = true; setBusy(true); setError('');
    try { await operation(); }
    catch (reason) { if (mounted.current) { setError(describe(reason)); if (accessDenied(reason)) setList(null); } }
    finally { pending.current = false; if (mounted.current) setBusy(false); }
  }
  const viewer = list ? `?viewerId=${encodeURIComponent(list.viewerId)}` : '';
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const file = body.get('file');
    if (!(file instanceof File) || file.size < 1 || file.size > 2 * 1024 * 1024) { setError('Seleccioná un archivo de 1 byte a 2 MiB.'); return; }
    await run(async () => {
      const response = await resourceRequest(`${endpoint}${viewer}`, 'POST', body);
      const saved = await response.json() as StoredFile;
      if (mounted.current) {
        form.reset();
        setList(old => old && ({ ...old, files: [saved, ...old.files], usedBytes: old.usedBytes + saved.size }));
      }
    });
  }
  function download(file: StoredFile) {
    void run(async () => {
      const response = await resourceRequest(`${endpoint}/${file.id}/content${viewer}`);
      const blob = await response.blob();
      if (mounted.current) downloadBlob(blob, file.name);
    });
  }
  function remove(file: StoredFile) {
    if (!window.confirm(`¿Eliminar permanentemente «${file.name}»?`)) return;
    void run(async () => {
      await resourceRequest(`${endpoint}/${file.id}${viewer}`, 'DELETE');
      if (mounted.current) setList(old => old && ({ ...old, files: old.files.filter(row => row.id !== file.id), usedBytes: old.usedBytes - file.size }));
    });
  }
  return <main className="resources-main">
    <header className="workspace-top"><Link href={base}>← Páginas del espacio</Link><Link href="/workspaces/search">Búsqueda global</Link></header>
    <div className="resources-content"><div className="resources-heading"><div><p className="eyebrow">ARCHIVOS PRIVADOS</p><h1>Archivos del espacio</h1><p className="muted">{list?.workspaceName ?? 'Workspace'} · v1.0.0</p></div><button className="workspace-secondary" disabled={busy} onClick={() => void refresh()}>Actualizar archivos</button></div>
      {loading && <p role="status">Cargando archivos…</p>}
      {error && <p role="alert" className="workspace-error">{error}</p>}
      {list && <><section className="resources-panel" aria-label="Cargar archivo"><h2>Subir un archivo</h2><p>{list.files.length} / {list.maxFiles} archivos · {mib(list.usedBytes)} / {mib(list.maxBytes)} MiB</p><form onSubmit={upload}><label htmlFor="workspace-file">Seleccionar archivo</label><input id="workspace-file" name="file" type="file" accept=".txt,.md,.csv,.json,.pdf,.png,.jpg,.jpeg,.webp" required disabled={busy}/><button disabled={busy}>Subir archivo</button></form><p className="muted">Hasta 2 MiB por archivo. Nombres ASCII (sin acentos). Los archivos se descargan, no se ejecutan ni se muestran inline; no hay análisis antivirus.</p></section>
      <section className="resources-panel" aria-label="Archivos guardados"><h2>Archivos guardados</h2>{list.files.length === 0 && <p>Sin archivos.</p>}{list.files.map(file => <article key={file.id} className="resources-row" aria-label={file.name}><div><h3>{file.name}</h3><p>{file.size} bytes · {new Date(file.createdAt).toLocaleDateString('es-AR')}</p><details><summary>SHA-256</summary><code>{file.sha256}</code></details></div><div className="resources-actions"><button disabled={busy} onClick={() => download(file)}>Descargar</button>{file.canDelete && <button className="workspace-secondary" disabled={busy} onClick={() => remove(file)}>Eliminar archivo</button>}</div></article>)}</section></>}
      <p className="muted">Requiere conexión. Actualizá la lista antes de repetir una carga si se interrumpió la respuesta.</p>
    </div>
  </main>;
}
