import { UserCircle, Moon, Sun, Info } from 'lucide-react-native';

import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { APP_CONFIG } from '@/config/app';
import { useAppTheme } from '@/theme';

export function ProfileScreen() {
  const { colors, isDark } = useAppTheme();

  return (
    <Screen
      title="Profile"
      description="Account and application information."
    >
      <AppCard>
        <UserCircle size={56} color={colors.primary} />
        <AppText variant="title">Guest</AppText>
        <AppText muted>
          You are not signed in. Authentication is not
          available in this release.
        </AppText>
      </AppCard>

      <AppCard>
        {isDark ? (
          <Moon size={24} color={colors.primary} />
        ) : (
          <Sun size={24} color={colors.primary} />
        )}

        <AppText variant="subtitle">Appearance</AppText>

        <AppText muted>
          System theme: {isDark ? 'Dark' : 'Light'}
        </AppText>

        <AppText variant="caption" muted>
          CollabSpace follows your device appearance settings.
        </AppText>
      </AppCard>

      <AppCard>
        <Info size={24} color={colors.primary} />

        <AppText variant="subtitle">About CollabSpace</AppText>

        <AppText>
          Version {APP_CONFIG.version}
        </AppText>

        <AppText muted>{APP_CONFIG.release}</AppText>
      </AppCard>
    </Screen>
  );
}
