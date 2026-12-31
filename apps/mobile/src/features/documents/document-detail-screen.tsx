import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, TextInput } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';

import { useAuth } from '@/providers/auth-provider';
import { useApiQuery } from '@/hooks/use-api-query';
import { documentApi } from '@/services/api/document-api';
import { ApiError } from '@/services/api/api-error';
import { useAppTheme } from '@/theme';
import type { DocumentPage } from '@/types/document';
import { documentToText } from './document-content';

function DocumentActions({
  page,
  refresh,
}: {
  page: DocumentPage;
  refresh: () => void;
}) {
  const { request } = useAuth();
  const { colors } = useAppTheme();

  const [title, setTitle] = useState(page.title);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const operation = useRef(false);

  async function mutate(action: 'rename' | 'delete') {
    if (operation.current || conflict) return;

    operation.current = true;
    setBusy(true);
    setError(null);

    try {
      if (action === 'rename') {
        await documentApi.rename(request, page, title);
        refresh();
      } else {
        await documentApi.remove(request, page);
        router.back();
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setConflict(true);
        setError(
          'The document changed or cannot be modified. '
          + 'Refresh before trying again.',
        );
      } else {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Unable to update document.',
        );
      }
    } finally {
      operation.current = false;
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  if (page.collaborative) {
    return (
      <AppCard>
        <AppText muted>
          Collaborative documents use the live editor.
        </AppText>
      </AppCard>
    );
  }

  return (
    <AppCard>
      <AppText variant="subtitle">
        Document settings
      </AppText>

      <TextInput
        accessibilityLabel="Rename document"
        value={title}
        onChangeText={setTitle}
        editable={!busy && !conflict}
        maxLength={120}
        style={{
          color: colors.text,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 8,
          padding: 12,
          minHeight: 48,
        }}
      />

      {error && <AppText>{error}</AppText>}

      <AppButton
        label="Rename document"
        disabled={
          busy || conflict ||
          title.trim() === page.title
        }
        onPress={() => void mutate('rename')}
      />

      {conflict && (
        <AppButton
          label="Reload document"
          variant="secondary"
          onPress={refresh}
        />
      )}

      {!confirmDelete ? (
        <AppButton
          label="Delete document"
          variant="secondary"
          disabled={busy || conflict}
          onPress={() => setConfirmDelete(true)}
        />
      ) : (
        <>
          <AppText>
            Permanently delete this document?
            This action cannot be undone.
          </AppText>

          <AppButton
            label="Confirm deletion"
            disabled={busy || conflict}
            onPress={() => void mutate('delete')}
          />

          <AppButton
            label="Cancel"
            variant="secondary"
            disabled={busy}
            onPress={() => setConfirmDelete(false)}
          />
        </>
      )}
    </AppCard>
  );
}

export function DocumentDetailScreen({
  workspaceId,
  pageId,
}: {
  workspaceId: string;
  pageId: string;
}) {
  const { request } = useAuth();
  const { colors } = useAppTheme();

  const loader = useCallback(
    (signal: AbortSignal) =>
      documentApi.get(
        request,
        workspaceId,
        pageId,
        signal,
      ),
    [request, workspaceId, pageId],
  );

  const { state, refresh } = useApiQuery(loader);

  return (
    <Screen
      title={
        state.status === 'success'
          ? state.data.title
          : 'Document'
      }
      description="Read-only document preview"
    >
      <AppButton
        label="Back to documents"
        variant="secondary"
        onPress={() => router.back()}
      />

      {state.status === 'loading' && (
        <ActivityIndicator color={colors.primary} />
      )}

      {state.status === 'error' && (
        <AppCard>
          <AppText>{state.message}</AppText>
          <AppButton label="Try again" onPress={refresh} />
        </AppCard>
      )}

      {state.status === 'success' && (
        <>
          <AppCard>
            <AppText muted>
              Version {state.data.version}
            </AppText>

            <AppText>
              {documentToText(state.data.content)
                || 'This document is empty.'}
            </AppText>
          </AppCard>

          {!state.data.collaborative && (
            <AppButton
              label="Edit document"
              onPress={() => router.push({
                pathname: '/workspaces/editor',
                params: {
                  workspaceId,
                  pageId,
                },
              })}
            />
          )}

          <AppButton
            label="Collaboration"
            onPress={() => router.push({
              pathname: '/workspaces/collaboration',
              params: { workspaceId, pageId },
            })}
          />

          <DocumentActions
            key={`${state.data.id}:${state.data.version}`}
            page={state.data}
            refresh={refresh}
          />
        </>
      )}
    </Screen>
  );
}
