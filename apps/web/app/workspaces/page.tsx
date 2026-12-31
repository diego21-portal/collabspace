import Link from 'next/link';
import { PROXY_MODE } from '../transport';
import { WorkspaceDashboard } from './workspace-dashboard';
import { OfflinePrivacy } from './offline-privacy';
import './workspaces.css';

export default function WorkspacesPage() {
  return <div className="workspace-shell">
    <aside className="workspace-sidebar">
      <Link className="brand" href="/workspaces"><span className="mark">C</span><div>CollabSpace<small>Team workspace</small></div></Link>
      <p className="section-label">GENERAL</p>
      <span className="workspace-active">▦ Mis espacios</span>
      <Link href="/workspaces/search">Búsqueda global</Link>
      <Link href="/welcome">Acerca de CollabSpace</Link>
      {!PROXY_MODE && <Link href="/">↗ Laboratorio CRDT (público local)</Link>}
      <div className="side-note">v1.0.0 · Integrated Workspace<br/>{PROXY_MODE ? 'Demo HTTPS restringida' : 'Entorno de desarrollo local'}</div>
    </aside>
    <main className="workspace-main" id="main-content">
      <header className="workspace-top"><span>CollabSpace / Workspaces</span><span className="tag">{PROXY_MODE ? 'HTTPS' : 'Local'} · PostgreSQL</span></header>
      <div className="workspace-content"><WorkspaceDashboard /><OfflinePrivacy /></div>
    </main>
  </div>;
}
