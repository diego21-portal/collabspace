import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import {
  documentApi,
} from '../src/services/api/document-api';

import type {
  RequestOptions,
} from '../src/services/api/client';

import type {
  DocumentPage,
} from '../src/types/document';

type Request = (
  path: string,
  options?: RequestOptions,
) => Promise<unknown>;

const page: DocumentPage = {
  id: '11111111-1111-4111-8111-111111111111',
  workspaceId: '22222222-2222-4222-8222-222222222222',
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

const content = {
  type: 'doc',
  content: [{
    type: 'paragraph',
    content: [{
      type: 'text',
      text: 'Updated content',
    }],
  }],
};

describe('Document save API', () => {
  it('saves content with the expected version', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue({
        ...page,
        content,
        version: 2,
      });

    await documentApi.save(request, page, content);

    expect(request).toHaveBeenCalledWith(
      `/api/workspaces/${page.workspaceId}/pages/${page.id}`,
      {
        method: 'PATCH',
        body: {
          title: page.title,
          content,
          version: 1,
        },
      },
    );
  });

  it('rejects collaborative documents', async () => {
    const request = jest.fn<Request>();

    await expect(documentApi.save(
      request,
      { ...page, collaborative: true },
      content,
    )).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('rejects invalid document content', async () => {
    const request = jest.fn<Request>();

    await expect(documentApi.save(
      request,
      page,
      { type: 'invalid' },
    )).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('rejects unchanged response versions', async () => {
    const request = jest.fn<Request>()
      .mockResolvedValue(page);

    await expect(documentApi.save(
      request,
      page,
      content,
    )).rejects.toThrow();
  });

  it('propagates save conflicts', async () => {
    const conflict = new Error('Version conflict');

    const request = jest.fn<Request>()
      .mockRejectedValue(conflict);

    await expect(documentApi.save(
      request,
      page,
      content,
    )).rejects.toBe(conflict);
  });
});
