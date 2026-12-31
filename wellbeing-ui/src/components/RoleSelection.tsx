import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Brain,
  Cpu,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  User,
  Users,
  WifiOff,
} from 'lucide-react';
import { API_BASE_URL } from '../lib/api';
import type { ThemeMode } from '../lib/theme';

interface RoleSelectionProps {
  onSelectRole: (role: 'instructor' | 'student') => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
}

interface BackendHealth {
  checking: boolean;
  ok: boolean;
  mode?: string;
  modelType?: string;
  samplingRate?: number;
}

const TRACE_LEADS = [
  {
    id: 'TP9',
    color: '#6366f1',
    path: 'M0,16 Q18,6 36,17 T72,15 T108,18 T144,12 T180,19 T216,14 T252,17 T288,11 T324,18 T360,15',
  },
  {
    id: 'AF7',
    color: '#0d9488',
    path: 'M0,16 Q16,24 32,12 T64,18 T96,9 T128,21 T160,13 T192,20 T224,11 T256,19 T288,14 T320,22 T360,15',
  },
  {
    id: 'AF8',
    color: '#d97706',
    path: 'M0,16 Q20,10 40,21 T80,11 T120,19 T160,10 T200,22 T240,13 T280,18 T320,12 T360,16',
  },
  {
    id: 'TP10',
    color: '#2563eb',
    path: 'M0,16 Q22,22 44,13 T88,19 T132,12 T176,18 T220,14 T264,20 T308,13 T360,16',
  },
];

