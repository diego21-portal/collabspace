import {
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '@/types/kanban';

import type {
  KanbanTask,
  TaskInput,
  TaskStatus,
} from '@/types/kanban';

import {
  WORKSPACE_ID_PATTERN,
} from '@/services/api/workspace-api';

export const MAX_TASKS = 300;

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'To do',
  DOING: 'In progress',
  DONE: 'Done',
};

function validText(value: string): boolean {
  if (value.includes('\u0000')) return false;

  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;

    if (code >= 0xd800 && code <= 0xdfff) {
      return false;
    }
  }

  return true;
}

export function validateTask(
  input: TaskInput,
): string | null {
  const title = input.title.trim();

  if (
    !title ||
    Array.from(title).length > 120
  ) {
    return 'Title must contain 1 to 120 characters.';
  }

  if (
    Array.from(input.description).length > 2000
  ) {
    return 'Description exceeds 2000 characters.';
  }

  if (
    !validText(title) ||
    !validText(input.description)
  ) {
    return 'Invalid text characters.';
  }

  if (!TASK_PRIORITIES.includes(input.priority)) {
    return 'Invalid task priority.';
  }

  if (
    input.assigneeId !== null &&
    !WORKSPACE_ID_PATTERN.test(input.assigneeId)
  ) {
    return 'Invalid assignee.';
  }

  return null;
}

export function groupTasks(
  tasks: KanbanTask[],
): Record<TaskStatus, KanbanTask[]> {
  const groups: Record<TaskStatus, KanbanTask[]> = {
    TODO: [],
    DOING: [],
    DONE: [],
  };

  for (const task of tasks) {
    groups[task.status].push(task);
  }

  return groups;
}

export function filterTasks(
  tasks: KanbanTask[],
  query: string,
): KanbanTask[] {
  const search = query.trim().toLowerCase();

  if (!search) return tasks;

  return tasks.filter(task =>
    task.title.toLowerCase().includes(search) ||
    task.description.toLowerCase().includes(search),
  );
}

export function isTaskStatus(
  value: unknown,
): value is TaskStatus {
  return TASK_STATUSES.some(
    status => status === value,
  );
}
