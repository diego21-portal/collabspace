import Link from 'next/link';
import { WorkspaceDashboard } from './workspace-dashboard';
import './workspaces.css';

export default function WorkspacesPage() {
  return <div className="workspace-shell">
    <aside className="workspace-sidebar">
      <Link className="brand" href="/workspaces"><span className="mark">C</span><div>CollabSpace<small>Team workspace</small></div></Link>
      <p className="section-label">GENERAL</p>
      <span className="workspace-active">▦ Mis espacios</span>
      <Link href="/">↗ Laboratorio CRDT (público local)</Link>
      <div className="side-note">v0.2.0 · Identity & Workspaces<br/>Entorno de desarrollo local</div>
    </aside>
    <main className="workspace-main">
      <header className="workspace-top"><span>CollabSpace / Workspaces</span><span className="tag">Local · PostgreSQL</span></header>
      <div className="workspace-content"><WorkspaceDashboard /></div>
    </main>
  </div>;
}
