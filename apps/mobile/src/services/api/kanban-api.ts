import { ApiError } from './api-error';
import type { RequestOptions } from './client';
import { WORKSPACE_ID_PATTERN } from './workspace-api';

import {
  MAX_TASKS,
  isTaskStatus,
  validateTask,
} from '@/features/kanban/kanban-model';

import { TASK_PRIORITIES } from '@/types/kanban';

import type {
  KanbanBoard,
  KanbanMember,
  KanbanTask,
  TaskInput,
  TaskPriority,
  TaskUpdate,
} from '@/types/kanban';

type Request = (
  path: string,
  options?: RequestOptions,
) => Promise<unknown>;

function record(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === 'string'
    && WORKSPACE_ID_PATTERN.test(value);
}

function invalidResponse(): never {
  throw new ApiError(
    'INVALID_RESPONSE',
    'Invalid Kanban response.',
  );
}

function invalidInput(message: string): never {
  throw new ApiError('VALIDATION', message);
}

function validVersion(value: unknown): value is number {
  return typeof value === 'number'
    && Number.isInteger(value)
    && value >= 1
    && value <= 2147483647;
}

function validDate(value: unknown): value is string {
  return typeof value === 'string'
    && Number.isFinite(Date.parse(value));
}

function isPriority(
  value: unknown,
): value is TaskPriority {
  return TASK_PRIORITIES.some(
    priority => priority === value,
  );
}

function basePath(workspaceId: string): string {
  if (!isId(workspaceId)) {
    return invalidInput('Invalid workspace identifier.');
  }

  return `/api/workspaces/${workspaceId}/kanban`;
}

function taskPath(
  workspaceId: string,
  taskId: string,
): string {
  if (!isId(taskId)) {
    return invalidInput('Invalid task identifier.');
  }

  return `${basePath(workspaceId)}/tasks/${taskId}`;
}

function validateInput(input: TaskInput): void {
  const error = validateTask(input);

  if (error) invalidInput(error);
}

function validateMutationVersion(version: number): void {
  if (!validVersion(version) || version > 2147483646) {
    invalidInput('Invalid task version.');
  }
}

function inputBody(input: TaskInput): TaskInput {
  return {
    title: input.title.trim(),
    description: input.description,
    priority: input.priority,
    assigneeId: input.assigneeId,
  };
}

export function parseTask(
  value: unknown,
  workspaceId: string,
): KanbanTask {
  if (
    !record(value) ||
    !isId(value.id) ||
    !isId(value.workspaceId) ||
    value.workspaceId.toLowerCase() !==
      workspaceId.toLowerCase() ||
    !isId(value.creatorId) ||
    (
      value.assigneeId !== null &&
      !isId(value.assigneeId)
    ) ||
    typeof value.title !== 'string' ||
    typeof value.description !== 'string' ||
    !isTaskStatus(value.status) ||
    !isPriority(value.priority) ||
    !validVersion(value.version) ||
    !validDate(value.createdAt) ||
    !validDate(value.updatedAt) ||
    typeof value.canDelete !== 'boolean'
  ) {
    return invalidResponse();
  }

  const task: KanbanTask = {
    id: value.id,
    workspaceId: value.workspaceId,
    creatorId: value.creatorId,
    assigneeId: value.assigneeId,
    title: value.title,
    description: value.description,
    status: value.status,
    priority: value.priority,
    version: value.version,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    canDelete: value.canDelete,
  };

  if (validateTask(task)) {
    return invalidResponse();
  }

  return task;
}

function parseMember(value: unknown): KanbanMember {
  if (
    !record(value) ||
    !isId(value.id) ||
    typeof value.displayName !== 'string'
  ) {
    return invalidResponse();
  }

  return {
    id: value.id,
    displayName: value.displayName,
  };
}

export function parseBoard(
  value: unknown,
  workspaceId: string,
): KanbanBoard {
  if (
    !record(value) ||
    typeof value.workspaceName !== 'string' ||
    !Array.isArray(value.tasks) ||
    value.tasks.length > MAX_TASKS ||
    !Array.isArray(value.members)
  ) {
    return invalidResponse();
  }

  const tasks = value.tasks.map(
    task => parseTask(task, workspaceId),
  );

  const members = value.members.map(parseMember);

  if (
    new Set(tasks.map(task => task.id)).size !==
    tasks.length ||
    new Set(members.map(member => member.id)).size !==
    members.length
  ) {
    return invalidResponse();
  }

  return {
    workspaceName: value.workspaceName,
    tasks,
    members,
  };
}

export const kanbanApi = {
  async list(
    request: Request,
    workspaceId: string,
    signal?: AbortSignal,
  ): Promise<KanbanBoard> {
    return parseBoard(
      await request(basePath(workspaceId), {
        method: 'GET',
        signal,
      }),
      workspaceId,
    );
  },

  async create(
    request: Request,
    workspaceId: string,
    input: TaskInput,
  ): Promise<KanbanTask> {
    validateInput(input);

    return parseTask(
      await request(
        `${basePath(workspaceId)}/tasks`,
        {
          method: 'POST',
          body: inputBody(input),
        },
      ),
      workspaceId,
    );
  },

  async update(
    request: Request,
    workspaceId: string,
    taskId: string,
    input: TaskUpdate,
  ): Promise<KanbanTask> {
    validateInput(input);
    validateMutationVersion(input.version);

    if (!isTaskStatus(input.status)) {
      return invalidInput('Invalid task status.');
    }

    const updated = parseTask(
      await request(taskPath(workspaceId, taskId), {
        method: 'PATCH',
        body: {
          ...inputBody(input),
          status: input.status,
          version: input.version,
        },
      }),
      workspaceId,
    );

    if (
      updated.id.toLowerCase() !==
        taskId.toLowerCase() ||
      updated.version !== input.version + 1
    ) {
      return invalidResponse();
    }

    return updated;
  },

  async remove(
    request: Request,
    task: KanbanTask,
  ): Promise<void> {
    if (!task.canDelete) {
      invalidInput('Task deletion is not permitted.');
    }

    validateMutationVersion(task.version);

    await request(
      taskPath(task.workspaceId, task.id),
      {
        method: 'DELETE',
        body: { version: task.version },
      },
    );
  },
};
