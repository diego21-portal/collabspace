import {
  useCallback,
  useState,
} from 'react';

import {
  ActivityIndicator,
  TextInput,
  StyleSheet,
} from 'react-native';

import { router } from 'expo-router';
import { FolderOpen } from 'lucide-react-native';

import { Screen } from '@/components/layout/screen';
import { EmptyState } from '@/components/feedback/empty-state';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';

import { useAppTheme } from '@/theme';
import { useAuth } from '@/providers/auth-provider';
import { useApiQuery } from '@/hooks/use-api-query';
import { workspaceApi } from '@/services/api/workspace-api';

import { WorkspaceCard } from './components/workspace-card';
import { filterWorkspaces } from './workspace-validation';

export function WorkspacesScreen() {
  const { colors } = useAppTheme();
  const { request } = useAuth();

  const [search, setSearch] = useState('');

  const loader = useCallback(
    (signal: AbortSignal) =>
      workspaceApi.list(request, signal),
    [request],
  );

  const { state, refresh } = useApiQuery(loader);

  const filtered =
    state.status === 'success'
      ? filterWorkspaces(state.data, search)
      : [];

  return (
    <Screen
      title="Workspaces"
      description="Manage your collaborative spaces."
    >
      <AppButton
        label="New workspace"
        onPress={() => router.push('/workspaces/create')}
      />

      <AppButton
        label="Refresh"
        variant="secondary"
        disabled={state.status === 'loading'}
        onPress={refresh}
      />

      <TextInput
        accessibilityLabel="Search workspaces"
        placeholder="Search workspaces..."
        placeholderTextColor={colors.textSecondary}
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
        style={[
          styles.search,
          {
            color: colors.text,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          },
        ]}
      />

      {state.status === 'loading' && (
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />
      )}

      {state.status === 'error' && (
        <AppCard>
          <AppText variant="subtitle">
            Unable to load workspaces
          </AppText>

          <AppText>{state.message}</AppText>

          <AppButton
            label="Try again"
            onPress={refresh}
          />
        </AppCard>
      )}

      {state.status === 'success' && (
        <>
          <AppText muted>
            {filtered.length} of {state.data.length} workspaces
          </AppText>

          {filtered.length === 0 ? (
            <EmptyState
              icon={
                <FolderOpen
                  size={44}
                  color={colors.primary}
                />
              }
              title={
                search.trim()
                  ? 'No matching workspaces'
                  : 'No workspaces yet'
              }
              description={
                search.trim()
                  ? 'Try a different search.'
                  : 'Create your first collaborative space.'
              }
            />
          ) : (
            filtered.map((workspace) => (
              <WorkspaceCard
                key={workspace.id}
                workspace={workspace}
                onPress={() =>
                  router.push({
                    pathname: '/workspaces/[workspaceId]',
                    params: {
                      workspaceId: workspace.id,
                    },
                  })
                }
              />
            ))
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
  },
});
