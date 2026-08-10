'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { KGEdge, KGNode } from '@/lib/types';
import { color } from '@/components/theme';
import type { ForceGraphMethods, ForceGraphProps, LinkObject, NodeObject } from 'react-force-graph-2d';

type EdgeMeta = { type: string };
type GraphNode = NodeObject<KGNode>;
type GraphLink = LinkObject<KGNode, EdgeMeta>;
type FGMethods = ForceGraphMethods<GraphNode, GraphLink>;

const ForceGraph2D = dynamic<ForceGraphProps<KGNode, EdgeMeta> & { ref?: MutableRefObject<FGMethods | undefined> }>(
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
  person: 4.6,
  project: 4.6,
  prompt: 5.9,
  workflow: 5.9,
  agent_config: 5.9,
  lesson: 5.9,
  decision: 5.9,
  standard: 5.9,
};

function truncateLabel(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export default function GraphView({
  graph,
  highlightIds,
  focusIds = [],
  onNodeClick,
}: {
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  highlightIds: string[];
  focusIds?: string[];
  onNodeClick: (id: string) => void;
}) {
  const data = useMemo(() => ({
    nodes: graph.nodes.map((node) => ({ ...node })),
    links: graph.edges
      .filter((edge) => graph.nodes.some((node) => node.id === edge.from_node) && graph.nodes.some((node) => node.id === edge.to_node))
      .map((edge) => ({ source: edge.from_node, target: edge.to_node, type: edge.type })),
  }), [graph]);

  const highlighted = useMemo(() => new Set(highlightIds), [highlightIds]);
  const focused = useMemo(() => new Set(focusIds), [focusIds]);
  const activeIds = focused.size > 0 ? focused : highlighted;
  const dimmed = activeIds.size > 0;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<FGMethods | undefined>(undefined);
  const [size, setSize] = useState({ width: 0, height: 0 });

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
    const graphMethods = fgRef.current;
    if (!graphMethods) return;
    (graphMethods.d3Force('charge') as { strength?: (value: number) => void } | undefined)?.strength?.(-175);
    (graphMethods.d3Force('link') as { distance?: (value: number) => void } | undefined)?.distance?.(64);
  }, [data]);

  function radiusOf(node: GraphNode) {
    const base = NODE_RADIUS[node.type] ?? 4.6;
    return activeIds.has(node.id) ? base + 2.8 : base;
  }

  function colorOf(node: GraphNode) {
    return TYPE_COLORS[node.type] ?? STATUS_COLORS[node.status] ?? color.textMuted;
  }

  function zoomBy(factor: number) {
    const current = fgRef.current?.zoom() ?? 1;
    fgRef.current?.zoom(current * factor, 280);
  }

  function fitGraph() {
    fgRef.current?.zoomToFit(420, 54);
  }

  function resetGraph() {
    fgRef.current?.centerAt(0, 0, 320);
    fgRef.current?.zoom(1, 320);
  }

  return (
    <div ref={containerRef} className="graph-stage">
      <ForceGraph2D
        ref={fgRef}
        width={size.width || undefined}
        height={size.height || undefined}
        graphData={data}
        backgroundColor="rgba(0,0,0,0)"
        nodeId="id"
        nodeLabel={(node: GraphNode) => `${node.type.replace('_', ' ')}: ${node.label}`}
        linkColor={(link: GraphLink) => {
          const sourceId = String(typeof link.source === 'object' ? link.source?.id : link.source);
          const targetId = String(typeof link.target === 'object' ? link.target?.id : link.target);
          return dimmed && !(activeIds.has(sourceId) && activeIds.has(targetId))
            ? 'rgba(16,41,43,0.025)'
            : 'rgba(25,84,86,0.16)';
        }}
        linkWidth={(link: GraphLink) => {
          const sourceId = String(typeof link.source === 'object' ? link.source?.id : link.source);
          const targetId = String(typeof link.target === 'object' ? link.target?.id : link.target);
          return activeIds.has(sourceId) && activeIds.has(targetId) ? 1.2 : 0.55;
        }}
        linkCurvature={0.06}
        linkDirectionalArrowLength={0}
        onNodeClick={(node: GraphNode) => onNodeClick(node.id)}
        onNodeHover={(node: GraphNode | null) => setHoveredId(node?.id ?? null)}
        cooldownTicks={110}
        nodeRelSize={1}
        nodeVal={(node: GraphNode) => {
          const radius = radiusOf(node);
          return radius * radius;
        }}
        nodeColor={(node: GraphNode) => dimmed && !activeIds.has(node.id) ? 'rgba(104,128,128,0.16)' : colorOf(node)}
        nodeCanvasObjectMode={() => 'before'}
        nodeCanvasObject={(node: GraphNode, context: CanvasRenderingContext2D, globalScale: number) => {
          const x = node.x ?? 0;
          const y = node.y ?? 0;
          const radius = radiusOf(node);
          const isDim = dimmed && !activeIds.has(node.id);
          const fill = isDim ? 'rgba(104,128,128,0.16)' : colorOf(node);

          if (!isDim) {
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            context.shadowColor = fill;
            context.shadowBlur = activeIds.has(node.id) ? 16 : 8;
            context.fillStyle = fill;
            context.fill();
            context.shadowBlur = 0;
          }

          if (activeIds.has(node.id)) {
            context.beginPath();
            context.arc(x, y, radius + 2.2, 0, Math.PI * 2);
            context.strokeStyle = fill;
            context.globalAlpha = 0.48;
            context.lineWidth = 1.1;
            context.stroke();
            context.globalAlpha = 1;
          }

          const important = hoveredId === node.id || activeIds.has(node.id) || ['workflow', 'prompt', 'standard', 'person'].includes(node.type);
          if (!important) return;
          const fontSize = Math.max(3.8, 10.8 / globalScale);
          context.font = `${activeIds.has(node.id) ? 650 : 520} ${fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
          context.textAlign = 'center';
          context.textBaseline = 'top';
          context.fillStyle = isDim ? 'rgba(16,41,43,0.12)' : 'rgba(16,41,43,0.76)';
          context.fillText(truncateLabel(node.label, 25), x, y + radius + 2.2);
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
