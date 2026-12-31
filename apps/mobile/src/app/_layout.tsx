import { Stack } from 'expo-router';
import { RootErrorBoundary } from '@/components/ui/root-error-boundary';

import {
  AuthProvider,
  useAuth,
} from '@/providers/auth-provider';

function RootNavigator() {
  const { status } = useAuth();

  const authenticated =
    status === 'authenticated';

  const unauthenticated =
    status === 'unauthenticated';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected
        guard={!authenticated && !unauthenticated}
      >
        <Stack.Screen name="session" />
      </Stack.Protected>

      <Stack.Protected guard={unauthenticated}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      <Stack.Protected guard={authenticated}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <RootErrorBoundary>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </RootErrorBoundary>
  );
}
