'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { KGEdge, KGNode } from '@/lib/types';
import {
  DEPARTMENTS,
  DEPARTMENT_META,
  buildConstellationLayout,
  isSharedNode,
  normalizeDepartment,
  type Department,
  type DepartmentSelection,
} from '@/lib/departments';
import { color } from '@/components/theme';
import type { ForceGraphMethods, ForceGraphProps, LinkObject, NodeObject } from 'react-force-graph-2d';

type LayoutKind = 'company' | 'department' | 'item';
type ConstellationNodeData = KGNode & {
  layoutKind: LayoutKind;
  department: Department | 'company';
  itemCount?: number;
  fx: number;
  fy: number;
};
type EdgeMeta = {
  type: string;
  linkKind: 'spine' | 'branch' | 'relationship';
  department?: Department;
  crossDepartment?: boolean;
};
type GraphNode = NodeObject<ConstellationNodeData>;
type GraphLink = LinkObject<ConstellationNodeData, EdgeMeta>;
type FGMethods = ForceGraphMethods<GraphNode, GraphLink>;

const COMPANY_ID = '__company__';
const departmentId = (department: Department) => `__department__:${department}`;

const ForceGraph2D = dynamic<ForceGraphProps<ConstellationNodeData, EdgeMeta> & { ref?: MutableRefObject<FGMethods | undefined> }>(
  () => import('react-force-graph-2d'),
  { ssr: false },
);

const STATUS_COLORS: Record<string, string> = {
  pending: color.pending,
  approved: color.approved,
  flagged: color.flagged,
  superseded: color.superseded,
};

const TYPE_COLORS: Record<string, string> = {
  person: color.person,
  project: color.project,
  source: color.source,
  agent_action: color.agentAction,
};

const NODE_RADIUS: Record<string, number> = {
  agent_action: 2.2,
  source: 3.4,
  person: 4.5,
  project: 4.5,
  prompt: 5.8,
  workflow: 5.8,
  agent_config: 5.8,
  lesson: 5.8,
  decision: 5.8,
  standard: 5.8,
};

