'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, DragEvent } from 'react';
import { api, ApiError, describe } from '../api';

const columns = [{ id: 'TODO', label: 'Pendiente' }, { id: 'DOING', label: 'En curso' }, { id: 'DONE', label: 'Terminada' }] as const;
const priorities = [{ id: 'LOW', label: 'Baja' }, { id: 'MEDIUM', label: 'Media' }, { id: 'HIGH', label: 'Alta' }] as const;
type Status = typeof columns[number]['id'];
type Priority = typeof priorities[number]['id'];
type Member = { id: string; displayName: string };
type Draft = { title: string; description: string; priority: Priority; assigneeId: string | null };
type Task = Draft & { id: string; status: Status; version: number; canDelete: boolean; createdAt: string };
type Board = { workspaceName: string; tasks: Task[]; members: Member[] };
const denied = (error: unknown) => error instanceof ApiError && [401, 403, 404].includes(error.status);
const payload = (task: Task) => ({ title: task.title, description: task.description, priority: task.priority, assigneeId: task.assigneeId, status: task.status });
function TaskForm({ task, members, disabled, submit, cancel }: { task?: Task; members: Member[]; disabled: boolean; submit: (draft: Draft, status: Status) => Promise<boolean>; cancel?: () => void }) {
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const draft = { title: String(data.get('title') ?? '').trim(), description: String(data.get('description') ?? ''), priority: String(data.get('priority')) as Priority, assigneeId: String(data.get('assigneeId') ?? '') || null };
    const status = task ? String(data.get('status')) as Status : 'TODO';
    if (await submit(draft, status)) form.reset();
  }
  return <form className="kanban-form" onSubmit={onSubmit} aria-label={task ? 'Editar tarea' : 'Nueva tarea'}>
    <fieldset disabled={disabled}>
      <legend>{task ? 'Editar tarea' : 'Nueva tarea'}</legend>
      <div><label htmlFor="task-title">Título de tarea</label><input id="task-title" name="title" defaultValue={task?.title ?? ''} required maxLength={120} /></div>
      <div><label htmlFor="task-description">Descripción</label><textarea id="task-description" name="description" rows={2} defaultValue={task?.description ?? ''} maxLength={2000} /></div>
      <div><label htmlFor="task-priority">Prioridad</label><select id="task-priority" name="priority" defaultValue={task?.priority ?? 'MEDIUM'}>{priorities.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
      <div><label htmlFor="task-assignee">Responsable</label><select id="task-assignee" name="assigneeId" defaultValue={task?.assigneeId ?? ''}><option value="">Sin asignar</option>{members.map(m => <option key={m.id} value={m.id}>{m.displayName}</option>)}</select></div>
      {task && <div><label htmlFor="task-status">Estado</label><select id="task-status" name="status" defaultValue={task.status}>{columns.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></div>}
      <div className="kanban-actions"><button type="submit">{task ? 'Guardar tarea' : 'Crear tarea'}</button>{cancel && <button type="button" className="workspace-secondary" onClick={cancel}>Cancelar edición</button>}</div>
    </fieldset>
  </form>;
}
export function KanbanBoard({ workspaceId }: { workspaceId: string }) {
  const base = `/workspaces/${encodeURIComponent(workspaceId)}`;
  const endpoint = `${base}/kanban`;
  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);
  const mutating = useRef(false);
  const reading = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const refresh = useCallback(async () => {
    if (!mounted.current || mutating.current || reading.current) return;
    const controller = new AbortController();
    reading.current = controller;
    // Only the currently registered request may publish its result.
    const isCurrent = () => mounted.current && reading.current === controller;
    try {
      const result = await api<Board>(endpoint, 'GET', undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]));
      if (isCurrent()) { setBoard(result); setLoadError(''); }
    } catch (error) {
      if (isCurrent()) {
        setLoadError(describe(error));
        if (denied(error)) { setBoard(null); setEditing(null); }
      }
    } finally {
      if (isCurrent()) { reading.current = null; setLoading(false); }
    }
  }, [endpoint]);
  useEffect(() => {
    mounted.current = true;
    // Start the first read in a cancellable callback, not in the effect body.
    const initial = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), 4000);
    return () => {
      mounted.current = false;
      clearTimeout(initial); clearInterval(timer);
      reading.current?.abort(); reading.current = null;
    };
  }, [refresh]);
  async function change(operation: () => Promise<void>) {
    if (!board || loadError || mutating.current) return false;
    mutating.current = true; reading.current?.abort(); reading.current = null; setBusy(true); setActionError('');
    try { await operation(); return true; }
    catch (error) {
      if (mounted.current) {
        setActionError(describe(error));
        if (denied(error)) { setBoard(null); setEditing(null); }
      }
      return false;
    } finally {
      mutating.current = false;
      if (mounted.current) { setBusy(false); void refresh(); }
    }
  }
  async function create(draft: Draft) {
    return change(async () => {
      const task = await api<Task>(`${endpoint}/tasks`, 'POST', draft, AbortSignal.timeout(10000));
      if (mounted.current) setBoard(old => old && ({ ...old, tasks: [...old.tasks, task] }));
    });
  }
  async function update(task: Task, draft: Draft & { status: Status }) {
    return change(async () => {
      const result = await api<Task>(`${endpoint}/tasks/${task.id}`, 'PATCH', { ...draft, version: task.version }, AbortSignal.timeout(10000));
      if (mounted.current) { setBoard(old => old && ({ ...old, tasks: old.tasks.map(row => row.id === result.id ? result : row) })); setEditing(old => old?.id === result.id ? null : old); }
    });
  }
  async function remove(task: Task) {
    if (!window.confirm(`¿Eliminar la tarea «${task.title}»?`)) return;
    await change(async () => {
      await api<void>(`${endpoint}/tasks/${task.id}`, 'DELETE', { version: task.version }, AbortSignal.timeout(10000));
      if (mounted.current) { setBoard(old => old && ({ ...old, tasks: old.tasks.filter(row => row.id !== task.id) })); setEditing(old => old?.id === task.id ? null : old); }
    });
  }
  const disabled = busy || !!loadError;
  function drop(event: DragEvent<HTMLElement>, status: Status) {
    event.preventDefault();
    if (disabled || editing) return;
    const dragged = event.dataTransfer.getData('application/x-collabspace-task');
    if (!dragged) return;
    const task = board?.tasks.find(row => `${row.id}:${row.version}` === dragged);
    if (!task) { setActionError('La tarjeta cambió durante el arrastre. Actualizá e intentá nuevamente.'); return; }
    if (task.status !== status) void update(task, { ...payload(task), status });
  }
  return <div className="kanban-shell">
    <header className="workspace-top"><Link href={base}>← Páginas del espacio</Link><span className="tag">Kanban · v1.0.0</span></header>
    <main className="kanban-main">
      <div className="kanban-heading"><div><p className="eyebrow">GESTIÓN DE PROYECTOS</p><h1>Tablero Kanban</h1><p className="muted">{board?.workspaceName ?? 'Espacio privado'} · Actualización automática cada 4 segundos</p></div><button className="workspace-secondary" disabled={busy} onClick={() => void refresh()}>Actualizar tablero</button></div>
      {loading && <p role="status">Cargando tablero…</p>}
      {loadError && <p role="alert" className="workspace-error">{loadError}</p>}
      {actionError && <p role="alert" className="workspace-error">{actionError}</p>}
      {board && <>
        <p className="muted">{board.tasks.length} / 300 tareas · Arrastrá una tarjeta a otra columna o usá sus botones. Los cambios requieren conexión.</p>
        {editing ? <TaskForm key={`${editing.id}:${editing.version}`} task={editing} members={board.members} disabled={disabled} submit={(draft, status) => update(editing, { ...draft, status })} cancel={() => { setEditing(null); setActionError(''); }} /> : <TaskForm members={board.members} disabled={disabled} submit={create} />}
        <div className="kanban-columns">{columns.map(column => {
          const tasks = board.tasks.filter(task => task.status === column.id);
          return <section key={column.id} className="kanban-column" aria-label={column.label} onDragOver={event => { if (!disabled && !editing) event.preventDefault(); }} onDrop={event => drop(event, column.id)}>
            <h2>{column.label} <span>{tasks.length}</span></h2>
            {!tasks.length && <p className="empty">Sin tareas</p>}
            {tasks.map(task => <article key={task.id} className="kanban-card" aria-label={task.title} draggable={!disabled && !editing} onDragStart={event => { event.dataTransfer.setData('application/x-collabspace-task', `${task.id}:${task.version}`); event.dataTransfer.effectAllowed = 'move'; }}>
              <h3>{task.title}</h3><p className={`kanban-priority priority-${task.priority.toLowerCase()}`}>Prioridad {priorities.find(p => p.id === task.priority)?.label}</p>
              <p className="kanban-description">{task.description}</p><p className="muted">Responsable: {board.members.find(m => m.id === task.assigneeId)?.displayName ?? 'Sin asignar'}</p>
              <div className="kanban-actions">{columns.filter(c => c.id !== task.status).map(c => <button key={c.id} className="workspace-secondary" disabled={disabled || !!editing} onClick={() => void update(task, { ...payload(task), status: c.id })}>Mover a {c.label}</button>)}</div>
              <div className="kanban-actions"><button className="workspace-secondary" disabled={disabled || !!editing} onClick={() => { setEditing(task); setActionError(''); }}>Editar</button>{task.canDelete && <button className="workspace-secondary" disabled={disabled || !!editing} onClick={() => void remove(task)}>Eliminar</button>}</div>
            </article>)}
          </section>;
        })}</div>
      </>}
      <p className="muted">Los cambios de otros participantes se reciben por REST. Si una tarjeta cambia mientras la editás, el servidor rechaza la revisión anterior; cancelá la edición y abrí la tarjeta actualizada.</p>
    </main>
  </div>;
}
