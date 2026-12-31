import { describe, expect, it } from '@jest/globals';

import {
  validateWorkspaceName,
  filterWorkspaces,
} from '@/features/workspaces/workspace-validation';

import type { Workspace } from '@/types/workspace';

const workspaces: Workspace[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Engineering',
    createdAt: '2026-12-22T12:00:00.000Z',
    role: 'OWNER',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Product Design',
    createdAt: '2026-12-22T12:00:00.000Z',
    role: 'MEMBER',
  },
];

describe('Workspace validation', () => {
  it('accepts a valid workspace name', () => {
    expect(
      validateWorkspaceName('Engineering'),
    ).toBeNull();
  });

  it('rejects empty names', () => {
    expect(
      validateWorkspaceName('   '),
    ).not.toBeNull();
  });

  it('rejects short names', () => {
    expect(
      validateWorkspaceName('A'),
    ).not.toBeNull();
  });

  it('rejects oversized names', () => {
    expect(
      validateWorkspaceName('a'.repeat(81)),
    ).not.toBeNull();
  });

  it('rejects null characters', () => {
    expect(
      validateWorkspaceName('Team\u0000'),
    ).not.toBeNull();
  });
});

describe('Workspace search', () => {
  it('returns all workspaces for empty search', () => {
    expect(
      filterWorkspaces(workspaces, ''),
    ).toHaveLength(2);
  });

  it('supports case-insensitive search', () => {
    expect(
      filterWorkspaces(workspaces, 'ENGINEERING'),
    ).toEqual([workspaces[0]]);
  });

  it('trims search queries', () => {
    expect(
      filterWorkspaces(workspaces, ' design '),
    ).toEqual([workspaces[1]]);
  });

  it('returns no results for unmatched queries', () => {
    expect(
      filterWorkspaces(workspaces, 'Unknown'),
    ).toEqual([]);
  });
});
