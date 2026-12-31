'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { API_BASE } from '../transport';

type Account = { id: string; email: string; displayName: string };
type Workspace = { id: string; name: string; createdAt: string; role: 'OWNER' | 'MEMBER' };
class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
async function request<T>(path: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method, credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(15000),
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const message = Array.isArray(error.message) ? error.message.join(' · ') : error.message;
    throw new ApiError(response.status, typeof message === 'string' ? message : `Error HTTP ${response.status}`);
  }
  return response.status === 204 ? undefined as T : await response.json() as T;
}
function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con la API. Comprobá que PostgreSQL y NestJS estén funcionando.';
}

type SessionData = {
  account: Account | null;
  spaces: Workspace[];
  message: string;
};

async function loadSession(): Promise<SessionData> {
  try {
    const account = await request<Account>('/auth/me');
    const spaces = await request<Workspace[]>('/workspaces');

    return {
      account,
      spaces,
      message: '',
    };
  } catch (error) {
    return {
      account: null,
      spaces: [],
      message:
        error instanceof ApiError && error.status === 401
          ? ''
          : errorMessage(error),
    };
  }
}

export function WorkspaceDashboard() {
  const [account, setAccount] = useState<Account | null>(null);
  const [spaces, setSpaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  async function refresh() {
    const result = await loadSession();

    setAccount(result.account);
    setSpaces(result.spaces);
    setMessage(result.message);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    void loadSession().then((result) => {
      if (!active) return;

      setAccount(result.account);
      setSpaces(result.spaces);
      setMessage(result.message);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setNotice('');
    const form = new FormData(event.currentTarget);
    const credentials = { email: String(form.get('email')), password: String(form.get('password')) };
    try {
      if (mode === 'register') {
        await request('/auth/register', { ...credentials, displayName: String(form.get('displayName')) });
        setMode('login'); setNotice('Cuenta creada. Iniciá sesión con tus credenciales.');
      } else {
        await request('/auth/login', credentials); await refresh();
      }
    } catch (error) { setMessage(errorMessage(error)); }
    finally { setBusy(false); }
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setNotice('');
    try {
      const workspace = await request<Workspace>('/workspaces', { name });
      setSpaces(previous => [workspace, ...previous]); setName(''); setNotice('Espacio creado correctamente.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { setAccount(null); setSpaces([]); }
      setMessage(errorMessage(error));
    } finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true); setMessage(''); setNotice('');
    try { await request('/auth/logout', undefined, 'POST'); setAccount(null); setSpaces([]); }
    catch (error) { setMessage(errorMessage(error)); }
    finally { setBusy(false); }
  }
  if (loading) return <p role="status">Comprobando sesión…</p>;
  return <>
    {message && <p className="workspace-error" role="alert">{message}</p>}
    {notice && <p className="workspace-notice" role="status">{notice}</p>}
    {!account ? <section className="identity-panel">
      <p className="eyebrow">IDENTITY & ACCESS</p>
      <h1>{mode === 'login' ? 'Volvé a tu espacio.' : 'Creá tu cuenta.'}</h1>
      <p className="muted">Tu espacio privado para documentos, tareas, diagramas y archivos. Usá datos ficticios en esta demo.</p>
      <form onSubmit={authenticate} key={mode}>
        {mode === 'register' && <><label htmlFor="displayName">Nombre</label><input id="displayName" name="displayName" required minLength={2} maxLength={80} autoComplete="name" /></>}
        <label htmlFor="email">Correo electrónico</label><input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
        <label htmlFor="password">Contraseña (mínimo 12 caracteres)</label><input id="password" name="password" type="password" required minLength={12} maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
        <button disabled={busy} type="submit">{busy ? 'Procesando…' : mode === 'login' ? 'Iniciar sesión' : 'Registrarme'}</button>
      </form>
      <button className="workspace-link-button" disabled={busy} onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage(''); setNotice(''); }}>{mode === 'login' ? 'Crear una cuenta' : 'Ya tengo una cuenta'}</button>
    </section> : <>
      <div className="workspace-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h1>Hola, {account.displayName}.</h1><p className="muted">Gestioná tus espacios de colaboración.</p></div><button className="workspace-secondary" onClick={logout} disabled={busy}>Cerrar sesión</button></div>
      <section className="workspace-create"><h2>Nuevo espacio</h2><form onSubmit={create}><label htmlFor="workspace-name">Nombre del espacio</label><div className="input-row"><input id="workspace-name" value={name} onChange={event => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Equipo de ingeniería" /><button disabled={busy} type="submit">Crear espacio</button></div></form></section>
      <div className="workspace-heading"><h2>Mis espacios</h2><span className="tag">{spaces.length} visibles</span></div>
      {spaces.length === 0 ? <p className="empty">Todavía no tenés espacios. Creá el primero para comenzar.</p> : <div className="workspace-grid">{spaces.map(space => <article key={space.id} className="workspace-item"><span className="workspace-icon" aria-hidden="true">▦</span><h3>{space.name}</h3><p className="muted">Creado: {new Date(space.createdAt).toLocaleDateString('es-AR')}</p><span className="tag">{space.role}</span><div className="space-actions"><Link className="workspace-open" href={`/workspaces/${space.id}`}>Abrir páginas →</Link><Link href={`/workspaces/${space.id}/kanban`}>Kanban</Link><Link href={`/workspaces/${space.id}/whiteboard`}>Pizarra</Link><Link href={`/workspaces/${space.id}/files`}>Archivos</Link></div></article>)}</div>}
      <p className="muted workspace-footnote">Hasta 100 espacios visibles. Documentos, tareas y diagramas se guardan en PostgreSQL; las páginas convertidas admiten coedición en vivo.</p>
    </>}
  </>;
}
