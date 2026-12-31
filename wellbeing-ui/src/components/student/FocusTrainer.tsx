import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Play,
  RotateCcw,
  Square,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useMuseData } from './useMuseData';
import { NS_COLORS } from '../../lib/theme';

const THRESHOLD_PRESETS = [50, 65, 80] as const;

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function FocusTrainer() {
  const [isTraining, setIsTraining] = useState(false);
  const [trainingTime, setTrainingTime] = useState(0);
  const [targetScore, setTargetScore] = useState<number>(65);
  const [points, setPoints] = useState(0);
  const [timeInZone, setTimeInZone] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  const { focusScore, cognitiveIndices, isLoading, error } = useMuseData(isTraining);
  const focusRef = useRef(focusScore);
  focusRef.current = focusScore;

  useEffect(() => {
    if (!isTraining) return;

    const timerInterval = setInterval(() => {
      setTrainingTime((prev) => prev + 1);
      if (focusRef.current >= targetScore) {
        setPoints((p) => p + 10);
        setTimeInZone((z) => z + 1);
        setStreak((s) => {
          const next = s + 1;
          setBestStreak((best) => Math.max(best, next));
          return next;
        });
      } else {
        setStreak(0);
      }
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [isTraining, targetScore]);

  const inZone = isTraining && !error && focusScore >= targetScore;
  const zoneHitRate = trainingTime > 0 ? Math.round((timeInZone / trainingTime) * 100) : 0;

  const handleToggle = () => {
    if (isTraining) {
      setIsTraining(false);
    } else {
      setTrainingTime(0);
      setPoints(0);
      setTimeInZone(0);
      setStreak(0);
      setBestStreak(0);
      setIsTraining(true);
    }
  };

  const handleReset = () => {
    setIsTraining(false);
    setTrainingTime(0);
    setPoints(0);
    setTimeInZone(0);
    setStreak(0);
    setBestStreak(0);
  };

  return (
    <div className="ns-split-stage">
      {/* Left Primary Interactive Neurofeedback Stage */}
      <section
        className="ns-surface ns-surface-pad"
        style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '28px' }}
        aria-label="EEG neurofeedback focus trainer"
      >
        <div className="ns-section-head" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="ns-section-title">Threshold Neurofeedback Stage</h2>
            <p className="ns-section-sub">
              Hold focus probability above the target line. Use the top bar scenarios to test live.
            </p>
          </div>

          <div className="ns-segmented" role="group" aria-label="Target focus threshold">
            {THRESHOLD_PRESETS.map((threshold) => (
              <button
                key={threshold}
                type="button"
                className="ns-btn ns-btn--seg"
                aria-pressed={targetScore === threshold}
                onClick={() => setTargetScore(threshold)}
              >
                {threshold}%
              </button>
            ))}
          </div>
        </div>

        {/* Center Calibrated Readout & Bullet Track */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '12px 0' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
            aria-live="polite"
          >
            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ns-text-muted)' }}>
                Live Focus Probability
              </div>
              {error ? (
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: NS_COLORS.stressText, marginTop: '4px' }}>
                  Backend Offline
                </div>
              ) : isTraining && isLoading && trainingTime < 2 ? (
                <div className="ns-skeleton" style={{ height: '52px', width: '120px', marginTop: '6px' }} />
              ) : (
                <div
                  className="ns-mono"
                  style={{
                    fontSize: '3.25rem',
                    fontWeight: 700,
                    lineHeight: 1.05,
                    letterSpacing: '-0.03em',
                    marginTop: '4px',
                    color: !isTraining
                      ? 'var(--ns-text-muted)'
                      : inZone
                      ? NS_COLORS.liveText
                      : NS_COLORS.focusText,
                  }}
                >
                  {isTraining ? `${focusScore}%` : '—'}
                </div>
              )}
            </div>

            {isTraining && !error ? (
              <span className={inZone ? 'ns-pill ns-pill--live' : 'ns-pill ns-pill--warn'}>
                {inZone ? (
                  <CheckCircle2 size={13} aria-hidden="true" />
                ) : (
                  <Target size={13} aria-hidden="true" />
                )}
                <span>{inZone ? 'IN THE ZONE' : 'BELOW TARGET'}</span>
              </span>
            ) : (
              <span className="ns-pill">Target ≥ {targetScore}%</span>
            )}
          </div>

          <div
            className="ns-bar-track"
            style={{ height: '20px', borderRadius: '999px' }}
            role="progressbar"
            aria-label="Live focus probability compared to target threshold"
            aria-valuenow={isTraining ? focusScore : 0}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${targetScore}%`,
                right: 0,
                background: 'var(--ns-emerald-soft)',
              }}
              aria-hidden="true"
            />
            <div
              className="ns-bar-fill"
              style={{
                width: `${isTraining ? focusScore : 0}%`,
                background: inZone ? NS_COLORS.live : NS_COLORS.focus,
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${targetScore}%`,
                width: '2.5px',
                background: 'var(--ns-text)',
              }}
              aria-hidden="true"
            />
          </div>

          <div
            className="ns-mono"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.75rem',
              color: 'var(--ns-text-muted)',
            }}
          >
            <span>0%</span>
            <span style={{ color: 'var(--ns-text-secondary)', fontWeight: 600 }}>
              Target Marker · {targetScore}%
            </span>
            <span>100%</span>
          </div>
        </div>

        {/* Action Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            paddingTop: '16px',
            borderTop: '1px solid var(--ns-border)',
          }}
        >
          <span style={{ fontSize: '0.82rem', color: 'var(--ns-text-muted)' }}>
            Awards <strong style={{ color: 'var(--ns-text)' }}>+10 pts/sec</strong> whenever live
            focus stays at or above {targetScore}%.
          </span>

          <div className="ns-toolbar-group">
            {trainingTime > 0 && !isTraining && (
              <button type="button" className="ns-btn" onClick={handleReset}>
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              className={isTraining ? 'ns-btn ns-btn--lg ns-btn--danger' : 'ns-btn ns-btn--lg ns-btn--primary'}
              onClick={handleToggle}
            >
              {isTraining ? (
                <>
                  <Square size={14} aria-hidden="true" />
                  <span>Stop Training</span>
                </>
              ) : (
                <>
                  <Play size={14} aria-hidden="true" />
                  <span>Start Training</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Right Hairline Session Scoreboard Rail */}
      <aside className="ns-inspector-rail" style={{ position: 'static' }} aria-label="Training session scoreboard">
        <div className="ns-rail-section">
          <h3 className="ns-section-title" style={{ fontSize: '0.9rem' }}>
            Session Scoreboard
          </h3>

          <div className="ns-stat-list">
            <div className="ns-stat-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--ns-text-secondary)' }}>
                <Clock size={14} style={{ color: 'var(--ns-text-muted)' }} aria-hidden="true" />
                Elapsed
              </span>
              <span className="ns-mono" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                {formatTime(trainingTime)}
              </span>
            </div>

            <div className="ns-stat-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--ns-text-secondary)' }}>
                <Trophy size={14} style={{ color: NS_COLORS.warningText }} aria-hidden="true" />
                Session Points
              </span>
              <span className="ns-mono" style={{ fontSize: '1.05rem', fontWeight: 700, color: NS_COLORS.warningText }}>
                {points}
              </span>
            </div>

            <div className="ns-stat-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--ns-text-secondary)' }}>
                <Zap size={14} style={{ color: NS_COLORS.liveText }} aria-hidden="true" />
                Time In Zone
              </span>
              <span className="ns-mono" style={{ fontSize: '1.05rem', fontWeight: 700, color: NS_COLORS.liveText }}>
                {formatTime(timeInZone)}{' '}
                <span style={{ fontSize: '0.75rem', color: 'var(--ns-text-muted)', fontWeight: 500 }}>
                  ({zoneHitRate}%)
                </span>
              </span>
            </div>

            <div className="ns-stat-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--ns-text-secondary)' }}>
                <Flame size={14} style={{ color: NS_COLORS.focusText }} aria-hidden="true" />
                Streak / Best
              </span>
              <span className="ns-mono" style={{ fontSize: '1.05rem', fontWeight: 700, color: NS_COLORS.focusText }}>
                {streak}s{' '}
                <span style={{ fontSize: '0.75rem', color: 'var(--ns-text-muted)', fontWeight: 500 }}>
                  / {bestStreak}s
                </span>
              </span>
            </div>

            <div className="ns-stat-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--ns-text-secondary)' }}>
                <Target size={14} style={{ color: NS_COLORS.engagementText }} aria-hidden="true" />
                Engagement β/(α+θ)
              </span>
              <span className="ns-mono" style={{ fontSize: '1.05rem', fontWeight: 700, color: NS_COLORS.engagementText }}>
                {isTraining ? cognitiveIndices.engagement_index.toFixed(2) : '—'}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
