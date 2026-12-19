import { router } from 'expo-router';
import { FolderOpen, Layers, Activity } from 'lucide-react-native';

import { Screen } from '@/components/layout/screen';
import { AppText } from '@/components/ui/app-text';
import { AppCard } from '@/components/ui/app-card';
import { AppButton } from '@/components/ui/app-button';
import { EmptyState } from '@/components/feedback/empty-state';
import { useAppTheme } from '@/theme';

export function HomeScreen() {
  const { colors } = useAppTheme();

  return (
    <Screen
      title="Overview"
      description="Your collaborative workspace, wherever you are."
    >
      <AppCard>
        <Layers size={32} color={colors.primary} />

        <AppText variant="title">
          Welcome to CollabSpace
        </AppText>

        <AppText muted>
          Organize your work, connect with your team and
          collaborate from your mobile device.
        </AppText>

        <AppButton
          label="Explore workspaces"
          onPress={() => router.push('/workspaces')}
        />
      </AppCard>

      <AppText variant="subtitle">
        Recent workspaces
      </AppText>

      <EmptyState
        icon={<FolderOpen size={36} color={colors.textSecondary} />}
        title="Workspaces unavailable"
        description="Account access and workspace synchronization will be introduced in a future release."
      />

      <AppCard>
        <Activity size={26} color={colors.primary} />
        <AppText variant="subtitle">Activity</AppText>
        <AppText muted>
          Review the availability of your collaboration feed.
        </AppText>

        <AppButton
          variant="secondary"
          label="View activity"
          onPress={() => router.push('/activity')}
        />
      </AppCard>
    </Screen>
  );
}
