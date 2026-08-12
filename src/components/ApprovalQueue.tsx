'use client';

import { useState } from 'react';
import type { KGNode } from '@/lib/types';

export interface ApprovalQueueProps {
  pending: KGNode[];
  canDecide: boolean;
  dataMode: 'loading' | 'live' | 'demo';
  onDecision: (nodeId: string, decision: 'approve' | 'needs_changes') => string | null;
}

export default function ApprovalQueue({ pending, canDecide, dataMode, onDecision }: ApprovalQueueProps) {
  const [error, setError] = useState('');

  function decide(nodeId: string, decision: 'approve' | 'needs_changes') {
    const nextError = onDecision(nodeId, decision);
    setError(nextError ?? '');
  }

  return (
    <section id="approval-queue" className="approval-queue">
      <header>
        <div><span className="eyebrow">C-Suite workspace</span><h2>Waiting for approval</h2></div>
        <span className="approval-count">{pending.length} pending</span>
      </header>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {pending.length === 0 ? (
        <p className="approval-empty">Nothing is waiting for approval.</p>
      ) : (
        <div className="approval-list">
          {pending.map((node) => (
            <article className="approval-card" key={node.id}>
              <div className="approval-card-copy">
                <div className="approval-meta"><span>{node.type.replace('_', ' ')}</span><span>{node.team ?? 'Back Office'}</span></div>
                <h3>{node.label}</h3>
                <p>{node.context || node.content}</p>
              </div>
              {dataMode === 'demo' && canDecide && (
                <div className="approval-actions">
                  <button className="approval-approve" onClick={() => decide(node.id, 'approve')}>Approve</button>
                  <button className="approval-needs-changes" onClick={() => decide(node.id, 'needs_changes')}>Needs changes</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {dataMode === 'live' && (
        <p className="approval-live-note">Manual approval will be available after secure sign-in is connected.</p>
      )}
    </section>
  );
}
