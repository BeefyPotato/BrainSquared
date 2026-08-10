'use client';

import { useState } from 'react';
import { ASSET_TYPES, type KGEdge, type KGNode } from '@/lib/types';
import { IconClose, IconEdit, IconSave, IconSpinner } from '@/components/icons';
import ConnectionTrail from '@/components/ConnectionTrail';
import { getRoleCapabilities, type DemoRole } from '@/lib/access';
import {
  color,
  font,
  inputStyle,
  primaryButtonStyle,
  radius,
  secondaryButtonStyle,
  shadow,
  space,
  statusSoft,
  statusText,
  tagStyle,
} from '@/components/theme';

export default function NodeDrawer({ graph, nodeId, onClose, onJump, role, dataMode, onDemoEdit }: {
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  nodeId: string;
  onClose: () => void;
  onJump: (id: string) => void;
  role: DemoRole;
  dataMode: 'loading' | 'live' | 'demo';
  onDemoEdit: (input: { nodeId: string; content: string; context: string; editor: string }) => string | null;
}) {
  const node = graph.nodes.find((candidate) => candidate.id === nodeId);
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(node?.content ?? '');
  const [context, setContext] = useState(node?.context ?? '');
  const [editor, setEditor] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!node) return null;
  const editable = ASSET_TYPES.includes(node.type) && node.status !== 'superseded';
  const canEdit = getRoleCapabilities(role).canEdit;

  async function save() {
    setError('');
    if (!content.trim() || !editor.trim()) {
      setError('Add the knowledge and your name before saving.');
      return;
    }
    if (dataMode !== 'live') {
      const createdId = onDemoEdit({ nodeId, content, context, editor });
      if (!createdId) {
        setError('This knowledge could not be updated. It may already have a newer version.');
        return;
      }
      setEditing(false);
      onJump(createdId);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nodeId, content, context, editor }),
      });
      const json = await response.json();
      if (!response.ok) {
        setError('This knowledge could not be updated. Please try again.');
        return;
      }
      if (json.ok && json.createdNodeIds?.[0]) {
        setEditing(false);
        onJump(json.createdNodeIds[0]);
      }
    } catch {
      setError('This knowledge could not be updated. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside
      className="node-drawer"
      style={{
        position: 'absolute', right: 16, top: 16, bottom: 16, width: 370, zIndex: 20,
        background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.xl,
        boxShadow: shadow.lg, padding: space.xl, overflowY: 'auto', fontFamily: font.family,
      }}
    >
      <button
        onClick={onClose}
        aria-label="Close details"
        style={{
          float: 'right', background: color.surface2, border: `1px solid ${color.border}`, color: color.textFaint,
          width: 30, height: 30, borderRadius: radius.sm, display: 'grid', placeItems: 'center',
        }}
      >
        <IconClose size={15} />
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span className="drawer-label">{node.type.replace('_', ' ')}</span>
        <span style={tagStyle(statusSoft[node.status] ?? color.surface2, statusText[node.status] ?? color.textMuted)}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: color[node.status] }} />
          {node.status}
        </span>
      </div>

      <h2 style={{ fontSize: 19, fontWeight: 760, margin: '0 34px 17px 0', color: color.text, lineHeight: 1.28, letterSpacing: '-0.025em' }}>
        {node.label}
      </h2>

      {editing ? (
        <div style={{ marginBottom: 18 }}>
          <label htmlFor="drawer-knowledge" className="drawer-label" style={{ display: 'block', marginBottom: 6 }}>The knowledge</label>
          <textarea
            id="drawer-knowledge"
            style={{ ...inputStyle, height: 120, resize: 'vertical', marginBottom: 12, lineHeight: 1.5 }}
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />
          <label htmlFor="drawer-context" className="drawer-label" style={{ display: 'block', marginBottom: 6 }}>Why this matters</label>
          <textarea
            id="drawer-context"
            style={{ ...inputStyle, height: 78, resize: 'vertical', marginBottom: 12, lineHeight: 1.5 }}
            value={context}
            onChange={(event) => setContext(event.target.value)}
          />
          <label htmlFor="drawer-editor" className="drawer-label" style={{ display: 'block', marginBottom: 6 }}>Your name</label>
          <input id="drawer-editor" style={{ ...inputStyle, marginBottom: 12 }} placeholder="Your name" value={editor} onChange={(event) => setEditor(event.target.value)} />
          <button onClick={() => void save()} disabled={busy} style={{ ...primaryButtonStyle(busy), width: '100%', marginBottom: 8 }}>
            {busy ? <IconSpinner size={13} /> : <IconSave size={13} />}
            {busy ? 'Saving and checking…' : 'Save as a new version'}
          </button>
          <button onClick={() => setEditing(false)} style={{ ...secondaryButtonStyle, width: '100%' }}>Cancel</button>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <p style={{ fontSize: 10.5, color: color.textFaint, lineHeight: 1.5, marginTop: 8 }}>
            The old version stays viewable, and the AI librarians check your change against company standards.
          </p>
        </div>
      ) : (
        <>
          {node.content && (
            <section className="drawer-section">
              <div className="drawer-label">The knowledge</div>
              <p>{node.content}</p>
            </section>
          )}

          {node.context && (
            <section className="drawer-context">
              <div className="drawer-label">Why this matters</div>
              <p>{node.context}</p>
            </section>
          )}

          {(node.author || node.source) && (
            <div className="drawer-byline">
              {node.author ? `Created by ${node.author}` : 'Creator not recorded'}
              {node.source ? ` · from ${node.source.name}` : ''}
            </div>
          )}

          {editable && canEdit && (
            <button className="drawer-edit-button" onClick={() => setEditing(true)}>
              <IconEdit size={13} /> Improve this knowledge
            </button>
          )}
          {editable && !canEdit && (
            <p className="permission-notice">C-Suite approval is required to edit company knowledge.</p>
          )}
        </>
      )}

      <ConnectionTrail nodeId={nodeId} nodes={graph.nodes} edges={graph.edges} onJump={onJump} />
    </aside>
  );
}
