'use client';

import type { KGEdge, KGNode } from '@/lib/types';
import { buildConnectionTrail } from '@/lib/graph-ui';
import { IconArrowUpRight } from '@/components/icons';

export default function ConnectionTrail({
  nodeId,
  nodes,
  edges,
  onJump,
}: {
  nodeId: string;
  nodes: KGNode[];
  edges: KGEdge[];
  onJump: (id: string) => void;
}) {
  const trail = buildConnectionTrail(nodeId, nodes, edges);
  if (!trail.length) return null;

  return (
    <section className="connection-trail">
      <div className="drawer-label">How this connects</div>
      <p>Follow the trail behind this knowledge.</p>
      <div className="connection-list">
        {trail.map((item) => (
          <button key={item.id} onClick={() => onJump(item.relatedNodeId)}>
            <span className={`connection-edge connection-${item.edgeType}`} aria-hidden="true" />
            <span>{item.label}</span>
            <IconArrowUpRight size={13} />
          </button>
        ))}
      </div>
    </section>
  );
}
