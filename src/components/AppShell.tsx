'use client';

import { useState, type ReactNode } from 'react';
import BrandMark from '@/components/BrandMark';
import { canAccessView, type DemoRole } from '@/lib/access';
import type { DemoIdentity } from '@/lib/demo-identity';
import {
  IconBarChart,
  IconBook,
  IconInbox,
  IconLink,
  IconScale,
  IconTarget,
} from '@/components/icons';

export type AppView = 'ask' | 'map' | 'library' | 'capture' | 'librarians' | 'insights';

const NAV_ITEMS = [
  { id: 'ask' as const, label: 'Ask BrainSquared', icon: IconTarget },
  { id: 'map' as const, label: 'Memory map', icon: IconLink },
  { id: 'library' as const, label: 'Knowledge library', icon: IconBook },
  { id: 'capture' as const, label: 'Add knowledge', icon: IconInbox },
  { id: 'librarians' as const, label: 'AI librarians', icon: IconScale },
  { id: 'insights' as const, label: 'Insights', icon: IconBarChart },
];

export default function AppShell({
  activeView,
  onViewChange,
  counts,
  dataMode,
  role,
  identity,
  pendingCount,
  onRoleChange,
  onSignOut,
  children,
}: {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  counts: { knowledge: number; actions: number };
  dataMode: 'loading' | 'live' | 'demo';
  role: DemoRole;
  identity: DemoIdentity;
  pendingCount: number;
  onRoleChange: (role: DemoRole) => void;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const activeLabel = NAV_ITEMS.find((item) => item.id === activeView)?.label ?? 'BrainSquared';
  const initials = identity.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  function navigate(view: AppView) {
    onViewChange(view);
    setMenuOpen(false);
  }

  function signOut() {
    setMenuOpen(false);
    onSignOut();
  }

  return (
    <main className="app-shell">
      <aside className={`app-sidebar${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <BrandMark className="brand-mark" />
          <div>
            <div className="brand-name">BrainSquared</div>
            <div className="brand-caption">Your company&apos;s memory</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Your workspace</div>
          {NAV_ITEMS.filter(({ id }) => canAccessView(role, id)).map(({ id, label, icon: Icon }) => {
            const active = id === activeView;
            const count = id === 'library' ? counts.knowledge : id === 'librarians' ? pendingCount : undefined;
            return (
              <button
                key={id}
                className={`nav-item${active ? ' is-active' : ''}`}
                onClick={() => navigate(id)}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={18} />
                <span>{label}</span>
                {typeof count === 'number' && count > 0 && <span className="nav-count">{count}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-card">
          <div className="sidebar-card-orbit" aria-hidden="true" />
          <strong>Your memory gets smarter</strong>
          <p>Every conversation can become reusable know-how for the whole company.</p>
          <button onClick={() => navigate('capture')}>Add something you learned</button>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-identity">
            <span className="sidebar-avatar" aria-hidden="true">{initials || 'B²'}</span>
            <span className="sidebar-identity-copy">
              <strong>{identity.name}</strong>
              <small>{role === 'executive' ? 'C-Suite demo' : 'Employee demo'}</small>
            </span>
            <button type="button" onClick={signOut}>Sign out</button>
          </div>
          <BrandMark className="sidebar-footer-mark" size={25} alt="" />
        </div>
      </aside>

      {menuOpen && <button className="mobile-scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}

      <section className="app-main">
        <header className="app-header">
          <div className="header-leading">
            <button
              className="mobile-menu-button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Open navigation"
              aria-expanded={menuOpen}
            >
              <span />
              <span />
              <span />
            </button>
            <div>
              <div className="eyebrow">BrainSquared</div>
              <div className="current-view">{activeLabel}</div>
            </div>
          </div>

          <div className="header-actions">
            <button className="command-search" onClick={() => navigate('ask')}>
              <span className="command-search-icon" aria-hidden="true">⌕</span>
              <span>Ask your memory</span>
              <kbd>⌘ K</kbd>
            </button>
            <div className="role-switcher" aria-label="Demo workspace role">
              <span className="role-switcher-label">Viewing as</span>
              <div className="role-switcher-options">
                <button type="button" aria-pressed={role === 'employee'} onClick={() => onRoleChange('employee')}>
                  Employee
                </button>
                <button type="button" aria-pressed={role === 'executive'} onClick={() => onRoleChange('executive')}>
                  <span>C-Suite</span><small>Management</small>
                </button>
              </div>
            </div>
            <div className={`data-mode data-mode-${dataMode}`}>
              <span aria-hidden="true" />
              {dataMode === 'live' ? 'Live memory' : dataMode === 'demo' ? 'Demo data' : 'Loading memory'}
            </div>
          </div>
        </header>

        <div className={`app-content view-${activeView}`}>{children}</div>
      </section>
    </main>
  );
}
