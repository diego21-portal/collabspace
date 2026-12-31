import { useCallback, useRef, useState } from 'react';

import {
  ActivityIndicator,
  TextInput,
  View,
} from 'react-native';

import { router } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';

import { useAuth } from '@/providers/auth-provider';
import { useApiQuery } from '@/hooks/use-api-query';
import { useAppTheme } from '@/theme';
import { kanbanApi } from '@/services/api/kanban-api';
import { ApiError } from '@/services/api/api-error';

import { TASK_STATUSES } from '@/types/kanban';

import type {
  KanbanBoard,
  KanbanTask,
  TaskInput,
  TaskStatus,
} from '@/types/kanban';

import {
  filterTasks,
  groupTasks,
  MAX_TASKS,
  STATUS_LABELS,
} from './kanban-model';

import { TaskForm } from './task-form';

function BoardContent({
  board,
  workspaceId,
  refresh,
}: {
  board: KanbanBoard;
  workspaceId: string;
  refresh: () => void;
}) {
  const { request } = useAuth();
  const { colors } = useAppTheme();

  const [status, setStatus] =
    useState<TaskStatus>('TODO');

  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] =
    useState<KanbanTask | null>(null);

  const [deleting, setDeleting] =
    useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [message, setMessage] = useState('');

  const operation = useRef(false);

  const groups = groupTasks(
    filterTasks(board.tasks, search),
  );

  const totals = groupTasks(board.tasks);

  const formOpen = creating || editing !== null;

  const locked = busy || blocked;

  async function mutate(
    action: () => Promise<unknown>,
  ) {
    if (operation.current || blocked) return;

    operation.current = true;
    setBusy(true);
    setMessage('');

    try {
      await action();

      setCreating(false);
      setEditing(null);
      setDeleting(null);
      setBlocked(true);

      refresh();
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        cause.status === 409
      ) {
        setBlocked(true);
        setMessage(
          'The board changed. Refresh before retrying.',
        );
      } else {
        setMessage(
          cause instanceof Error
            ? cause.message
            : 'Unable to update the board.',
        );
      }
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  function create(input: TaskInput) {
    void mutate(() =>
      kanbanApi.create(request, workspaceId, input),
    );
  }

  function update(
    task: KanbanTask,
    input: TaskInput,
    nextStatus: TaskStatus,
  ) {
    void mutate(() =>
      kanbanApi.update(
        request,
        workspaceId,
        task.id,
        {
          ...input,
          status: nextStatus,
          version: task.version,
        },
      ),
    );
  }

  return (
    <>
      <AppCard>
        <AppText variant="heading">
          {board.workspaceName}
        </AppText>

        <AppText muted>
          {board.tasks.length} / {MAX_TASKS} tasks
        </AppText>

        {TASK_STATUSES.map(column => (
          <AppText key={column}>
            {STATUS_LABELS[column]}: {totals[column].length}
          </AppText>
        ))}
      </AppCard>

      {!!message && (
        <AppCard>
          <AppText>{message}</AppText>
        </AppCard>
      )}

      <AppButton
        label="Refresh board"
        variant="secondary"
        disabled={busy || (formOpen && !blocked)}
        onPress={refresh}
      />

      {!formOpen && (
        <AppButton
          label="Create task"
          disabled={
            locked ||
            board.tasks.length >= MAX_TASKS
          }
          onPress={() => {
            setDeleting(null);
            setCreating(true);
          }}
        />
      )}

      {creating && (
        <TaskForm
          members={board.members}
          busy={busy}
          disabled={blocked}
          submitLabel="Create task"
          onSubmit={create}
          onCancel={() => setCreating(false)}
        />
      )}

      {editing && (
        <TaskForm
          key={`${editing.id}:${editing.version}`}
          initial={editing}
          members={board.members}
          busy={busy}
          disabled={blocked}
          submitLabel="Save changes"
          onSubmit={input =>
            update(editing, input, editing.status)
          }
          onCancel={() => setEditing(null)}
        />
      )}

      <TextInput
        accessibilityLabel="Search tasks"
        placeholder="Search tasks"
        placeholderTextColor={colors.text}
        value={search}
        onChangeText={setSearch}
        style={{
          color: colors.text,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 8,
          padding: 12,
          minHeight: 48,
        }}
      />

      <View style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
      }}>
        {TASK_STATUSES.map(column => (
          <AppButton
            key={column}
            label={
              `${STATUS_LABELS[column]} (${totals[column].length})`
            }
            variant={
              status === column
                ? 'primary'
                : 'secondary'
            }
            disabled={busy}
            onPress={() => setStatus(column)}
          />
        ))}
      </View>

      {groups[status].length === 0 && (
        <AppCard>
          <AppText>
            No tasks in this column.
          </AppText>
        </AppCard>
      )}

      {groups[status].map(task => {
        const assignee = board.members.find(
          member => member.id === task.assigneeId,
        );

        return (
          <AppCard key={task.id}>
            <AppText variant="subtitle">
              {task.title}
            </AppText>

            {!!task.description && (
              <AppText>{task.description}</AppText>
            )}

            <AppText muted>
              Priority: {task.priority}
            </AppText>

            <AppText muted>
              Assigned: {
                assignee?.displayName ?? 'Unassigned'
              }
            </AppText>

            <AppText muted>
              Version {task.version}
            </AppText>

            <AppButton
              label="Edit task"
              variant="secondary"
              disabled={locked || formOpen}
              onPress={() => {
                setDeleting(null);
                setEditing(task);
              }}
            />

            {TASK_STATUSES
              .filter(column => column !== task.status)
              .map(column => (
                <AppButton
                  key={column}
                  label={`Move to ${STATUS_LABELS[column]}`}
                  variant="secondary"
                  disabled={locked || formOpen}
                  onPress={() =>
                    update(task, task, column)
                  }
                />
              ))}

            {task.canDelete && (
              deleting === task.id ? (
                <>
                  <AppText>
                    Permanently delete this task?
                  </AppText>

                  <AppButton
                    label="Confirm deletion"
                    disabled={locked || formOpen}
                    onPress={() =>
                      void mutate(() =>
                        kanbanApi.remove(request, task),
                      )
                    }
                  />

                  <AppButton
                    label="Cancel"
                    variant="secondary"
                    disabled={busy}
                    onPress={() => setDeleting(null)}
                  />
                </>
              ) : (
                <AppButton
                  label="Delete task"
                  variant="secondary"
                  disabled={locked || formOpen}
                  onPress={() => setDeleting(task.id)}
                />
              )
            )}
          </AppCard>
        );
      })}
    </>
  );
}

export function KanbanScreen({
  workspaceId,
}: {
  workspaceId: string;
}) {
  const { request } = useAuth();
  const { colors } = useAppTheme();

  const loader = useCallback(
    (signal: AbortSignal) =>
      kanbanApi.list(request, workspaceId, signal),
    [request, workspaceId],
  );

  const { state, refresh } = useApiQuery(loader);

  return (
    <Screen
      title="Kanban"
      description="Manage workspace tasks and projects."
    >
      <AppButton
        label="Back to workspace"
        variant="secondary"
        onPress={() => router.back()}
      />

      {state.status === 'loading' && (
        <ActivityIndicator color={colors.primary} />
      )}

      {state.status === 'error' && (
        <AppCard>
          <AppText>{state.message}</AppText>

          <AppButton
            label="Try again"
            onPress={refresh}
          />
        </AppCard>
      )}

      {state.status === 'success' && (
        <BoardContent
          board={state.data}
          workspaceId={workspaceId}
          refresh={refresh}
        />
      )}
    </Screen>
  );
}
