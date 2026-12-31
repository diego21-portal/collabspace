import Link from 'next/link';
import { Lab } from './lab';
import { PROXY_MODE } from './transport';
import { Welcome } from './welcome/welcome';
export default function Home() {
  if (PROXY_MODE) return <Welcome />;
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="mark">C</span><div>CollabSpace<small>Engineering workspace</small></div></div>
      <p className="section-label">WORKSPACE DE DEMOSTRACIÓN</p>
      <div className="nav-active"><span aria-hidden="true">▤</span> Laboratorio de colaboración</div>
      <Link href="/workspaces" style={{color: '#e0e7ff', fontSize: 13}}>↗ Mis espacios</Link>
      <div className="side-note"><span className="tag">v0.1.0 · starter</span><p>Una sala local, dos réplicas, un documento compartido.</p></div>
    </aside>
    <main>
      <header className="top"><span>Laboratorio / Documento compartido</span><span className="tag">Solo local</span></header>
      <div className="content">
        <p className="eyebrow">REAL-TIME ENGINEERING</p><h1>Ideas que se sincronizan.</h1>
        <p className="intro">Probá cómo dos clientes independientes editan un documento sin enviar el texto completo en cada pulsación.</p>
        <Lab />
        <section className="explainer" aria-label="Arquitectura del laboratorio"><div><b>01 / React</b><p>Representa el estado local.</p></div><div><b>02 / Yjs</b><p>Combina operaciones CRDT.</p></div><div><b>03 / WebSocket</b><p>Hocuspocus transporta actualizaciones.</p></div></section>
      </div>
    </main>
  </div>;
}
