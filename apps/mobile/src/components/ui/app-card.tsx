import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, spacing, useAppTheme } from '@/theme';

export function AppCard({ style, ...props }: ViewProps) {
  const { colors } = useAppTheme();

  return (
    <View
      {...props}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
});
