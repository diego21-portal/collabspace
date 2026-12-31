import { useState } from 'react';

import {
  UserCircle,
  Moon,
  Sun,
  Info,
} from 'lucide-react-native';

import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';

import { APP_CONFIG } from '@/config/app';
import { useAppTheme } from '@/theme';
import { useAuth } from '@/providers/auth-provider';

export function ProfileScreen() {
  const { colors, isDark } = useAppTheme();
  const { user, logout } = useAuth();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    if (busy) return;

    setBusy(true);
    setError('');

    try {
      await logout();
    } catch {
      setError(
        'Unable to revoke your session. Please retry.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title="Profile"
      description="Account and application information."
    >
      <AppCard>
        <UserCircle size={56} color={colors.primary} />

        <AppText variant="title">
          {user?.displayName}
        </AppText>

        <AppText muted>{user?.email}</AppText>

        <AppText muted>Authenticated account</AppText>
      </AppCard>

      <AppCard>
        {isDark ? (
          <Moon size={24} color={colors.primary} />
        ) : (
          <Sun size={24} color={colors.primary} />
        )}

        <AppText variant="subtitle">
          Appearance
        </AppText>

        <AppText muted>
          System theme: {isDark ? 'Dark' : 'Light'}
        </AppText>
      </AppCard>

      <AppCard>
        <Info size={24} color={colors.primary} />

        <AppText variant="subtitle">
          About CollabSpace
        </AppText>

        <AppText>
          Version {APP_CONFIG.version}
        </AppText>

        <AppText muted>{APP_CONFIG.release}</AppText>
      </AppCard>

      {!!error && <AppText>{error}</AppText>}

      <AppButton
        label={busy ? 'Signing out...' : 'Sign out'}
        disabled={busy}
        onPress={() => void signOut()}
      />
    </Screen>
  );
}
