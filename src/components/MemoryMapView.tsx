'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { ASSET_TYPES, type KGEdge, type KGNode } from '@/lib/types';
import { filterGraphNodes, getFocusIds, type GraphCategory } from '@/lib/graph-ui';
import {
  DEPARTMENT_META,
  filterByDepartment,
  getDepartmentSummaries,
  type DepartmentSelection,
} from '@/lib/departments';
import GraphView from '@/components/GraphView';
import BrandMark from '@/components/BrandMark';
import NodeDrawer from '@/components/NodeDrawer';
import type { DemoRole } from '@/lib/access';

const CATEGORIES: { id: GraphCategory; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'people', label: 'People' },
  { id: 'projects', label: 'Projects' },
  { id: 'sources', label: 'Sources' },
  { id: 'activity', label: 'AI activity' },
];

function selectionLabel(selection: DepartmentSelection) {
  if (selection === 'all') return 'Company view';
  if (selection === 'shared') return 'Shared across departments';
  return selection;
}

function subscribeToCompactViewport(onChange: () => void) {
  const media = window.matchMedia('(max-width: 900px)');
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getCompactViewportSnapshot() {
  return window.matchMedia('(max-width: 900px)').matches;
}

export default function MemoryMapView({
  graph,
  selectedNodeId,
  onSelectNode,
  initialHighlightIds,
  onClearHighlight,
  role,
  dataMode,
  onDemoEdit,
}: {
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  selectedNodeId: string | null;
  onSelectNode: (id: string | null) => void;
  initialHighlightIds: string[];
  onClearHighlight: () => void;
  role: DemoRole;
  dataMode: 'loading' | 'live' | 'demo';
  onDemoEdit: (input: { nodeId: string; content: string; context: string; editor: string }) => string | null;
}) {
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<GraphCategory[]>(['all']);
  const [departmentChoice, setDepartment] = useState<DepartmentSelection | null>(null);
  const [focusMode, setFocusMode] = useState(initialHighlightIds.length > 0);
  const [showHelp, setShowHelp] = useState(false);
  const compactViewport = useSyncExternalStore(
    subscribeToCompactViewport,
    getCompactViewportSnapshot,
    () => false,
  );
  const department: DepartmentSelection = departmentChoice ?? (compactViewport ? 'Sales' : 'all');

  const summaries = useMemo(
    () => getDepartmentSummaries(graph.nodes, graph.edges),
    [graph.edges, graph.nodes],
  );
  const searchedNodes = useMemo(
    () => filterGraphNodes(graph.nodes, query, categories),
    [categories, graph.nodes, query],
  );
  const scopedNodes = useMemo(
    () => filterByDepartment(searchedNodes, graph.edges, department),
    [department, graph.edges, searchedNodes],
  );
  const canvasIds = useMemo(() => new Set(searchedNodes.map((node) => node.id)), [searchedNodes]);
  const canvasGraph = useMemo(() => ({
    nodes: searchedNodes,
    edges: graph.edges.filter((edge) => canvasIds.has(edge.from_node) && canvasIds.has(edge.to_node)),
  }), [canvasIds, graph.edges, searchedNodes]);
  const focusIds = useMemo(
    () => focusMode && selectedNodeId ? getFocusIds(selectedNodeId, graph.edges) : [],
    [focusMode, selectedNodeId, graph.edges],
  );
  const activeSummary = department !== 'all' && department !== 'shared'
    ? summaries.find((summary) => summary.department === department)
    : null;
  const visibleAssetCount = scopedNodes.filter((node) => ASSET_TYPES.includes(node.type)).length;
  const sharedAssetCount = useMemo(
    () => filterByDepartment(graph.nodes, graph.edges, 'shared').filter((node) => ASSET_TYPES.includes(node.type)).length,
    [graph.edges, graph.nodes],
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

  function clearFocus() {
    setFocusMode(false);
    onClearHighlight();
  }

  return (
    <div className="map-page department-map-page">
      <div className="map-page-heading map-page-heading-rich">
        <div>
          <span className="eyebrow">Your company, connected</span>
          <h1>Explore knowledge by department</h1>
          <p>Start with a team, then follow the ideas, people and sources behind its work.</p>
        </div>
        <button className={`map-help-button${showHelp ? ' is-active' : ''}`} onClick={() => setShowHelp((shown) => !shown)}>
          <span aria-hidden="true">?</span> How to read this map
        </button>
      </div>

      {showHelp && (
        <section className="map-help-card">
          <div><span className="help-node help-company" /> <strong>BrainSquared is the center</strong><p>Every department contributes to one shared company memory.</p></div>
          <div><span className="help-node help-people" /> <strong>Each branch is a department</strong><p>Select a department to bring its knowledge into focus.</p></div>
          <div><span className="help-line" /> <strong>Brighter bridges are shared</strong><p>They show useful knowledge moving between departments.</p></div>
        </section>
      )}

      <div className="department-lens" aria-label="Choose a department">
        <button
          className={`department-lens-button company-lens${department === 'all' ? ' is-active' : ''}`}
          onClick={() => setDepartment('all')}
          aria-pressed={department === 'all'}
        >
          <BrandMark className="company-lens-mark" size={24} />
          <span><strong>Company view</strong><small>{graph.nodes.length} connected items</small></span>
        </button>
        {summaries.map((summary) => (
          <button
            key={summary.department}
            className={`department-lens-button${department === summary.department ? ' is-active' : ''}`}
            onClick={() => setDepartment(summary.department)}
            aria-pressed={department === summary.department}
            style={{ '--department-color': DEPARTMENT_META[summary.department].color } as React.CSSProperties}
          >
            <span className="department-dot" />
            <span><strong>{summary.department}</strong><small>{summary.itemCount} saved</small></span>
          </button>
        ))}
        <button
          className={`department-lens-button shared-lens${department === 'shared' ? ' is-active' : ''}`}
          onClick={() => setDepartment('shared')}
          aria-pressed={department === 'shared'}
        >
          <span className="shared-lens-mark" aria-hidden="true"><i /><i /></span>
          <span><strong>Shared</strong><small>{sharedAssetCount} bridges</small></span>
        </button>
      </div>

      {department === 'all' ? (
        <section className="department-overview" aria-label="Department knowledge overview">
          {summaries.map((summary) => (
            <button
              key={summary.department}
              onClick={() => setDepartment(summary.department)}
              style={{ '--department-color': DEPARTMENT_META[summary.department].color } as React.CSSProperties}
            >
              <span>{summary.itemCount}</span>
              <strong>{summary.department}</strong>
              <small>{summary.gapLabel}</small>
            </button>
          ))}
        </section>
      ) : (
        <section className="department-health" aria-label={`${selectionLabel(department)} knowledge health`}>
          <div className="department-health-intro">
            <span className="eyebrow">{selectionLabel(department)}</span>
            <strong>{activeSummary?.gapLabel ?? 'Knowledge moving between teams'}</strong>
          </div>
          <div><span>{activeSummary?.itemCount ?? sharedAssetCount}</span><small>Saved knowledge</small></div>
          <div><span>{activeSummary?.approvedCount ?? scopedNodes.filter((node) => node.status === 'approved' && ASSET_TYPES.includes(node.type)).length}</span><small>Ready to reuse</small></div>
          <div><span>{activeSummary?.sharedCount ?? sharedAssetCount}</span><small>Shared with teams</small></div>
        </section>
      )}

      <div className="map-toolbar">
        <div className="map-search">
          <span aria-hidden="true">⌕</span>
          <input aria-label="Search the memory map" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${selectionLabel(department).toLowerCase()}`} />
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

      <section className="memory-map-card memory-map-card-rich department-constellation-card">
        <GraphView
          graph={canvasGraph}
          highlightIds={initialHighlightIds}
          focusIds={focusIds}
          activeDepartment={department}
          onDepartmentSelect={setDepartment}
          onNodeClick={(id) => onSelectNode(id)}
        />

        <div className="map-result-count">
          <strong>{visibleAssetCount}</strong> pieces of knowledge in <strong>{selectionLabel(department)}</strong>
        </div>

        {query && (
          <div className="map-search-results" aria-label="Map search results">
            <div className="drawer-label">Matching knowledge</div>
            {scopedNodes.slice(0, 6).map((node) => (
              <button key={node.id} onClick={() => onSelectNode(node.id)}>
                <span className={`search-result-dot result-${node.type}`} />
                <span><strong>{node.label}</strong><small>{node.type.replace('_', ' ')}{node.team ? ` · ${node.team}` : ''}</small></span>
              </button>
            ))}
            {scopedNodes.length === 0 && <p>No matches in this department. Try a broader phrase.</p>}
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
            role={role}
            dataMode={dataMode}
            onDemoEdit={onDemoEdit}
          />
        )}
      </section>
    </div>
  );
}
