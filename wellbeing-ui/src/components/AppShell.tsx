import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Cpu,
  Home,
  Menu,
  Moon,
  Radio,
  Sun,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { fetchStreamStatus, StreamStatus } from '../lib/api';
import type { ThemeMode } from '../lib/theme';
import { DemoControlBar } from './DemoControlBar';

export interface AppNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: string;
}

interface AppShellProps {
  role: 'instructor' | 'student';
  navItems: AppNavItem[];
  activeNav: string;
  onSelectNav: (id: string) => void;
  viewTitle: string;
  viewSubtitle?: string;
  predictedState?: string;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onSwitchRole?: (role: 'instructor' | 'student') => void;
  onLogout?: () => void;
  children: ReactNode;
}

export function AppShell({
  role,
  navItems,
  activeNav,
  onSelectNav,
  viewTitle,
  viewSubtitle,
  predictedState,
  themeMode,
  onToggleTheme,
  onSwitchRole,
  onLogout,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [streamStatus, setStreamStatus] = useState<StreamStatus | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const s = await fetchStreamStatus();
        if (active) {
          setStreamStatus(s);
          setOffline(false);
        }
      } catch {
        if (active) setOffline(true);
      }
    };
    poll();
    const id = setInterval(poll, 2500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const isLiveLsl = !offline && streamStatus?.mode === 'live_lsl';
  const isPaused = Boolean(streamStatus?.paused);
  const gtLabel = streamStatus?.ground_truth_label?.toLowerCase();
  const predLabel = predictedState?.toLowerCase();
  const gtMatch = Boolean(gtLabel && predLabel && gtLabel === predLabel);

  const handleNavClick = (id: string) => {
    onSelectNav(id);
    setDrawerOpen(false);
  };

  return (
    <div className="ns-shell">
      {drawerOpen && (
        <div
          className="ns-drawer-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Persistent Left Sidebar Rail */}
      <aside
        className={`ns-sidebar${drawerOpen ? ' ns-sidebar--open' : ''}`}
        aria-label="Primary workspace navigation"
      >
        <div className="ns-sidebar-top">
          <div className="ns-sidebar-brand">
            <button
              type="button"
              className="ns-brand-btn"
              onClick={onLogout}
              title="Back to NeuroSync overview"
            >
              <span
                className={`ns-brand-icon ${
                  role === 'instructor' ? 'ns-brand-icon--instructor' : 'ns-brand-icon--student'
                }`}
                aria-hidden="true"
              >
                <Brain size={17} />
              </span>
              <span>
                <span className="ns-brand-name" style={{ display: 'block' }}>
                  NeuroSync
                </span>
                <span className="ns-brand-tag" style={{ display: 'block' }}>
                  {role === 'instructor' ? 'Instructor Studio' : 'Student Studio'}
                </span>
              </span>
            </button>

            {drawerOpen && (
              <button
                type="button"
                className="ns-btn ns-btn--ghost ns-btn--sm"
                aria-label="Close navigation menu"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          {onSwitchRole && (
            <div className="ns-role-seg" role="group" aria-label="Switch workspace role">
              <button
                type="button"
                className="ns-role-seg-btn"
                aria-current={role === 'instructor' ? 'page' : undefined}
                onClick={() => onSwitchRole('instructor')}
              >
                <Users size={13} aria-hidden="true" />
                <span>Instructor</span>
              </button>
              <button
                type="button"
                className="ns-role-seg-btn"
                aria-current={role === 'student' ? 'page' : undefined}
                onClick={() => onSwitchRole('student')}
              >
                <User size={13} aria-hidden="true" />
                <span>Student</span>
              </button>
            </div>
          )}

          <nav aria-label={role === 'instructor' ? 'Instructor sections' : 'Student sections'}>
            <div className="ns-nav-section-label">Workspace</div>
            <div className="ns-nav-list">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="ns-nav-item"
                  aria-current={activeNav === item.id ? 'page' : undefined}
                  onClick={() => handleNavClick(item.id)}
                >
                  <span className="ns-nav-item-left">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge && <span className="ns-nav-item-badge">{item.badge}</span>}
                </button>
              ))}
            </div>
          </nav>
        </div>

        {/* Sidebar Footer: Engine Status + Theme & Home */}
        <div className="ns-sidebar-footer">
          <div className="ns-engine-card" role="status" aria-live="polite">
            <div className="ns-engine-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                <span
                  className={
                    offline
                      ? 'ns-dot ns-dot--offline'
                      : isPaused
                      ? 'ns-dot ns-dot--paused'
                      : 'ns-dot ns-dot--pulse'
                  }
                  aria-hidden="true"
                />
                <span>
                  {offline
                    ? 'Engine Offline'
                    : isLiveLsl
                    ? 'Live Muse 2 LSL'
                    : isPaused
                    ? 'Replay Paused'
                    : 'Replay Active'}
                </span>
              </span>
              {offline ? (
                <WifiOff size={13} style={{ color: 'var(--ns-stress-text)' }} aria-hidden="true" />
              ) : isLiveLsl ? (
                <Radio size={13} style={{ color: 'var(--ns-emerald-text)' }} aria-hidden="true" />
              ) : (
                <Cpu size={13} style={{ color: 'var(--ns-engagement-text)' }} aria-hidden="true" />
              )}
            </div>

            {!offline && streamStatus?.phase_label && (
              <div className="ns-engine-sub">{streamStatus.phase_label}</div>
            )}

            {!offline && gtLabel && predLabel && predLabel !== 'neutral' && (
              <div style={{ marginTop: '2px' }}>
                <span
                  className={gtMatch ? 'ns-pill ns-pill--live' : 'ns-pill ns-pill--warn'}
                  style={{ width: '100%', justifyContent: 'center' }}
                  title="Replay recording ground truth compared to live ML prediction"
                >
                  {gtMatch ? (
                    <CheckCircle2 size={12} aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={12} aria-hidden="true" />
                  )}
                  <span className="ns-mono" style={{ textTransform: 'uppercase' }}>
                    GT {gtLabel} → {predLabel}
                  </span>
                </span>
              </div>
            )}
          </div>

          <div className="ns-sidebar-foot-actions">
            <button
              type="button"
              className="ns-btn ns-btn--sm"
              onClick={onToggleTheme}
              aria-label={`Switch to ${themeMode === 'light' ? 'dark' : 'light'} theme`}
            >
              {themeMode === 'light' ? (
                <>
                  <Moon size={13} aria-hidden="true" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun size={13} aria-hidden="true" />
                  <span>Light</span>
                </>
              )}
            </button>

            {onLogout && (
              <button type="button" className="ns-btn ns-btn--sm" onClick={onLogout}>
                <Home size={13} aria-hidden="true" />
                <span>Home</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="ns-main-col">
        <header className="ns-topbar">
          <div className="ns-topbar-left">
            <button
              type="button"
              className="ns-btn ns-btn--sm ns-mobile-menu-btn"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={16} aria-hidden="true" />
            </button>

            <div style={{ minWidth: 0 }}>
              <h1 className="ns-view-title">{viewTitle}</h1>
              {viewSubtitle && <p className="ns-view-subtitle">{viewSubtitle}</p>}
            </div>
          </div>

          <DemoControlBar
            status={streamStatus}
            offline={offline}
            onStatusChange={setStreamStatus}
          />
        </header>

        <main id="main-content" className="ns-workspace">
          {children}
        </main>
      </div>
    </div>
  );
}
