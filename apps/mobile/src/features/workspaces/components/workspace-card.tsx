import {
  Pressable,
  View,
  StyleSheet,
} from 'react-native';

import {
  Layers,
  ChevronRight,
} from 'lucide-react-native';

import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { useAppTheme } from '@/theme';

import type { Workspace } from '@/types/workspace';

interface WorkspaceCardProps {
  workspace: Workspace;
  onPress: () => void;
}

export function WorkspaceCard({
  workspace,
  onPress,
}: WorkspaceCardProps) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${workspace.name}`}
      onPress={onPress}
      style={({ pressed }) => ({
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <AppCard>
        <View style={styles.row}>
          <View
            style={[
              styles.icon,
              { backgroundColor: colors.surfaceSecondary },
            ]}
          >
            <Layers size={24} color={colors.primary} />
          </View>

          <View style={styles.content}>
            <AppText variant="subtitle">
              {workspace.name}
            </AppText>

            <AppText variant="caption" muted>
              {workspace.role === 'OWNER'
                ? 'Owner'
                : 'Member'}
            </AppText>
          </View>

          <ChevronRight
            size={20}
            color={colors.textSecondary}
          />
        </View>
      </AppCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 4,
  },
});
