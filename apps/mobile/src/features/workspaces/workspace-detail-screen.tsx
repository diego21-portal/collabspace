import { useCallback } from 'react';

import { ActivityIndicator } from 'react-native';
import { router } from 'expo-router';

import {
  Layers,
  FileText,
  Presentation,
  ShieldCheck,
} from 'lucide-react-native';

import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';

import { useAppTheme } from '@/theme';
import { useAuth } from '@/providers/auth-provider';
import { useApiQuery } from '@/hooks/use-api-query';
import { workspaceApi } from '@/services/api/workspace-api';

export function WorkspaceDetailScreen({
  workspaceId,
}: {
  workspaceId: string;
}) {
  const { colors } = useAppTheme();
  const { request } = useAuth();

  const loader = useCallback(
    (signal: AbortSignal) =>
      workspaceApi.get(request, workspaceId, signal),
    [request, workspaceId],
  );

  const { state, refresh } = useApiQuery(loader);

  return (
    <Screen
      title={
        state.status === 'success'
          ? state.data.name
          : 'Workspace'
      }
      description="Workspace overview"
    >
      <AppButton
        label="Back to workspaces"
        variant="secondary"
        onPress={() => router.replace('/workspaces')}
      />

      {state.status === 'loading' && (
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />
      )}

      {state.status === 'error' && (
        <AppCard>
          <AppText>{state.message}</AppText>

          <AppButton
            label="Try again"
            onPress={refresh}
          />
        </AppCard>
      )}

      {state.status === 'success' && (
        <>
          <AppCard>
            <Layers
              size={48}
              color={colors.primary}
            />

            <AppText variant="heading">
              {state.data.name}
            </AppText>

            <AppText muted>
              Created{' '}
              {new Date(
                state.data.createdAt,
              ).toLocaleDateString()}
            </AppText>
          </AppCard>

          <AppCard>
            <ShieldCheck
              size={24}
              color={colors.primary}
            />

            <AppText variant="subtitle">
              Membership
            </AppText>

            <AppText>
              {state.data.role === 'OWNER'
                ? 'Owner'
                : 'Member'}
            </AppText>

            <AppText muted>
              Permissions are enforced by the server.
            </AppText>
          </AppCard>

          <AppCard>
            <FileText
              size={24}
              color={colors.primary}
            />

            <AppText variant="subtitle">
              Documents
            </AppText>

            <AppText muted>
              Manage workspace documents and pages.
            </AppText>

            <AppButton
              label="Open documents"
              onPress={() => router.push({
                pathname: '/workspaces/documents',
                params: { workspaceId },
              })}
            />
          </AppCard>

          <AppCard>
            <Layers
              size={24}
              color={colors.primary}
            />

            <AppText variant="subtitle">
              Kanban board
            </AppText>

            <AppText muted>
              Manage tasks, priorities and assignments.
            </AppText>

            <AppButton
              label="Open Kanban"
              onPress={() => router.push({
                pathname: '/workspaces/kanban',
                params: { workspaceId },
              })}
            />
          </AppCard>

          <AppCard>
            <AppText variant="subtitle">Resources and search</AppText>
            <AppButton label="Shared files" onPress={() => router.push({pathname: '/workspaces/resources', params: {workspaceId}})} />
            <AppButton label="Global search" onPress={() => router.push('/workspaces/search')} />
          </AppCard>

          <AppCard>
            <Presentation
              size={24}
              color={colors.primary}
            />

            <AppText variant="subtitle">
              Collaborative tools
            </AppText>

            <AppText muted>
              Available in future mobile releases.
            </AppText>
          </AppCard>

          <AppButton
            label="Refresh workspace"
            variant="secondary"
            onPress={refresh}
          />
        </>
      )}
    </Screen>
  );
}