function truncateLabel(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function syntheticNode(
  id: string,
  label: string,
  layoutKind: LayoutKind,
  department: Department | 'company',
  x: number,
  y: number,
  itemCount?: number,
): ConstellationNodeData {
  return {
    id,
    label,
    layoutKind,
    department,
    itemCount,
    fx: x,
    fy: y,
    type: 'project',
    content: '',
    context: '',
    status: 'approved',
    author: null,
    source: null,
    team: department === 'company' ? null : department,
  };
}

export default function GraphView({
  graph,
  highlightIds,
  focusIds = [],
  activeDepartment = 'all',
  onDepartmentSelect = () => undefined,
  onNodeClick,
}: {
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  highlightIds: string[];
  focusIds?: string[];
  activeDepartment?: DepartmentSelection;
  onDepartmentSelect?: (department: DepartmentSelection) => void;
  onNodeClick: (id: string) => void;
}) {
  const sharedIds = useMemo(() => new Set(
    graph.nodes.filter((node) => isSharedNode(node.id, graph.nodes, graph.edges)).map((node) => node.id),
  ), [graph.edges, graph.nodes]);

  const data = useMemo(() => {
    const positions = buildConstellationLayout(graph.nodes);
    const positionsById = new Map(positions.map((position) => [position.id, position]));
    const counts = Object.fromEntries(DEPARTMENTS.map((department) => [
      department,
      graph.nodes.filter((node) => normalizeDepartment(node.team) === department).length,
    ])) as Record<Department, number>;

    const nodes: ConstellationNodeData[] = [syntheticNode(COMPANY_ID, 'BrainSquared', 'company', 'company', 0, 0)];
    DEPARTMENTS.forEach((department) => {
      const position = positionsById.get(`department:${department}`)!;
      nodes.push(syntheticNode(
        departmentId(department),
        department,
        'department',
        department,
        position.x,
        position.y,
        counts[department],
      ));
    });
    graph.nodes.forEach((node) => {
      const position = positionsById.get(node.id)!;
      nodes.push({
        ...node,
        layoutKind: 'item',
        department: normalizeDepartment(node.team),
        fx: position.x,
        fy: position.y,
      });
    });

    const links: GraphLink[] = [];
    DEPARTMENTS.forEach((department) => {
      links.push({
        source: COMPANY_ID,
        target: departmentId(department),
        type: 'department_spine',
        linkKind: 'spine',
        department,
      });
    });
    graph.nodes.forEach((node) => {
      const department = normalizeDepartment(node.team);
      links.push({
        source: departmentId(department),
        target: node.id,
        type: 'department_branch',
        linkKind: 'branch',
        department,
      });
    });
    graph.edges
      .filter((edge) => graph.nodes.some((node) => node.id === edge.from_node) && graph.nodes.some((node) => node.id === edge.to_node))
      .forEach((edge) => {
        const sourceNode = graph.nodes.find((node) => node.id === edge.from_node)!;
        const targetNode = graph.nodes.find((node) => node.id === edge.to_node)!;
        links.push({
          source: edge.from_node,
          target: edge.to_node,
          type: edge.type,
          linkKind: 'relationship',
          crossDepartment: normalizeDepartment(sourceNode.team) !== normalizeDepartment(targetNode.team),
        });
      });

    return { nodes, links };
  }, [graph.edges, graph.nodes]);

  const highlighted = useMemo(() => new Set(highlightIds), [highlightIds]);
  const focused = useMemo(() => new Set(focusIds), [focusIds]);
  const activeIds = focused.size > 0 ? focused : highlighted;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [companyMark, setCompanyMark] = useState<HTMLImageElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<FGMethods | undefined>(undefined);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const image = new Image();
    image.onload = () => setCompanyMark(image);
    image.src = '/brainsquared-mark.png';
    return () => { image.onload = null; };
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!size.width || !size.height || !fgRef.current) return;
    const duration = reducedMotion ? 0 : 360;
    if (activeDepartment === 'all' || activeDepartment === 'shared') {
      fgRef.current.zoomToFit(duration, 74);
      return;
    }
    const hub = data.nodes.find((node) => node.id === departmentId(activeDepartment));
    if (!hub) return;
    fgRef.current.centerAt(hub.fx * 1.24, hub.fy * 1.24, duration);
    fgRef.current.zoom(1.28, duration);
  }, [activeDepartment, data.nodes, reducedMotion, size.height, size.width]);

  function isDepartmentActive(department: Department | 'company') {
    if (department === 'company' || activeDepartment === 'all') return true;
    if (activeDepartment === 'shared') {
      return graph.nodes.some((node) => sharedIds.has(node.id) && normalizeDepartment(node.team) === department);
    }
    return department === activeDepartment;
  }

  function isNodeActive(node: GraphNode) {
    if (node.layoutKind !== 'item') return isDepartmentActive(node.department);
    const departmentMatch = activeDepartment === 'all'
      || (activeDepartment === 'shared' ? sharedIds.has(node.id) : node.department === activeDepartment);
    const focusMatch = activeIds.size === 0 || activeIds.has(node.id);
    return departmentMatch && focusMatch;
  }

  function nodeOpacity(node: GraphNode) {
    return isNodeActive(node) ? 1 : 0.09;
  }

  function radiusOf(node: GraphNode) {
    if (node.layoutKind === 'company') return 23;
    if (node.layoutKind === 'department') return 9;
    const base = NODE_RADIUS[node.type] ?? 4.5;
    return activeIds.has(node.id) ? base + 2.4 : base;
  }

  function itemColor(node: GraphNode) {
    return TYPE_COLORS[node.type] ?? STATUS_COLORS[node.status] ?? color.textMuted;
  }

  function zoomBy(factor: number) {
    const current = fgRef.current?.zoom() ?? 1;
    fgRef.current?.zoom(current * factor, reducedMotion ? 0 : 280);
  }

  function fitGraph() {
    fgRef.current?.zoomToFit(reducedMotion ? 0 : 420, 74);
  }

  function resetGraph() {
    onDepartmentSelect('all');
    fgRef.current?.centerAt(0, 0, reducedMotion ? 0 : 320);
    fgRef.current?.zoomToFit(reducedMotion ? 0 : 420, 74);
  }

  function linkEndpointId(endpoint: string | number | GraphNode | undefined) {
    return String(typeof endpoint === 'object' ? endpoint?.id : endpoint);
  }

  function isLinkActive(link: GraphLink) {
    const sourceId = linkEndpointId(link.source);
    const targetId = linkEndpointId(link.target);
    if (activeDepartment === 'shared') {
      return link.linkKind === 'relationship' && Boolean(link.crossDepartment);
    }
    if (activeDepartment !== 'all') {
      return link.department === activeDepartment
        || (link.linkKind === 'relationship' && sharedIds.has(sourceId) && sharedIds.has(targetId));
    }
    if (activeIds.size > 0 && link.linkKind === 'relationship') {
      return activeIds.has(sourceId) && activeIds.has(targetId);
    }
    return true;
  }

  function handleNodeClick(node: GraphNode) {
    if (node.layoutKind === 'company') {
      resetGraph();
      return;
    }
    if (node.layoutKind === 'department') {
      onDepartmentSelect(node.department as Department);
      return;
    }
    onNodeClick(node.id);
  }

  return (
    <div ref={containerRef} className="graph-stage constellation-stage">
      <ForceGraph2D
        ref={fgRef}
        width={size.width || undefined}
        height={size.height || undefined}
        graphData={data}
        backgroundColor="rgba(0,0,0,0)"
        nodeId="id"
        nodeLabel={(node: GraphNode) => node.layoutKind === 'department'
          ? `Open ${node.department} department`
          : node.layoutKind === 'company'
            ? 'Show the complete company memory'
            : `${node.type.replace('_', ' ')}: ${node.label}`}
        linkColor={(link: GraphLink) => {
          const active = isLinkActive(link);
          if (!active) return 'rgba(28,64,66,0.025)';
          if (link.linkKind === 'relationship') {
            return link.crossDepartment ? 'rgba(8,174,177,0.46)' : 'rgba(44,83,84,0.14)';
          }
          const department = link.department ?? 'Operations';
          return `${DEPARTMENT_META[department].color}${link.linkKind === 'spine' ? '72' : '48'}`;
        }}
        linkWidth={(link: GraphLink) => {
          if (!isLinkActive(link)) return 0.35;
          if (link.linkKind === 'spine') return 1.7;
          if (link.linkKind === 'branch') return 1.05;
          return link.crossDepartment ? 1.35 : 0.6;
        }}
        linkCurvature={(link: GraphLink) => link.linkKind === 'relationship' ? 0.08 : 0}
        linkDirectionalArrowLength={0}
        onNodeClick={handleNodeClick}
        onNodeHover={(node: GraphNode | null) => setHoveredId(node?.id ?? null)}
        warmupTicks={0}
        cooldownTicks={0}
        nodeRelSize={1}
        nodeVal={(node: GraphNode) => {
          const radius = radiusOf(node);
          return radius * radius;
        }}
        nodeCanvasObjectMode={() => 'replace'}
        nodeCanvasObject={(node: GraphNode, context: CanvasRenderingContext2D, globalScale: number) => {
          const x = node.x ?? node.fx;
          const y = node.y ?? node.fy;
          const radius = radiusOf(node);
          const opacity = nodeOpacity(node);
          context.save();
          context.globalAlpha = opacity;

          if (node.layoutKind === 'company') {
            const glow = context.createRadialGradient(x, y, 2, x, y, radius * 2.2);
            glow.addColorStop(0, 'rgba(8,174,177,0.28)');
            glow.addColorStop(1, 'rgba(8,174,177,0)');
            context.beginPath();
            context.arc(x, y, radius * 2.2, 0, Math.PI * 2);
            context.fillStyle = glow;
            context.fill();
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            context.fillStyle = '#071617';
            context.fill();
            context.strokeStyle = 'rgba(255,255,255,0.9)';
            context.lineWidth = 2;
            context.stroke();
            if (companyMark?.naturalWidth && companyMark.naturalHeight) {
              const sourceSize = Math.min(companyMark.naturalWidth, companyMark.naturalHeight);
              const sourceX = (companyMark.naturalWidth - sourceSize) / 2;
              const sourceY = (companyMark.naturalHeight - sourceSize) / 2;
              context.save();
              context.beginPath();
              context.arc(x, y, radius - 1, 0, Math.PI * 2);
              context.clip();
              context.drawImage(
                companyMark,
                sourceX,
                sourceY,
                sourceSize,
                sourceSize,
                x - radius,
                y - radius,
                radius * 2,
                radius * 2,
              );
              context.restore();
            }
            context.restore();
            return;
          }

          const department = node.department as Department;
          const departmentColor = DEPARTMENT_META[department].color;

          if (node.layoutKind === 'department') {
            context.beginPath();
            context.arc(x, y, radius + 4, 0, Math.PI * 2);
            context.fillStyle = DEPARTMENT_META[department].soft;
            context.fill();
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            context.fillStyle = '#ffffff';
            context.fill();
            context.strokeStyle = departmentColor;
            context.lineWidth = 2.2;
            context.stroke();
            context.beginPath();
            context.arc(x, y, 2.6, 0, Math.PI * 2);
            context.fillStyle = departmentColor;
            context.fill();

            const distance = Math.hypot(x, y) || 1;
            const labelX = x + (x / distance) * 35;
            const labelY = y + (y / distance) * 35;
            const fontSize = Math.max(5.5, 12 / globalScale);
            context.font = `760 ${fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
            context.textAlign = Math.abs(x) < 22 ? 'center' : x > 0 ? 'left' : 'right';
            context.textBaseline = 'middle';
            context.fillStyle = '#29484a';
            context.fillText(department.toUpperCase(), labelX, labelY - fontSize * 0.45);
            context.font = `550 ${Math.max(4.5, 8.5 / globalScale)}px Inter, ui-sans-serif, system-ui, sans-serif`;
            context.fillStyle = '#78908f';
            context.fillText(`${node.itemCount ?? 0} items`, labelX, labelY + fontSize * 0.62);
            context.restore();
            return;
          }

          context.beginPath();
          context.arc(x, y, radius + 2.8, 0, Math.PI * 2);
          context.fillStyle = `${departmentColor}22`;
          context.fill();
          context.beginPath();
          context.arc(x, y, radius, 0, Math.PI * 2);
          context.fillStyle = itemColor(node);
          context.fill();
          context.strokeStyle = '#ffffff';
          context.lineWidth = 1.3;
          context.stroke();

          if (activeIds.has(node.id)) {
            context.beginPath();
            context.arc(x, y, radius + 4.5, 0, Math.PI * 2);
            context.strokeStyle = departmentColor;
            context.globalAlpha = opacity * 0.7;
            context.lineWidth = 1.2;
            context.stroke();
            context.globalAlpha = opacity;
          }

          const departmentIsFocused = activeDepartment !== 'all';
          const important = hoveredId === node.id
            || activeIds.has(node.id)
            || (departmentIsFocused && isNodeActive(node) && ['workflow', 'prompt', 'standard', 'person'].includes(node.type));
          if (important) {
            const fontSize = Math.max(4.2, 10.5 / globalScale);
            context.font = `${activeIds.has(node.id) ? 700 : 560} ${fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
            context.textAlign = 'center';
            context.textBaseline = 'top';
            context.fillStyle = '#29484a';
            context.fillText(truncateLabel(node.label, 24), x, y + radius + 3);
          }
          context.restore();
        }}
      />

      <div className="map-control-rail" aria-label="Map controls">
        <button onClick={() => zoomBy(1.25)} aria-label="Zoom in">+</button>
        <button onClick={() => zoomBy(0.8)} aria-label="Zoom out">−</button>
        <button onClick={fitGraph} aria-label="Fit map to screen">⌗</button>
        <button onClick={resetGraph} aria-label="Reset map position">↺</button>
      </div>
    </div>
  );
}
