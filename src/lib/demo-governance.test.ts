import test from 'node:test';
import assert from 'node:assert/strict';
import type { KGNode } from './types';
import type { Department } from './departments';
import {
  captureDemoKnowledge,
  decideDemoKnowledge,
  editDemoKnowledge,
  type KnowledgeGraph,
} from './demo-governance';

const workflow: KGNode = {
  id: 'workflow-1',
  type: 'workflow',
  label: 'Customer handoff',
  content: 'Confirm the owner.',
  context: 'Used after every signed deal.',
  status: 'approved',
  author: 'Sam',
  source: { kind: 'manual', name: 'Playbook' },
  team: 'Customer',
  created_at: '2026-08-01T08:00:00.000Z',
};

function graphWith(node: KGNode = workflow): KnowledgeGraph {
  return { nodes: [node], edges: [] };
}

test('capture adds one pending local lesson without mutating company memory', () => {
  const graph = graphWith();
  const captured = captureDemoKnowledge(graph, {
    id: 'demo-capture-1',
    text: 'Customer handoff checklist\nConfirm the owner and next meeting.',
    uploader: 'Alex Employee',
    sourceKind: 'manual',
    department: 'Customer',
    createdAt: '2026-08-10T08:00:00.000Z',
  });

  assert.equal(captured.ok, true);
  assert.equal(captured.nodeId, 'demo-capture-1');
  assert.equal(graph.nodes.length, 1);
  assert.equal(graph.edges.length, 0);
  assert.deepEqual(captured.graph.nodes.find((node) => node.id === 'demo-capture-1'), {
    id: 'demo-capture-1',
    type: 'lesson',
    label: 'Customer handoff checklist',
    content: 'Customer handoff checklist\nConfirm the owner and next meeting.',
    context: 'Submitted by Alex Employee and waiting for C-Suite approval.',
    status: 'pending',
    author: 'Alex Employee',
    source: { kind: 'manual', name: 'Local demo submission' },
    team: 'Customer',
    created_at: '2026-08-10T08:00:00.000Z',
  });
  assert.deepEqual(captured.graph.nodes.find((node) => node.type === 'person' && node.label === 'Alex Employee'), {
    id: 'demo-person:demo-capture-1',
    type: 'person',
    label: 'Alex Employee',
    content: '',
    context: '',
    status: 'approved',
    author: null,
    source: null,
    team: 'Customer',
    created_at: '2026-08-10T08:00:00.000Z',
  });
  assert.deepEqual(captured.graph.edges, [{
    id: 'demo-author:demo-capture-1:demo-person:demo-capture-1',
    from_node: 'demo-capture-1',
    to_node: 'demo-person:demo-capture-1',
    type: 'authored_by',
  }]);
  assert.notEqual(captured.graph.nodes, graph.nodes);
  assert.notEqual(captured.graph.edges, graph.edges);
});

test('capture reuses an existing person by trimmed case-insensitive name', () => {
  const existingPerson: KGNode = {
    id: 'person-alex',
    type: 'person',
    label: 'Alex Employee',
    content: 'Senior consultant',
    context: '',
    status: 'approved',
    author: null,
    source: null,
    team: 'Sales',
    created_at: '2026-08-01T08:00:00.000Z',
  };
  const graph: KnowledgeGraph = { nodes: [workflow, existingPerson], edges: [] };

  const captured = captureDemoKnowledge(graph, {
    id: 'demo-capture-2',
    text: 'Marketing launch review',
    uploader: '  alex employee  ',
    sourceKind: 'manual',
    department: 'Marketing',
    createdAt: '2026-08-10T08:00:00.000Z',
  });

  assert.equal(captured.ok, true);
  assert.equal(captured.graph.nodes.filter((node) => node.type === 'person').length, 1);
  assert.equal(captured.graph.nodes.find((node) => node.id === 'person-alex'), existingPerson);
  assert.deepEqual(captured.graph.edges, [{
    id: 'demo-author:demo-capture-2:person-alex',
    from_node: 'demo-capture-2',
    to_node: 'person-alex',
    type: 'authored_by',
  }]);
  assert.equal(captured.graph.nodes.find((node) => node.id === 'person-alex')?.team, 'Sales');
});

test('capture assigns the explicitly selected department instead of a fallback', () => {
  const graph = graphWith();
  for (const department of ['Sales', 'Marketing', 'Back Office'] as Department[]) {
    const captured = captureDemoKnowledge(graph, {
      id: `demo-${department}`,
      text: 'Customer handoff checklist\nConfirm the owner and next meeting.',
      uploader: 'Alex Employee',
      sourceKind: 'manual',
      department,
      createdAt: '2026-08-10T08:00:00.000Z',
    });

    assert.equal(captured.ok, true);
    assert.equal(captured.graph.nodes[1].team, department);
  }
});

