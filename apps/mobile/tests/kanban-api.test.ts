import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import {
  kanbanApi,
  parseBoard,
  parseTask,
} from '../src/services/api/kanban-api';

import type {
  RequestOptions,
} from '../src/services/api/client';

import {
  workspaceId,
  taskId,
  userId,
  input,
  task,
} from './fixtures/kanban';

type Request = (
  path: string,
  options?: RequestOptions,
) => Promise<unknown>;

const board = {
  workspaceName: 'Engineering',
  tasks: [task],
  members: [{
    id: userId,
    displayName: 'Developer',
  }],
};

describe('Kanban API', () => {
  it('parses a valid board', () => {
    expect(parseBoard(
      board,
      workspaceId,
    ).tasks).toHaveLength(1);
  });

  it('rejects malformed responses', () => {
    expect(() => parseBoard(
      {},
      workspaceId,
    )).toThrow();
  });

  it('rejects duplicate tasks', () => {
    expect(() => parseBoard({
      ...board,
      tasks: [task, task],
    }, workspaceId)).toThrow();
  });

  it('rejects cross-workspace tasks', () => {
    expect(() => parseTask({
      ...task,
      workspaceId: userId,
    }, workspaceId)).toThrow();
  });

  it('rejects oversized boards', () => {
    expect(() => parseBoard({
      ...board,
      tasks: Array(301).fill(task),
    }, workspaceId)).toThrow();
  });

  it('loads a workspace board', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue(board);

    await kanbanApi.list(request, workspaceId);

    expect(request).toHaveBeenCalledWith(
      `/api/workspaces/${workspaceId}/kanban`,
      { method: 'GET', signal: undefined },
    );
  });

  it('creates tasks with the correct DTO', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue(task);

    await kanbanApi.create(
      request,
      workspaceId,
      input,
    );

    expect(request).toHaveBeenCalledWith(
      `/api/workspaces/${workspaceId}/kanban/tasks`,
      {
        method: 'POST',
        body: input,
      },
    );
  });

  it('rejects invalid creation inputs', async () => {
    const request = jest.fn<Request>();

    await expect(kanbanApi.create(
      request,
      workspaceId,
      { ...input, title: '' },
    )).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('moves tasks with optimistic version control', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue({
        ...task,
        status: 'DOING',
        version: 2,
      });

    await kanbanApi.update(
      request,
      workspaceId,
      taskId,
      {
        ...input,
        status: 'DOING',
        version: 1,
      },
    );

    expect(request).toHaveBeenCalledWith(
      `/api/workspaces/${workspaceId}/kanban/tasks/${taskId}`,
      {
        method: 'PATCH',
        body: {
          ...input,
          status: 'DOING',
          version: 1,
        },
      },
    );
  });

  it('rejects unchanged response versions', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue(task);

    await expect(kanbanApi.update(
      request,
      workspaceId,
      taskId,
      {
        ...input,
        status: 'TODO',
        version: 1,
      },
    )).rejects.toThrow();
  });

  it('deletes tasks with version verification', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue(undefined);

    await kanbanApi.remove(request, task);

    expect(request).toHaveBeenCalledWith(
      `/api/workspaces/${workspaceId}/kanban/tasks/${taskId}`,
      {
        method: 'DELETE',
        body: { version: 1 },
      },
    );
  });

  it('blocks unauthorized deletion locally', async () => {
    const request = jest.fn<Request>();

    await expect(kanbanApi.remove(request, {
      ...task,
      canDelete: false,
    })).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('propagates concurrency conflicts', async () => {
    const conflict = new Error('Conflict');

    const request = jest.fn<Request>()
      .mockRejectedValue(conflict);

    await expect(kanbanApi.update(
      request,
      workspaceId,
      taskId,
      {
        ...input,
        status: 'DONE',
        version: 1,
      },
    )).rejects.toBe(conflict);
  });

  it('rejects invalid workspace identifiers', async () => {
    const request = jest.fn<Request>();

    await expect(kanbanApi.list(
      request,
      '../invalid',
    )).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });
});
