import { useLocalSearchParams } from 'expo-router';

import {
  DocumentEditorScreen,
} from '@/features/editor/document-editor-screen';

export default function EditorRoute() {
  const { workspaceId, pageId } =
    useLocalSearchParams<{
      workspaceId: string;
      pageId: string;
    }>();

  return (
    <DocumentEditorScreen
      key={`${workspaceId}:${pageId}`}
      workspaceId={workspaceId ?? ''}
      pageId={pageId ?? ''}
    />
  );
}
