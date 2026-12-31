import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { validateGraph, InvalidDiagram } from '../src/whiteboard/graph.ts';
const node = (label = 'Start') => ({ id: randomUUID(), label, x: 20, y: 40, kind: 'PROCESS' });
const graph = () => { const a = node(), b = node('Finish'); return { nodes: [a, b], edges: [{ id: randomUUID(), source: a.id, target: b.id }] }; };
const rejects = value => assert.throws(() => validateGraph(value), InvalidDiagram);
test('whiteboard accepts canonical graphs, empty state, cycles and plain-text labels', () => {
  const data = graph(); data.nodes[0].label = '<script>plain text</script> 😀'; data.edges.push({ id: randomUUID(), source: data.nodes[1].id, target: data.nodes[0].id });
  assert.deepEqual(validateGraph(data), data); assert.notEqual(validateGraph(data).nodes[0], data.nodes[0]);
  assert.deepEqual(validateGraph({ nodes: [], edges: [] }), { nodes: [], edges: [] });
});
test('whiteboard rejects unknown properties, wrong types and noncanonical coordinates', () => {
  for (const patch of [{ x: -1 }, { x: 841 }, { y: 521 }, { x: 1.2 }, { x: Infinity }, { y: '20' }, { kind: 'SVG' }, { label: '' }, { label: ' padded ' }, { label: 'x'.repeat(49) }, { label: 'a\nb' }, { label: '\ud800' }, { label: '\udc00' }, { id: 'bad' }, { html: '<img>' }]) {
    const data = graph(); Object.assign(data.nodes[0], patch); rejects(data);
  }
  rejects(null); rejects({ nodes: [], edges: [], extra: true }); rejects({ nodes: {}, edges: [] });
});
test('whiteboard rejects duplicate ids, dangling edges, self loops and duplicate connections', () => {
  let data = graph(); data.nodes.push({ ...data.nodes[0] }); rejects(data);
  data = graph(); data.edges[0].target = randomUUID(); rejects(data);
  data = graph(); data.edges[0].target = data.edges[0].source; rejects(data);
  data = graph(); data.edges.push({ ...data.edges[0], id: randomUUID() }); rejects(data);
  data = graph(); data.edges[0].id = data.nodes[0].id; rejects(data);
  data = graph(); data.edges.push({ ...data.edges[0], source: data.edges[0].target, target: data.edges[0].source }); rejects(data);
});
test('whiteboard enforces node and connection bounds', () => {
  const nodes = Array.from({ length: 60 }, () => node());
  const edges = nodes.flatMap(source => nodes.filter(target => target.id !== source.id).map(target => ({ id: randomUUID(), source: source.id, target: target.id }))).slice(0, 121);
  assert.equal(validateGraph({ nodes, edges: edges.slice(0, 120) }).edges.length, 120);
  rejects({ nodes, edges }); rejects({ nodes: [...nodes, node()], edges: [] });
});
