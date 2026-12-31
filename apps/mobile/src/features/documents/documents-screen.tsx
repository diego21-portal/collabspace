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
import { useAppTheme } from '@/theme';
import { validateDocumentTitle } from './document-validation';

export function DocumentsScreen({
  workspaceId,
}: {
  workspaceId: string;
}) {
  const { request } = useAuth();
  const { colors } = useAppTheme();

  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const operation = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      documentApi.list(request, workspaceId, signal),
    [request, workspaceId],
  );

  const { state, refresh } = useApiQuery(loader);

  async function createDocument() {
    if (operation.current) return;

    const validation = validateDocumentTitle(title);

    if (validation) {
      setError(validation);
      return;
    }

    operation.current = true;
    setBusy(true);
    setError(null);

    try {
      await documentApi.create(
        request,
        workspaceId,
        { title },
      );

      setTitle('');
      refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to create document.',
      );
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen
      title="Documents"
      description="Manage workspace documents and pages."
    >
      <AppButton
        label="Back to workspace"
        variant="secondary"
        disabled={busy}
        onPress={() => router.back()}
      />

      <AppCard>
        <AppText variant="subtitle">
          New document
        </AppText>

        <TextInput
          accessibilityLabel="Document title"
          placeholder="Document title"
          placeholderTextColor={colors.text}
          value={title}
          onChangeText={setTitle}
          editable={!busy}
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
          label={busy ? 'Creating...' : 'Create document'}
          disabled={busy || state.status !== 'success'}
          onPress={() => void createDocument()}
        />
      </AppCard>

      <AppButton
        label="Refresh documents"
        variant="secondary"
        disabled={busy}
        onPress={refresh}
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
          <AppText muted>
            {state.data.length} documents
          </AppText>

          {state.data.length === 0 && (
            <AppCard>
              <AppText>No documents yet.</AppText>
              <AppText muted>
                Create your first workspace document.
              </AppText>
            </AppCard>
          )}

          {state.data.map(page => (
            <AppCard key={page.id}>
              <AppText variant="subtitle">
                {page.title}
              </AppText>

              <AppText muted>
                {page.collaborative
                  ? 'Collaborative document'
                  : 'Document'}
                {' · '}Version {page.version}
              </AppText>

              <AppButton
                label="Open document"
                disabled={busy}
                onPress={() => router.push({
                  pathname: '/workspaces/document',
                  params: {
                    workspaceId,
                    pageId: page.id,
                  },
                })}
              />
            </AppCard>
          ))}
        </>
      )}
    </Screen>
  );
}
