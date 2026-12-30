import { useState, useEffect, useRef } from 'react';
import { Button } from '../ui/button';
import {
  Brain,
  Activity,
  Play,
  Square,
  Loader2,
  XCircle,
  Sparkles,
  Waves,
  Signal,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  Legend,
} from 'recharts';
import { toast } from 'sonner';
import { useMuseData } from './useMuseData';
import { recordStudentSession } from '../../lib/api';

const BAND_COLORS: Record<string, string> = {
  delta: '#6366f1',
  theta: '#8b5cf6',
  alpha: '#06b6d4',
  beta: '#3b82f6',
  gamma: '#10b981',
};

export function LiveSession() {
  const [isSessionActive, setIsSessionActive] = useState(true);

  const {
    focusScore,
    stressScore,
    calmScore,
    primaryState,
    relativeBandPowers,
    cognitiveIndices,
    signalQuality,
    waveformPreview,
    streamStatus,
    sessionDuration,
    isLoading,
    error,
  } = useMuseData(isSessionActive);

  const statsRef = useRef({ count: 0, focusSum: 0, stressSum: 0, calmSum: 0 });
  useEffect(() => {
    if (!isSessionActive || error || isLoading) return;
    statsRef.current.count += 1;
    statsRef.current.focusSum += focusScore;
    statsRef.current.stressSum += stressScore;
    statsRef.current.calmSum += calmScore;
  }, [focusScore, stressScore, calmScore, isSessionActive, error, isLoading]);

  const handleToggleSession = async () => {
    if (isSessionActive) {
      const dur = sessionDuration;
      const { count, focusSum, stressSum, calmSum } = statsRef.current;
      setIsSessionActive(false);
      if (dur >= 3 && count > 0) {
        try {
          await recordStudentSession({
            duration_seconds: dur,
            avg_focus: Math.round((focusSum / count) * 10) / 10,
            avg_stress: Math.round((stressSum / count) * 10) / 10,
            avg_calm: Math.round((calmSum / count) * 10) / 10,
            dominant_state: primaryState,
            scenario: streamStatus?.scenario || 'lecture_arc',
            completed: true,
          });
          toast.success('Session recorded to Session History');
        } catch {
          toast.error('Could not save session to backend');
        }
      }
      statsRef.current = { count: 0, focusSum: 0, stressSum: 0, calmSum: 0 };
    } else {
      statsRef.current = { count: 0, focusSum: 0, stressSum: 0, calmSum: 0 };
      setIsSessionActive(true);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const bandChartData = ['delta', 'theta', 'alpha', 'beta', 'gamma'].map((band) => ({
    band: band.toUpperCase(),
    key: band,
    pct: relativeBandPowers[band] ?? 0,
  }));

  const qualityClass =
    signalQuality === 'good'
      ? 'ns-pill ns-pill--live'
      : signalQuality === 'fair'
      ? 'ns-pill ns-pill--warn'
      : 'ns-pill ns-pill--danger';

  const renderPct = (val: number, color: string) => {
    if (error) return <span style={{ color: '#fda4af', fontSize: '1.1rem' }}>Offline</span>;
    if (isLoading && sessionDuration < 2)
      return <Loader2 className="w-6 h-6 animate-spin text-slate-400" />;
    return <span style={{ color }}>{val.toFixed(0)}%</span>;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Session Header Strip */}
      <div
        className="ns-panel"
        style={{
          padding: '18px 20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ fontWeight: 600, fontSize: '1.05rem', color: '#f8fafc' }}>
            Live EEG Telemetry Session
          </div>
          <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
            4s Welch PSD windows · 1 Hz inference · Auto-saves to SQLite on stop
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span className={qualityClass}>
            <Signal className="w-3.5 h-3.5" />
            Signal: {signalQuality.toUpperCase()}
          </span>

          <span
            style={{
              fontSize: '1.4rem',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              color: '#f8fafc',
              minWidth: '72px',
              textAlign: 'center',
            }}
          >
            {formatTime(sessionDuration)}
          </span>

          <Button
            onClick={handleToggleSession}
            variant={isSessionActive ? 'destructive' : 'default'}
            style={{
              background: isSessionActive ? '#e11d48' : '#2563eb',
              color: '#ffffff',
            }}
          >
            {isSessionActive ? (
              <>
                <Square className="w-4 h-4 mr-2" />
                End & Save Session
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Start Session
              </>
            )}
          </Button>
        </div>
      </div>

      {error && (
        <div
          className="ns-panel"
          style={{
            padding: '14px 18px',
            borderColor: 'rgba(244,63,94,0.45)',
            background: 'rgba(244,63,94,0.1)',
            color: '#fecdd3',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.88rem',
          }}
        >
          <XCircle className="w-4 h-4 shrink-0" />
          <span>
            <strong>Connection Error:</strong> {error}. Make sure the FastAPI backend is running on port 8000.
          </span>
        </div>
      )}

      {/* 4 Clean KPI Cards */}
      <div className="ns-kpi-grid">
        <div className="ns-kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Brain className="w-3.5 h-3.5 text-blue-400" /> Focus
            </span>
            {primaryState === 'focus' && isSessionActive && (
              <span className="ns-pill ns-pill--replay">ACTIVE</span>
            )}
          </div>
          <div className="ns-kpi-value">{renderPct(focusScore, '#60a5fa')}</div>
          <div className="ns-progress-track">
            <div className="ns-progress-fill" style={{ width: `${focusScore}%`, background: '#3b82f6' }} />
          </div>
        </div>

        <div className="ns-kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Activity className="w-3.5 h-3.5 text-rose-400" /> Stress
            </span>
            {primaryState === 'stress' && isSessionActive && (
              <span className="ns-pill ns-pill--danger">ACTIVE</span>
            )}
          </div>
          <div className="ns-kpi-value">{renderPct(stressScore, '#fb7185')}</div>
          <div className="ns-progress-track">
            <div className="ns-progress-fill" style={{ width: `${stressScore}%`, background: '#f43f5e' }} />
          </div>
        </div>

        <div className="ns-kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Waves className="w-3.5 h-3.5 text-cyan-400" /> Calm / Alpha
            </span>
            {primaryState === 'calm' && isSessionActive && (
              <span className="ns-pill ns-pill--live">ACTIVE</span>
            )}
          </div>
          <div className="ns-kpi-value">{renderPct(calmScore, '#22d3ee')}</div>
          <div className="ns-progress-track">
            <div className="ns-progress-fill" style={{ width: `${calmScore}%`, background: '#06b6d4' }} />
          </div>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> Engagement Index
          </span>
          <div className="ns-kpi-value" style={{ color: '#a78bfa' }}>
            {cognitiveIndices.engagement_index.toFixed(2)}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
            β/(α+θ) · FAA {cognitiveIndices.frontal_alpha_asymmetry.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Live Waveform + Welch PSD Bands */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
            Filtered 4-Channel EEG Waveform (Last 3s · 1–45 Hz)
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '12px' }}>
            Linked-mastoid re-referenced µV across TP9, AF7, AF8, TP10
          </div>
          {waveformPreview.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={waveformPreview}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="t" interval={15} />
                <YAxis width={42} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(148,163,184,0.25)',
                    borderRadius: '10px',
                    color: '#f8fafc',
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="TP9" stroke="#818cf8" dot={false} strokeWidth={1.6} isAnimationActive={false} />
                <Line type="monotone" dataKey="AF7" stroke="#22d3ee" dot={false} strokeWidth={1.6} isAnimationActive={false} />
                <Line type="monotone" dataKey="AF8" stroke="#f59e0b" dot={false} strokeWidth={1.6} isAnimationActive={false} />
                <Line type="monotone" dataKey="TP10" stroke="#34d399" dot={false} strokeWidth={1.6} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.9rem' }}>
              Start a session to stream live EEG waveforms
            </div>
          )}
        </div>

        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
            Welch PSD Spectral Power
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '12px' }}>
            Relative distribution across canonical EEG frequency bands
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={bandChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
              <XAxis dataKey="band" />
              <YAxis domain={[0, 100]} width={34} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: '10px',
                  color: '#f8fafc',
                }}
                formatter={(val: number) => [`${val.toFixed(1)}%`, 'Power']}
              />
              <Bar dataKey="pct" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {bandChartData.map((entry) => (
                  <Cell key={entry.key} fill={BAND_COLORS[entry.key] || '#3b82f6'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
