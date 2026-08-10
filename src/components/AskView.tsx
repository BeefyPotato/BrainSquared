'use client';

import { useEffect, useMemo, useState } from 'react';
import type { KGEdge, KGNode } from '@/lib/types';
import { ASSET_TYPES } from '@/lib/types';
import { IconArrowUpRight, IconBook, IconLink, IconSpinner } from '@/components/icons';

const SUGGESTIONS = [
  'What should I reuse for a retail market-entry study?',
  'Which workflows need a senior review?',
  'What has the Strategy team learned recently?',
  'Show me the most trusted client research prompt.',
];

type TaskResult = { answer: string; nodeIds: string[] };

function localResult(question: string, graph: { nodes: KGNode[]; edges: KGEdge[] }): TaskResult {
  const terms = question.toLocaleLowerCase().split(/\W+/).filter((term) => term.length > 3);
  const assets = graph.nodes.filter((node) => ASSET_TYPES.includes(node.type) && node.status === 'approved');
  const ranked = assets
    .map((node) => ({
      node,
      score: terms.reduce((score, term) => {
        const haystack = `${node.label} ${node.content} ${node.context} ${node.team ?? ''}`.toLocaleLowerCase();
        return score + (haystack.includes(term) ? 1 : 0);
      }, 0),
    }))
    .sort((a, b) => b.score - a.score || a.node.label.localeCompare(b.node.label));
  const selected = ranked.slice(0, 3).map(({ node }) => node.id);
  return {
    answer: selected.length
      ? 'I found a few trusted pieces of company knowledge that can give you a strong starting point. Open their connections to see who created them, why they worked, and what standards they follow.'
      : 'Your company memory is ready to explore. Add more conversations and notes to make future answers richer.',
    nodeIds: selected,
  };
}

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
  const [result, setResult] = useState<TaskResult | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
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

  async function ask(value = question) {
    const clean = value.trim();
    if (!clean || busy) return;
    setQuestion(clean);
    setBusy(true);
    setResult(null);
    remember(clean);

    if (dataMode !== 'live') {
      window.setTimeout(() => {
        setResult(localResult(clean, graph));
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
      const json = await response.json();
      setResult(json.ok ? json : localResult(clean, graph));
    } catch {
      setResult(localResult(clean, graph));
    } finally {
      setBusy(false);
    }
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
    <div className="ask-page">
      <section className="ask-hero">
        <div className="ask-orbit ask-orbit-left" aria-hidden="true" />
        <div className="ask-orbit ask-orbit-right" aria-hidden="true" />
        <div className="ask-kicker"><span /> Company memory is ready</div>
        <h1>What&apos;s on your mind?</h1>
        <p>
          BrainSquared connects your question to the prompts, workflows and lessons your company has already proven.
        </p>

        <div className="ask-box">
          <span className="ask-box-mark" aria-hidden="true">B²</span>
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

      {busy && (
        <section className="answer-loading" aria-live="polite">
          <div className="answer-pulse" />
          <div><strong>Looking through company memory…</strong><span>Connecting trusted knowledge and its history.</span></div>
        </section>
      )}

      {result && (
        <section className="answer-section" aria-live="polite">
          <div className="answer-heading">
            <div className="answer-mark">B²</div>
            <div><span className="eyebrow">BrainSquared answered</span><h2>A helpful place to begin</h2></div>
          </div>
          <p className="answer-copy">{result.answer}</p>
          <div className="answer-grid">
            {result.nodeIds.map((id) => {
              const node = graph.nodes.find((candidate) => candidate.id === id);
              if (!node) return null;
              return (
                <article className="answer-card" key={id}>
                  <div className="answer-card-meta"><span>{node.type.replace('_', ' ')}</span><span className={`status-${node.status}`}>{node.status}</span></div>
                  <h3>{node.label}</h3>
                  <p>{node.context || node.content}</p>
                  <button onClick={() => showConnections(id)}>Show connections <IconArrowUpRight size={14} /></button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {recent.length > 0 && (
        <section className="recent-section">
          <div className="section-heading-row"><div><span className="eyebrow">On this device</span><h2>Recent questions</h2></div><button onClick={clearRecent}>Clear</button></div>
          <div className="recent-list">
            {recent.map((item) => <button key={item} onClick={() => void ask(item)}><span>↻</span>{item}</button>)}
          </div>
        </section>
      )}
    </div>
  );
}
