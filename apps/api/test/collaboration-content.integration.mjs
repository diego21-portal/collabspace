import test from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import { yDocToProsemirrorJSON } from '@tiptap/y-tiptap';
import { validateContent } from '../dist/pages/content.js';
import { checkUpdate, FIELD, seed, snapshot } from '../dist/collaboration/state.js';

const marks = ['bold', 'italic', 'strike', 'code', 'underline'];
const paragraph = (text, mark) => ({ type: 'paragraph', content: [{ type: 'text', text, ...(mark ? { marks: [mark] } : {}) }] });
const doc = (...content) => ({ type: 'doc', content });
const badRequest = error => error?.getStatus?.() === 400;

// A separate, database-free regression suite. It runs after the normal API
// build through the existing test/*.integration.mjs glob, before browser E2E.
for (const type of marks) {
  test(`attribute-free ${type} mark survives JSON -> Yjs -> JSON`, () => {
    const input = doc(paragraph('Árbol, diseño — 日本語', { type }));
    const canonical = validateContent(input);
    assert.deepEqual(validateContent(doc(paragraph('Árbol, diseño — 日本語', { type, attrs: {} }))), canonical);
    const replica = new Y.Doc();
    try {
      replica.getXmlFragment(FIELD);
      Y.applyUpdate(replica, seed(input));
      const raw = yDocToProsemirrorJSON(replica, FIELD);
      assert.deepEqual(validateContent(raw), canonical);
      assert.deepEqual(snapshot(replica).content, canonical);
    } finally { replica.destroy(); }
  });
}

test('structured rich document survives binary round trip and duplicate updates', () => {
  const input = doc(
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Arquitectura', marks: [{ type: 'bold' }, { type: 'italic' }] }] },
    { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph('Primer punto', { type: 'underline' })] }] },
    { type: 'orderedList', attrs: { start: 3 }, content: [{ type: 'listItem', content: [paragraph('Tercer punto')] }] },
    { type: 'blockquote', content: [paragraph('Una cita', { type: 'strike' })] },
    { type: 'codeBlock', attrs: { language: 'typescript' }, content: [{ type: 'text', text: 'const version = 4;' }] },
    { type: 'horizontalRule' },
    { type: 'paragraph' },
  );
  const expected = validateContent(input);
  const state = seed(input);
  const replica = new Y.Doc();
  try {
    replica.getXmlFragment(FIELD);
    Y.applyUpdate(replica, state);
    Y.applyUpdate(replica, state);
    assert.deepEqual(snapshot(replica).content, expected);
  } finally { replica.destroy(); }
});

test('empty paragraph can be converted and restored', () => {
  const input = doc({ type: 'paragraph' });
  const replica = new Y.Doc();
  try {
    replica.getXmlFragment(FIELD);
    Y.applyUpdate(replica, seed(input));
    assert.deepEqual(snapshot(replica).content, validateContent(input));
  } finally { replica.destroy(); }
});

test('mark validation still rejects unknown types, fields and nonempty or malformed attrs', () => {
  for (const mark of [
    { type: 'bold', attrs: { href: 'https://example.test' } },
    { type: 'bold', attrs: { unexpected: null } },
    { type: 'bold', attrs: null },
    { type: 'bold', attrs: [] },
    { type: 'bold', attrs: 'empty' },
    { type: 'bold', extra: true },
    { type: 'link', attrs: {} },
    { type: 'link', attrs: { href: 'https://example.test' } },
  ]) {
    const input = doc(paragraph('Rejected', mark));
    assert.throws(() => validateContent(input), badRequest, JSON.stringify(mark));
    assert.throws(() => seed(input), badRequest, JSON.stringify(mark));
  }
});

test('malformed formatting in a CRDT update is rejected without changing the live replica', () => {
  const original = seed(doc(paragraph('Original')));
  const live = new Y.Doc();
  const malicious = new Y.Doc();
  try {
    for (const replica of [live, malicious]) {
      replica.getXmlFragment(FIELD);
      Y.applyUpdate(replica, original);
    }
    const before = snapshot(live);
    const text = malicious.getXmlFragment(FIELD).get(0).get(0);
    text.format(0, text.length, { bold: { href: 'https://example.test' } });
    const delta = Y.encodeStateAsUpdate(malicious, Y.encodeStateVector(live));
    assert.throws(() => snapshot(malicious), badRequest);
    assert.throws(() => checkUpdate(live, delta), badRequest);
    assert.deepEqual(snapshot(live).content, before.content);
    assert.deepEqual(Y.encodeStateAsUpdate(live), before.state);
  } finally { live.destroy(); malicious.destroy(); }
});
