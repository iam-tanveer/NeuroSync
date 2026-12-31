import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Brain,
  Play,
  Signal,
  Square,
  Waves,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { useMuseData } from './useMuseData';
import { recordStudentSession } from '../../lib/api';
import {
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  EEG_BAND_META,
  EEG_CHANNELS,
  EegChannelId,
  NS_COLORS,
} from '../../lib/theme';

interface LiveSessionProps {
  onPredictedStateChange?: (state: string | undefined) => void;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function interpretFaa(faa: number): string {
  if (faa > 0.03) return 'Left-frontal approach bias';
  if (faa < -0.03) return 'Right-frontal withdrawal bias';
  return 'Hemispheric alpha balance';
}

const STATE_DISPLAY: Record<string, { label: string; pill: string; color: string }> = {
  focus: { label: 'Focused', pill: 'ns-pill ns-pill--focus', color: NS_COLORS.focusText },
  calm: { label: 'Calm / Alpha', pill: 'ns-pill ns-pill--calm', color: NS_COLORS.calmText },
  stress: { label: 'Elevated Stress', pill: 'ns-pill ns-pill--danger', color: NS_COLORS.stressText },
  neutral: { label: 'Calibrating', pill: 'ns-pill', color: 'var(--ns-text-muted)' },
};

export function LiveSession({ onPredictedStateChange }: LiveSessionProps) {
  const [isSessionActive, setIsSessionActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [visibleChannels, setVisibleChannels] = useState<Record<EegChannelId, boolean>>({
    TP9: true,
    AF7: true,
    AF8: true,
    TP10: true,
  });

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

  useEffect(() => {
    onPredictedStateChange?.(isSessionActive && !error ? primaryState : undefined);
  }, [primaryState, isSessionActive, error, onPredictedStateChange]);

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
        setSaving(true);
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
          toast.success(`Saved ${formatTime(dur)} session to Session History`);
        } catch {
          toast.error('Could not save session to backend SQLite store');
        } finally {
          setSaving(false);
        }
      } else if (dur > 0 && dur < 3) {
        toast.info('Run a session for at least 3 seconds to save it to history.');
      }
      statsRef.current = { count: 0, focusSum: 0, stressSum: 0, calmSum: 0 };
    } else {
      statsRef.current = { count: 0, focusSum: 0, stressSum: 0, calmSum: 0 };
      setIsSessionActive(true);
    }
  };

  const toggleChannel = (id: EegChannelId) => {
    setVisibleChannels((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[id] && activeCount <= 1) return prev;
      return { ...prev, [id]: !prev[id] };
    });
  };

  const bandChartData = useMemo(
    () =>
      EEG_BAND_META.map((band) => ({
        key: band.key,
        band: `${band.symbol} ${band.label}`,
        shortLabel: band.symbol,
        range: band.range,
        color: band.color,
        pct: Number((relativeBandPowers[band.key] ?? 0).toFixed(1)),
      })),
    [relativeBandPowers]
  );

  const qualityClass =
    signalQuality === 'good'
      ? 'ns-pill ns-pill--live'
      : signalQuality === 'fair'
      ? 'ns-pill ns-pill--warn'
      : 'ns-pill ns-pill--danger';

  const currentDisplay = STATE_DISPLAY[primaryState] || STATE_DISPLAY.neutral;
  const showSkeleton = isSessionActive && !error && isLoading && sessionDuration < 2;

  return (
    <div className="ns-stack">
      {error && (
        <div className="ns-banner ns-banner--high" role="alert">
          <div className="ns-banner-left">
            <XCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span>
              <strong style={{ color: 'var(--ns-text)' }}>Connection Error:</strong> {error}. Make
              sure the FastAPI backend is running on port 8000.
            </span>
          </div>
        </div>
      )}

      {/* Row 1: Waveform-First Split Stage (Oscilloscope Hero + Live State & Session Rail) */}
      <div className="ns-split-stage">
        <section className="ns-surface ns-surface-pad" aria-label="Filtered 4-channel EEG waveform">
          <div className="ns-section-head">
            <div>
              <h2 className="ns-section-title">
                <span
                  className={
                    error
                      ? 'ns-dot ns-dot--offline'
                      : isSessionActive
                      ? 'ns-dot ns-dot--pulse'
                      : 'ns-dot ns-dot--paused'
                  }
                  aria-hidden="true"
                />
                <span>4-Channel Filtered EEG Oscilloscope</span>
              </h2>
              <p className="ns-section-sub">
                Rolling 3s window · 1–45 Hz Butterworth + 50/60 Hz notch · Linked-mastoid µV
              </p>
            </div>

            <div className="ns-toolbar-group" role="group" aria-label="Toggle EEG electrode channels">
              {EEG_CHANNELS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  className="ns-channel-chip"
                  aria-pressed={visibleChannels[ch.id]}
                  title={`${ch.id} (${ch.region})`}
                  onClick={() => toggleChannel(ch.id)}
                >
                  <span
                    style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '999px',
                      background: ch.color,
                    }}
                    aria-hidden="true"
                  />
                  <span>{ch.id}</span>
                </button>
              ))}
            </div>
          </div>

          {waveformPreview.length > 0 ? (
            <ResponsiveContainer width="100%" height={304}>
              <LineChart data={waveformPreview} margin={{ top: 6, right: 10, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={NS_COLORS.grid} />
                <XAxis dataKey="t" interval={15} tickMargin={8} />
                <YAxis width={46} tickFormatter={(v) => `${v}`} />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  formatter={(v: number, name: string) => [`${Number(v).toFixed(1)} µV`, name]}
                />
                {EEG_CHANNELS.map((ch) =>
                  visibleChannels[ch.id] ? (
                    <Line
                      key={ch.id}
                      type="monotone"
                      dataKey={ch.id}
                      stroke={ch.color}
                      dot={false}
                      strokeWidth={1.75}
                      isAnimationActive={false}
                    />
                  ) : null
                )}
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="ns-empty-state" style={{ height: '304px', justifyContent: 'center' }}>
              <p style={{ color: 'var(--ns-text-muted)', fontSize: '0.88rem', margin: 0 }}>
                {isSessionActive
                  ? 'Acquiring 4-second EEG buffer from backend...'
                  : 'Recording stopped. Start a session to resume live 4-channel waveforms.'}
              </p>
              {!isSessionActive && (
                <button
                  type="button"
                  className="ns-btn ns-btn--teal ns-btn--sm"
                  onClick={handleToggleSession}
                >
                  <Play size={13} aria-hidden="true" />
                  <span>Start Session</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Right State & Session Control Rail */}
        <aside className="ns-inspector-rail" style={{ position: 'static' }} aria-label="Live cognitive state and session controls">
          <div className="ns-rail-section">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span className={qualityClass}>
                <Signal size={12} aria-hidden="true" />
                <span>Signal {signalQuality.toUpperCase()}</span>
              </span>
              <span
                className="ns-mono"
                aria-label={`Session duration ${formatTime(sessionDuration)}`}
                style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--ns-text)' }}
              >
                {formatTime(sessionDuration)}
              </span>
            </div>

            <button
              type="button"
              className={isSessionActive ? 'ns-btn ns-btn--danger' : 'ns-btn ns-btn--teal'}
              style={{ width: '100%', minHeight: '38px' }}
              disabled={saving}
              onClick={handleToggleSession}
            >
              {isSessionActive ? (
                <>
                  <Square size={13} aria-hidden="true" />
                  <span>End &amp; Save Session</span>
                </>
              ) : (
                <>
                  <Play size={13} aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Start Session'}</span>
                </>
              )}
            </button>
            <div style={{ fontSize: '0.73rem', color: 'var(--ns-text-muted)', textAlign: 'center' }}>
              Sessions ≥ 3s auto-save to SQLite on stop
            </div>
          </div>

          <div className="ns-rail-section" aria-live="polite">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ns-text-muted)' }}>
                Primary State
              </span>
              {isSessionActive && !error && (
                <span className={currentDisplay.pill}>{primaryState.toUpperCase()}</span>
              )}
            </div>

            <div style={{ fontSize: '1.45rem', fontWeight: 700, letterSpacing: '-0.02em', color: isSessionActive && !error ? currentDisplay.color : 'var(--ns-text-muted)' }}>
              {error ? 'Offline' : !isSessionActive ? 'Paused' : showSkeleton ? 'Syncing...' : currentDisplay.label}
            </div>

            <div className="ns-stack" style={{ gap: '12px', marginTop: '4px' }}>
              <div className="ns-meter-row">
                <div className="ns-meter-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--ns-text-secondary)' }}>
                    <Brain size={13} style={{ color: NS_COLORS.focusText }} aria-hidden="true" />
                    Focus
                  </span>
                  <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.focusText }}>
                    {isSessionActive && !error ? `${focusScore}%` : '—'}
                  </span>
                </div>
                <div className="ns-bar-track">
                  <div
                    className="ns-bar-fill"
                    style={{ width: `${isSessionActive && !error ? focusScore : 0}%`, background: NS_COLORS.focus }}
                  />
                </div>
              </div>

              <div className="ns-meter-row">
                <div className="ns-meter-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--ns-text-secondary)' }}>
                    <Waves size={13} style={{ color: NS_COLORS.calmText }} aria-hidden="true" />
                    Calm / Alpha
                  </span>
                  <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.calmText }}>
                    {isSessionActive && !error ? `${calmScore}%` : '—'}
                  </span>
                </div>
                <div className="ns-bar-track">
                  <div
                    className="ns-bar-fill"
                    style={{ width: `${isSessionActive && !error ? calmScore : 0}%`, background: NS_COLORS.calm }}
                  />
                </div>
              </div>

              <div className="ns-meter-row">
                <div className="ns-meter-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--ns-text-secondary)' }}>
                    <Activity size={13} style={{ color: NS_COLORS.stressText }} aria-hidden="true" />
                    Stress
                  </span>
                  <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.stressText }}>
                    {isSessionActive && !error ? `${stressScore}%` : '—'}
                  </span>
                </div>
                <div className="ns-bar-track">
                  <div
                    className="ns-bar-fill"
                    style={{ width: `${isSessionActive && !error ? stressScore : 0}%`, background: NS_COLORS.stress }}
                  />
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Row 2: Welch PSD Spectral Power + 2x2 Hairline Neuroscience Ratios */}
      <div className="ns-two-col">
        <section className="ns-surface ns-surface-pad" aria-label="Welch PSD spectral power">
          <div className="ns-section-head">
            <div>
              <h2 className="ns-section-title">Welch PSD Spectral Power</h2>
              <p className="ns-section-sub">Relative energy across canonical EEG frequency bands</p>
            </div>
          </div>

          <ResponsiveContainer width="100%" height={204}>
            <BarChart data={bandChartData} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={NS_COLORS.grid} />
              <XAxis dataKey="band" tickMargin={6} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                formatter={(val: number, _name: string, item: any) => [
                  `${Number(val).toFixed(1)}% (${item?.payload?.range || ''})`,
                  'Relative Power',
                ]}
              />
              <Bar dataKey="pct" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {bandChartData.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          <div className="ns-band-summary">
            {bandChartData.map((b) => (
              <div
                key={b.key}
                style={{
                  padding: '8px 6px',
                  borderRadius: '8px',
                  background: 'var(--ns-surface-inset)',
                  border: '1px solid var(--ns-border)',
                  textAlign: 'center',
                }}
              >
                <div className="ns-mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: b.color }}>
                  {b.shortLabel}
                </div>
                <div className="ns-mono" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  {b.pct.toFixed(0)}%
                </div>
                <div style={{ fontSize: '0.66rem', color: 'var(--ns-text-muted)' }}>{b.range}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="ns-ratios-grid" aria-label="Derived neuroscience spectral ratios">
          <div className="ns-ratio-cell">
            <span className="ns-metric-label">Engagement β / (α + θ)</span>
            <div className="ns-metric-val" style={{ color: NS_COLORS.focusText }}>
              {isSessionActive ? cognitiveIndices.engagement_index.toFixed(2) : '—'}
            </div>
            <span className="ns-metric-meta">Higher reflects sustained cognitive engagement</span>
          </div>

          <div className="ns-ratio-cell">
            <span className="ns-metric-label">Stress Ratio (β / α)</span>
            <div className="ns-metric-val" style={{ color: NS_COLORS.stressText }}>
              {isSessionActive ? cognitiveIndices.stress_ratio.toFixed(2) : '—'}
            </div>
            <span className="ns-metric-meta">Elevated beta power relative to relaxed alpha</span>
          </div>

          <div className="ns-ratio-cell">
            <span className="ns-metric-label">Alpha / Theta Ratio</span>
            <div className="ns-metric-val" style={{ color: NS_COLORS.calmText }}>
              {isSessionActive ? cognitiveIndices.alpha_theta_ratio.toFixed(2) : '—'}
            </div>
            <span className="ns-metric-meta">Alert relaxation balance vs drowsiness</span>
          </div>

          <div className="ns-ratio-cell">
            <span className="ns-metric-label">Frontal Alpha Asymmetry</span>
            <div className="ns-metric-val" style={{ color: NS_COLORS.spectralText }}>
              {isSessionActive
                ? `${cognitiveIndices.frontal_alpha_asymmetry >= 0 ? '+' : ''}${cognitiveIndices.frontal_alpha_asymmetry.toFixed(3)}`
                : '—'}
            </div>
            <span className="ns-metric-meta">
              {interpretFaa(cognitiveIndices.frontal_alpha_asymmetry)}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
