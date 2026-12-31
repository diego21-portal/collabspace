import type { Workspace } from '@/types/workspace';

export function validateWorkspaceName(
  value: string,
): string | null {
  const name = value.trim();
  const length = Array.from(name).length;

  if (length < 2 || length > 80) {
    return 'Workspace name must contain 2 to 80 characters.';
  }

  if (name.includes('\u0000')) {
    return 'Workspace name contains invalid characters.';
  }

  return null;
}

export function filterWorkspaces(
  workspaces: Workspace[],
  query: string,
): Workspace[] {
  const normalized = query.trim().toLowerCase();

  if (!normalized) return workspaces;

  return workspaces.filter((workspace) =>
    workspace.name.toLowerCase().includes(normalized),
  );
}