test('capture rejects missing text, uploader, or department without cloning the graph', () => {
  const graph = graphWith();
  const base = {
    id: 'capture', sourceKind: 'manual' as const, department: 'Sales' as const,
    createdAt: '2026-08-10T08:00:00.000Z',
  };
  const missingText = captureDemoKnowledge(graph, { ...base, text: '   ', uploader: 'Alex' });
  const missingUploader = captureDemoKnowledge(graph, { ...base, text: 'Useful note', uploader: ' ' });
  const missingDepartment = captureDemoKnowledge(graph, {
    ...base, text: 'Useful note', uploader: 'Alex', department: null,
  });

  assert.deepEqual({ ok: missingText.ok, error: missingText.error }, {
    ok: false, error: 'Knowledge text is required.',
  });
  assert.deepEqual({ ok: missingUploader.ok, error: missingUploader.error }, {
    ok: false, error: 'Your name is required.',
  });
  assert.deepEqual({ ok: missingDepartment.ok, error: missingDepartment.error }, {
    ok: false, error: 'Choose a department before adding this knowledge.',
  });
  assert.equal(missingText.graph, graph);
  assert.equal(missingUploader.graph, graph);
  assert.equal(missingDepartment.graph, graph);
});

test('C-Suite decisions approve or flag only pending knowledge', () => {
  const pending = { ...workflow, id: 'pending-1', status: 'pending' as const };
  const graph = graphWith(pending);
  const approved = decideDemoKnowledge(graph, 'pending-1', 'approve');
  const flagged = decideDemoKnowledge(graph, 'pending-1', 'needs_changes');

  assert.equal(approved.graph.nodes[0].status, 'approved');
  assert.equal(flagged.graph.nodes[0].status, 'flagged');
  assert.equal(graph.nodes[0].status, 'pending');
  assert.notEqual(approved.graph.nodes, graph.nodes);
  assert.notEqual(approved.graph.edges, graph.edges);
});

test('decisions reject missing or inactive targets without changing the graph', () => {
  for (const node of [workflow, { ...workflow, status: 'superseded' as const }]) {
    const graph = graphWith(node);
    const result = decideDemoKnowledge(graph, node.id, 'approve');
    assert.equal(result.ok, false);
    assert.equal(result.error, 'This item is no longer waiting for approval.');
    assert.equal(result.graph, graph);
  }
  const graph = graphWith({ ...workflow, status: 'pending' });
  const missing = decideDemoKnowledge(graph, 'missing', 'approve');
  assert.equal(missing.error, 'This item is no longer waiting for approval.');
  assert.equal(missing.graph, graph);
});

test('editing creates a pending successor and supersedes the approved version immutably', () => {
  const graph = graphWith();
  const edited = editDemoKnowledge(graph, {
    nodeId: 'workflow-1',
    newNodeId: 'workflow-2',
    content: 'Confirm the owner and book the next meeting.',
    context: 'Improved after the August review.',
    editor: 'Casey Executive',
    createdAt: '2026-08-10T09:00:00.000Z',
  });

  assert.equal(edited.ok, true);
  assert.equal(edited.nodeId, 'workflow-2');
  assert.equal(edited.graph.nodes[0].status, 'superseded');
  assert.deepEqual(edited.graph.nodes[1], {
    ...workflow,
    id: 'workflow-2',
    content: 'Confirm the owner and book the next meeting.',
    context: 'Improved after the August review.',
    status: 'pending',
    author: 'Casey Executive',
    source: { kind: 'manual', name: 'Local demo edit' },
    created_at: '2026-08-10T09:00:00.000Z',
  });
  assert.deepEqual(edited.graph.edges, [{
    id: 'demo-version:workflow-1:workflow-2',
    from_node: 'workflow-1',
    to_node: 'workflow-2',
    type: 'superseded_by',
  }]);
  assert.equal(graph.nodes[0].status, 'approved');
  assert.equal(graph.edges.length, 0);
});

test('editing rejects blank content, missing targets, and superseded versions', () => {
  const input = {
    nodeId: 'workflow-1', newNodeId: 'workflow-2', content: 'Updated', context: '',
    editor: 'Casey', createdAt: '2026-08-10T09:00:00.000Z',
  };
  const graph = graphWith();
  const blank = editDemoKnowledge(graph, { ...input, content: ' ' });
  assert.equal(blank.error, 'Knowledge content is required.');
  assert.equal(blank.graph, graph);

  for (const targetGraph of [graphWith(), graphWith({ ...workflow, status: 'superseded' })]) {
    const result = editDemoKnowledge(targetGraph, {
      ...input,
      nodeId: targetGraph.nodes[0].status === 'superseded' ? 'workflow-1' : 'missing',
    });
    assert.equal(result.error, 'This knowledge can no longer be edited.');
    assert.equal(result.graph, targetGraph);
  }
});
