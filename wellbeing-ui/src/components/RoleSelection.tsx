import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Brain, Users, User, Activity, Cpu, Radio, ArrowRight } from 'lucide-react';
import { API_BASE_URL } from '../lib/api';

interface RoleSelectionProps {
  onSelectRole: (role: 'instructor' | 'student') => void;
}

export function RoleSelection({ onSelectRole }: RoleSelectionProps) {
  const [backendStatus, setBackendStatus] = useState<{
    checking: boolean;
    ok: boolean;
    mode?: string;
    modelType?: string;
  }>({ checking: true, ok: false });

  useEffect(() => {
    let active = true;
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
            });
          } else if (attempt < 2) {
            setTimeout(() => checkHealth(attempt + 1), 2000);
          } else {
            setBackendStatus({ checking: false, ok: false });
          }
        })
        .catch(() => {
          if (!active) return;
          if (attempt < 2) {
            setTimeout(() => checkHealth(attempt + 1), 2000);
          } else {
            setBackendStatus({ checking: false, ok: false });
          }
        });
    };
    checkHealth(0);
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="ns-canvas ns-hero-wrap">
      <div className="ns-hero-inner">
        <div style={{ textAlign: 'center' }}>
          <div className="ns-brand-mark">
            <Brain className="w-7 h-7 text-white" />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '10px',
              flexWrap: 'wrap',
              marginTop: '18px',
            }}
          >
            <span className="ns-pill">Muse 2 BCI · 4-Channel EEG DSP + ML</span>
            {backendStatus.ok ? (
              <span className="ns-pill ns-pill--live">
                {backendStatus.mode === 'live_lsl' ? (
                  <Radio className="w-3.5 h-3.5" />
                ) : (
                  <Cpu className="w-3.5 h-3.5" />
                )}
                {backendStatus.mode === 'live_lsl'
                  ? 'Live LSL Connected'
                  : `Replay Active · ${backendStatus.modelType || 'ML Ready'}`}
              </span>
            ) : backendStatus.checking ? (
              <span className="ns-pill ns-pill--replay">
                <Activity className="w-3.5 h-3.5" />
                Connecting to EEG Engine...
              </span>
            ) : (
              <span className="ns-pill ns-pill--warn">
                <Activity className="w-3.5 h-3.5" />
                EEG Backend Offline
              </span>
            )}
          </div>

          <h1 className="ns-hero-title">NeuroSync</h1>
          <p className="ns-hero-subtitle">
            Real-time EEG cognitive workload, focus, and stress telemetry powered by Welch PSD
            spectral analysis and Muse 2 recordings—built to run live or hardware-free.
          </p>
        </div>

        <div className="ns-role-grid">
          <div
            className="ns-role-card"
            onClick={() => onSelectRole('instructor')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onSelectRole('instructor')}
          >
            <div>
              <div className="ns-role-icon ns-role-icon--instructor">
                <Users className="w-6 h-6" />
              </div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 600, color: '#f8fafc', marginBottom: '6px' }}>
                Instructor Command Center
              </h2>
              <p style={{ fontSize: '0.9rem', color: '#94a3b8', marginBottom: '18px' }}>
                Real-time cohort EEG telemetry, live timeline & model diagnostics
              </p>
              <ul className="ns-feature-list">
                <li>
                  <span style={{ color: '#38bdf8' }}>•</span>
                  <span>24-student cohort matrix sampled from real Muse 2 EEG</span>
                </li>
                <li>
                  <span style={{ color: '#38bdf8' }}>•</span>
                  <span>Live focus, stress, and engagement timeline tracking</span>
                </li>
                <li>
                  <span style={{ color: '#38bdf8' }}>•</span>
                  <span>Rule-based teaching alerts triggered by cohort load</span>
                </li>
                <li>
                  <span style={{ color: '#38bdf8' }}>•</span>
                  <span>Model & DSP lab with blocked-CV benchmarks & confusion matrix</span>
                </li>
              </ul>
            </div>
            <Button
              style={{
                width: '100%',
                background: 'linear-gradient(135deg, #2563eb, #0284c7)',
                color: '#ffffff',
                border: 'none',
              }}
              size="lg"
            >
              Open Instructor View
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>

          <div
            className="ns-role-card ns-role-card--student"
            onClick={() => onSelectRole('student')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onSelectRole('student')}
          >
            <div>
              <div className="ns-role-icon ns-role-icon--student">
                <User className="w-6 h-6" />
              </div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 600, color: '#f8fafc', marginBottom: '6px' }}>
                Student Focus Studio
              </h2>
              <p style={{ fontSize: '0.9rem', color: '#94a3b8', marginBottom: '18px' }}>
                Live 4-channel waveforms, spectral bands & neurofeedback training
              </p>
              <ul className="ns-feature-list">
                <li>
                  <span style={{ color: '#a78bfa' }}>•</span>
                  <span>Live 1–45 Hz filtered EEG waveforms (TP9, AF7, AF8, TP10)</span>
                </li>
                <li>
                  <span style={{ color: '#a78bfa' }}>•</span>
                  <span>Welch PSD band power distribution (δ, θ, α, β, γ)</span>
                </li>
                <li>
                  <span style={{ color: '#a78bfa' }}>•</span>
                  <span>SQLite-persisted session history & custom .npz/.csv upload</span>
                </li>
                <li>
                  <span style={{ color: '#a78bfa' }}>•</span>
                  <span>EEG-coupled Focus Trainer & Guided Breathing Biofeedback</span>
                </li>
              </ul>
            </div>
            <Button
              style={{
                width: '100%',
                background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                color: '#ffffff',
                border: 'none',
              }}
              size="lg"
            >
              Open Student View
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>

        <p style={{ textAlign: 'center', marginTop: '28px', fontSize: '0.8rem', color: '#64748b' }}>
          Privacy-first local signal processing · Muse 2 EEG (256 Hz) · NatHacks Project
        </p>
      </div>
    </div>
  );
}
