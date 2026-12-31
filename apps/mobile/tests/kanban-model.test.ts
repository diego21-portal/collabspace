import {
  describe,
  expect,
  it,
} from '@jest/globals';

import {
  filterTasks,
  groupTasks,
  isTaskStatus,
  validateTask,
} from '../src/features/kanban/kanban-model';

import { input, task } from './fixtures/kanban';

describe('Kanban model', () => {
  it('accepts a valid task', () => {
    expect(validateTask(input)).toBeNull();
  });

  it('rejects empty titles', () => {
    expect(validateTask({
      ...input,
      title: ' ',
    })).not.toBeNull();
  });

  it('accepts 120 character titles', () => {
    expect(validateTask({
      ...input,
      title: 'a'.repeat(120),
    })).toBeNull();
  });

  it('rejects oversized titles', () => {
    expect(validateTask({
      ...input,
      title: 'a'.repeat(121),
    })).not.toBeNull();
  });

  it('rejects oversized descriptions', () => {
    expect(validateTask({
      ...input,
      description: 'a'.repeat(2001),
    })).not.toBeNull();
  });

  it('rejects null characters', () => {
    expect(validateTask({
      ...input,
      title: 'a\u0000b',
    })).not.toBeNull();
  });

  it('rejects invalid Unicode', () => {
    expect(validateTask({
      ...input,
      description: '\ud800',
    })).not.toBeNull();
  });

  it('rejects invalid assignees', () => {
    expect(validateTask({
      ...input,
      assigneeId: 'invalid',
    })).not.toBeNull();
  });

  it('groups tasks by status', () => {
    const groups = groupTasks([
      task,
      { ...task, status: 'DOING' },
      { ...task, status: 'DONE' },
    ]);

    expect(groups.TODO).toHaveLength(1);
    expect(groups.DOING).toHaveLength(1);
    expect(groups.DONE).toHaveLength(1);
  });

  it('handles empty boards', () => {
    expect(groupTasks([])).toEqual({
      TODO: [],
      DOING: [],
      DONE: [],
    });
  });

  it('searches titles without case sensitivity', () => {
    expect(filterTasks(
      [task],
      'IMPLEMENT',
    )).toHaveLength(1);
  });

  it('searches descriptions', () => {
    expect(filterTasks(
      [task],
      'backend',
    )).toHaveLength(1);
  });

  it('returns no unrelated tasks', () => {
    expect(filterTasks(
      [task],
      'unrelated',
    )).toHaveLength(0);
  });

  it('rejects unknown statuses', () => {
    expect(isTaskStatus('ARCHIVED')).toBe(false);
  });
});
