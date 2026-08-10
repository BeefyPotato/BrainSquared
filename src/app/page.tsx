'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ROLE_STORAGE_KEY,
  canAccessView,
  normalizeDemoRole,
  type DemoRole,
} from '@/lib/access';
import { ASSET_TYPES, type KGEdge, type KGNode } from '@/lib/types';
import { getGraph, supabase } from '@/lib/supabase';
import LivingThoughtIntro from '@/components/LivingThoughtIntro';
import AppShell, { type AppView } from '@/components/AppShell';
import AskView from '@/components/AskView';
import MemoryMapView from '@/components/MemoryMapView';
import CapturePanel from '@/components/CapturePanel';
import CouncilLog from '@/components/CouncilLog';
import AnalyticsPanel from '@/components/AnalyticsPanel';
import LibraryPanel from '@/components/LibraryPanel';

type GraphData = { nodes: KGNode[]; edges: KGEdge[] };
type DataMode = 'loading' | 'live' | 'demo';

const HAS_LIVE_CONFIG = process.env.NEXT_PUBLIC_USE_FALLBACK !== '1'
  && Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export default function Home() {
  const [showIntro, setShowIntro] = useState(true);
  const [graph, setGraph] = useState<GraphData>({ nodes: [], edges: [] });
  const [dataMode, setDataMode] = useState<DataMode>('loading');
  const [view, setView] = useState<AppView>('ask');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [role, setRole] = useState<DemoRole>('employee');

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      try { setRole(normalizeDemoRole(window.localStorage.getItem(ROLE_STORAGE_KEY))); } catch { setRole('employee'); }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  const loadDemoGraph = useCallback(async () => {
    const response = await fetch('/fallback-snapshot.json');
    const snapshot = await response.json() as GraphData;
    setGraph(snapshot);
    setDataMode('demo');
  }, []);

  const refetch = useCallback(async () => {
    if (!HAS_LIVE_CONFIG) {
      await loadDemoGraph();
      return;
    }
    try {
      const liveGraph = await getGraph();
      if (!liveGraph.nodes.length) {
        await loadDemoGraph();
        return;
      }
      setGraph(liveGraph);
      setDataMode('live');
    } catch {
      await loadDemoGraph();
    }
  }, [loadDemoGraph]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void refetch(); });
    if (!HAS_LIVE_CONFIG) return () => window.cancelAnimationFrame(frame);

    const channel = supabase
      .channel('brainsquared-memory')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nodes' }, () => { void refetch(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'edges' }, () => { void refetch(); })
      .subscribe();

    return () => {
      window.cancelAnimationFrame(frame);
      void supabase.removeChannel(channel);
    };
  }, [refetch]);

  const counts = useMemo(() => ({
    knowledge: graph.nodes.filter((node) => ASSET_TYPES.includes(node.type) && node.status !== 'superseded').length,
    actions: graph.nodes.filter((node) => node.type === 'agent_action').length,
  }), [graph.nodes]);
  const pendingCount = useMemo(
    () => graph.nodes.filter((node) => ASSET_TYPES.includes(node.type) && node.status === 'pending').length,
    [graph.nodes],
  );

  function changeRole(nextRole: DemoRole) {
    setRole(nextRole);
    try { window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole); } catch { /* device preference is optional */ }
    if (!canAccessView(nextRole, view)) setView('ask');
  }

  const highlightAndShow = useCallback((ids: string[]) => {
    setHighlightIds(ids);
    setSelectedNodeId(ids[0] ?? null);
    setView('map');
  }, []);

  const openNode = useCallback((id: string) => {
    setSelectedNodeId(id);
    setView('map');
  }, []);

  return (
    <>
      {showIntro && <LivingThoughtIntro onComplete={() => setShowIntro(false)} />}
      <div className={showIntro ? 'dashboard-behind-intro' : 'dashboard-enter'}>
        <AppShell
          activeView={view}
          onViewChange={setView}
          counts={counts}
          dataMode={dataMode}
          role={role}
          pendingCount={pendingCount}
          onRoleChange={changeRole}
        >
          {view === 'ask' && <AskView graph={graph} dataMode={dataMode} onHighlight={highlightAndShow} />}

          {view === 'map' && (
            <MemoryMapView
              graph={graph}
              selectedNodeId={selectedNodeId}
              onSelectNode={setSelectedNodeId}
              initialHighlightIds={highlightIds}
              onClearHighlight={() => setHighlightIds([])}
            />
          )}

          {view === 'library' && <div className="standard-page"><LibraryPanel graph={graph} onSelect={openNode} /></div>}
          {view === 'capture' && <div className="standard-page"><CapturePanel onDone={refetch} /></div>}
          {view === 'librarians' && canAccessView(role, 'librarians') && <div className="standard-page"><CouncilLog graph={graph} onHighlight={highlightAndShow} /></div>}
          {view === 'insights' && <div className="standard-page"><AnalyticsPanel graph={graph} /></div>}
        </AppShell>
      </div>
    </>
  );
}
