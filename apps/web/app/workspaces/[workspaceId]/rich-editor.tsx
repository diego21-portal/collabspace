'use client';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import type { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { api, describe, type PageDocument } from './api';

const blocks: { label: string; hint: string; run: (editor: Editor) => void }[] = [
  { label: 'Texto', hint: 'Párrafo normal', run: e => { e.chain().focus().setParagraph().run(); } },
  { label: 'Título 1', hint: 'Encabezado principal', run: e => { e.chain().focus().setHeading({ level: 1 }).run(); } },
  { label: 'Título 2', hint: 'Subsección', run: e => { e.chain().focus().setHeading({ level: 2 }).run(); } },
  { label: 'Título 3', hint: 'Apartado', run: e => { e.chain().focus().setHeading({ level: 3 }).run(); } },
  { label: 'Lista', hint: 'Viñetas', run: e => { e.chain().focus().toggleBulletList().run(); } },
  { label: 'Lista numerada', hint: 'Pasos ordenados', run: e => { e.chain().focus().toggleOrderedList().run(); } },
  { label: 'Cita', hint: 'Bloque destacado', run: e => { e.chain().focus().toggleBlockquote().run(); } },
  { label: 'Código', hint: 'Bloque monoespaciado', run: e => { e.chain().focus().toggleCodeBlock().run(); } },
  { label: 'Separador', hint: 'Línea horizontal', run: e => { e.chain().focus().setHorizontalRule().run(); } },
];
export function RichEditor({ initial, endpoint, onDirty, onBusy, onSaved, onDeleted, hasChildren }: {
  initial: PageDocument; endpoint: string; onDirty: (dirty: boolean) => void;
  onBusy: (busy: boolean) => void; onSaved: (page: PageDocument) => void; onDeleted: () => void; hasChildren: boolean;
}) {
  const [title, setTitle] = useState(initial.title);
  const [version, setVersion] = useState(initial.version);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false, heading: { levels: [1, 2, 3] } })],
    content: initial.content, immediatelyRender: false,
    editorProps: { attributes: { class: 'document-surface', role: 'textbox', 'aria-label': 'Contenido de la página', 'aria-multiline': 'true' } },
    onUpdate: () => { setDirty(true); onDirty(true); },
  });
  const active = useEditorState({ editor, selector: ({ editor: e }) => e ? { bold: e.isActive('bold'), italic: e.isActive('italic'), strike: e.isActive('strike'), underline: e.isActive('underline'), code: e.isActive('code') } : null });
  useEffect(() => { if (menu) menuRef.current?.querySelector('button')?.focus(); }, [menu]);
  function markDirty() { setDirty(true); onDirty(true); }
  function lock(value: boolean) { pending.current = value; setBusy(value); onBusy(value); if (editor && !editor.isDestroyed) editor.setEditable(!value); }
  async function save() {
    if (!editor || pending.current || !dirty) return;
    if (!title.trim()) { setError('Escribí un título.'); return; }
    lock(true); setError(''); setMenu(false);
    try {
      const page = await api<PageDocument>(endpoint, 'PATCH', { title: title.trim(), version, content: editor.getJSON() });
      setTitle(page.title); setVersion(page.version); setDirty(false); onDirty(false); onSaved(page);
    } catch (e) { setError(describe(e)); }
    finally { lock(false); }
  }
  async function activate() {
    if (pending.current || dirty || !window.confirm('¿Activar coedición? La conversión es permanente; guardá primero tus cambios.')) return;
    lock(true); setError('');
    try { const page = await api<PageDocument>(`${endpoint}/collaboration`, 'POST', { version }); onSaved(page); }
    catch (e) { setError(describe(e)); }
    finally { lock(false); }
  }
  async function remove() {
    if (pending.current || dirty || hasChildren || !window.confirm('¿Eliminar esta página definitivamente?')) return;
    lock(true); setError('');
    try { await api(endpoint, 'DELETE', { version }); onDeleted(); }
    catch (e) { setError(describe(e)); }
    finally { lock(false); }
  }
  function choose(index: number) {
    if (!editor || pending.current) return;
    setMenu(false); blocks[index].run(editor);
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key.toLowerCase() === 's' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void save(); }
    if (editor && !busy && event.key === '/' && !event.ctrlKey && !event.metaKey && event.target instanceof HTMLElement && event.target.closest('.document-surface')) {
      const { selection } = editor.state;
      if (selection.empty && selection.$from.parent.type.name === 'paragraph' && selection.$from.parent.content.size === 0) { event.preventDefault(); setMenu(true); }
    }
  }
  function menuKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') { event.preventDefault(); setMenu(false); editor?.commands.focus(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const buttons = Array.from(menuRef.current?.querySelectorAll('button') ?? []);
      if (!buttons.length) return;
      event.preventDefault(); const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    }
  }
  return <section className="editor-card" onKeyDownCapture={keys}>
    <div className="editor-topline"><span className="tag">Revisión {version}</span><span className={dirty ? 'save-state dirty' : 'save-state'} role="status">{busy ? 'Procesando…' : dirty ? 'Cambios sin guardar' : 'Guardado'}</span></div>
    <label className="document-label" htmlFor="document-title">Título de la página</label>
    <input className="document-title" id="document-title" value={title} maxLength={120} disabled={busy} onChange={e => { setTitle(e.target.value); markDirty(); }} />
    <div className="editor-toolbar" aria-label="Formato de texto">
      <button type="button" disabled={!editor || busy} aria-pressed={active?.bold ?? false} onClick={() => editor?.chain().focus().toggleBold().run()}>Negrita</button>
      <button type="button" disabled={!editor || busy} aria-pressed={active?.italic ?? false} onClick={() => editor?.chain().focus().toggleItalic().run()}>Cursiva</button>
      <button type="button" disabled={!editor || busy} aria-pressed={active?.underline ?? false} onClick={() => editor?.chain().focus().toggleUnderline().run()}>Subrayado</button>
      <button type="button" disabled={!editor || busy} aria-pressed={active?.strike ?? false} onClick={() => editor?.chain().focus().toggleStrike().run()}>Tachado</button>
      <button type="button" disabled={!editor || busy} aria-pressed={active?.code ?? false} onClick={() => editor?.chain().focus().toggleCode().run()}>Código en línea</button>
      <button type="button" disabled={!editor || busy} onClick={() => editor?.chain().focus().undo().run()}>Deshacer</button>
      <button type="button" disabled={!editor || busy} onClick={() => editor?.chain().focus().redo().run()}>Rehacer</button>
      <button type="button" disabled={!editor || busy} aria-expanded={menu} onClick={() => setMenu(v => !v)}>+ Bloque (/)</button>
    </div>
    {menu && <div className="block-menu" ref={menuRef} onKeyDown={menuKeys} aria-label="Insertar bloque"><strong>Insertar bloque</strong>{blocks.map((block, i) => <button key={block.label} type="button" onClick={() => choose(i)}>{block.label}<small>{block.hint}</small></button>)}<button type="button" onClick={() => { setMenu(false); editor?.commands.focus(); }}>Cerrar</button></div>}
    {!editor && <p role="status">Cargando editor…</p>}
    <EditorContent editor={editor} />
    {error && <p className="workspace-error" role="alert">{error}</p>}
    <div className="editor-actions"><button disabled={!editor || busy || !dirty} onClick={() => void save()}>Guardar página</button><button className="danger-button" disabled={busy || dirty || hasChildren} onClick={() => void remove()}>Eliminar página</button><button className="workspace-secondary" disabled={busy || dirty} onClick={() => void activate()}>Activar colaboración</button><small>Ctrl+S · guardado manual antes de activar</small></div>
  </section>;
}
