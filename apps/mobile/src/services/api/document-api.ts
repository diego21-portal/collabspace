import {
  validateEditorDocument,
} from '@/features/editor/editor-model';

import { ApiError } from './api-error';
import type { RequestOptions } from './client';
import { WORKSPACE_ID_PATTERN } from './workspace-api';

import type {
  DocumentSummary,
  DocumentPage,
  CreateDocumentInput,
} from '@/types/document';

import {
  validateDocumentTitle,
} from '@/features/documents/document-validation';

type AuthenticatedRequest = (
  path: string,
  options?: RequestOptions,
) => Promise<unknown>;

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiError(
    'INVALID_RESPONSE',
    'Invalid document response.',
  );
}

function validateId(id: string): void {
  if (!WORKSPACE_ID_PATTERN.test(id)) {
    throw new ApiError(
      'VALIDATION',
      'Invalid document or workspace identifier.',
    );
  }
}

function validateTitle(title: string): void {
  const error = validateDocumentTitle(title);

  if (error) {
    throw new ApiError('VALIDATION', error);
  }
}

function validateVersion(version: number): void {
  if (
    !Number.isInteger(version) ||
    version < 1 ||
    version > 2147483646
  ) {
    throw new ApiError(
      'VALIDATION',
      'Invalid document version.',
    );
  }
}

function basePath(workspaceId: string): string {
  validateId(workspaceId);
  return `/api/workspaces/${workspaceId}/pages`;
}

function pagePath(
  workspaceId: string,
  pageId: string,
): string {
  validateId(pageId);
  return `${basePath(workspaceId)}/${pageId}`;
}

export function parseDocument(
  value: unknown,
): DocumentSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !WORKSPACE_ID_PATTERN.test(value.id) ||
    typeof value.workspaceId !== 'string' ||
    !WORKSPACE_ID_PATTERN.test(value.workspaceId) ||
    (
      value.parentId !== null &&
      (
        typeof value.parentId !== 'string' ||
        !WORKSPACE_ID_PATTERN.test(value.parentId)
      )
    ) ||
    typeof value.title !== 'string' ||
    typeof value.version !== 'number' ||
    !Number.isInteger(value.version) ||
    value.version < 1 ||
    typeof value.depth !== 'number' ||
    !Number.isInteger(value.depth) ||
    value.depth < 0 ||
    value.depth > 7 ||
    typeof value.collaborative !== 'boolean' ||
    typeof value.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(value.createdAt)) ||
    typeof value.updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.updatedAt))
  ) {
    return invalidResponse();
  }

  return {
    id: value.id,
    workspaceId: value.workspaceId,
    parentId: value.parentId,
    title: value.title,
    version: value.version,
    depth: value.depth,
    collaborative: value.collaborative,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function verifyScope(
  page: DocumentSummary,
  workspaceId: string,
  pageId?: string,
): void {
  if (
    page.workspaceId.toLowerCase() !==
      workspaceId.toLowerCase() ||
    (
      pageId !== undefined &&
      page.id.toLowerCase() !== pageId.toLowerCase()
    )
  ) {
    invalidResponse();
  }
}

export function parseDocumentPage(
  value: unknown,
): DocumentPage {
  const summary = parseDocument(value);

  if (
    !isRecord(value) ||
    !isRecord(value.content) ||
    value.content.type !== 'doc'
  ) {
    return invalidResponse();
  }

  return {
    ...summary,
    content: value.content,
  };
}

export const documentApi = {
  async save(
    request: AuthenticatedRequest,
    page: DocumentPage,
    content: Record<string, unknown>,
  ): Promise<DocumentPage> {
    validateTitle(page.title);
    validateVersion(page.version);

    if (page.collaborative) {
      throw new ApiError(
        'VALIDATION',
        'Collaborative documents are read-only.',
      );
    }

    const validation = validateEditorDocument(content);

    if (validation) {
      throw new ApiError('VALIDATION', validation);
    }

    const updated = parseDocumentPage(
      await request(
        pagePath(page.workspaceId, page.id),
        {
          method: 'PATCH',
          body: {
            title: page.title,
            content,
            version: page.version,
          },
        },
      ),
    );

    verifyScope(updated, page.workspaceId, page.id);

    if (updated.version <= page.version) {
      return invalidResponse();
    }

    return updated;
  },

  async list(
    request: AuthenticatedRequest,
    workspaceId: string,
    signal?: AbortSignal,
  ): Promise<DocumentSummary[]> {
    const value = await request(
      basePath(workspaceId),
      { method: 'GET', signal },
    );

    if (!Array.isArray(value) || value.length > 500) {
      return invalidResponse();
    }

    const pages = value.map(parseDocument);

    for (const page of pages) {
      verifyScope(page, workspaceId);
    }

    if (
      new Set(pages.map(page => page.id)).size !==
      pages.length
    ) {
      return invalidResponse();
    }

    return pages;
  },

  async get(
    request: AuthenticatedRequest,
    workspaceId: string,
    pageId: string,
    signal?: AbortSignal,
  ): Promise<DocumentPage> {
    const page = parseDocumentPage(
      await request(pagePath(workspaceId, pageId), {
        method: 'GET',
        signal,
      }),
    );

    verifyScope(page, workspaceId, pageId);
    return page;
  },

  async create(
    request: AuthenticatedRequest,
    workspaceId: string,
    input: CreateDocumentInput,
  ): Promise<DocumentPage> {
    validateTitle(input.title);

    if (input.parentId != null) {
      validateId(input.parentId);
    }

    const page = parseDocumentPage(
      await request(basePath(workspaceId), {
        method: 'POST',
        body: {
          title: input.title.trim(),
          parentId: input.parentId ?? null,
        },
      }),
    );

    verifyScope(page, workspaceId);
    return page;
  },

  async rename(
    request: AuthenticatedRequest,
    page: DocumentPage,
    title: string,
  ): Promise<DocumentPage> {
    validateTitle(title);
    validateVersion(page.version);

    if (page.collaborative) {
      throw new ApiError(
        'VALIDATION',
        'Collaborative documents are read-only.',
      );
    }

    const updated = parseDocumentPage(
      await request(
        pagePath(page.workspaceId, page.id),
        {
          method: 'PATCH',
          body: {
            title: title.trim(),
            content: page.content,
            version: page.version,
          },
        },
      ),
    );

    verifyScope(updated, page.workspaceId, page.id);
    return updated;
  },

  async remove(
    request: AuthenticatedRequest,
    page: DocumentSummary,
  ): Promise<void> {
    validateVersion(page.version);

    if (page.collaborative) {
      throw new ApiError(
        'VALIDATION',
        'Collaborative documents cannot be deleted.',
      );
    }

    await request(
      pagePath(page.workspaceId, page.id),
      {
        method: 'DELETE',
        body: { version: page.version },
      },
    );
  },
};
