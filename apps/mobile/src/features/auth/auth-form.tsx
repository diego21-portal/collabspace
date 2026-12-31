import { useState } from 'react';

import {
  TextInput,
  View,
  StyleSheet,
} from 'react-native';

import { Link, router } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';

import { useAuth } from '@/providers/auth-provider';
import { useAppTheme } from '@/theme';

import {
  validateLogin,
  validateRegister,
} from './auth-validation';

export function AuthForm({
  mode,
}: {
  mode: 'login' | 'register';
}) {
  const { colors } = useAppTheme();
  const { login, register } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';

  const inputStyle = [
    styles.input,
    {
      color: colors.text,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
  ];

  async function submit() {
    if (busy) return;

    setError('');

    const credentials = { email, password };

    const validation = isRegister
      ? validateRegister({ ...credentials, displayName })
      : validateLogin(credentials);

    if (validation) {
      setError(validation);
      return;
    }

    if (isRegister && password !== confirmation) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);

    try {
      if (isRegister) {
        await register({
          ...credentials,
          displayName,
        });

        setPassword('');
        setConfirmation('');

        router.replace('/login');
      } else {
        await login(credentials);
        setPassword('');
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Authentication failed.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title={isRegister ? 'Create account' : 'Welcome back'}
      description="Connect to your CollabSpace account."
    >
      <AppCard>
        <View style={styles.form}>
          {isRegister && (
            <>
              <AppText>Display name</AppText>
              <TextInput
                accessibilityLabel="Display name"
                style={inputStyle}
                value={displayName}
                onChangeText={setDisplayName}
                maxLength={80}
                editable={!busy}
              />
            </>
          )}

          <AppText>Email address</AppText>

          <TextInput
            accessibilityLabel="Email address"
            style={inputStyle}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={254}
            editable={!busy}
          />

          <AppText>Password</AppText>

          <TextInput
            accessibilityLabel="Password"
            style={inputStyle}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={128}
            editable={!busy}
          />

          {isRegister && (
            <>
              <AppText>Confirm password</AppText>

              <TextInput
                accessibilityLabel="Confirm password"
                style={inputStyle}
                value={confirmation}
                onChangeText={setConfirmation}
                secureTextEntry
                editable={!busy}
                maxLength={128}
              />
            </>
          )}

          {!!error && (
            <AppText>{error}</AppText>
          )}

          <AppButton
            label={
              busy
                ? 'Please wait...'
                : isRegister
                  ? 'Create account'
                  : 'Sign in'
            }
            disabled={busy}
            onPress={() => void submit()}
          />

          {!busy && (
            <Link
              href={isRegister ? '/login' : '/register'}
              style={{ color: colors.primary }}
            >
              {isRegister
                ? 'Already have an account? Sign in'
                : 'Create an account'}
            </Link>
          )}
        </View>
      </AppCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 12,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
  },
});
