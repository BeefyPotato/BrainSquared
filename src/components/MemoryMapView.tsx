'use client';

import { useMemo, useState } from 'react';
import type { KGEdge, KGNode } from '@/lib/types';
import { filterGraphNodes, getFocusIds, type GraphCategory } from '@/lib/graph-ui';
import GraphView from '@/components/GraphView';
import NodeDrawer from '@/components/NodeDrawer';

const CATEGORIES: { id: GraphCategory; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'people', label: 'People' },
  { id: 'projects', label: 'Projects' },
  { id: 'sources', label: 'Sources' },
  { id: 'activity', label: 'AI activity' },
];

export default function MemoryMapView({
  graph,
  selectedNodeId,
  onSelectNode,
  initialHighlightIds,
  onClearHighlight,
}: {
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  selectedNodeId: string | null;
  onSelectNode: (id: string | null) => void;
  initialHighlightIds: string[];
  onClearHighlight: () => void;
}) {
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<GraphCategory[]>(['all']);
  const [focusMode, setFocusMode] = useState(initialHighlightIds.length > 0);
  const [showHelp, setShowHelp] = useState(false);

  const visibleNodes = useMemo(
    () => filterGraphNodes(graph.nodes, query, categories),
    [categories, graph.nodes, query],
  );
  const visibleIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const visibleGraph = useMemo(() => ({
    nodes: visibleNodes,
    edges: graph.edges.filter((edge) => visibleIds.has(edge.from_node) && visibleIds.has(edge.to_node)),
  }), [graph.edges, visibleIds, visibleNodes]);
  const focusIds = useMemo(
    () => focusMode && selectedNodeId ? getFocusIds(selectedNodeId, graph.edges) : [],
    [focusMode, selectedNodeId, graph.edges],
  );

  function toggleCategory(category: GraphCategory) {
    if (category === 'all') {
      setCategories(['all']);
      return;
    }
    setCategories((current) => {
      const withoutAll = current.filter((item) => item !== 'all');
      const next = withoutAll.includes(category)
        ? withoutAll.filter((item) => item !== category)
        : [...withoutAll, category];
      return next.length ? next : ['all'];
    });
  }

  function selectNode(id: string) {
    onSelectNode(id);
  }

  function clearFocus() {
    setFocusMode(false);
    onClearHighlight();
  }

  return (
    <div className="map-page">
      <div className="map-page-heading map-page-heading-rich">
        <div>
          <span className="eyebrow">Living company memory</span>
          <h1>Explore how your company thinks</h1>
          <p>Find an idea, then follow the people, sources and standards behind it.</p>
        </div>
        <button className={`map-help-button${showHelp ? ' is-active' : ''}`} onClick={() => setShowHelp((shown) => !shown)}>
          <span aria-hidden="true">?</span> How to read this map
        </button>
      </div>

      {showHelp && (
        <section className="map-help-card">
          <div><span className="help-node help-knowledge" /> <strong>Large dots are reusable knowledge</strong><p>Prompts, workflows, lessons and standards your team can use again.</p></div>
          <div><span className="help-node help-people" /> <strong>Colored dots add context</strong><p>People, projects, sources and AI librarian actions explain the story.</p></div>
          <div><span className="help-line" /> <strong>Lines show relationships</strong><p>Select a dot to translate those lines into plain language.</p></div>
        </section>
      )}

      <div className="map-toolbar">
        <div className="map-search">
          <span aria-hidden="true">⌕</span>
          <input aria-label="Search the memory map" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ideas, people, teams or context" />
          {query && <button onClick={() => setQuery('')} aria-label="Clear map search">×</button>}
        </div>
        <div className="map-filters" aria-label="Filter map">
          {CATEGORIES.map((category) => (
            <button
              key={category.id}
              className={categories.includes(category.id) ? 'is-active' : ''}
              onClick={() => toggleCategory(category.id)}
              aria-pressed={categories.includes(category.id)}
            >
              {category.label}
            </button>
          ))}
        </div>
      </div>

      <section className="memory-map-card memory-map-card-rich">
        <GraphView
          graph={visibleGraph}
          highlightIds={initialHighlightIds}
          focusIds={focusIds}
          onNodeClick={selectNode}
        />

        <div className="map-result-count">Showing <strong>{visibleNodes.length}</strong> connected items</div>

        {query && (
          <div className="map-search-results" aria-label="Map search results">
            <div className="drawer-label">Matching knowledge</div>
            {visibleNodes.slice(0, 6).map((node) => (
              <button key={node.id} onClick={() => selectNode(node.id)}>
                <span className={`search-result-dot result-${node.type}`} />
                <span><strong>{node.label}</strong><small>{node.type.replace('_', ' ')}{node.team ? ` · ${node.team}` : ''}</small></span>
              </button>
            ))}
            {visibleNodes.length === 0 && <p>No matches yet. Try a broader phrase.</p>}
          </div>
        )}

        {selectedNodeId && (
          <div className="map-focus-actions">
            <button className={focusMode ? 'is-active' : ''} onClick={() => setFocusMode(true)}>Focus on this</button>
            {(focusMode || initialHighlightIds.length > 0) && <button onClick={clearFocus}>Show everything</button>}
          </div>
        )}

        {selectedNodeId && (
          <NodeDrawer
            key={selectedNodeId}
            graph={graph}
            nodeId={selectedNodeId}
            onClose={() => onSelectNode(null)}
            onJump={(id) => onSelectNode(id)}
          />
        )}
      </section>
    </div>
  );
}
