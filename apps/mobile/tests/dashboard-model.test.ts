import { describe, expect, it } from '@jest/globals';
import { summarizeWorkspaces } from '../src/features/home/dashboard-model';
import { entranceDelay } from '../src/theme/motion';
import type { Workspace } from '../src/types/workspace';
const item = (id: string, day: number, role: Workspace['role'] = 'MEMBER'): Workspace => ({ id, name: id, role, createdAt: `2026-12-${String(day).padStart(2, '0')}T00:00:00Z` });
describe('dashboard', () => {
  it('handles empty lists', () => expect(summarizeWorkspaces([])).toEqual({ total: 0, owned: 0, newest: [] }));
  it('counts ownership', () => expect(summarizeWorkspaces([item('a', 1, 'OWNER'), item('b', 2)]).owned).toBe(1));
  it('sorts newest without mutating input', () => { const input = [item('a', 1), item('b', 2)]; expect(summarizeWorkspaces(input).newest.map(x => x.id)).toEqual(['b', 'a']); expect(input[0].id).toBe('a'); });
  it('limits previews', () => expect(summarizeWorkspaces(Array.from({length: 8}, (_, i) => item(String(i), i+1))).newest).toHaveLength(4));
  it('breaks ties deterministically', () => expect(summarizeWorkspaces([item('b', 1), item('a', 1)]).newest[0].id).toBe('a'));
});
describe('motion policy', () => {
  it('staggers entries', () => expect(entranceDelay(2)).toBe(120));
  it('caps delays', () => expect(entranceDelay(99)).toBe(240));
  it('rejects negative delays', () => expect(entranceDelay(-1)).toBe(0));
  it('handles nonfinite values', () => expect(entranceDelay(NaN)).toBe(0));
});