export function RoleSelection({
  onSelectRole,
  themeMode,
  onToggleTheme,
}: RoleSelectionProps) {
  const [backendStatus, setBackendStatus] = useState<BackendHealth>({
    checking: true,
    ok: false,
  });

  useEffect(() => {
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const checkHealth = (attempt: number) => {
      fetch(`${API_BASE_URL}/health`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active) return;
          if (data?.status === 'ok') {
            setBackendStatus({
              checking: false,
              ok: true,
              mode: data.mode,
              modelType: data.model_type,
              samplingRate: data.sampling_rate,
            });
          } else if (attempt < 2) {
            retryTimer = setTimeout(() => checkHealth(attempt + 1), 1800);
          } else {
            setBackendStatus({ checking: false, ok: false });
          }
        })
        .catch(() => {
          if (!active) return;
          if (attempt < 2) {
            retryTimer = setTimeout(() => checkHealth(attempt + 1), 1800);
          } else {
            setBackendStatus({ checking: false, ok: false });
          }
        });
    };

    checkHealth(0);
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  const isLiveLsl = backendStatus.ok && backendStatus.mode === 'live_lsl';

  return (
    <div className="ns-launch-shell">
      <header className="ns-launch-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="ns-brand-icon ns-brand-icon--instructor" aria-hidden="true">
            <Brain size={17} />
          </span>
          <span style={{ fontWeight: 700, fontSize: '1rem', letterSpacing: '-0.02em' }}>
            NeuroSync
          </span>
        </div>

        <div className="ns-toolbar-group">
          <div role="status" aria-live="polite">
            {backendStatus.ok ? (
              <span className={isLiveLsl ? 'ns-pill ns-pill--live' : 'ns-pill ns-pill--replay'}>
                {isLiveLsl ? (
                  <Radio size={13} aria-hidden="true" />
                ) : (
                  <Cpu size={13} aria-hidden="true" />
                )}
                {isLiveLsl
                  ? 'Live Muse 2 LSL'
                  : `Replay Ready · ${backendStatus.modelType || 'LogReg'}`}
              </span>
            ) : backendStatus.checking ? (
              <span className="ns-pill">
                <Activity size={13} aria-hidden="true" />
                Connecting to engine...
              </span>
            ) : (
              <span className="ns-pill ns-pill--warn">
                <WifiOff size={13} aria-hidden="true" />
                Backend Offline (Port 8000)
              </span>
            )}
          </div>

          <button
            type="button"
            className="ns-btn ns-btn--sm"
            onClick={onToggleTheme}
            aria-label={`Switch to ${themeMode === 'light' ? 'dark' : 'light'} theme`}
          >
            {themeMode === 'light' ? (
              <>
                <Moon size={14} aria-hidden="true" />
                <span>Dark</span>
              </>
            ) : (
              <>
                <Sun size={14} aria-hidden="true" />
                <span>Light</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main id="main-content" className="ns-launch-grid">
        {/* Left: Product Thesis + Calibrated 4-Channel Signal Schematic */}
        <section className="ns-launch-pitch" aria-label="NeuroSync platform overview">
          <h1 className="ns-launch-title">Understand cognitive load in real time.</h1>
          <p className="ns-launch-desc">
            NeuroSync classifies Calm, Focus, and Stress from 4-channel Muse 2 EEG streams using
            linked-mastoid re-referencing, 1–45 Hz Butterworth filtering, and Welch PSD spectral
            features—live over LSL or hardware-free from real recordings.
          </p>

          <div className="ns-trace-card" aria-label="Muse 2 4-channel EEG signal schematic">
            <div className="ns-trace-head">
              <span style={{ fontWeight: 600, color: 'var(--ns-text)' }}>
                4-Channel Muse 2 Montage
              </span>
              <span className="ns-mono">
                {backendStatus.samplingRate || 256} Hz · 1–45 Hz BP · 50/60 Hz Notch
              </span>
            </div>

            <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {TRACE_LEADS.map((lead) => (
                <div
                  key={lead.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '42px minmax(0, 1fr)',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <span
                    className="ns-mono"
                    style={{ fontSize: '0.72rem', fontWeight: 600, color: lead.color }}
                  >
                    {lead.id}
                  </span>
                  <svg
                    viewBox="0 0 360 32"
                    preserveAspectRatio="none"
                    style={{ width: '100%', height: '24px', display: 'block' }}
                    aria-hidden="true"
                  >
                    <line
                      x1="0"
                      y1="16"
                      x2="360"
                      y2="16"
                      stroke="var(--ns-chart-grid)"
                      strokeDasharray="3 3"
                    />
                    <path
                      d={lead.path}
                      fill="none"
                      stroke={lead.color}
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              ))}
            </div>

            <div className="ns-trace-specs">
              <div className="ns-trace-spec">
                <span style={{ fontSize: '0.7rem', color: 'var(--ns-text-muted)', fontWeight: 600 }}>
                  CLASSIFIER
                </span>
                <span className="ns-mono" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  {backendStatus.modelType || 'LogisticRegression'}
                </span>
              </div>
              <div className="ns-trace-spec">
                <span style={{ fontSize: '0.7rem', color: 'var(--ns-text-muted)', fontWeight: 600 }}>
                  BLOCKED CV
                </span>
                <span
                  className="ns-mono"
                  style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ns-emerald-text)' }}
                >
                  81.9% ± 3.1%
                </span>
              </div>
              <div className="ns-trace-spec">
                <span style={{ fontSize: '0.7rem', color: 'var(--ns-text-muted)', fontWeight: 600 }}>
                  FEATURES
                </span>
                <span className="ns-mono" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  35 Spectral / Epoch
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.8rem',
              color: 'var(--ns-text-muted)',
            }}
          >
            <ShieldCheck size={15} style={{ color: 'var(--ns-emerald-text)', flexShrink: 0 }} aria-hidden="true" />
            <span>Local-first signal processing · SQLite session storage · Built for NatHacks</span>
          </div>
        </section>

        {/* Right: Clean Architectural Workspace Launcher */}
        <section className="ns-launch-selector" aria-label="Choose a workspace">
          <div className="ns-launch-selector-label">Choose Workspace</div>

          <button
            type="button"
            className="ns-workspace-choice"
            onClick={() => onSelectRole('instructor')}
          >
            <div className="ns-choice-top">
              <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <span className="ns-choice-icon ns-choice-icon--instructor" aria-hidden="true">
                  <Users size={20} />
                </span>
                <div>
                  <h2 className="ns-choice-title">Instructor Command Center</h2>
                  <p className="ns-choice-desc">
                    Track classroom cognitive load across a 24-student real-EEG cohort, inspect
                    stressed nodes, and review rolling lecture timelines.
                  </p>
                </div>
              </div>
              <span className="ns-choice-arrow" aria-hidden="true">
                <ArrowRight size={16} />
              </span>
            </div>

            <div className="ns-choice-tags">
              <span className="ns-tag">6×4 Classroom Matrix</span>
              <span className="ns-tag">Stress Watchlist</span>
              <span className="ns-tag">Cohort Timeline</span>
              <span className="ns-tag">Model &amp; DSP Lab</span>
            </div>
          </button>

          <button
            type="button"
            className="ns-workspace-choice ns-workspace-choice--student"
            onClick={() => onSelectRole('student')}
          >
            <div className="ns-choice-top">
              <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <span className="ns-choice-icon ns-choice-icon--student" aria-hidden="true">
                  <User size={20} />
                </span>
                <div>
                  <h2 className="ns-choice-title">Student Focus Studio</h2>
                  <p className="ns-choice-desc">
                    Inspect live 4-channel microvolt waveforms, Welch PSD spectral power, saved
                    SQLite sessions, and interactive neurofeedback.
                  </p>
                </div>
              </div>
              <span className="ns-choice-arrow" aria-hidden="true">
                <ArrowRight size={16} />
              </span>
            </div>

            <div className="ns-choice-tags">
              <span className="ns-tag">4-Ch Oscilloscope</span>
              <span className="ns-tag">Welch PSD Bands</span>
              <span className="ns-tag">Focus Trainer</span>
              <span className="ns-tag">Breathing Biofeedback</span>
            </div>
          </button>
        </section>
      </main>
    </div>
  );
}
