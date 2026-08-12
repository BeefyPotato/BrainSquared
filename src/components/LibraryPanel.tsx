'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import BrandMark from '@/components/BrandMark';
import { ASSET_TYPES, type KGEdge, type KGNode, type NodeType } from '@/lib/types';
import {
  DEPARTMENTS,
  DEPARTMENT_META,
  filterLibraryAssets,
  groupAssetsByDepartment,
  isSharedNode,
  normalizeDepartment,
  type DepartmentSelection,
} from '@/lib/departments';
import {
  color,
  font,
  heroStyle,
  heroSubStyle,
  heroTitleStyle,
  inputStyle,
  statusSoft,
  statusText,
  tagStyle,
} from '@/components/theme';

const TYPE_LABELS: Record<string, string> = {
  workflow: 'Workflows',
  prompt: 'Prompts',
  lesson: 'Lessons',
  agent_config: 'Agent configs',
  decision: 'Decisions',
  standard: 'Standards',
};

export default function LibraryPanel({ graph, onSelect }: {
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  onSelect: (id: string) => void;
}) {
  const [typeFilter, setTypeFilter] = useState<NodeType | 'all'>('all');
  const [department, setDepartment] = useState<DepartmentSelection>('all');
  const [query, setQuery] = useState('');

  const assets = useMemo(
    () => filterLibraryAssets(graph.nodes, graph.edges, department, typeFilter, query),
    [department, graph.edges, graph.nodes, query, typeFilter],
  );
  const grouped = useMemo(() => groupAssetsByDepartment(assets), [assets]);
  const allGrouped = useMemo(() => groupAssetsByDepartment(graph.nodes), [graph.nodes]);
  const sharedCount = useMemo(
    () => filterLibraryAssets(graph.nodes, graph.edges, 'shared', 'all', '').length,
    [graph.edges, graph.nodes],
  );

  const typeChips: { value: NodeType | 'all'; label: string }[] = [
    { value: 'all', label: 'All types' },
    ...ASSET_TYPES.map((type) => ({ value: type, label: TYPE_LABELS[type] ?? type })),
  ];

  const emptyMessage = query || typeFilter !== 'all'
    ? 'Nothing in this department matches that search.'
    : 'No saved knowledge in this department yet.';

  function renderCard(node: KGNode) {
    const owner = normalizeDepartment(node.team);
    const meta = DEPARTMENT_META[owner];
    const shared = isSharedNode(node.id, graph.nodes, graph.edges);

    return (
      <button key={node.id} className="library-knowledge-card" onClick={() => onSelect(node.id)}>
        <div className="library-card-badges">
          <span className="department-badge" style={{ '--department-color': meta.color, '--department-soft': meta.soft } as CSSProperties}>
            <i /> {owner}
          </span>
          <span style={tagStyle(color.brandSoft, color.brandText)}>{node.type.replace('_', ' ')}</span>
          {shared && <span className="shared-badge"><i /><i /> Shared connection</span>}
          <span className="library-status" style={tagStyle(statusSoft[node.status] ?? color.surface2, statusText[node.status] ?? color.textMuted)}>
            <i style={{ background: color[node.status] }} /> {node.status}
          </span>
        </div>
        <strong className="library-card-title">{node.label}</strong>
        <span className="library-card-copy">
          {node.content.slice(0, 130)}{node.content.length > 130 ? '…' : ''}
        </span>
        <span className="library-card-byline">Saved by {node.author ?? 'your team'} · {owner}</span>
      </button>
    );
  }

  return (
    <div className="department-library" style={{ fontFamily: font.family }}>
      <div style={heroStyle}>
        <div>
          <span className="eyebrow">One company memory</span>
          <h1 style={heroTitleStyle}>Knowledge library</h1>
          <p style={heroSubStyle}>
            Browse reusable knowledge by the department that owns it, or open Shared to see ideas connecting teams.
          </p>
        </div>
      </div>

      <div className="library-department-tabs" aria-label="Filter knowledge by department">
        <button className={department === 'all' ? 'is-active' : ''} onClick={() => setDepartment('all')} aria-pressed={department === 'all'}>
          <BrandMark className="company-tab-mark" size={22} /><span><strong>All departments</strong><small>{graph.nodes.filter((node) => ASSET_TYPES.includes(node.type) && node.status !== 'superseded').length}</small></span>
        </button>
        {DEPARTMENTS.map((name) => (
          <button
            key={name}
            className={department === name ? 'is-active' : ''}
            onClick={() => setDepartment(name)}
            aria-pressed={department === name}
            style={{ '--department-color': DEPARTMENT_META[name].color } as CSSProperties}
          >
            <span className="department-dot" /><span><strong>{name}</strong><small>{allGrouped[name].length}</small></span>
          </button>
        ))}
        <button className={`shared-tab${department === 'shared' ? ' is-active' : ''}`} onClick={() => setDepartment('shared')} aria-pressed={department === 'shared'}>
          <span className="shared-lens-mark" aria-hidden="true"><i /><i /></span><span><strong>Shared</strong><small>{sharedCount}</small></span>
        </button>
      </div>

      <div className="library-tools">
        <div className="library-search-wrap">
          <span aria-hidden="true">⌕</span>
          <input
            aria-label="Search the library"
            style={inputStyle}
            placeholder="Search knowledge, people or departments…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div>
          <span className="library-filter-label">Knowledge type</span>
          <div className="library-type-filters">
            {typeChips.map(({ value, label }) => (
              <button
                key={value}
                onClick={() => setTypeFilter(value)}
                aria-pressed={typeFilter === value}
                className={typeFilter === value ? 'is-active' : ''}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {assets.length === 0 && <div className="library-empty">{emptyMessage}</div>}

      {department === 'all' ? (
        <div className="library-department-groups">
          {DEPARTMENTS.map((name) => {
            const items = grouped[name];
            if (items.length === 0) return null;
            const meta = DEPARTMENT_META[name];
            return (
              <section key={name} className="library-department-section" style={{ '--department-color': meta.color } as CSSProperties}>
                <header>
                  <span className="department-dot" />
                  <div><h2>{name}</h2><p>{meta.description}</p></div>
                  <strong>{items.length} {items.length === 1 ? 'item' : 'items'}</strong>
                </header>
                <div className="library-card-grid">{items.map(renderCard)}</div>
              </section>
            );
          })}
        </div>
      ) : assets.length > 0 ? (
        <section className="library-department-section library-single-section" style={{
          '--department-color': department === 'shared' ? '#178d91' : DEPARTMENT_META[department].color,
        } as CSSProperties}>
          <header>
            <span className={department === 'shared' ? 'shared-lens-mark' : 'department-dot'} aria-hidden="true">
              {department === 'shared' && <><i /><i /></>}
            </span>
            <div>
              <h2>{department === 'shared' ? 'Shared across departments' : department}</h2>
              <p>{department === 'shared' ? 'Knowledge with useful connections to more than one team' : DEPARTMENT_META[department].description}</p>
            </div>
            <strong>{assets.length} {assets.length === 1 ? 'item' : 'items'}</strong>
          </header>
          <div className="library-card-grid">{assets.map(renderCard)}</div>
        </section>
      ) : null}
    </div>
  );
}
