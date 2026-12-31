export const TASK_STATUSES = [
  'TODO',
  'DOING',
  'DONE',
] as const;

export const TASK_PRIORITIES = [
  'LOW',
  'MEDIUM',
  'HIGH',
] as const;

export type TaskStatus =
  typeof TASK_STATUSES[number];

export type TaskPriority =
  typeof TASK_PRIORITIES[number];

export interface KanbanMember {
  id: string;
  displayName: string;
}

export interface TaskInput {
  title: string;
  description: string;
  priority: TaskPriority;
  assigneeId: string | null;
}

export interface TaskUpdate extends TaskInput {
  status: TaskStatus;
  version: number;
}

export interface KanbanTask extends TaskUpdate {
  id: string;
  workspaceId: string;
  creatorId: string;
  createdAt: string;
  updatedAt: string;
  canDelete: boolean;
}

export interface KanbanBoard {
  workspaceName: string;
  tasks: KanbanTask[];
  members: KanbanMember[];
}
