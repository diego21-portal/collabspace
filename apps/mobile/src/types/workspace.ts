export type WorkspaceRole = 'OWNER' | 'MEMBER';

export interface Workspace {
  id: string;
  name: string;
  createdAt: string;
  role: WorkspaceRole;
}

export interface CreateWorkspaceInput {
  name: string;
}
