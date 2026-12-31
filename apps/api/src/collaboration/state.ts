import { createHash } from 'node:crypto';
import * as Y from 'yjs';
import { prosemirrorJSONToYDoc, yDocToProsemirrorJSON } from '@tiptap/y-tiptap';
import { documentSchema, validateContent } from '../pages/content.js';

export const FIELD = 'default';
export const MAX_STATE_BYTES = 512 * 1024;
export function digest(bytes: Uint8Array) { return createHash('sha256').update(bytes).digest('hex'); }
export function snapshotDigest(state: Uint8Array) {
  const doc = new Y.Doc();
  try { doc.getXmlFragment(FIELD); Y.applyUpdate(doc, state); return digest(Y.encodeSnapshot(Y.snapshot(doc))); } finally { doc.destroy(); }
}
export function snapshot(doc: Y.Doc) {
  // Reject unexpected root types and invalid ProseMirror content before persistence.
  if ([...doc.share.keys()].some(key => key !== FIELD)) throw new Error('Unexpected shared type');
  doc.getXmlFragment(FIELD);
  const state = Y.encodeStateAsUpdate(doc);
  if (state.byteLength > MAX_STATE_BYTES) throw new Error('CRDT state too large');
  const content = validateContent(yDocToProsemirrorJSON(doc, FIELD));
  return { state, content };
}
export function seed(content: unknown) {
  const doc = prosemirrorJSONToYDoc(documentSchema, validateContent(content), FIELD);
  try { return snapshot(doc).state; } finally { doc.destroy(); }
}
export function checkUpdate(doc: Y.Doc, payload: Uint8Array) {
  if (payload.byteLength > MAX_STATE_BYTES) throw new Error('Update too large');
  const copy = new Y.Doc();
  try {
    copy.getXmlFragment(FIELD);
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
    Y.applyUpdate(copy, payload);
    snapshot(copy);
  } finally { copy.destroy(); }
}
