// A small, closed JSON grammar. No HTML, URLs, embedded resources or arbitrary SVG.
export type DiagramNode = { id: string; label: string; x: number; y: number; kind: 'NOTE' | 'PROCESS' | 'DECISION' };
export type DiagramEdge = { id: string; source: string; target: string };
export type DiagramGraph = { nodes: DiagramNode[]; edges: DiagramEdge[] };
export const emptyGraph: DiagramGraph = { nodes: [], edges: [] };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function exact(value: Record<string, unknown>, keys: string[]) {
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}
function id(value: unknown): value is string { return typeof value === 'string' && uuid.test(value); }
function coordinate(value: unknown, max: number): value is number { return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max; }
export class InvalidDiagram extends Error {
  constructor() { super('Diagrama inválido: hasta 60 nodos, 120 conexiones, etiquetas de 1 a 48 caracteres y coordenadas dentro del lienzo.'); }
}
function invalid(): never { throw new InvalidDiagram(); }
export function validateGraph(value: unknown): DiagramGraph {
  if (!record(value) || !exact(value, ['nodes', 'edges']) || !Array.isArray(value.nodes) || !Array.isArray(value.edges) || value.nodes.length > 60 || value.edges.length > 120) invalid();
  const ids = new Set<string>();
  const nodes: DiagramNode[] = [];
  for (const node of value.nodes) {
    if (!record(node) || !exact(node, ['id', 'label', 'x', 'y', 'kind']) || !id(node.id) || ids.has(node.id) || typeof node.label !== 'string' || node.label.trim() !== node.label || node.label.length < 1 || node.label.length > 48 || /[\u0000-\u001f\u007f\ud800-\udfff]/u.test(node.label) || !coordinate(node.x, 840) || !coordinate(node.y, 520) || (node.kind !== 'NOTE' && node.kind !== 'PROCESS' && node.kind !== 'DECISION')) invalid();
    ids.add(node.id);
    nodes.push({ id: node.id, label: node.label, x: node.x, y: node.y, kind: node.kind });
  }
  const edgeIds = new Set<string>();
  const pairs = new Set<string>();
  const edges: DiagramEdge[] = [];
  for (const edge of value.edges) {
    if (!record(edge) || !exact(edge, ['id', 'source', 'target']) || !id(edge.id) || edgeIds.has(edge.id) || ids.has(edge.id) || !id(edge.source) || !id(edge.target) || edge.source === edge.target || !ids.has(edge.source) || !ids.has(edge.target)) invalid();
    const pair = `${edge.source}:${edge.target}`;
    if (pairs.has(pair)) invalid();
    pairs.add(pair); edgeIds.add(edge.id);
    edges.push({ id: edge.id, source: edge.source, target: edge.target });
  }
  return { nodes, edges };
}
