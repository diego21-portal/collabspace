'use client';
import { useState } from 'react';
import { api, describe } from './[workspaceId]/api';
import { clearAccountDrafts } from './offline-store';

export function OfflinePrivacy() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function clear() {
    if (!window.confirm('Cerrá primero las otras pestañas de CollabSpace. ¿Eliminar todas las copias locales de tu cuenta en este navegador? Los cambios que todavía no llegaron a PostgreSQL se perderán.')) return;
    setBusy(true); setMessage('');
    try {
      const account = await api<{ id: string }>('/auth/me', 'GET', undefined, AbortSignal.timeout(8000));
      const removed = await clearAccountDrafts(account.id);
      setMessage(`Copias locales eliminadas: ${removed}. Los documentos del servidor no fueron modificados.`);
    } catch (error) { setMessage(describe(error)); }
    finally { setBusy(false); }
  }
  return <section className="workspace-create" aria-label="Privacidad del dispositivo">
    <h2>Copias locales del dispositivo</h2>
    <p className="muted">Las copias optativas de IndexedDB permanecen en este perfil incluso al cerrar sesión. No son cifradas. Iniciá sesión con la cuenta correspondiente para eliminarlas; cerrá primero sus otras pestañas de edición. En dispositivos compartidos, no habilites el borrador local.</p>
    <button type="button" className="workspace-secondary" disabled={busy} onClick={() => void clear()}>Borrar borradores locales de mi cuenta</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
