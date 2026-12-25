#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
[[ -z $(git status --porcelain) ]] || { echo 'Working tree must be clean'; exit 1; }
[[ $(node -p "require('./apps/mobile/package.json').version") == 0.6.0 ]] || { echo 'Expected mobile 0.6.0'; exit 1; }
[[ $(git branch --show-current) == feature/mobile-v0.7.0-collaboration ]] || { echo 'Create feature/mobile-v0.7.0-collaboration first'; exit 1; }
python3 - <<'PY'
from pathlib import Path
p=Path('apps/mobile/src/features/documents/document-detail-screen.tsx')
s=p.read_text()
assert s.count('          <DocumentActions')==1
assert 'Collaborative documents are read-only' in s
p=Path('apps/mobile/src/app/(app)/workspaces/_layout.tsx')
assert p.read_text().count('<Stack.Screen name="kanban" />')==1
PY
mkdir -p apps/mobile/src/features/collaboration apps/mobile/tests apps/mobile/docs/releases
cat > apps/mobile/src/features/collaboration/model.ts <<'EOF'
export interface CollaborationStatus {
  digest: string;
  snapshotDigest: string;
  persistedAt: string;
  version: number;
}
export function parseStatus(value: unknown): CollaborationStatus {
  if (!value || typeof value !== 'object') throw new Error('Invalid collaboration status.');
  const v = value as Record<string, unknown>;
  if (typeof v.digest !== 'string' || !/^[a-f0-9]{64}$/i.test(v.digest) ||
      typeof v.snapshotDigest !== 'string' || !/^[a-f0-9]{64}$/i.test(v.snapshotDigest) ||
      typeof v.persistedAt !== 'string' || !Number.isFinite(Date.parse(v.persistedAt)) ||
      typeof v.version !== 'number' || !Number.isInteger(v.version) || v.version < 1) {
    throw new Error('Invalid collaboration status.');
  }
  return { digest: v.digest, snapshotDigest: v.snapshotDigest, persistedAt: v.persistedAt, version: v.version };
}
export function editorUrl(origin: string | undefined, workspaceId: string, pageId: string): string | null {
  try {
    if (!origin) return null;
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
    if (!uuid.test(workspaceId) || !uuid.test(pageId)) return null;
    return `${url.origin}/workspaces/${workspaceId}?page=${pageId}`;
  } catch { return null; }
}
EOF
cat > apps/mobile/src/services/api/collaboration-api.ts <<'EOF'
import type { RequestOptions } from './client';
import { WORKSPACE_ID_PATTERN } from './workspace-api';
import { parseDocumentPage } from './document-api';
import { parseStatus } from '@/features/collaboration/model';
import type { DocumentPage } from '@/types/document';
type Request = (path: string, options?: RequestOptions) => Promise<unknown>;
function endpoint(workspaceId: string, pageId: string) {
  if (!WORKSPACE_ID_PATTERN.test(workspaceId) || !WORKSPACE_ID_PATTERN.test(pageId)) throw new Error('Invalid document identifier.');
  return `/api/workspaces/${workspaceId}/pages/${pageId}/collaboration`;
}
export const collaborationApi = {
  async status(request: Request, workspaceId: string, pageId: string, signal?: AbortSignal) {
    return parseStatus(await request(endpoint(workspaceId, pageId), { method: 'GET', signal }));
  },
  async activate(request: Request, page: DocumentPage) {
    if (!Number.isInteger(page.version) || page.version < 1 || page.version > 2147483646) throw new Error('Invalid document version.');
    const result = parseDocumentPage(await request(endpoint(page.workspaceId, page.id), { method: 'POST', body: { version: page.version } }));
    if (!result.collaborative || result.id.toLowerCase() !== page.id.toLowerCase() || result.workspaceId.toLowerCase() !== page.workspaceId.toLowerCase() || result.version <= page.version) throw new Error('Invalid activation response.');
    return result;
  },
};
EOF
cat > apps/mobile/src/features/collaboration/collaboration-screen.tsx <<'EOF'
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
EOF
cat > 'apps/mobile/src/app/(app)/workspaces/collaboration.tsx' <<'EOF'
import { useLocalSearchParams } from 'expo-router';
import { CollaborationScreen } from '@/features/collaboration/collaboration-screen';
export default function CollaborationRoute() {
  const { workspaceId, pageId } = useLocalSearchParams<{ workspaceId: string; pageId: string }>();
  return <CollaborationScreen key={`${workspaceId}:${pageId}`} workspaceId={workspaceId ?? ''} pageId={pageId ?? ''} />;
}
EOF
python3 - <<'PY'
from pathlib import Path
import json
p=Path('apps/mobile/src/app/(app)/workspaces/_layout.tsx'); s=p.read_text(); p.write_text(s.replace('<Stack.Screen name="kanban" />','<Stack.Screen name="kanban" />\n      <Stack.Screen name="collaboration" />'))
p=Path('apps/mobile/src/features/documents/document-detail-screen.tsx'); s=p.read_text(); s=s.replace('Collaborative documents are read-only\n          in this mobile release.','Collaborative documents use the live editor.'); s=s.replace('          <DocumentActions','''          <AppButton
            label="Collaboration"
            onPress={() => router.push({
              pathname: '/workspaces/collaboration',
              params: { workspaceId, pageId },
            })}
          />

          <DocumentActions'''); p.write_text(s)
