'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, PointerEvent as ReactPointerEvent } from 'react';
import { api, ApiError, describe } from '../api';

type Kind = 'NOTE' | 'PROCESS' | 'DECISION';
type DiagramNode = { id: string; label: string; x: number; y: number; kind: Kind };
type Edge = { id: string; source: string; target: string };
type Graph = { nodes: DiagramNode[]; edges: Edge[] };
type Board = { workspaceName: string; viewerId: string; graph: Graph; version: number; updatedAt: string | null };
type Draft = { graph: Graph; version: number; viewerId: string };
type Drag = { pointer: number; node: DiagramNode; x: number; y: number; draft: Draft };
const kinds: { id: Kind; label: string }[] = [{ id: 'NOTE', label: 'Nota' }, { id: 'PROCESS', label: 'Proceso' }, { id: 'DECISION', label: 'Decisión' }];
const denied = (error: unknown) => error instanceof ApiError && [401, 403, 404].includes(error.status);
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, Math.round(value)));
const move = (graph: Graph, id: string, x: number, y: number): Graph => ({ ...graph, nodes: graph.nodes.map(node => node.id === id ? { ...node, x: clamp(x, 840), y: clamp(y, 520) } : node) });
function point(event: ReactPointerEvent<SVGGElement>) {
  const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
  return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
}
// Clip each line to the rectangular node boundary; arrows end outside the target.
function boundary(from: DiagramNode, to: DiagramNode) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const scale = Math.max(Math.abs(dx) / 80, Math.abs(dy) / 40);
  return scale === 0 ? { x: from.x + 80, y: from.y + 40 } : { x: from.x + 80 + dx / scale, y: from.y + 40 + dy / scale };
}
export function Whiteboard({ workspaceId }: { workspaceId: string }) {
  const base = `/workspaces/${encodeURIComponent(workspaceId)}`;
  const endpoint = `${base}/whiteboard`;
  const [board, setBoard] = useState<Board | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selected, setSelected] = useState('');
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const mounted = useRef(false);
  const viewer = useRef<string | null>(null);
  const saving = useRef(false);
  const reading = useRef<AbortController | null>(null);
  const drag = useRef<Drag | null>(null);
  const refresh = useCallback(async () => {
    if (!mounted.current || saving.current || reading.current) return;
    const controller = new AbortController(); reading.current = controller;
    const current = () => mounted.current && reading.current === controller;
    try {
      const next = await api<Board>(endpoint, 'GET', undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]));
      if (current()) {
        if (viewer.current !== next.viewerId) {
          drag.current = null; setDraft(null); setSelected(''); setSource(''); setTarget(''); setActionError('');
        }
        viewer.current = next.viewerId; setBoard(next); setLoadError('');
      }
    } catch (error) {
      if (current()) {
        setLoadError(describe(error));
        if (denied(error)) {
          viewer.current = null; drag.current = null; setBoard(null); setDraft(null); setSelected(''); setSource(''); setTarget(''); setActionError('');
        }
      }
    } finally { if (current()) { reading.current = null; setLoading(false); } }
  }, [endpoint]);
  useEffect(() => {
    mounted.current = true;
    // React lint: no synchronous state updates from the effect body.
    const initial = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), 5000);
    return () => { mounted.current = false; clearTimeout(initial); clearInterval(timer); reading.current?.abort(); reading.current = null; drag.current = null; };
  }, [refresh]);
  const dirty = draft !== null;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const graph = draft?.graph ?? board?.graph;
  const chosen = graph?.nodes.find(node => node.id === selected);
  const disabled = busy || !!loadError;
  function edit(transform: (graph: Graph) => Graph) {
    if (!board || disabled || saving.current || viewer.current !== board.viewerId) return;
    setActionError('');
    setDraft(old => ({ version: old?.version ?? board.version, viewerId: board.viewerId, graph: transform(old?.graph ?? board.graph) }));
  }
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!graph || disabled || graph.nodes.length >= 60) return;
    const form = event.currentTarget, data = new FormData(form);
    const label = String(data.get('label') ?? '').trim();
    if (!label || /[\u0000-\u001f\u007f\ud800-\udfff]/u.test(label)) { setActionError('Ingresá una etiqueta válida.'); return; }
    const kind = String(data.get('kind')) as Kind;
    const index = graph.nodes.length;
    const node: DiagramNode = { id: crypto.randomUUID(), label, kind, x: 20 + (index % 5) * 190, y: 20 + (Math.floor(index / 5) % 5) * 112 };
    edit(current => ({ ...current, nodes: [...current.nodes, node] })); setSelected(node.id); form.reset();
  }
  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!graph || disabled || !source || !target) return;
    if (source === target || !graph.nodes.some(n => n.id === source) || !graph.nodes.some(n => n.id === target) || graph.edges.some(e => e.source === source && e.target === target) || graph.edges.length >= 120) { setActionError('Elegí dos nodos distintos sin una conexión existente.'); return; }
    const edge = { id: crypto.randomUUID(), source, target };
    edit(current => ({ ...current, edges: [...current.edges, edge] }));
  }
  function removeNode(id: string) {
    edit(current => ({ nodes: current.nodes.filter(n => n.id !== id), edges: current.edges.filter(e => e.source !== id && e.target !== id) }));
    setSelected(''); if (source === id) setSource(''); if (target === id) setTarget('');
  }
  function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!chosen) return;
    const label = String(new FormData(event.currentTarget).get('label') ?? '').trim();
    if (!label || /[\u0000-\u001f\u007f\ud800-\udfff]/u.test(label)) { setActionError('Ingresá una etiqueta válida.'); return; }
    edit(current => ({ ...current, nodes: current.nodes.map(node => node.id === chosen.id ? { ...node, label } : node) }));
  }
  function begin(event: ReactPointerEvent<SVGGElement>, node: DiagramNode) {
    if (event.button !== 0 || !board || !graph || disabled || saving.current) return;
    const at = point(event); if (!at) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelected(node.id);
    drag.current = { pointer: event.pointerId, node, x: at.x, y: at.y, draft: draft ?? { graph, version: board.version, viewerId: board.viewerId } };
  }
  function pointerMove(event: ReactPointerEvent<SVGGElement>) {
    const start = drag.current;
    if (!start || event.pointerId !== start.pointer || disabled || saving.current || viewer.current !== start.draft.viewerId) return;
    const at = point(event); if (!at) return;
    const x = start.node.x + at.x - start.x, y = start.node.y + at.y - start.y;
    if (Math.abs(at.x - start.x) + Math.abs(at.y - start.y) < 2 && !draft) return;
    setDraft(old => ({ ...start.draft, graph: move(old?.graph ?? start.draft.graph, start.node.id, x, y) }));
  }
  function end(event: ReactPointerEvent<SVGGElement>) { if (drag.current?.pointer === event.pointerId) drag.current = null; }
  async function save() {
    if (!draft || !board || disabled || saving.current || viewer.current !== draft.viewerId) return;
    saving.current = true; drag.current = null; reading.current?.abort(); reading.current = null; setBusy(true); setActionError('');
    try {
      const result = await api<Board>(endpoint, 'PATCH', draft, AbortSignal.timeout(10000));
      if (mounted.current) { setBoard(result); setDraft(null); }
    } catch (error) {
      if (mounted.current) {
        setActionError(describe(error));
        if (denied(error)) { viewer.current = null; setBoard(null); setDraft(null); setSelected(''); setSource(''); setTarget(''); }
      }
    } finally { saving.current = false; if (mounted.current) { setBusy(false); void refresh(); } }
  }
  function discard() {
    if (!draft || busy || !window.confirm('¿Descartar los cambios locales de la pizarra?')) return;
    drag.current = null; setDraft(null); setSelected(''); setSource(''); setTarget(''); setActionError(''); void refresh();
  }
  const conflict = !!(draft && board && draft.version !== board.version);
  const message = actionError || loadError;
  return <div className="whiteboard-shell">
    <header className="workspace-top"><nav aria-label="Navegación del espacio"><Link href={base} onClick={event => { if (busy || (dirty && !window.confirm('Hay cambios sin guardar. ¿Salir?'))) event.preventDefault(); }}>← Páginas del espacio</Link><Link href={`${base}/kanban`} onClick={event => { if (busy || (dirty && !window.confirm('Hay cambios sin guardar. ¿Salir?'))) event.preventDefault(); }}>Kanban</Link></nav><span className="tag">Whiteboard · v1.0.0</span></header>
    <main className="whiteboard-main">
      <div className="whiteboard-heading"><div><p className="eyebrow">DIAGRAMAS COMPARTIDOS</p><h1>Pizarra interactiva</h1><p className="muted">{board?.workspaceName ?? 'Espacio privado'} · Lienzo SVG · Actualización cada 5 segundos</p></div><div className="whiteboard-actions"><button className="workspace-secondary" disabled={busy} onClick={() => void refresh()}>Actualizar pizarra</button><button disabled={disabled || !dirty} onClick={() => void save()}>Guardar pizarra</button><button className="workspace-secondary" disabled={busy || !dirty} onClick={discard}>Descartar borrador</button></div></div>
      {loading && <p role="status">Cargando pizarra…</p>}
      {message && <p className="workspace-error" role="alert">{message}</p>}
      {board && graph && <>
        <p role="status" className="whiteboard-status">{busy ? 'Guardando…' : dirty ? `Cambios sin guardar · revisión base ${draft.version}` : `Revisión persistida ${board.version}`} {conflict && '· Existe una revisión más reciente; tu borrador se conserva.'}</p>
        <div className="whiteboard-grid">
          <div className="whiteboard-canvas"><svg viewBox="0 0 1000 600" role="group" aria-label="Lienzo de diagrama">
            <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#cbd3e4" /></pattern><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#5b6280" /></marker></defs>
            <rect width="1000" height="600" fill="url(#grid)" />
            {graph.edges.map(edge => { const from = graph.nodes.find(n => n.id === edge.source), to = graph.nodes.find(n => n.id === edge.target); if (!from || !to) return null; const a = boundary(from, to), b = boundary(to, from); return <line key={edge.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#5b6280" strokeWidth="2.5" markerEnd="url(#arrow)" />; })}
            {graph.nodes.map(node => <g key={node.id} transform={`translate(${node.x} ${node.y})`} className={`diagram-node node-${node.kind.toLowerCase()}${selected === node.id ? ' selected' : ''}`} role="button" tabIndex={disabled ? -1 : 0} aria-label={`Nodo ${node.label}`} aria-pressed={selected === node.id} onClick={() => { if (!disabled) setSelected(node.id); }} onKeyDown={event => { if (!disabled && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); setSelected(node.id); } }} onPointerDown={event => begin(event, node)} onPointerMove={pointerMove} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
              <rect width="160" height="80" rx={node.kind === 'NOTE' ? 4 : node.kind === 'DECISION' ? 24 : 12} />
              <foreignObject x="8" y="8" width="144" height="64" pointerEvents="none"><div className="diagram-label">{node.label}</div></foreignObject>
            </g>)}
          </svg></div>
          <aside className="whiteboard-tools" aria-label="Herramientas de pizarra">
            <form onSubmit={add}><fieldset disabled={disabled || graph.nodes.length >= 60}><legend>Nuevo nodo</legend><label htmlFor="node-label">Etiqueta del nodo</label><input id="node-label" name="label" required maxLength={48} /><label htmlFor="node-kind">Tipo de nodo</label><select id="node-kind" name="kind">{kinds.map(kind => <option key={kind.id} value={kind.id}>{kind.label}</option>)}</select><button>Agregar nodo</button></fieldset></form>
            {chosen && <section aria-label="Nodo seleccionado"><h2>{chosen.label}</h2><form key={`${chosen.id}:${chosen.label}`} onSubmit={rename}><fieldset disabled={disabled}><label htmlFor="rename-node">Nueva etiqueta</label><input id="rename-node" name="label" defaultValue={chosen.label} required maxLength={48} /><button>Renombrar nodo</button></fieldset></form><div className="whiteboard-actions">{([{ label: 'Izquierda', x: -20, y: 0 }, { label: 'Derecha', x: 20, y: 0 }, { label: 'Arriba', x: 0, y: -20 }, { label: 'Abajo', x: 0, y: 20 }]).map(direction => <button key={direction.label} className="workspace-secondary" disabled={disabled} onClick={() => edit(current => move(current, chosen.id, chosen.x + direction.x, chosen.y + direction.y))}>{direction.label}</button>)}<button className="workspace-secondary" disabled={disabled} onClick={() => removeNode(chosen.id)}>Eliminar nodo</button></div></section>}
            <form onSubmit={connect}><fieldset disabled={disabled || graph.nodes.length < 2 || graph.edges.length >= 120}><legend>Conectar nodos</legend><label htmlFor="edge-source">Origen</label><select id="edge-source" value={source} onChange={event => setSource(event.target.value)} required><option value="">Elegir origen</option>{graph.nodes.map(node => <option key={node.id} value={node.id}>{node.label}</option>)}</select><label htmlFor="edge-target">Destino</label><select id="edge-target" value={target} onChange={event => setTarget(event.target.value)} required><option value="">Elegir destino</option>{graph.nodes.map(node => <option key={node.id} value={node.id}>{node.label}</option>)}</select><button>Agregar conexión</button></fieldset></form>
            <section aria-label="Conexiones"><h2>Conexiones</h2>{graph.edges.map(edge => <div className="whiteboard-edge" key={edge.id}><span>{graph.nodes.find(n => n.id === edge.source)?.label} → {graph.nodes.find(n => n.id === edge.target)?.label}</span><button className="workspace-secondary" disabled={disabled} onClick={() => edit(current => ({ ...current, edges: current.edges.filter(e => e.id !== edge.id) }))}>Quitar conexión</button></div>)}</section>
          </aside>
        </div>
        <p className="muted">{graph.nodes.length} / 60 nodos · {graph.edges.length} / 120 conexiones. Arrastrá los nodos o seleccioná uno y usá los botones de dirección. Los cambios locales no se envían hasta guardar.</p>
      </>}
    </main>
  </div>;
}
