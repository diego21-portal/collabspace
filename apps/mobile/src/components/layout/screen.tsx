import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MotionPanel } from '@/components/ui/motion-panel';
import { Layers } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { layout, radius, spacing, useAppTheme } from '@/theme';

type ScreenProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

export function Screen({
  title,
  description,
  children,
}: ScreenProps) {
  const { colors } = useAppTheme();

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[
        styles.container,
        { backgroundColor: colors.background },
      ]}
    >
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View
          style={[
            styles.brandMark,
            { backgroundColor: colors.brand },
          ]}
        >
          <Layers color="#FFFFFF" size={22} />
        </View>

        <View style={styles.brandText}>
          <AppText variant="subtitle">CollabSpace</AppText>
          <AppText variant="caption" muted>
            Your connected workspace
          </AppText>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.content}>
          <MotionPanel><AppText variant="heading" accessibilityRole="header">{title}</AppText></MotionPanel>

          {description ? (
            <AppText muted>{description}</AppText>
          ) : null}

          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
  },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    padding: spacing.xl,
  },
  content: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    gap: spacing.xl,
  },
});
