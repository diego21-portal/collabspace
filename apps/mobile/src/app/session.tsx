import { ActivityIndicator } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';
import { useAuth } from '@/providers/auth-provider';
import { useAppTheme } from '@/theme';

export default function SessionScreen() {
  const { status, restore } = useAuth();
  const { colors } = useAppTheme();

  return (
    <Screen
      title="CollabSpace"
      description="Session management"
    >
      {status === 'loading' ? (
        <>
          <ActivityIndicator
            size="large"
            color={colors.primary}
          />
          <AppText>Restoring session...</AppText>
        </>
      ) : (
        <>
          <AppText>
            Unable to verify your session.
            Check your connection and API configuration.
          </AppText>

          <AppButton
            label="Retry"
            onPress={() => void restore()}
          />
        </>
      )}
    </Screen>
  );
}
