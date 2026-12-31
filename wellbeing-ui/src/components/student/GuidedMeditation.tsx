import { useEffect, useRef, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Activity, Clock, Pause, Play, Waves, Wind } from 'lucide-react';
import { motion } from 'motion/react';
import { useMuseData } from './useMuseData';
import { NS_COLORS } from '../../lib/theme';

type BreathPhase = 'inhale' | 'hold' | 'exhale' | 'rest';

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function GuidedMeditation() {
  const [isActive, setIsActive] = useState(false);
  const [phase, setPhase] = useState<BreathPhase>('inhale');
  const [duration, setDuration] = useState(5);
  const [breathPattern, setBreathPattern] = useState('4-4-4-4');
  const [timeRemaining, setTimeRemaining] = useState(300);
  const [breathCount, setBreathCount] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const { calmScore, stressScore, relativeBandPowers } = useMuseData(isActive);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const parts = breathPattern.split('-').map(Number);
  const inhaleTime = parts[0] || 4;
  const holdTime = parts[1] || 4;
  const exhaleTime = parts[2] || 4;
  const restTime = parts[3] || 0;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          setIsActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive]);

  useEffect(() => {
    if (!isActive) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    let cancelled = false;
    const runCycle = () => {
      if (cancelled) return;
      setPhase('inhale');
      timerRef.current = setTimeout(() => {
        if (cancelled) return;
        setPhase('hold');
        timerRef.current = setTimeout(() => {
          if (cancelled) return;
          setPhase('exhale');
          setBreathCount((c) => c + 1);
          timerRef.current = setTimeout(() => {
            if (cancelled) return;
            if (restTime > 0) {
              setPhase('rest');
              timerRef.current = setTimeout(runCycle, restTime * 1000);
            } else {
              runCycle();
            }
          }, exhaleTime * 1000);
        }, holdTime * 1000);
      }, inhaleTime * 1000);
    };

    runCycle();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isActive, inhaleTime, holdTime, exhaleTime, restTime]);

  const targetScale = !isActive
    ? 0.72
    : reducedMotion
    ? 0.85
    : phase === 'inhale' || phase === 'hold'
    ? 1.0
    : 0.58;

  const phaseText = !isActive
    ? 'Ready'
    : phase === 'inhale'
    ? 'Breathe In'
    : phase === 'hold'
    ? 'Hold'
    : phase === 'exhale'
    ? 'Breathe Out'
    : 'Hold Empty';

  const phaseSubtext = !isActive
    ? `${inhaleTime}s in · ${holdTime}s hold · ${exhaleTime}s out${restTime ? ` · ${restTime}s rest` : ''}`
    : `${breathCount} cycle${breathCount === 1 ? '' : 's'} completed`;

  const phaseColor = !isActive
    ? '#475569'
    : phase === 'inhale'
    ? NS_COLORS.focusHex
    : phase === 'hold'
    ? NS_COLORS.spectralHex
    : phase === 'exhale'
    ? NS_COLORS.calmHex
    : '#64748b';

  const phaseTransitionDuration = reducedMotion
    ? 0.2
    : !isActive
    ? 0.35
    : phase === 'inhale'
    ? inhaleTime
    : phase === 'exhale'
    ? exhaleTime
    : 0.4;

  const alphaPct = relativeBandPowers?.alpha ?? 0;

  return (
    <div className="ns-split-stage">
      {/* Left Calm Breathing Pacer Stage */}
      <section
        className="ns-surface ns-surface-pad"
        style={{
          padding: '36px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '24px',
        }}
        aria-label="Live breathing pacer"
      >
        <div className="ns-breath-stage">
          <div className="ns-breath-outer-ring" aria-hidden="true" />
          <div className="ns-breath-inner-ring" aria-hidden="true" />

          <motion.div
            className="ns-breath-orb"
            animate={{
              scale: targetScale,
              backgroundColor: phaseColor,
              opacity: isActive ? 0.88 : 0.42,
            }}
            transition={{
              duration: phaseTransitionDuration,
              ease: 'easeInOut',
            }}
          />

          <div className="ns-breath-copy" aria-live="polite">
            <span style={{ fontSize: '1.45rem', fontWeight: 700, color: '#ffffff' }}>
              {phaseText}
            </span>
            <span style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.9)', marginTop: '4px' }}>
              {phaseSubtext}
            </span>
          </div>
        </div>

        <div
          className="ns-mono"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--ns-text-secondary)',
            fontSize: '0.92rem',
          }}
        >
          <Clock size={15} aria-hidden="true" />
          <span>{formatTime(timeRemaining)} remaining</span>
        </div>

        <button
          type="button"
          className={isActive ? 'ns-btn ns-btn--lg ns-btn--danger' : 'ns-btn ns-btn--lg ns-btn--teal'}
          onClick={() => {
            if (isActive) {
              setIsActive(false);
            } else {
              setTimeRemaining(duration * 60);
              setBreathCount(0);
              setPhase('inhale');
              setIsActive(true);
            }
          }}
        >
          {isActive ? (
            <>
              <Pause size={14} aria-hidden="true" />
              <span>Stop Biofeedback</span>
            </>
          ) : (
            <>
              <Play size={14} aria-hidden="true" />
              <span>Start Breathing Session</span>
            </>
          )}
        </button>
      </section>

      {/* Right Rail: Configuration + Live EEG Biofeedback Response */}
      <aside className="ns-inspector-rail" style={{ position: 'static' }} aria-label="Session settings and live EEG response">
        <div className="ns-rail-section">
          <h2 className="ns-section-title" style={{ fontSize: '0.9rem' }}>
            <Wind size={15} style={{ color: NS_COLORS.calmText }} aria-hidden="true" />
            <span>Session Setup</span>
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="ns-meditation-duration"
              style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--ns-text-secondary)' }}
            >
              Duration
            </label>
            <Select
              value={duration.toString()}
              onValueChange={(val) => {
                const next = Number(val);
                setDuration(next);
                if (!isActive) setTimeRemaining(next * 60);
              }}
              disabled={isActive}
            >
              <SelectTrigger
                id="ns-meditation-duration"
                style={{
                  background: 'var(--ns-surface-inset)',
                  borderColor: 'var(--ns-border-strong)',
                  color: 'var(--ns-text)',
                }}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">3 minutes</SelectItem>
                <SelectItem value="5">5 minutes</SelectItem>
                <SelectItem value="10">10 minutes</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="ns-meditation-cadence"
              style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--ns-text-secondary)' }}
            >
              Respiration Cadence
            </label>
            <Select value={breathPattern} onValueChange={setBreathPattern} disabled={isActive}>
              <SelectTrigger
                id="ns-meditation-cadence"
                style={{
                  background: 'var(--ns-surface-inset)',
                  borderColor: 'var(--ns-border-strong)',
                  color: 'var(--ns-text)',
                }}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="4-4-4-4">4-4-4-4 (Box Breathing)</SelectItem>
                <SelectItem value="4-4-4">4-4-4 (Equal Breath)</SelectItem>
                <SelectItem value="4-7-8">4-7-8 (Deep Relaxation)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="ns-rail-section">
          <h3 className="ns-section-title" style={{ fontSize: '0.9rem' }}>
            Live EEG Response
          </h3>

          <div className="ns-stack" style={{ gap: '12px' }}>
            <div className="ns-meter-row">
              <div className="ns-meter-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--ns-text-secondary)' }}>
                  <Waves size={13} style={{ color: NS_COLORS.calmText }} aria-hidden="true" />
                  EEG Calm
                </span>
                <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.calmText }}>
                  {isActive ? `${calmScore}%` : '—'}
                </span>
              </div>
              <div className="ns-bar-track">
                <div
                  className="ns-bar-fill"
                  style={{ width: `${isActive ? calmScore : 0}%`, background: NS_COLORS.calm }}
                />
              </div>
            </div>

            <div className="ns-meter-row">
              <div className="ns-meter-head">
                <span style={{ color: 'var(--ns-text-secondary)' }}>Alpha Band (8–12 Hz)</span>
                <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.spectralText }}>
                  {isActive ? `${alphaPct.toFixed(1)}%` : '—'}
                </span>
              </div>
              <div className="ns-bar-track">
                <div
                  className="ns-bar-fill"
                  style={{ width: `${isActive ? Math.min(100, alphaPct) : 0}%`, background: NS_COLORS.spectral }}
                />
              </div>
            </div>

            <div className="ns-meter-row">
              <div className="ns-meter-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--ns-text-secondary)' }}>
                  <Activity size={13} style={{ color: NS_COLORS.stressText }} aria-hidden="true" />
                  EEG Stress
                </span>
                <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.stressText }}>
                  {isActive ? `${stressScore}%` : '—'}
                </span>
              </div>
              <div className="ns-bar-track">
                <div
                  className="ns-bar-fill"
                  style={{ width: `${isActive ? stressScore : 0}%`, background: NS_COLORS.stress }}
                />
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
