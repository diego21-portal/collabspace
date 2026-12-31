import { BadRequestException } from '@nestjs/common';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import type { Prisma } from '../generated/prisma/client.js';
import { validDatabaseText } from '../validation/database-text.js';

// Match the browser's extensions. No links, external assets or arbitrary HTML.
export const documentSchema = getSchema([StarterKit.configure({ link: false, heading: { levels: [1, 2, 3] } })]);
export const emptyDocument = { type: 'doc', content: [{ type: 'paragraph' }] };
export const MAX_CONTENT_BYTES = 64 * 1024;
const allowedMarks = new Set(['bold', 'italic', 'strike', 'code', 'underline']);
const allowedNodes = new Set(['doc', 'paragraph', 'heading', 'text', 'blockquote', 'bulletList', 'orderedList', 'listItem', 'codeBlock', 'hardBreak', 'horizontalRule']);
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function invalid(): never { throw new BadRequestException('Contenido de documento inválido'); }

export function validateContent(value: unknown): Prisma.InputJsonObject {
  if (!record(value) || value.type !== 'doc') invalid();
  let nodes = 0;
  function visit(node: unknown, depth: number) {
    if (!record(node) || ++nodes > 4000 || depth > 32 || typeof node.type !== 'string' || !allowedNodes.has(node.type)) invalid();
    if (Object.keys(node).some(key => !['type', 'attrs', 'content', 'marks', 'text'].includes(key))) invalid();
    if (node.type === 'text') {
      if (!validDatabaseText(node.text) || node.text.length === 0) invalid();
    } else if ('text' in node) invalid();
    if ('attrs' in node) {
      if (!record(node.attrs)) invalid();
      const attrs = node.attrs;
      for (const [key, val] of Object.entries(attrs)) {
        if (node.type === 'heading' && key === 'level' && (val === 1 || val === 2 || val === 3)) continue;
        if (node.type === 'orderedList' && key === 'start' && typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= 100000) continue;
        if (node.type === 'orderedList' && key === 'type' && (val === null || (typeof val === 'string' && ['1', 'a', 'A', 'i', 'I'].includes(val)))) continue;
        if (node.type === 'codeBlock' && key === 'language' && (val === null || (typeof val === 'string' && /^[a-zA-Z0-9_+.-]{1,40}$/.test(val)))) continue;
        invalid();
      }
    }
    if ('marks' in node) {
      if (!Array.isArray(node.marks) || node.marks.length > 5) invalid();
      for (const mark of node.marks) {
        if (!record(mark) || typeof mark.type !== 'string' || !allowedMarks.has(mark.type)) invalid();
        if (Object.keys(mark).some(key => key !== 'type' && key !== 'attrs')) invalid();
        // y-tiptap may serialize attribute-free marks with attrs: {} (upstream #8615).
        // Only the empty object is equivalent to no attributes in our schema.
        // Keep rejecting arbitrary attributes instead of silently stripping them.
        if ('attrs' in mark && (!record(mark.attrs) || Object.keys(mark.attrs).length !== 0)) invalid();
      }
    }
    if ('content' in node) {
      if (!Array.isArray(node.content) || node.type === 'text') invalid();
      for (const child of node.content) visit(child, depth + 1);
    }
  }
  visit(value, 0);
  if (Buffer.byteLength(JSON.stringify(value), 'utf8') > MAX_CONTENT_BYTES) throw new BadRequestException('Documento supera 64 KiB');
  try {
    const doc = documentSchema.nodeFromJSON(value);
    doc.check(); // Verifies actual ProseMirror grammar, not just allowed names.
    return doc.toJSON() as Prisma.InputJsonObject;
  } catch { return invalid(); }
}
