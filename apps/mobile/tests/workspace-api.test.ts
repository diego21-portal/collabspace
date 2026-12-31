import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import {
  parseWorkspace,
  parseWorkspaces,
  workspaceApi,
} from '@/services/api/workspace-api';

import type { RequestOptions } from '@/services/api/client';

const workspace = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Engineering',
  createdAt: '2026-12-22T12:00:00.000Z',
  role: 'OWNER',
};

type Request = (
  path: string,
  options?: RequestOptions,
) => Promise<unknown>;

describe('Workspace response validation', () => {
  it('accepts a valid workspace', () => {
    expect(
      parseWorkspace(workspace),
    ).toEqual(workspace);
  });

  it('rejects invalid identifiers', () => {
    expect(() =>
      parseWorkspace({
        ...workspace,
        id: 'invalid',
      }),
    ).toThrow();
  });

  it('rejects invalid dates', () => {
    expect(() =>
      parseWorkspace({
        ...workspace,
        createdAt: 'invalid',
      }),
    ).toThrow();
  });

  it('rejects unsupported roles', () => {
    expect(() =>
      parseWorkspace({
        ...workspace,
        role: 'ADMIN',
      }),
    ).toThrow();
  });

  it('rejects malformed lists', () => {
    expect(() =>
      parseWorkspaces({}),
    ).toThrow();
  });

  it('accepts an empty list', () => {
    expect(
      parseWorkspaces([]),
    ).toEqual([]);
  });

  it('rejects oversized lists', () => {
    expect(() =>
      parseWorkspaces(
        Array.from({ length: 101 }, () => workspace),
      ),
    ).toThrow();
  });
});

describe('Workspace API', () => {
  it('loads authenticated workspaces', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue([workspace]);

    await expect(
      workspaceApi.list(request),
    ).resolves.toEqual([workspace]);

    expect(request).toHaveBeenCalledWith(
      '/api/workspaces',
      {
        method: 'GET',
        signal: undefined,
      },
    );
  });

  it('loads workspace details', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue(workspace);

    await expect(
      workspaceApi.get(request, workspace.id),
    ).resolves.toEqual(workspace);
  });

  it('rejects invalid route identifiers', async () => {
    const request = jest.fn<Request>();

    await expect(
      workspaceApi.get(request, 'invalid'),
    ).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('creates a workspace with a trimmed name', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue(workspace);

    await workspaceApi.create(request, {
      name: ' Engineering ',
    });

    expect(request).toHaveBeenCalledWith(
      '/api/workspaces',
      {
        method: 'POST',
        body: {
          name: 'Engineering',
        },
      },
    );
  });

  it('rejects invalid names before sending requests', async () => {
    const request = jest.fn<Request>();

    await expect(
      workspaceApi.create(request, {
        name: '',
      }),
    ).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('rejects unexpected workspace identifiers', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue({
        ...workspace,
        id: '22222222-2222-4222-8222-222222222222',
      });

    await expect(
      workspaceApi.get(request, workspace.id),
    ).rejects.toThrow();
  });
});
