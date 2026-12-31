import test from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
const notes = doc => doc.getArray('notes');
const sync = (from, to) => Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)));

test('dos réplicas convergen después de operaciones concurrentes sin conexión', () => {
  const a = new Y.Doc(), b = new Y.Doc();
  try {
    notes(a).push(['Base']); sync(a,b);
    notes(a).push(['Diego']); notes(b).push(['Otro usuario']);
    sync(a,b); sync(b,a);
    assert.deepEqual(notes(a).toArray(), notes(b).toArray());
    assert.deepEqual([...notes(a).toArray()].sort(), ['Base','Diego','Otro usuario'].sort());
  } finally { a.destroy(); b.destroy(); }
});
test('un update repetido no duplica una nota', () => {
  const a = new Y.Doc(), b = new Y.Doc();
  try {
    notes(a).push(['única']); const update = Y.encodeStateAsUpdate(a);
    Y.applyUpdate(b,update); Y.applyUpdate(b,update);
    assert.deepEqual(notes(b).toArray(), ['única']);
  } finally { a.destroy(); b.destroy(); }
});
test('updates entregados fuera de orden se integran al recibir dependencias', () => {
  const a = new Y.Doc(), b = new Y.Doc(); const updates = [];
  try {
    a.on('update', u => updates.push(u));
    notes(a).push(['primera']); notes(a).push(['segunda']);
    for (const update of updates.reverse()) Y.applyUpdate(b,update);
    assert.deepEqual(notes(b).toArray(), ['primera','segunda']);
  } finally { a.destroy(); b.destroy(); }
});
test('estado binario permite reconstruir contenido Unicode', () => {
  const a = new Y.Doc(), b = new Y.Doc();
  try { notes(a).push(['Edición 🚀']); Y.applyUpdate(b,Y.encodeStateAsUpdate(a)); assert.deepEqual(notes(b).toArray(), ['Edición 🚀']); }
  finally { a.destroy(); b.destroy(); }
});
