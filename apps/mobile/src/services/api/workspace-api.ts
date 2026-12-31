import { ApiError } from './api-error';
import type { RequestOptions } from './client';

import type {
  Workspace,
  CreateWorkspaceInput,
} from '@/types/workspace';

import {
  validateWorkspaceName,
} from '@/features/workspaces/workspace-validation';

type AuthenticatedRequest = (
  path: string,
  options?: RequestOptions,
) => Promise<unknown>;

export const WORKSPACE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseWorkspace(
  value: unknown,
): Workspace {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    !('name' in value) ||
    !('createdAt' in value) ||
    !('role' in value) ||
    typeof value.id !== 'string' ||
    !WORKSPACE_ID_PATTERN.test(value.id) ||
    typeof value.name !== 'string' ||
    typeof value.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(value.createdAt)) ||
    (value.role !== 'OWNER' && value.role !== 'MEMBER')
  ) {
    throw new ApiError(
      'INVALID_RESPONSE',
      'Invalid workspace response.',
    );
  }

  return {
    id: value.id,
    name: value.name,
    createdAt: value.createdAt,
    role: value.role,
  };
}

export function parseWorkspaces(
  value: unknown,
): Workspace[] {
  if (!Array.isArray(value) || value.length > 100) {
    throw new ApiError(
      'INVALID_RESPONSE',
      'Invalid workspace list.',
    );
  }

  return value.map(parseWorkspace);
}

export const workspaceApi = {
  async list(
    request: AuthenticatedRequest,
    signal?: AbortSignal,
  ) {
    return parseWorkspaces(
      await request('/api/workspaces', {
        method: 'GET',
        signal,
      }),
    );
  },

  async get(
    request: AuthenticatedRequest,
    id: string,
    signal?: AbortSignal,
  ) {
    if (!WORKSPACE_ID_PATTERN.test(id)) {
      throw new ApiError(
        'VALIDATION',
        'Invalid workspace identifier.',
      );
    }

    const workspace = parseWorkspace(
      await request(`/api/workspaces/${id}`, {
        method: 'GET',
        signal,
      }),
    );

    if (workspace.id.toLowerCase() !== id.toLowerCase()) {
      throw new ApiError(
        'INVALID_RESPONSE',
        'Unexpected workspace identifier.',
      );
    }

    return workspace;
  },

  async create(
    request: AuthenticatedRequest,
    input: CreateWorkspaceInput,
  ) {
    const validation = validateWorkspaceName(input.name);

    if (validation) {
      throw new ApiError('VALIDATION', validation);
    }

    return parseWorkspace(
      await request('/api/workspaces', {
        method: 'POST',
        body: { name: input.name.trim() },
      }),
    );
  },
};
