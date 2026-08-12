import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ASSET_TYPES, type KGEdge, type KGNode } from './types';
import {
  DEPARTMENTS,
  buildConstellationLayout,
  filterByDepartment,
  filterLibraryAssets,
  getDepartmentSummaries,
  groupAssetsByDepartment,
  isSharedNode,
  normalizeDepartment,
  type Department,
} from './departments';

const nodes: KGNode[] = [
  {
    id: 'sales-note', type: 'prompt', label: 'Sales note', content: '', context: '',
    status: 'approved', author: null, source: null, team: 'Sales', created_at: '2026-08-10T00:00:00Z',
  },
  {
    id: 'marketing-note', type: 'lesson', label: 'Marketing note', content: '', context: '',
    status: 'pending', author: null, source: null, team: 'Marketing', created_at: '2026-07-20T00:00:00Z',
  },
  {
    id: 'operations-note', type: 'workflow', label: 'Operations note', content: '', context: '',
    status: 'approved', author: null, source: null, team: 'Operations', created_at: '2026-06-01T00:00:00Z',
  },
  {
    id: 'customer-note', type: 'standard', label: 'Customer note', content: '', context: '',
    status: 'approved', author: null, source: null, team: 'Customer',
  },
  {
    id: 'intelligence-note', type: 'decision', label: 'Intelligence note', content: '', context: '',
    status: 'approved', author: null, source: null, team: 'Intelligence',
  },
  {
    id: 'deals-note', type: 'agent_config', label: 'Deals note', content: '', context: '',
    status: 'approved', author: null, source: null, team: 'Deals',
  },
  {
    id: 'back-office-note', type: 'prompt', label: 'Back Office note', content: '', context: '',
    status: 'flagged', author: null, source: null, team: null,
  },
  {
    id: 'sales-person', type: 'person', label: 'Sales person', content: '', context: '',
    status: 'approved', author: null, source: null, team: 'Sales',
  },
  {
    id: 'sales-orphan', type: 'project', label: 'Unconnected sales project', content: '', context: '',
    status: 'approved', author: null, source: null, team: 'Sales',
  },
];

const edges: KGEdge[] = [
  { id: 'cross-team', from_node: 'sales-note', to_node: 'marketing-note', type: 'supports' },
  { id: 'same-team', from_node: 'sales-note', to_node: 'sales-person', type: 'authored_by' },
];

test('department ownership normalizes unknown values into Back Office', () => {
  assert.deepEqual(DEPARTMENTS, [
    'Sales', 'Marketing', 'Operations', 'Customer',
    'Intelligence', 'Deals', 'Back Office',
  ]);
  assert.equal(normalizeDepartment(null), 'Back Office');
  assert.equal(normalizeDepartment('Legacy Team'), 'Back Office');
  assert.equal(normalizeDepartment('Customer'), 'Customer');
});

test('department filtering keeps owner matches and Shared keeps cross-department endpoints', () => {
  assert.deepEqual(filterByDepartment(nodes, edges, 'Sales').map((node) => node.id), ['sales-note', 'sales-person']);
  assert.deepEqual(filterByDepartment(nodes, edges, 'shared').map((node) => node.id), ['sales-note', 'marketing-note']);
  assert.equal(isSharedNode('sales-note', nodes, edges), true);
  assert.equal(isSharedNode('sales-person', nodes, edges), false);
});

test('library grouping always returns seven ordered department buckets containing active assets only', () => {
  const grouped = groupAssetsByDepartment(nodes);
  assert.deepEqual(Object.keys(grouped), DEPARTMENTS);
  assert.deepEqual(grouped.Sales.map((node) => node.id), ['sales-note']);
  assert.deepEqual(grouped['Back Office'].map((node) => node.id), ['back-office-note']);
});

test('library filters keep department scope while applying type and text search', () => {
  assert.deepEqual(
    filterLibraryAssets(nodes, edges, 'Sales', 'all', 'note').map((node) => node.id),
    ['sales-note'],
  );
  assert.deepEqual(
    filterLibraryAssets(nodes, edges, 'shared', 'lesson', 'marketing').map((node) => node.id),
    ['marketing-note'],
  );
  assert.deepEqual(filterLibraryAssets(nodes, edges, 'Deals', 'all', 'sales'), []);
});

test('department summaries count reusable, approved, shared, and recent knowledge', () => {
  const sales = getDepartmentSummaries(nodes, edges).find((summary) => summary.department === 'Sales');
  assert.deepEqual(sales, {
    department: 'Sales', itemCount: 1, approvedCount: 1, sharedCount: 1,
    recentCount: 1, gapLabel: 'A good place to add more',
  });
});

test('constellation layout is complete, finite, and deterministic', () => {
  const first = buildConstellationLayout(nodes);
  const second = buildConstellationLayout(nodes);
  assert.deepEqual(second, first);
  assert.deepEqual(first[0], { id: 'company', department: 'company', kind: 'company', x: 0, y: 0 });
  assert.deepEqual(
    first.filter((position) => position.kind === 'department').map((position) => position.department),
    DEPARTMENTS,
  );
  assert.equal(first.length, 1 + DEPARTMENTS.length + nodes.length);
  assert.equal(first.every((position) => Number.isFinite(position.x) && Number.isFinite(position.y)), true);
});

test('local seed and fallback data cover every approved department', () => {
  const loadGraph = (relativePath: string) => JSON.parse(
    readFileSync(new URL(relativePath, import.meta.url), 'utf8'),
  ) as { nodes: KGNode[]; edges: KGEdge[] };
  const graphs = [
    loadGraph('../../data/seed.json'),
    loadGraph('../../public/fallback-snapshot.json'),
  ];

  for (const graph of graphs) {
    assert.equal(
      graph.nodes.every((node) => DEPARTMENTS.includes(node.team as Department)),
      true,
    );
    const assetDepartments = new Set(
      graph.nodes.filter((node) => ASSET_TYPES.includes(node.type)).map((node) => node.team),
    );
    assert.deepEqual(
      [...DEPARTMENTS].filter((department) => !assetDepartments.has(department)),
      [],
    );
  }
});
