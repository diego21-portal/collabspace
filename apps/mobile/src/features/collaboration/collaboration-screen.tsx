import { useCallback, useRef, useState } from 'react';
import { AppState, Linking, ActivityIndicator } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';
import { useAuth } from '@/providers/auth-provider';
import { documentApi } from '@/services/api/document-api';
import { collaborationApi } from '@/services/api/collaboration-api';
import { ApiError } from '@/services/api/api-error';
import { documentToText } from '@/features/documents/document-content';
import type { DocumentPage } from '@/types/document';
import { editorUrl, type CollaborationStatus } from './model';

export function CollaborationScreen({ workspaceId, pageId }: { workspaceId: string; pageId: string }) {
  const { request } = useAuth();
  const [page, setPage] = useState<DocumentPage | null>(null);
  const [status, setStatus] = useState<CollaborationStatus | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [revision, setRevision] = useState(0);
  const mutation = useRef(false);
  const url = editorUrl(process.env.EXPO_PUBLIC_WEB_URL, workspaceId, pageId);
  useFocusEffect(useCallback(() => {
    let alive = true;
    let running = false;
    let denied = false;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function poll() {
      if (!alive || denied || running || mutation.current || AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      running = true;
      controller = new AbortController();
      try {
        const next = await documentApi.get(request, workspaceId, pageId, controller.signal);
        const durable = next.collaborative ? await collaborationApi.status(request, workspaceId, pageId, controller.signal) : null;
        if (!alive || controller.signal.aborted || mutation.current) return;
        setPage(next); setStatus(durable); setMessage('');
      } catch (error) {
        if (!alive || controller.signal.aborted) return;
        if (error instanceof ApiError && [401, 403, 404].includes(error.status ?? 0)) {
          denied = true; setPage(null); setStatus(null); setMessage('Access denied. Return to the workspace.');
        } else { setStatus(null); setMessage('Unable to refresh. Retrying while active.'); }
      } finally {
        running = false;
        if (alive && !denied) timer = setTimeout(() => void poll(), 5000);
      }
    }
    const subscription = AppState.addEventListener('change', state => {
      if (timer) clearTimeout(timer);
      if (state === 'active') void poll();
      else controller?.abort();
    });
    void poll();
    return () => { alive = false; controller?.abort(); if (timer) clearTimeout(timer); subscription.remove(); };
  // Revision intentionally restarts polling after activation or manual refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, workspaceId, pageId, revision]));
  async function activate() {
    if (!page || page.collaborative || mutation.current) return;
    mutation.current = true; setBusy(true); setMessage('');
    try { setPage(await collaborationApi.activate(request, page)); setConfirm(false); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Activation failed.'); }
    finally { mutation.current = false; setBusy(false); setRevision(value => value + 1); }
  }
  async function openEditor() {
    if (!url) return;
    try { await Linking.openURL(url); }
    catch { setMessage('Unable to open the web editor.'); }
  }
  return <Screen title={page?.title ?? 'Collaboration'} description="Shared documents and persisted updates">
    <AppButton label="Back to document" variant="secondary" disabled={busy} onPress={() => router.back()} />
    {!!message && <AppText>{message}</AppText>}
    {!page && !message && <ActivityIndicator />}
    {page && <AppCard>
      <AppText variant="subtitle">{page.collaborative ? 'Collaboration enabled' : 'Standard document'}</AppText>
      <AppText muted>Document version {page.version}</AppText>
      {status && <AppText muted>Server persisted version {status.version} · {new Date(status.persistedAt).toLocaleString()}</AppText>}
      <AppText>{documentToText(page.content) || 'Empty document'}</AppText>
      {!page.collaborative && !confirm && <AppButton label="Enable collaboration" disabled={busy} onPress={() => setConfirm(true)} />}
      {!page.collaborative && confirm && <>
        <AppText>Activation is permanent. Standard editing and deletion will no longer be available.</AppText>
        <AppButton label="Confirm activation" disabled={busy} onPress={() => void activate()} />
        <AppButton label="Cancel" variant="secondary" disabled={busy} onPress={() => setConfirm(false)} />
      </>}
      {page.collaborative && <>
        <AppText muted>Preview refreshes every five seconds while active. Live editing and presence are available in the web editor.</AppText>
        <AppButton label="Open live editor in browser" disabled={!url || busy} onPress={() => void openEditor()} />
        {!url && <AppText>Configure EXPO_PUBLIC_WEB_URL with the trusted HTTPS web origin.</AppText>}
        <AppText muted>The browser may require a separate sign-in.</AppText>
      </>}
    </AppCard>}
    <AppButton label="Refresh" variant="secondary" disabled={busy} onPress={() => setRevision(value => value + 1)} />
  </Screen>;
}
