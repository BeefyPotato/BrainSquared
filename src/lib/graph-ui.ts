import type { EdgeType, KGEdge, KGNode, NodeType } from './types';

export type GraphCategory = 'all' | 'knowledge' | 'people' | 'projects' | 'sources' | 'activity';

export interface ConnectionTrailItem {
  id: string;
  relatedNodeId: string;
  label: string;
  edgeType: EdgeType;
}

const CATEGORY_TYPES: Record<Exclude<GraphCategory, 'all'>, NodeType[]> = {
  knowledge: ['prompt', 'workflow', 'agent_config', 'lesson', 'decision', 'standard'],
  people: ['person'],
  projects: ['project'],
  sources: ['source'],
  activity: ['agent_action'],
};

export function getGraphNodeLabelPresentation(
  node: KGNode,
  globalScale: number,
  emphasized: boolean,
): { text: string; fontSize: number; fontWeight: 560 | 700 } {
  const maxLength = 24;
  return {
    text: node.label.length > maxLength ? `${node.label.slice(0, maxLength - 1)}…` : node.label,
    fontSize: Math.max(4.2, 10.5 / globalScale),
    fontWeight: emphasized ? 700 : 560,
  };
}

export function filterGraphNodes(
  nodes: KGNode[],
  query: string,
  categories: GraphCategory[],
): KGNode[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const activeCategories = categories.filter((category) => category !== 'all');

  return nodes.filter((node) => {
    const categoryMatch = activeCategories.length === 0 || activeCategories.some((category) =>
      CATEGORY_TYPES[category as Exclude<GraphCategory, 'all'>].includes(node.type),
    );
    if (!categoryMatch) return false;
    if (!normalizedQuery) return true;

    return [node.label, node.content, node.context, node.author, node.team]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
  });
}

export function getFocusIds(nodeId: string, edges: KGEdge[]): string[] {
  const ids = new Set<string>([nodeId]);
  edges.forEach((edge) => {
    if (edge.from_node === nodeId) ids.add(edge.to_node);
    if (edge.to_node === nodeId) ids.add(edge.from_node);
  });
  return [...ids];
}

function relationshipLabel(edge: KGEdge, node: KGNode, related: KGNode): string {
  const outgoing = edge.from_node === node.id;
  const labels: Record<EdgeType, () => string> = {
    derived_from: () => outgoing ? `Came from ${related.label}` : `Source for ${related.label}`,
    authored_by: () => outgoing ? `Created by ${related.label}` : `Created ${related.label}`,
    used_in: () => outgoing ? `Used in ${related.label}` : `Uses ${related.label}`,
    supports: () => outgoing ? `Supports ${related.label}` : `Supported by ${related.label}`,
    contradicts: () => `Conflicts with ${related.label}`,
    superseded_by: () => outgoing ? `Replaced by ${related.label}` : `Replaces ${related.label}`,
    reviewed_by: () => outgoing ? `Reviewed ${related.label}` : `Reviewed by ${related.label}`,
    governs: () => `Checked against ${related.label}`,
  };
  return labels[edge.type]();
}

export function buildConnectionTrail(
  nodeId: string,
  nodes: KGNode[],
  edges: KGEdge[],
): ConnectionTrailItem[] {
  const node = nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return [];

  const seen = new Set<string>();
  const trail: ConnectionTrailItem[] = [];

  edges.forEach((edge) => {
    if (edge.from_node !== nodeId && edge.to_node !== nodeId) return;
    const relatedNodeId = edge.from_node === nodeId ? edge.to_node : edge.from_node;
    const related = nodes.find((candidate) => candidate.id === relatedNodeId);
    if (!related) return;
    const key = `${edge.type}:${relatedNodeId}`;
    if (seen.has(key)) return;
    seen.add(key);
    trail.push({
      id: edge.id,
      relatedNodeId,
      label: relationshipLabel(edge, node, related),
      edgeType: edge.type,
    });
  });

  return trail;
}
