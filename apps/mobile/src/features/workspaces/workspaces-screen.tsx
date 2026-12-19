import { FolderOpen } from 'lucide-react-native';

import { Screen } from '@/components/layout/screen';
import { EmptyState } from '@/components/feedback/empty-state';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { useAppTheme } from '@/theme';

export function WorkspacesScreen() {
  const { colors } = useAppTheme();

  return (
    <Screen
      title="Workspaces"
      description="Manage your collaborative spaces."
    >
      <EmptyState
        icon={<FolderOpen size={44} color={colors.primary} />}
        title="Workspace access unavailable"
        description="Sign-in and workspace synchronization are not enabled in Mobile Foundations."
      />

      <AppCard>
        <AppText variant="subtitle">Coming next</AppText>
        <AppText muted>
          Access your teams, documents and shared resources
          when account integration becomes available.
        </AppText>
      </AppCard>
    </Screen>
  );
}
