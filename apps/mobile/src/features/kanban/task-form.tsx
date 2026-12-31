import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';
import { useAppTheme } from '@/theme';

import { TASK_PRIORITIES } from '@/types/kanban';

import type {
  KanbanMember,
  TaskInput,
} from '@/types/kanban';

import { validateTask } from './kanban-model';

interface Props {
  initial?: TaskInput;
  members: KanbanMember[];
  busy: boolean;
  disabled?: boolean;
  submitLabel: string;
  onSubmit: (input: TaskInput) => void;
  onCancel: () => void;
}

export function TaskForm({
  initial,
  members,
  busy,
  disabled = false,
  submitLabel,
  onSubmit,
  onCancel,
}: Props) {
  const { colors } = useAppTheme();

  const [input, setInput] = useState<TaskInput>(
    initial ?? {
      title: '',
      description: '',
      priority: 'MEDIUM',
      assigneeId: null,
    },
  );

  const [error, setError] = useState('');

  const locked = busy || disabled;

  const style = {
    color: colors.text,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    minHeight: 48,
  };

  function submit() {
    const validation = validateTask(input);

    if (validation) {
      setError(validation);
      return;
    }

    if (
      input.assigneeId !== null &&
      !members.some(
        member => member.id === input.assigneeId,
      )
    ) {
      setError('Select a valid workspace member.');
      return;
    }

    setError('');
    onSubmit(input);
  }

  return (
    <AppCard>
      <AppText variant="subtitle">
        {initial ? 'Edit task' : 'New task'}
      </AppText>

      <TextInput
        accessibilityLabel="Task title"
        placeholder="Task title"
        placeholderTextColor={colors.text}
        value={input.title}
        editable={!locked}
        maxLength={120}
        onChangeText={title =>
          setInput(previous => ({
            ...previous,
            title,
          }))
        }
        style={style}
      />

      <TextInput
        accessibilityLabel="Task description"
        placeholder="Description"
        placeholderTextColor={colors.text}
        value={input.description}
        editable={!locked}
        maxLength={2000}
        multiline
        onChangeText={description =>
          setInput(previous => ({
            ...previous,
            description,
          }))
        }
        style={{
          ...style,
          minHeight: 100,
          textAlignVertical: 'top',
        }}
      />

      <AppText variant="subtitle">
        Priority
      </AppText>

      <View style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
      }}>
        {TASK_PRIORITIES.map(priority => (
          <AppButton
            key={priority}
            label={priority}
            variant={
              input.priority === priority
                ? 'primary'
                : 'secondary'
            }
            disabled={locked}
            onPress={() =>
              setInput(previous => ({
                ...previous,
                priority,
              }))
            }
          />
        ))}
      </View>

      <AppText variant="subtitle">
        Assigned member
      </AppText>

      <AppButton
        label="Unassigned"
        variant={
          input.assigneeId === null
            ? 'primary'
            : 'secondary'
        }
        disabled={locked}
        onPress={() =>
          setInput(previous => ({
            ...previous,
            assigneeId: null,
          }))
        }
      />

      {members.map(member => (
        <AppButton
          key={member.id}
          label={member.displayName}
          variant={
            input.assigneeId === member.id
              ? 'primary'
              : 'secondary'
          }
          disabled={locked}
          onPress={() =>
            setInput(previous => ({
              ...previous,
              assigneeId: member.id,
            }))
          }
        />
      ))}

      {!!error && <AppText>{error}</AppText>}

      <AppButton
        label={busy ? 'Saving...' : submitLabel}
        disabled={locked}
        onPress={submit}
      />

      <AppButton
        label="Cancel"
        variant="secondary"
        disabled={busy}
        onPress={onCancel}
      />
    </AppCard>
  );
}
