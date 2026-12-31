import { useCallback, useRef, useState } from 'react';

import {
  ActivityIndicator,
  TextInput,
  View,
} from 'react-native';

import { router, usePreventRemove } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';

import { useAuth } from '@/providers/auth-provider';
import { useApiQuery } from '@/hooks/use-api-query';
import { documentApi } from '@/services/api/document-api';
import { ApiError } from '@/services/api/api-error';
import { useAppTheme } from '@/theme';

import type { DocumentPage } from '@/types/document';

import { documentToText } from
  '@/features/documents/document-content';

import {
  buildDocument,
  createBlock,
  createList,
  editableText,
  readBlocks,
  replaceBlockText,
  toggleBlockMark,
  validateEditorDocument,
} from './editor-model';

import type {
  BlockKind,
  EditorNode,
  EditorMark,
} from './editor-model';

interface DraftBlock {
  key: number;
  node: EditorNode;
}

function Editor({
  page,
}: {
  page: DocumentPage;
}) {
  const { request } = useAuth();
  const { colors } = useAppTheme();

  const [saved, setSaved] = useState(page);

  const [blocks, setBlocks] = useState<DraftBlock[]>(
    () => readBlocks(page.content).map(
      (node, key) => ({ node, key }),
    ),
  );

  const nextKey = useRef(blocks.length);
  const operation = useRef(false);

  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [message, setMessage] = useState('');

  const content = buildDocument(
    blocks.map(block => block.node),
  );

  const dirty =
    JSON.stringify(content) !==
    JSON.stringify(saved.content);

  usePreventRemove(
    busy || (dirty && !discard),
    () => {
      setMessage(
        busy
          ? 'Wait for the save operation.'
          : 'Save your changes or choose Discard changes.',
      );
    },
  );

  function updateBlock(
    key: number,
    update: (node: EditorNode) => EditorNode,
  ) {
    if (operation.current || conflict) return;

    setBlocks(previous => previous.map(block =>
      block.key === key
        ? { ...block, node: update(block.node) }
        : block,
    ));
  }

  function addBlock(
    kind: BlockKind,
    level: 1 | 2 | 3 = 1,
  ) {
    if (operation.current || conflict) return;

    const key = nextKey.current++;

    setBlocks(previous => [
      ...previous,
      { key, node: createBlock(kind, level) },
    ]);
  }

  async function save() {
    if (
      operation.current ||
      conflict ||
      !dirty
    ) return;

    const validation =
      validateEditorDocument(content);

    if (validation) {
      setMessage(validation);
      return;
    }

    operation.current = true;
    setBusy(true);
    setMessage('');

    try {
      const updated = await documentApi.save(
        request,
        saved,
        content,
      );

      setSaved(updated);

      const updatedBlocks =
        readBlocks(updated.content).map(node => ({
          key: nextKey.current++,
          node,
        }));

      setBlocks(updatedBlocks);
      setMessage('Document saved successfully.');
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        cause.status === 409
      ) {
        setConflict(true);

        setMessage(
          'Version conflict. Your draft is preserved. '
          + 'Copy your changes before reopening the document.',
        );
      } else {
        setMessage(
          cause instanceof Error
            ? cause.message
            : 'Unable to save document.',
        );
      }
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  const inputStyle = {
    color: colors.text,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    minHeight: 48,
  };

  return (
    <Screen
      title={saved.title}
      description="Document editor"
    >
      <AppText muted>
        Version {saved.version}
        {' · '}
        {dirty ? 'Unsaved changes' : 'Saved'}
      </AppText>

      {!!message && (
        <AppCard>
          <AppText>{message}</AppText>
        </AppCard>
      )}

      {blocks.map(block => {
        const text = editableText(block.node);

        return (
          <AppCard key={block.key}>
            <AppText variant="subtitle">
              {String(block.node.type)}
            </AppText>

            {text !== null ? (
              <>
                <TextInput
                  accessibilityLabel="Block text"
                  value={text}
                  multiline
                  editable={!busy && !conflict}
                  onChangeText={value =>
                    updateBlock(
                      block.key,
                      node => replaceBlockText(node, value),
                    )
                  }
                  style={inputStyle}
                />

                <View style={{ gap: 8 }}>
                  {(
                    [
                      'bold',
                      'italic',
                      'underline',
                      'strike',
                    ] as EditorMark[]
                  ).map(mark => (
                    <AppButton
                      key={mark}
                      label={mark}
                      variant="secondary"
                      disabled={busy || conflict || !text}
                      onPress={() =>
                        updateBlock(
                          block.key,
                          node => toggleBlockMark(node, mark),
                        )
                      }
                    />
                  ))}
                </View>

                <AppButton
                  label="Remove block"
                  variant="secondary"
                  disabled={busy || conflict}
                  onPress={() => setBlocks(previous =>
                    previous.filter(
                      item => item.key !== block.key,
                    ),
                  )}
                />
              </>
            ) : (
              <>
                <AppText>
                  {documentToText(block.node)}
                </AppText>

                <AppText muted>
                  Existing rich content is preserved.
                </AppText>
              </>
            )}
          </AppCard>
        );
      })}

      <AppCard>
        <AppText variant="subtitle">
          Add block
        </AppText>

        <AppButton
          label="Paragraph"
          disabled={busy || conflict}
          onPress={() => addBlock('paragraph')}
        />

        {([1, 2, 3] as const).map(level => (
          <AppButton
            key={level}
            label={`Heading ${level}`}
            variant="secondary"
            disabled={busy || conflict}
            onPress={() => addBlock('heading', level)}
          />
        ))}

        <ListComposer
          disabled={busy || conflict}
          onAdd={node => {
            const key = nextKey.current++;

            setBlocks(previous => [
              ...previous,
              { key, node },
            ]);
          }}
        />
      </AppCard>

      <AppButton
        label={busy ? 'Saving...' : 'Save document'}
        disabled={busy || !dirty || conflict}
        onPress={() => void save()}
      />

      {dirty && !discard && (
        <AppButton
          label="Discard changes"
          variant="secondary"
          disabled={busy}
          onPress={() => setDiscard(true)}
        />
      )}

      {discard && (
        <AppCard>
          <AppText>
            Leave without saving your changes?
          </AppText>

          <AppButton
            label="Leave editor"
            disabled={busy}
            onPress={() => router.back()}
          />

          <AppButton
            label="Continue editing"
            variant="secondary"
            onPress={() => setDiscard(false)}
          />
        </AppCard>
      )}

      {!dirty && (
        <AppButton
          label="Back to document"
          variant="secondary"
          disabled={busy}
          onPress={() => router.back()}
        />
      )}
    </Screen>
  );
}

function ListComposer({
  disabled,
  onAdd,
}: {
  disabled: boolean;
  onAdd: (node: EditorNode) => void;
}) {
  const { colors } = useAppTheme();
  const [text, setText] = useState('');

  function add(
    kind: 'bulletList' | 'orderedList',
  ) {
    const lines = text
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean);

    if (!lines.length) return;

    onAdd(createList(kind, lines));
    setText('');
  }

  return (
    <>
      <TextInput
        accessibilityLabel="List items"
        placeholder="One item per line"
        placeholderTextColor={colors.text}
        multiline
        value={text}
        editable={!disabled}
        onChangeText={setText}
        style={{
          color: colors.text,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 8,
          padding: 12,
        }}
      />

      <AppButton
        label="Add bullet list"
        variant="secondary"
        disabled={disabled || !text.trim()}
        onPress={() => add('bulletList')}
      />

      <AppButton
        label="Add numbered list"
        variant="secondary"
        disabled={disabled || !text.trim()}
        onPress={() => add('orderedList')}
      />
    </>
  );
}

export function DocumentEditorScreen({
  workspaceId,
  pageId,
}: {
  workspaceId: string;
  pageId: string;
}) {
  const { request } = useAuth();

  const loader = useCallback(
    (signal: AbortSignal) =>
      documentApi.get(
        request,
        workspaceId,
        pageId,
        signal,
      ),
    [request, workspaceId, pageId],
  );

  const { state, refresh } = useApiQuery(loader);

  if (state.status === 'loading') {
    return (
      <Screen title="Document editor">
        <ActivityIndicator />
      </Screen>
    );
  }

  if (state.status === 'error') {
    return (
      <Screen title="Document editor">
        <AppText>{state.message}</AppText>
        <AppButton label="Try again" onPress={refresh} />
      </Screen>
    );
  }

  if (state.data.collaborative) {
    return (
      <Screen title="Document editor">
        <AppText>
          Collaborative documents are read-only.
        </AppText>

        <AppButton
          label="Go back"
          onPress={() => router.back()}
        />
      </Screen>
    );
  }

  return (
    <Editor
      key={state.data.id}
      page={state.data}
    />
  );
}
