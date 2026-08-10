'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { IconArrowUpRight, IconBook, IconSpinner } from '@/components/icons';
import BrandMark from '@/components/BrandMark';
import { getRevealWordCount, type ConversationEntry } from '@/lib/conversation';
import type { KGEdge, KGNode } from '@/lib/types';

function subscribeToReducedMotion(callback: () => void) {
  if (typeof window === 'undefined') return () => undefined;
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}

function getReducedMotionSnapshot() {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function useReducedMotion() {
  return useSyncExternalStore(subscribeToReducedMotion, getReducedMotionSnapshot, () => false);
}

function ProgressiveAnswer({ text }: { text: string }) {
  const reducedMotion = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  const words = text.trim().split(/\s+/).filter(Boolean);

  useEffect(() => {
    if (reducedMotion) return;
    const startedAt = performance.now();
    let frame = 0;
    const reveal = (time: number) => {
      const nextElapsed = time - startedAt;
      setElapsed(nextElapsed);
      if (nextElapsed < 900) frame = window.requestAnimationFrame(reveal);
    };
    frame = window.requestAnimationFrame(reveal);
    return () => window.cancelAnimationFrame(frame);
  }, [reducedMotion, text]);

  const visibleCount = getRevealWordCount(words.length, elapsed, reducedMotion);
  return <p className="conversation-answer-copy">{words.slice(0, visibleCount).join(' ')}</p>;
}

export interface ConversationViewProps {
  entries: ConversationEntry[];
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  draft: string;
  busy: boolean;
  knowledgeCount: number;
  onDraftChange: (value: string) => void;
  onSubmit: () => void;
  onRetry: (question: string) => void;
  onNewConversation: () => void;
  onShowConnections: (id: string) => void;
}

export default function ConversationView({
  entries,
  graph,
  draft,
  busy,
  knowledgeCount,
  onDraftChange,
  onSubmit,
  onRetry,
  onNewConversation,
  onShowConnections,
}: ConversationViewProps) {
  const finalEntryRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    finalEntryRef.current?.scrollIntoView({
      block: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [entries.length, reducedMotion]);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <section className="conversation-workspace" aria-label="BrainSquared conversation">
      <header className="conversation-header">
        <div className="conversation-title">
          <BrandMark className="conversation-brand-mark" size={36} />
          <div>
            <span>BrainSquared</span>
            <strong>Conversation</strong>
          </div>
        </div>
        <div className="conversation-header-actions">
          <span className="conversation-memory-count"><IconBook size={14} /> {knowledgeCount} trusted items</span>
          <button type="button" className="conversation-new-button" onClick={onNewConversation} disabled={busy}>
            New conversation
          </button>
        </div>
      </header>

      <div className="conversation-messages" role="log" aria-live="polite" aria-relevant="additions text">
        <div className="conversation-thread">
          {entries.map((entry, index) => {
            const isFinal = index === entries.length - 1;
            if (entry.role === 'user') {
              return (
                <div
                  key={entry.id}
                  ref={isFinal ? finalEntryRef : undefined}
                  className="conversation-entry conversation-user-row"
                >
                  <p className="conversation-user-bubble">{entry.text}</p>
                </div>
              );
            }

            const sources = entry.nodeIds
              .map((id) => graph.nodes.find((node) => node.id === id))
              .filter((node): node is KGNode => Boolean(node));

            return (
              <div
                key={entry.id}
                ref={isFinal ? finalEntryRef : undefined}
                className={`conversation-entry conversation-assistant-row is-${entry.state}`}
              >
                <BrandMark className="conversation-avatar" size={34} />
                <div className="conversation-assistant-content">
                  <div className="conversation-speaker">BrainSquared</div>
                  {entry.state === 'thinking' && (
                    <div className="conversation-thinking">
                      <span className="thinking-dots" aria-hidden="true"><i /><i /><i /></span>
                      <span>{entry.text}</span>
                    </div>
                  )}
                  {entry.state === 'error' && (
                    <div className="conversation-error">
                      <p>{entry.text}</p>
                      {entry.question && (
                        <button type="button" onClick={() => onRetry(entry.question as string)}>Retry</button>
                      )}
                    </div>
                  )}
                  {entry.state === 'ready' && (
                    <>
                      <ProgressiveAnswer text={entry.text} />
                      {sources.length > 0 ? (
                        <div className="conversation-sources" aria-label="Connected company knowledge">
                          {sources.map((node) => (
                            <article className="conversation-source-card" key={node.id}>
                              <div className="conversation-source-meta">
                                <span>{node.type.replace('_', ' ')}</span>
                                <span className={`status-${node.status}`}>{node.status}</span>
                              </div>
                              <h3>{node.label}</h3>
                              <p>{node.context || node.content}</p>
                              <button type="button" onClick={() => onShowConnections(node.id)}>
                                Show connections <IconArrowUpRight size={14} />
                              </button>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <p className="conversation-no-sources">No connected knowledge was available for this answer yet.</p>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <footer className="conversation-composer-area">
        <form className="conversation-composer" onSubmit={submit}>
          <BrandMark className="conversation-composer-mark" size={34} />
          <input
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            placeholder="Ask a follow-up question…"
            aria-label="Ask a follow-up question"
          />
          <button type="submit" disabled={!draft.trim() || busy} aria-label="Send question">
            {busy ? <IconSpinner size={18} /> : <span aria-hidden="true">↑</span>}
          </button>
        </form>
        <p>Answers connect back to trusted company knowledge.</p>
      </footer>
    </section>
  );
}
