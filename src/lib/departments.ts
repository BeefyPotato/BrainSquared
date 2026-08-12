import { ASSET_TYPES, type KGEdge, type KGNode, type NodeType } from './types';

export const DEPARTMENTS = [
  'Sales',
  'Marketing',
  'Operations',
  'Customer',
  'Intelligence',
  'Deals',
  'Back Office',
] as const;

export type Department = typeof DEPARTMENTS[number];
export type DepartmentSelection = 'all' | 'shared' | Department;

export const DEPARTMENT_META: Record<Department, {
  color: string;
  soft: string;
  description: string;
}> = {
  Sales: { color: '#6f63d9', soft: '#eeecff', description: 'How opportunities become revenue' },
  Marketing: { color: '#ef6f9a', soft: '#fff0f5', description: 'How the company reaches its market' },
  Operations: { color: '#04aeb4', soft: '#e6fafa', description: 'How work moves reliably' },
  Customer: { color: '#2f8fd8', soft: '#eaf5fd', description: 'How customers are supported and retained' },
  Intelligence: { color: '#8b6cc7', soft: '#f3effc', description: 'How evidence becomes insight' },
  Deals: { color: '#d65a9b', soft: '#fcecf5', description: 'How opportunities are assessed and closed' },
  'Back Office': { color: '#c5902e', soft: '#fff6df', description: 'How the company stays supported' },
};

const DEPARTMENT_NAMES = new Set<string>(DEPARTMENTS);

export function normalizeDepartment(team: string | null | undefined): Department {
  return team && DEPARTMENT_NAMES.has(team) ? team as Department : 'Back Office';
}

export function isSharedNode(
  nodeId: string,
  nodes: KGNode[],
  edges: KGEdge[],
): boolean {
  const node = nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return false;
  const department = normalizeDepartment(node.team);

  return edges.some((edge) => {
    if (edge.from_node !== nodeId && edge.to_node !== nodeId) return false;
    const relatedId = edge.from_node === nodeId ? edge.to_node : edge.from_node;
    const related = nodes.find((candidate) => candidate.id === relatedId);
    return Boolean(related && normalizeDepartment(related.team) !== department);
  });
}

export function filterByDepartment(
  nodes: KGNode[],
  edges: KGEdge[],
  selection: DepartmentSelection,
): KGNode[] {
  if (selection === 'all') return nodes;
  if (selection === 'shared') {
    return nodes.filter((node) => isSharedNode(node.id, nodes, edges));
  }
  const ownerAssetIds = new Set(nodes
    .filter((node) => ASSET_TYPES.includes(node.type) && normalizeDepartment(node.team) === selection)
    .map((node) => node.id));
  const contextualIds = new Set<string>();
  edges.forEach((edge) => {
    if (ownerAssetIds.has(edge.from_node)) contextualIds.add(edge.to_node);
    if (ownerAssetIds.has(edge.to_node)) contextualIds.add(edge.from_node);
  });

  return nodes.filter((node) => ownerAssetIds.has(node.id)
    || (!ASSET_TYPES.includes(node.type) && contextualIds.has(node.id)));
}

export function groupAssetsByDepartment(nodes: KGNode[]): Record<Department, KGNode[]> {
  const grouped = Object.fromEntries(
    DEPARTMENTS.map((department) => [department, [] as KGNode[]]),
  ) as Record<Department, KGNode[]>;

  nodes.forEach((node) => {
    if (!ASSET_TYPES.includes(node.type) || node.status === 'superseded') return;
    grouped[normalizeDepartment(node.team)].push(node);
  });

  return grouped;
}

export function filterLibraryAssets(
  nodes: KGNode[],
  edges: KGEdge[],
  department: DepartmentSelection,
  type: NodeType | 'all',
  query: string,
): KGNode[] {
  const scopedIds = new Set(filterByDepartment(nodes, edges, department).map((node) => node.id));
  const normalizedQuery = query.trim().toLocaleLowerCase();

  return nodes
    .filter((node) => ASSET_TYPES.includes(node.type) && node.status !== 'superseded')
    .filter((node) => scopedIds.has(node.id))
    .filter((node) => type === 'all' || node.type === type)
    .filter((node) => !normalizedQuery || [node.label, node.content, node.context, node.author, node.team]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery)))
    .sort((left, right) => left.label.localeCompare(right.label));
}

export interface DepartmentSummary {
  department: Department;
  itemCount: number;
  approvedCount: number;
  sharedCount: number;
  recentCount: number;
  gapLabel: string;
}

export function getDepartmentSummaries(nodes: KGNode[], edges: KGEdge[]): DepartmentSummary[] {
  const validDates = nodes
    .map((node) => node.created_at ? Date.parse(node.created_at) : Number.NaN)
    .filter(Number.isFinite);
  const newestTimestamp = validDates.length ? Math.max(...validDates) : null;
  const recentThreshold = newestTimestamp === null ? null : newestTimestamp - 30 * 24 * 60 * 60 * 1000;
  const grouped = groupAssetsByDepartment(nodes);

  return DEPARTMENTS.map((department) => {
    const items = grouped[department];
    const itemCount = items.length;
    return {
      department,
      itemCount,
      approvedCount: items.filter((node) => node.status === 'approved').length,
      sharedCount: items.filter((node) => isSharedNode(node.id, nodes, edges)).length,
      recentCount: recentThreshold === null ? 0 : items.filter((node) => {
        if (!node.created_at) return false;
        const timestamp = Date.parse(node.created_at);
        return Number.isFinite(timestamp) && timestamp >= recentThreshold;
      }).length,
      gapLabel: itemCount === 0
        ? 'No saved knowledge yet'
        : itemCount <= 2
          ? 'A good place to add more'
          : 'Knowledge is taking shape',
    };
  });
}

export interface ConstellationPosition {
  id: string;
  department: Department | 'company';
  kind: 'company' | 'department' | 'item';
  x: number;
  y: number;
}

export function buildConstellationLayout(nodes: KGNode[]): ConstellationPosition[] {
  const positions: ConstellationPosition[] = [
    { id: 'company', department: 'company', kind: 'company', x: 0, y: 0 },
  ];
  const sectorAngle = (Math.PI * 2) / DEPARTMENTS.length;
  const branchOffsets = [-0.17, 0, 0.17];
  const radii = [265, 330, 395];

  DEPARTMENTS.forEach((department, departmentIndex) => {
    const angle = -Math.PI / 2 + departmentIndex * sectorAngle;
    positions.push({
      id: `department:${department}`,
      department,
      kind: 'department',
      x: Math.cos(angle) * 190,
      y: Math.sin(angle) * 190,
    });

    nodes
      .filter((node) => normalizeDepartment(node.team) === department)
      .sort((left, right) => left.id.localeCompare(right.id))
      .forEach((node, itemIndex) => {
        const branchIndex = itemIndex % branchOffsets.length;
        const level = Math.min(Math.floor(itemIndex / branchOffsets.length), radii.length - 1);
        const itemAngle = angle + branchOffsets[branchIndex];
        const radius = radii[level];
        positions.push({
          id: node.id,
          department,
          kind: 'item',
          x: Math.cos(itemAngle) * radius,
          y: Math.sin(itemAngle) * radius,
        });
      });
  });

  return positions;
}
