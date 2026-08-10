'use client';
import { useRef, useState } from 'react';
import type { SourceKind, PipelineResult } from '@/lib/types';
import { DEPARTMENTS, DEPARTMENT_META, type Department } from '@/lib/departments';
import { IconMessage, IconHash, IconFileText, IconNote, IconUpload, IconSpinner, IconCheck, IconAlertTriangle, IconEdit, IconLayers, IconShield } from '@/components/icons';
import { cardHeadStyle, cardStyle, color, font, heroStyle, heroSubStyle, heroTitleStyle, inputStyle, primaryButtonStyle, radius, space, tagStyle } from '@/components/theme';

const KINDS: { v: SourceKind; l: string; hint: string; icon: typeof IconMessage }[] = [
  { v: 'claude_conversation', l: 'Claude conversation', hint: 'Exported chat', icon: IconMessage },
  { v: 'chatgpt_export', l: 'ChatGPT export', hint: 'Exported chat', icon: IconMessage },
  { v: 'slack_thread', l: 'Slack thread', hint: 'Decision / lesson', icon: IconHash },
  { v: 'config_file', l: 'Agent config', hint: 'Workflow / settings', icon: IconFileText },
  { v: 'manual', l: 'Notes / other', hint: 'Free text', icon: IconNote },
];

const COUNCIL_STEPS: { icon: typeof IconEdit; c: string; title: string; text: string }[] = [
  { icon: IconEdit, c: '#6d28d9', title: 'Scribe finds the useful parts', text: 'Pulls out reusable prompts, workflows and lessons — including why they worked.' },
  { icon: IconLayers, c: '#a21caf', title: 'Curator connects them', text: 'Spots repeated ideas and links them to what your company already knows.' },
  { icon: IconShield, c: color.brandText, title: 'Auditor checks the rules', text: 'Checks new knowledge against current company standards and explains every decision.' },
];

const LABEL: React.CSSProperties = {
  fontSize: 12, fontWeight: 700, color: color.textMuted, display: 'block', marginBottom: 6,
};

