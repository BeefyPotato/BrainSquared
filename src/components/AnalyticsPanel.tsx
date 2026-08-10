'use client';

import { useEffect, useMemo, useState } from 'react';
import { ASSET_TYPES, type AnalyticsSummary, type KGEdge, type KGNode } from '@/lib/types';
import { IconAlertTriangle, IconSpinner } from '@/components/icons';
import { cardHeadStyle, cardStyle, color, font, heroStyle, heroSubStyle, heroTitleStyle, radius, space } from '@/components/theme';

function Bars({ data }: { data: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(data));
  const entries = Object.entries(data);
  if (!entries.length) return <p style={{ fontSize: 13, color: color.textFaint, margin: 0 }}>No data yet.</p>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {entries.map(([label, value]) => (
        <div key={label} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 28px', alignItems: 'center', gap: 10, fontSize: 13 }}>
          <span style={{ color: color.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textTransform: 'capitalize' }}>{label}</span>
          <div style={{ height: 9, background: '#e8f1ef', borderRadius: radius.pill, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${(value / max) * 100}%`, background: 'linear-gradient(90deg,#08aeb1,#62d2c8)', borderRadius: radius.pill }} />
          </div>
          <span style={{ color: color.text, fontWeight: 700, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        </div>
      ))}
    </div>
  );
}

function summarizeGraph(graph: { nodes: KGNode[]; edges: KGEdge[] }): AnalyticsSummary {
  const assets = graph.nodes.filter((node) => ASSET_TYPES.includes(node.type) && node.status !== 'superseded');
  const assetsByType: Record<string, number> = {};
  const assetsByTeam: Record<string, number> = {};
  assets.forEach((node) => {
    const type = node.type.replace('_', ' ');
    assetsByType[type] = (assetsByType[type] ?? 0) + 1;
    const team = node.team ?? 'Shared knowledge';
    assetsByTeam[team] = (assetsByTeam[team] ?? 0) + 1;
  });
  const presentTypes = new Set(assets.map((node) => node.type));
  return {
    assetsByType,
    assetsByTeam,
    mergeCount: graph.nodes.filter((node) => node.type === 'agent_action' && node.label.toLocaleLowerCase().includes('merge')).length,
    flagCount: assets.filter((node) => node.status === 'flagged').length,
    gaps: ASSET_TYPES
      .filter((type) => !presentTypes.has(type))
      .map((type) => `No ${type.replace('_', ' ')} knowledge has been captured yet.`),
  };
}

export default function AnalyticsPanel({ graph }: { graph?: { nodes: KGNode[]; edges: KGEdge[] } }) {
  const [remote, setRemote] = useState<AnalyticsSummary | null>(null);
  const local = useMemo(() => graph ? summarizeGraph(graph) : null, [graph]);

  useEffect(() => {
    if (graph) return;
    fetch('/api/analytics')
      .then((response) => response.json())
      .then(setRemote)
      .catch(() => setRemote(null));
  }, [graph]);

  const analytics = local ?? remote;
  if (!analytics) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: color.textMuted, fontFamily: font.family }}>
        <IconSpinner size={14} /> Looking for patterns…
      </div>
    );
  }

  const stats = [
    { label: 'Knowledge you can reuse', value: Object.values(analytics.assetsByType).reduce((sum, count) => sum + count, 0) },
    { label: 'Duplicates brought together', value: analytics.mergeCount },
    { label: 'Items needing attention', value: analytics.flagCount },
  ];

  return (
    <div style={{ fontFamily: font.family }}>
      <div style={heroStyle}>
        <div>
          <h1 style={heroTitleStyle}>Company knowledge insights</h1>
          <p style={heroSubStyle}>See what is growing, what teams can reuse, and where useful knowledge is still missing.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: space.xl }}>
        {stats.map((stat) => (
          <div key={stat.label} style={{ ...cardStyle, padding: '17px 18px' }}>
            <div style={{ fontSize: 29, fontWeight: 800, color: color.text, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums' }}>{stat.value}</div>
            <div style={{ fontSize: 12.5, color: color.textMuted, marginTop: 4 }}>{stat.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginBottom: space.xl }}>
        <section style={cardStyle}>
          <div style={cardHeadStyle}><div><strong style={{ fontSize: 14, display: 'block' }}>What is growing</strong><small style={{ fontSize: 12, color: color.textMuted }}>The kinds of knowledge your company keeps.</small></div></div>
          <div style={{ padding: 16 }}><Bars data={analytics.assetsByType} /></div>
        </section>
        <section style={cardStyle}>
          <div style={cardHeadStyle}><div><strong style={{ fontSize: 14, display: 'block' }}>What teams can reuse</strong><small style={{ fontSize: 12, color: color.textMuted }}>Where useful knowledge is being shared.</small></div></div>
          <div style={{ padding: 16 }}><Bars data={analytics.assetsByTeam} /></div>
        </section>
      </div>

      <section style={cardStyle}>
        <div style={cardHeadStyle}><div><strong style={{ fontSize: 14, display: 'block' }}>Where knowledge is missing</strong><small style={{ fontSize: 12, color: color.textMuted }}>Useful areas BrainSquared has not learned about yet.</small></div></div>
        <div style={{ padding: 16 }}>
          {!analytics.gaps.length && <p style={{ fontSize: 13, color: color.textMuted, margin: 0 }}>No obvious gaps detected in this snapshot.</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {analytics.gaps.map((gap) => (
              <div key={gap} style={{ display: 'grid', gridTemplateColumns: '32px 1fr', gap: 11, alignItems: 'start' }}>
                <span style={{ width: 32, height: 32, borderRadius: radius.sm, display: 'grid', placeItems: 'center', background: 'rgba(234,179,8,0.16)', color: '#854d0e' }}><IconAlertTriangle size={15} /></span>
                <span style={{ fontSize: 13, color: color.text, lineHeight: 1.55, paddingTop: 6 }}>{gap}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
