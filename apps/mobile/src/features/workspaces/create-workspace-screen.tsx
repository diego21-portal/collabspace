import { useRef, useState } from 'react';

import {
  TextInput,
  StyleSheet,
} from 'react-native';

import { router } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';

import { useAppTheme } from '@/theme';
import { useAuth } from '@/providers/auth-provider';

import { ApiError } from '@/services/api/api-error';
import { workspaceApi } from '@/services/api/workspace-api';
import { validateWorkspaceName } from './workspace-validation';

export function CreateWorkspaceScreen() {
  const { colors } = useAppTheme();
  const { request } = useAuth();

  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);

  const submitting = useRef(false);

  async function submit() {
    if (submitting.current || uncertain) return;

    setError('');

    const validation = validateWorkspaceName(name);

    if (validation) {
      setError(validation);
      return;
    }

    submitting.current = true;
    setBusy(true);

    try {
      const workspace = await workspaceApi.create(
        request,
        { name },
      );

      router.replace({
        pathname: '/workspaces/[workspaceId]',
        params: {
          workspaceId: workspace.id,
        },
      });
    } catch (cause) {
      if (
        !(cause instanceof ApiError) ||
        [
          'NETWORK',
          'TIMEOUT',
          'SERVER',
          'INVALID_RESPONSE',
          'CANCELLED',
        ].includes(cause.code)
      ) {
        setUncertain(true);
        setError(
          'Creation could not be confirmed. Check your workspace list before trying again.',
        );
      } else {
        setError(cause.message);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen
      title="Create workspace"
      description="Set up a new collaborative space."
    >
      <AppCard>
        <AppText variant="subtitle">
          Workspace name
        </AppText>

        <TextInput
          accessibilityLabel="Workspace name"
          placeholder="Engineering team"
          placeholderTextColor={colors.textSecondary}
          value={name}
          onChangeText={setName}
          maxLength={80}
          editable={!busy && !uncertain}
          style={[
            styles.input,
            {
              color: colors.text,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            },
          ]}
        />

        <AppText muted>
          Choose a name between 2 and 80 characters.
        </AppText>

        {!!error && (
          <AppText>{error}</AppText>
        )}

        <AppButton
          label={
            busy
              ? 'Creating...'
              : 'Create workspace'
          }
          disabled={busy || uncertain}
          onPress={() => void submit()}
        />

        <AppButton
          label={
            uncertain
              ? 'Check workspace list'
              : 'Cancel'
          }
          variant="secondary"
          disabled={busy}
          onPress={() => router.replace('/workspaces')}
        />
      </AppCard>

      <AppText muted>
        You will become the owner of this workspace.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
  },
});