export default function CapturePanel({ onDone, dataMode, onDemoCapture }: {
  onDone: () => void;
  dataMode: 'loading' | 'live' | 'demo';
  onDemoCapture: (input: { text: string; uploader: string; sourceKind: SourceKind; department: Department }) => string | null;
}) {
  const [text, setText] = useState('');
  const [uploader, setUploader] = useState('');
  const [kind, setKind] = useState<SourceKind>('claude_conversation');
  const [department, setDepartment] = useState<Department | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [localResult, setLocalResult] = useState<{ ok: boolean; message: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function submit() {
    if (!text.trim() || !uploader.trim()) return;
    if (!department) {
      setLocalResult({ ok: false, message: 'Choose a department before adding this knowledge.' });
      return;
    }
    setBusy(true); setResult(null); setLocalResult(null);
    if (dataMode !== 'live') {
      const nodeId = onDemoCapture({ text, uploader, sourceKind: kind, department });
      if (nodeId) {
        setText('');
        setDepartment(null);
        setLocalResult({ ok: true, message: 'Added to company memory and waiting for C-Suite approval.' });
      } else {
        setLocalResult({ ok: false, message: 'That knowledge could not be added. Please check the fields and try again.' });
      }
      setBusy(false);
      return;
    }
    try {
      const res = await fetch('/api/ingest', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, uploader, sourceKind: kind, sourceName: `${kind} from ${uploader}`, department }),
      });
      const json: PipelineResult = await res.json();
      setResult(json);
      if (json.ok) { setText(''); setDepartment(null); onDone(); }
    } finally { setBusy(false); }
  }

  function onFile(f: File | undefined) {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setText(String(r.result ?? ''));
    r.readAsText(f);
  }

  return (
    <div style={{ fontFamily: font.family }}>
      <div style={heroStyle}>
        <div>
          <h1 style={heroTitleStyle}>Add knowledge</h1>
          <p style={heroSubStyle}>
            Paste something your team already created. BrainSquared finds what is worth keeping, then connects and checks it for you.
          </p>
        </div>
      </div>

      {/* Source type — card row per the mock */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: space.lg }}>
        {KINDS.map(({ v, l, hint, icon: Icon }) => {
          const selected = kind === v;
          return (
            <button
              key={v}
              onClick={() => setKind(v)}
              aria-pressed={selected}
              style={{
                display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start',
                padding: '12px 13px', borderRadius: radius.md, textAlign: 'left',
                background: color.surface,
                border: `1px solid ${selected ? color.brand : color.border}`,
                boxShadow: selected ? `0 0 0 3px ${color.brandSoft}` : '0 1px 2px rgba(23,50,53,0.04)',
                color: color.text, fontFamily: font.family,
                transition: 'border-color 150ms ease, box-shadow 150ms ease',
              }}
            >
              <span
                style={{
                  width: 32, height: 32, borderRadius: radius.sm, display: 'grid', placeItems: 'center',
                  background: selected ? color.brandSoft : color.surface2,
                  color: selected ? color.brandText : color.textMuted,
                }}
              >
                <Icon size={16} />
              </span>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{l}</span>
              <span style={{ fontSize: 12, color: color.textFaint }}>{hint}</span>
            </button>
          );
        })}
      </div>

      <div className="capture-columns" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.85fr)', gap: 16, alignItems: 'start' }}>
        <section style={cardStyle}>
          <div style={cardHeadStyle}>
            <div>
              <strong style={{ fontSize: 14, display: 'block' }}>Add what you already have</strong>
              <small style={{ fontSize: 12, color: color.textMuted }}>A conversation, decision, lesson or useful setup.</small>
            </div>
            <span style={tagStyle(color.brandSoft, color.brandText)}>{KINDS.find(k => k.v === kind)?.l}</span>
          </div>
          <div style={{ padding: 16 }}>
            <fieldset className="capture-department-fieldset">
              <legend>Which department owns this?</legend>
              <p>Choose where this knowledge should appear in the library and memory map.</p>
              <div className="capture-department-grid">
                {DEPARTMENTS.map((name) => {
                  const selected = department === name;
                  const meta = DEPARTMENT_META[name];
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={selected}
                      className={selected ? 'is-selected' : ''}
                      style={{ '--department-color': meta.color, '--department-soft': meta.soft } as React.CSSProperties}
                      onClick={() => {
                        setDepartment(name);
                        setLocalResult(null);
                      }}
                    >
                      <span aria-hidden="true" />
                      <strong>{name}</strong>
                      {selected && <small>Selected</small>}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label htmlFor="capture-name" style={LABEL}>Your name</label>
            <input
              id="capture-name"
              style={{ ...inputStyle, marginBottom: space.lg }}
              placeholder="e.g. Sarah Chen"
              value={uploader}
              onChange={e => setUploader(e.target.value)}
            />

            <label htmlFor="capture-text" style={LABEL}>Conversation, notes or instructions</label>
            <textarea
              id="capture-text"
              style={{ ...inputStyle, height: 200, resize: 'vertical', marginBottom: 8, lineHeight: 1.55 }}
              placeholder="Paste it here — no tidying needed…"
              value={text}
              onChange={e => setText(e.target.value)}
            />

            <input ref={fileRef} type="file" accept=".txt,.md,.json" onChange={e => onFile(e.target.files?.[0])} style={{ display: 'none' }} />
            <button
              onClick={() => fileRef.current?.click()}
              style={{
                display: 'flex', alignItems: 'center', gap: 7, background: 'transparent', border: 'none',
                color: color.brandText, fontSize: 13, fontWeight: 600, fontFamily: font.family,
                padding: '6px 0', marginBottom: space.lg,
              }}
            >
              <IconUpload size={14} /> Upload a file instead
            </button>

            <button
              onClick={submit}
              disabled={busy || !text.trim() || !uploader.trim() || !department}
              style={{ ...primaryButtonStyle(busy || !text.trim() || !uploader.trim() || !department), width: '100%' }}
            >
              {busy && <IconSpinner size={14} />}
              {busy ? 'The AI librarians are working…' : 'Add to company memory'}
            </button>

            {result && (
              <div
                role="status"
                style={{
                  display: 'flex', gap: 9, alignItems: 'flex-start', marginTop: space.md, padding: '11px 13px',
                  borderRadius: radius.sm, fontSize: 13, lineHeight: 1.55,
                  background: result.ok ? 'rgba(34,197,94,0.10)' : 'rgba(234,179,8,0.12)',
                  color: result.ok ? '#166534' : '#854d0e',
                }}
              >
                {result.ok
                  ? <IconCheck size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  : <IconAlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />}
                <span>
                  {result.ok
                    ? `Captured ${result.createdNodeIds.length} assets · ${result.log.length} council actions — see Council Log`
                    : `Capture landed as pending — council will review (${result.error ?? 'agent error'})`}
                </span>
              </div>
            )}
            {localResult && (
              <div className={`capture-result ${localResult.ok ? 'is-success' : 'is-error'}`} role="status">
                {localResult.ok ? <IconCheck size={15} /> : <IconAlertTriangle size={15} />}
                <span>{localResult.message}</span>
              </div>
            )}
          </div>
        </section>

        <aside style={cardStyle}>
          <div style={cardHeadStyle}>
            <div>
              <strong style={{ fontSize: 14, display: 'block' }}>BrainSquared does the organising</strong>
              <small style={{ fontSize: 12, color: color.textMuted }}>Three AI librarians help every new idea.</small>
            </div>
          </div>
          <div style={{ padding: 16, display: 'grid', gap: 14 }}>
            {COUNCIL_STEPS.map(({ icon: Icon, c, title, text: t }) => (
              <div key={title} style={{ display: 'grid', gridTemplateColumns: '32px 1fr', gap: 11, alignItems: 'start' }}>
                <span
                  style={{
                    width: 32, height: 32, borderRadius: radius.sm, display: 'grid', placeItems: 'center',
                    background: `${c}14`, color: c,
                  }}
                >
                  <Icon size={15} />
                </span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: color.text }}>{title}</div>
                  <div style={{ fontSize: 12.5, color: color.textMuted, marginTop: 2, lineHeight: 1.5 }}>{t}</div>
                </div>
              </div>
            ))}
            <div
              style={{
                borderLeft: `3px solid ${color.brand}`, background: color.brandSoft,
                borderRadius: `0 ${radius.sm}px ${radius.sm}px 0`, padding: '10px 12px',
                fontSize: 12.5, color: color.text, lineHeight: 1.5,
              }}
            >
              Every decision appears in AI librarians and on the memory map — nothing changes silently.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
