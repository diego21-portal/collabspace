import type { Workspace } from '@/types/workspace';
export function summarizeWorkspaces(items: readonly Workspace[]) {
  const sorted = [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
  return { total: items.length, owned: items.filter(item => item.role === 'OWNER').length, newest: sorted.slice(0, 4) };
}
