export interface DocumentSummary {
  id: string;
  workspaceId: string;
  parentId: string | null;
  title: string;
  version: number;
  depth: number;
  collaborative: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentPage extends DocumentSummary {
  content: Record<string, unknown>;
}

export interface CreateDocumentInput {
  title: string;
  parentId?: string | null;
}
