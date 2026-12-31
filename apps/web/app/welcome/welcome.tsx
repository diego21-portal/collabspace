import Link from 'next/link';

const features = [
  { number: '01', title: 'Documentos', description: 'Editor enriquecido, coedición con Yjs, comentarios y versiones persistidas.' },
  { number: '02', title: 'Kanban', description: 'Organizá prioridades, responsables y tareas con control de concurrencia.' },
  { number: '03', title: 'Pizarra', description: 'Conectá ideas y diseñá procesos con diagramas SVG interactivos.' },
  { number: '04', title: 'Recursos', description: 'Encontrá contenido autorizado, gestioná archivos y exportá JSON.' },
];
export function Welcome() {
  return <div className="welcome-shell">
    <header className="welcome-nav"><Link href="/welcome" className="welcome-brand"><span className="mark">C</span>CollabSpace</Link><Link className="welcome-cta" href="/workspaces">Entrar al espacio →</Link></header>
    <main className="welcome-main">
      <section className="welcome-hero"><div><span className="welcome-badge">COLLABSPACE 1.0 · ENGINEERING WORKSPACE</span><h1>Tu equipo.<br/>Un solo <span>espacio.</span></h1><p>Escribí, organizá y conectá ideas. Una plataforma integrada para equipos pequeños, con documentos colaborativos y herramientas de proyecto.</p><Link href="/workspaces" className="welcome-cta">Abrir CollabSpace →</Link><p className="welcome-caption">Demo controlada · PostgreSQL · CRDT · REST</p></div>
      <div className="welcome-preview" aria-label="Vista ilustrativa del espacio de trabajo"><div className="preview-top"><span className="preview-dot"/><strong>Engineering studio</strong><span className="preview-pill">Ejemplo</span></div><div className="preview-body"><aside><b>WORKSPACE</b><span>▤ Documentos</span><span>▦ Kanban</span><span>◇ Pizarra</span><span>⌕ Búsqueda</span></aside><div><p className="eyebrow">PLANIFICACIÓN</p><h2>Roadmap de equipo</h2><div className="preview-line"/><div className="preview-line short"/><div className="preview-board"><div><b>Pendiente</b><span>Diseño API</span></div><div><b>En curso</b><span>Integración</span></div><div><b>Terminada</b><span>Arquitectura</span></div></div><p className="preview-footer">Diagrama de producto · datos ilustrativos</p></div></div></div></section>
      <section className="welcome-features" aria-label="Herramientas de CollabSpace">{features.map(feature => <article key={feature.number}><span>{feature.number}</span><h2>{feature.title}</h2><p>{feature.description}</p></article>)}</section>
      <footer className="welcome-footer"><span>CollabSpace · v1.0.0</span><span>Diseñado para colaboración controlada, no para datos sensibles.</span></footer>
    </main>
  </div>;
}