for name in ['package.json','app.json']:
 p=Path('apps/mobile')/name; d=json.loads(p.read_text()); (d['expo'] if name=='app.json' else d)['version']='0.7.0'; p.write_text(json.dumps(d,indent=2)+'\n')
p=Path('apps/mobile/src/config/app.ts'); s=p.read_text(); assert "'0.6.0'" in s; p.write_text(s.replace("'0.6.0'","'0.7.0'").replace('Kanban & Task Management','Hybrid Collaboration'))
PY
cat > apps/mobile/tests/collaboration-model.test.ts <<'EOF'
import { describe, expect, it } from '@jest/globals';
import { editorUrl, parseStatus } from '../src/features/collaboration/model';
const id = '11111111-1111-4111-8111-111111111111';
const status = { digest: 'a'.repeat(64), snapshotDigest: 'b'.repeat(64), persistedAt: '2026-01-01T00:00:00Z', version: 2 };
describe('Collaboration model', () => {
  it('accepts persisted metadata', () => expect(parseStatus(status)).toEqual(status));
  it('rejects invalid digest', () => expect(() => parseStatus({...status, digest: 'bad'})).toThrow());
  it('rejects invalid version', () => expect(() => parseStatus({...status, version: 0})).toThrow());
  it('rejects invalid date', () => expect(() => parseStatus({...status, persistedAt: 'bad'})).toThrow());
  it('builds HTTPS editor link', () => expect(editorUrl('https://example.com', id, id)).toBe(`https://example.com/workspaces/${id}?page=${id}`));
  it('rejects insecure URLs', () => expect(editorUrl('http://example.com', id, id)).toBeNull());
  it('rejects credentials', () => expect(editorUrl('https://user:pass@example.com', id, id)).toBeNull());
  it('rejects invalid IDs', () => expect(editorUrl('https://example.com', '../bad', id)).toBeNull());
});
EOF
cat > apps/mobile/docs/releases/v0.7.0.md <<'EOF'
# Mobile v0.7.0 — Hybrid Collaboration

- Activate collaboration with explicit confirmation and version checking.
- Refresh persisted document previews while the screen is active.
- Open the existing authenticated web editor for CRDT editing and presence.
- No credentials in URLs; no changes to server authorization.
- Configure EXPO_PUBLIC_WEB_URL to the trusted HTTPS web application origin.

## Limitations
Native WebSocket authentication, native CRDT editing, native presence and offline drafts are not implemented. Preview polling is not live CRDT synchronization. Browser login may be required. No new dependencies or migrations.

## QA
Run mobile lint, typecheck, tests and export; run root checks. Verify activation, stale version, revoked membership, background/resume and browser login manually before merge.
EOF
python3 - <<'PY'
from pathlib import Path
p=Path('apps/mobile/CHANGELOG.md')
if p.exists():
 s=p.read_text(); assert '## [0.7.0]' not in s; p.write_text('## [0.7.0] - Unreleased\n\n- Hybrid collaboration activation, persisted previews and web editor access.\n\n'+s)
PY
git diff --check
printf '\nPatch applied. Run quality gates before committing.\n'
