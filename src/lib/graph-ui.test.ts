import test from 'node:test';
import assert from 'node:assert/strict';
import type { KGEdge, KGNode } from './types';
import {
  buildConnectionTrail,
  filterGraphNodes,
  getFocusIds,
  getGraphNodeLabelPresentation,
} from './graph-ui';

const nodes: KGNode[] = [
  {
    id: 'wf-review', type: 'workflow', label: 'Client review workflow',
    content: 'Draft the recommendation and request sign-off.',
    context: 'A senior review prevents unsupported claims.', status: 'approved',
    author: 'Sarah Chen', source: null, team: 'Strategy',
  },
  {
    id: 'person-sarah', type: 'person', label: 'Sarah Chen', content: '', context: '',
    status: 'approved', author: null, source: null, team: 'Strategy',
  },
  {
    id: 'std-review', type: 'standard', label: 'Senior review standard',
    content: 'Every client deliverable needs senior review.', context: 'Protects client trust.',
    status: 'approved', author: null, source: null, team: null,
  },
  {
    id: 'project-atlas', type: 'project', label: 'Project Atlas', content: 'Retail expansion.',
    context: '', status: 'approved', author: null, source: null, team: 'Diligence',
  },
];

const edges: KGEdge[] = [
  { id: 'e-author', from_node: 'wf-review', to_node: 'person-sarah', type: 'authored_by' },
  { id: 'e-govern', from_node: 'std-review', to_node: 'wf-review', type: 'governs' },
];

test('search matches labels, context, authors, and teams without case sensitivity', () => {
  assert.deepEqual(
    filterGraphNodes(nodes, 'SENIOR REVIEW', ['knowledge']).map((node) => node.id),
    ['wf-review', 'std-review'],
  );
  assert.deepEqual(
    filterGraphNodes(nodes, 'diligence', ['projects']).map((node) => node.id),
    ['project-atlas'],
  );
});

test('an empty category selection behaves like showing every category', () => {
  assert.deepEqual(filterGraphNodes(nodes, '', []).map((node) => node.id), nodes.map((node) => node.id));
});

test('focus includes the selected node and both incoming and outgoing neighbors', () => {
  assert.deepEqual(getFocusIds('wf-review', edges).sort(), ['person-sarah', 'std-review', 'wf-review']);
});

test('connection trail translates graph edges into plain language', () => {
  assert.deepEqual(
    buildConnectionTrail('wf-review', nodes, edges).map((item) => item.label),
    ['Created by Sarah Chen', 'Checked against Senior review standard'],
  );
});

test('connection trail omits edges whose related node is unavailable', () => {
  const orphanEdge: KGEdge = { id: 'e-missing', from_node: 'wf-review', to_node: 'missing', type: 'supports' };
  assert.deepEqual(buildConnectionTrail('wf-review', nodes, [...edges, orphanEdge]).length, 2);
});

test('every graph item gets a readable zoom-aware label', () => {
  const cases: KGNode[] = [
    { ...nodes[1], type: 'person', label: 'Kyna Quek' },
    { ...nodes[1], type: 'project', label: 'Project Atlas' },
    { ...nodes[0], type: 'lesson', label: 'Customer handoff checklist' },
    { ...nodes[1], type: 'source', label: 'Local demo submission' },
    { ...nodes[1], type: 'agent_action', label: 'Scribe captured lesson' },
  ];

  assert.deepEqual(
    cases.map((node) => getGraphNodeLabelPresentation(node, 2, false).text),
    ['Kyna Quek', 'Project Atlas', 'Customer handoff checkl…', 'Local demo submission', 'Scribe captured lesson'],
  );
  assert.equal(getGraphNodeLabelPresentation(cases[0], 2, false).fontWeight, 560);
  assert.equal(getGraphNodeLabelPresentation(cases[0], 2, true).fontWeight, 700);
  assert.equal(getGraphNodeLabelPresentation(cases[0], 2, false).fontSize, 5.25);
});
