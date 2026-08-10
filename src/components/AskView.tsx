'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ConversationView from '@/components/ConversationView';
import BrandMark from '@/components/BrandMark';
import { IconArrowUpRight, IconBook, IconLink, IconSpinner } from '@/components/icons';
import {
  beginConversationTurn,
  buildLocalTaskResult,
  failConversationTurn,
  resolveConversationTurn,
  type ConversationEntry,
  type TaskResult,
} from '@/lib/conversation';
import type { KGEdge, KGNode } from '@/lib/types';
import { ASSET_TYPES } from '@/lib/types';

const SUGGESTIONS = [
  'What should I reuse for a retail market-entry study?',
  'Which workflows need a senior review?',
  'What has the Customer team learned recently?',
  'Show me the most trusted client research prompt.',
];

export default function AskView({
  graph,
  dataMode,
  onHighlight,
}: {
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  dataMode: 'loading' | 'live' | 'demo';
  onHighlight: (ids: string[]) => void;
}) {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState<ConversationEntry[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const turnCounter = useRef(0);
  const conversationMode = entries.length > 0;
  const knowledgeCount = useMemo(
    () => graph.nodes.filter((node) => ASSET_TYPES.includes(node.type) && node.status !== 'superseded').length,
    [graph.nodes],
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      try {
        const stored = JSON.parse(window.localStorage.getItem('brainsquared:recent-questions') ?? '[]');
        if (Array.isArray(stored)) setRecent(stored.filter((item): item is string => typeof item === 'string').slice(0, 5));
      } catch {
        setRecent([]);
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  function remember(value: string) {
    const next = [value, ...recent.filter((item) => item !== value)].slice(0, 5);
    setRecent(next);
    try { window.localStorage.setItem('brainsquared:recent-questions', JSON.stringify(next)); } catch { /* local history is optional */ }
  }

  function resolveLocally(clean: string, turnId: string) {
    try {
      const result = buildLocalTaskResult(clean, graph);
      setEntries((current) => resolveConversationTurn(current, turnId, result));
    } catch {
      setEntries((current) => failConversationTurn(current, turnId));
    }
  }

  async function ask(value = question) {
    const clean = value.trim();
    if (!clean || busy) return;

    turnCounter.current += 1;
    const turnId = `turn-${turnCounter.current}`;
    setEntries((current) => beginConversationTurn(current, turnId, clean));
    setQuestion('');
    setBusy(true);
    remember(clean);

    if (dataMode !== 'live') {
      window.setTimeout(() => {
        resolveLocally(clean, turnId);
        setBusy(false);
      }, 420);
      return;
    }

    try {
      const response = await fetch('/api/task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: clean }),
      });
      const json = await response.json() as Partial<TaskResult> & { ok?: boolean };
      if (json.ok && typeof json.answer === 'string' && Array.isArray(json.nodeIds)) {
        setEntries((current) => resolveConversationTurn(current, turnId, {
          answer: json.answer as string,
          nodeIds: json.nodeIds as string[],
        }));
      } else {
        resolveLocally(clean, turnId);
      }
    } catch {
      resolveLocally(clean, turnId);
    } finally {
      setBusy(false);
    }
  }

  function retry(failedQuestion: string) {
    void ask(failedQuestion);
  }

  function newConversation() {
    if (busy) return;
    setEntries([]);
    setQuestion('');
    setBusy(false);
    turnCounter.current = 0;
  }

  function showConnections(id: string) {
    const around = graph.edges
      .filter((edge) => edge.from_node === id || edge.to_node === id)
      .flatMap((edge) => [edge.from_node, edge.to_node]);
    onHighlight([...new Set([id, ...around])]);
  }

  function clearRecent() {
    setRecent([]);
    try { window.localStorage.removeItem('brainsquared:recent-questions'); } catch { /* local history is optional */ }
  }

  return (
    <div className={`ask-page${conversationMode ? ' is-conversation' : ''}`}>
      {conversationMode ? (
        <ConversationView
          entries={entries}
          graph={graph}
          draft={question}
          busy={busy}
          knowledgeCount={knowledgeCount}
          onDraftChange={setQuestion}
          onSubmit={() => void ask()}
          onRetry={retry}
          onNewConversation={newConversation}
          onShowConnections={showConnections}
        />
      ) : (
        <>
          <section className="ask-hero">
            <div className="ask-orbit ask-orbit-left" aria-hidden="true" />
            <div className="ask-orbit ask-orbit-right" aria-hidden="true" />
            <div className="ask-kicker"><span /> Company memory is ready</div>
            <h1>What&apos;s on your mind?</h1>
            <p>
              BrainSquared connects your question to the prompts, workflows and lessons your company has already proven.
            </p>

            <div className="ask-box">
              <BrandMark className="ask-box-mark" />
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') void ask(); }}
                placeholder="Ask BrainSquared anything about how your company works…"
                aria-label="Ask BrainSquared"
              />
              <button onClick={() => void ask()} disabled={!question.trim() || busy} aria-label="Ask question">
                {busy ? <IconSpinner size={18} /> : <span aria-hidden="true">↑</span>}
              </button>
            </div>

            <div className="ask-meta">
              <span><IconBook size={14} /> {knowledgeCount} trusted knowledge items</span>
              <span><IconLink size={14} /> Answers include their connections</span>
            </div>
          </section>

          <section className="starter-section">
            <div className="section-heading-row">
              <div>
                <span className="eyebrow">Try asking</span>
                <h2>Start with something useful</h2>
              </div>
            </div>
            <div className="starter-grid">
              {SUGGESTIONS.map((suggestion, index) => (
                <button key={suggestion} onClick={() => void ask(suggestion)} className="starter-card">
                  <span className={`starter-icon starter-icon-${index + 1}`} aria-hidden="true">
                    {index === 0 ? '↗' : index === 1 ? '✓' : index === 2 ? '✦' : '⌕'}
                  </span>
                  <span>{suggestion}</span>
                  <IconArrowUpRight size={16} className="starter-arrow" />
                </button>
              ))}
            </div>
          </section>

          {recent.length > 0 && (
            <section className="recent-section">
              <div className="section-heading-row">
                <div><span className="eyebrow">On this device</span><h2>Recent questions</h2></div>
                <button onClick={clearRecent}>Clear</button>
              </div>
              <div className="recent-list">
                {recent.map((item) => <button key={item} onClick={() => void ask(item)}><span>↻</span>{item}</button>)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
