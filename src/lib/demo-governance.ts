import type { KGEdge, KGNode, SourceKind } from './types';
import type { Department } from './departments';

export type KnowledgeGraph = { nodes: KGNode[]; edges: KGEdge[] };

export interface DemoMutationResult {
  ok: boolean;
  graph: KnowledgeGraph;
  nodeId?: string;
  error?: string;
}

export interface DemoCaptureInput {
  id: string;
  text: string;
  uploader: string;
  sourceKind: SourceKind;
  department: Department | null;
  createdAt: string;
}

export interface DemoEditInput {
  nodeId: string;
  newNodeId: string;
  content: string;
  context: string;
  editor: string;
  createdAt: string;
}

export function captureDemoKnowledge(
  graph: KnowledgeGraph,
  input: DemoCaptureInput,
): DemoMutationResult {
  const content = input.text.trim();
  const uploader = input.uploader.trim();
  if (!content) return { ok: false, graph, error: 'Knowledge text is required.' };
  if (!uploader) return { ok: false, graph, error: 'Your name is required.' };
  if (!input.department) {
    return { ok: false, graph, error: 'Choose a department before adding this knowledge.' };
  }

  const label = content.split(/\r?\n/).find((line) => line.trim())?.trim().slice(0, 64) ?? 'New knowledge';
  const node: KGNode = {
    id: input.id,
    type: 'lesson',
    label,
    content,
    context: `Submitted by ${uploader} and waiting for C-Suite approval.`,
    status: 'pending',
    author: uploader,
    source: { kind: input.sourceKind, name: 'Local demo submission' },
    team: input.department,
    created_at: input.createdAt,
  };
  const existingPerson = graph.nodes.find((candidate) => (
    candidate.type === 'person'
    && candidate.label.trim().toLocaleLowerCase() === uploader.toLocaleLowerCase()
  ));
  const person: KGNode = existingPerson ?? {
    id: `demo-person:${input.id}`,
    type: 'person',
    label: uploader,
    content: '',
    context: '',
    status: 'approved',
    author: null,
    source: null,
    team: input.department,
    created_at: input.createdAt,
  };
  const authorEdge: KGEdge = {
    id: `demo-author:${node.id}:${person.id}`,
    from_node: node.id,
    to_node: person.id,
    type: 'authored_by',
  };

  return {
    ok: true,
    graph: {
      nodes: existingPerson ? [...graph.nodes, node] : [...graph.nodes, person, node],
      edges: [...graph.edges, authorEdge],
    },
    nodeId: node.id,
  };
}

export function decideDemoKnowledge(
  graph: KnowledgeGraph,
  nodeId: string,
  decision: 'approve' | 'needs_changes',
): DemoMutationResult {
  const target = graph.nodes.find((node) => node.id === nodeId);
  if (!target || target.status !== 'pending') {
    return { ok: false, graph, error: 'This item is no longer waiting for approval.' };
  }
  const status = decision === 'approve' ? 'approved' : 'flagged';
  return {
    ok: true,
    graph: {
      nodes: graph.nodes.map((node) => node.id === nodeId ? { ...node, status } : node),
      edges: [...graph.edges],
    },
    nodeId,
  };
}

export function editDemoKnowledge(
  graph: KnowledgeGraph,
  input: DemoEditInput,
): DemoMutationResult {
  const content = input.content.trim();
  if (!content) return { ok: false, graph, error: 'Knowledge content is required.' };

  const target = graph.nodes.find((node) => node.id === input.nodeId);
  if (!target || target.status === 'superseded') {
    return { ok: false, graph, error: 'This knowledge can no longer be edited.' };
  }

  const successor: KGNode = {
    ...target,
    id: input.newNodeId,
    content,
    context: input.context.trim(),
    status: 'pending',
    author: input.editor.trim() || target.author,
    source: { kind: 'manual', name: 'Local demo edit' },
    created_at: input.createdAt,
  };
  const versionEdge: KGEdge = {
    id: `demo-version:${target.id}:${successor.id}`,
    from_node: target.id,
    to_node: successor.id,
    type: 'superseded_by',
  };

  return {
    ok: true,
    graph: {
      nodes: [
        ...graph.nodes.map((node) => node.id === target.id ? { ...node, status: 'superseded' as const } : node),
        successor,
      ],
      edges: [...graph.edges, versionEdge],
    },
    nodeId: successor.id,
  };
}
