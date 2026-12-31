import { Activity } from 'lucide-react-native';

import { Screen } from '@/components/layout/screen';
import { EmptyState } from '@/components/feedback/empty-state';
import { useAppTheme } from '@/theme';

export function ActivityScreen() {
  const { colors } = useAppTheme();

  return (
    <Screen
      title="Activity"
      description="Stay informed about your collaborative work."
    >
      <EmptyState
        icon={<Activity size={44} color={colors.primary} />}
        title="Activity feed unavailable"
        description="Live updates and collaboration events will appear here after server integration."
      />
    </Screen>
  );
}
