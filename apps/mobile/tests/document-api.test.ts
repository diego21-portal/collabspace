import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import {
  documentApi,
  parseDocument,
} from '../src/services/api/document-api';

import type {
  RequestOptions,
} from '../src/services/api/client';

const workspaceId =
  '11111111-1111-4111-8111-111111111111';

const pageId =
  '22222222-2222-4222-8222-222222222222';

const page = {
  id: pageId,
  workspaceId,
  parentId: null,
  title: 'Engineering',
  version: 1,
  depth: 0,
  collaborative: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  content: {
    type: 'doc',
    content: [{ type: 'paragraph' }],
  },
};

type Request = (
  path: string,
  options?: RequestOptions,
) => Promise<unknown>;

describe('document API', () => {
  it('parses document metadata', () => {
    expect(parseDocument(page).id).toBe(pageId);
  });

  it('rejects malformed metadata', () => {
    expect(() => parseDocument({})).toThrow();
  });

  it('lists workspace documents', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue([page]);

    const result = await documentApi.list(
      request,
      workspaceId,
    );

    expect(result).toHaveLength(1);
    expect(request).toHaveBeenCalledWith(
      `/api/workspaces/${workspaceId}/pages`,
      { method: 'GET', signal: undefined },
    );
  });

  it('rejects cross-workspace responses', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue([
        { ...page, workspaceId: pageId },
      ]);

    await expect(
      documentApi.list(request, workspaceId),
    ).rejects.toThrow();
  });

  it('rejects invalid identifiers before requests', async () => {
    const request = jest.fn<Request>();

    await expect(
      documentApi.list(request, '../invalid'),
    ).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('preserves content when renaming', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue({
        ...page,
        title: 'Updated',
        version: 2,
      });

    await documentApi.rename(
      request,
      page,
      'Updated',
    );

    expect(request).toHaveBeenCalledWith(
      `/api/workspaces/${workspaceId}/pages/${pageId}`,
      {
        method: 'PATCH',
        body: {
          title: 'Updated',
          content: page.content,
          version: 1,
        },
      },
    );
  });

  it('sends the version when deleting', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue(undefined);

    await documentApi.remove(request, page);

    expect(request).toHaveBeenCalledWith(
      `/api/workspaces/${workspaceId}/pages/${pageId}`,
      {
        method: 'DELETE',
        body: { version: 1 },
      },
    );
  });

  it('blocks collaborative document deletion', async () => {
    const request = jest.fn<Request>();

    await expect(documentApi.remove(request, {
      ...page,
      collaborative: true,
    })).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('rejects invalid creation titles', async () => {
    const request = jest.fn<Request>();

    await expect(documentApi.create(
      request,
      workspaceId,
      { title: '' },
    )).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });
});
