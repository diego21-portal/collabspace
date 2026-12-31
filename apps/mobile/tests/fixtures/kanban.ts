import type {
  KanbanTask,
  TaskInput,
} from '../../src/types/kanban';

export const workspaceId =
  '11111111-1111-4111-8111-111111111111';

export const taskId =
  '22222222-2222-4222-8222-222222222222';

export const userId =
  '33333333-3333-4333-8333-333333333333';

export const input: TaskInput = {
  title: 'Implement API',
  description: 'Backend integration',
  priority: 'HIGH',
  assigneeId: null,
};

export const task: KanbanTask = {
  ...input,
  id: taskId,
  workspaceId,
  creatorId: userId,
  status: 'TODO',
  version: 1,
  canDelete: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
