import { useState, useEffect, useRef } from 'react';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Play, Pause, Clock, Waves } from 'lucide-react';
import { motion } from 'motion/react';
import { useMuseData } from './useMuseData';

type BreathPhase = 'inhale' | 'hold' | 'exhale' | 'rest';

export function GuidedMeditation() {
  const [isActive, setIsActive] = useState(false);
  const [phase, setPhase] = useState<BreathPhase>('inhale');
  const [duration, setDuration] = useState(5);
  const [breathPattern, setBreathPattern] = useState('4-4-4-4');
  const [timeRemaining, setTimeRemaining] = useState(300);
  const [breathCount, setBreathCount] = useState(0);

  const { calmScore, stressScore, relativeBandPowers } = useMuseData(isActive);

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

  const getCircleSize = () => (phase === 'inhale' || phase === 'hold' ? 230 : 128);
  const getPhaseText = () =>
    phase === 'inhale'
      ? 'Breathe In'
      : phase === 'hold'
      ? 'Hold'
      : phase === 'exhale'
      ? 'Breathe Out'
      : 'Hold Empty';
  const getPhaseColor = () =>
    phase === 'inhale'
      ? '#3b82f6'
      : phase === 'hold'
      ? '#8b5cf6'
      : phase === 'exhale'
      ? '#06b6d4'
      : '#475569';

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const alphaPct = relativeBandPowers?.alpha ?? 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="ns-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '1.05rem', color: '#f8fafc' }}>
            Guided Breathing & EEG Biofeedback
          </div>
          <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
            Watch live Calm probability and 8–12 Hz Alpha power respond during breathing cycles
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Duration</label>
            <Select
              value={duration.toString()}
              onValueChange={(val) => setDuration(Number(val))}
              disabled={isActive}
            >
              <SelectTrigger>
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
            <label style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Cadence</label>
            <Select
              value={breathPattern}
              onValueChange={setBreathPattern}
              disabled={isActive}
            >
              <SelectTrigger>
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

        <Button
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
          size="lg"
          style={{
            background: isActive ? '#e11d48' : '#0891b2',
            color: '#ffffff',
          }}
        >
          {isActive ? (
            <>
              <Pause className="w-4 h-4 mr-2" />
              Stop Session
            </>
          ) : (
            <>
              <Play className="w-4 h-4 mr-2" />
              Start Biofeedback Breathing
            </>
          )}
        </Button>
      </div>

      <div
        className="ns-panel"
        style={{
          padding: '32px 20px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '24px',
        }}
      >
        <div
          style={{
            position: 'relative',
            height: '250px',
            width: '250px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <motion.div
            animate={{ width: getCircleSize(), height: getCircleSize() }}
            transition={{
              duration:
                phase === 'inhale' ? inhaleTime : phase === 'exhale' ? exhaleTime : 0.4,
              ease: 'easeInOut',
            }}
            style={{
              backgroundColor: getPhaseColor(),
              borderRadius: '50%',
              opacity: 0.78,
              boxShadow: `0 0 48px ${getPhaseColor()}55`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
            }}
          >
            <span style={{ fontSize: '1.5rem', fontWeight: 700, color: '#ffffff' }}>
              {getPhaseText()}
            </span>
            {isActive && (
              <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.85)', marginTop: '4px' }}>
                {breathCount} cycles
              </span>
            )}
          </div>
        </div>

        {isActive && (
          <div style={{ width: '100%', maxWidth: '580px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', color: '#cbd5e1', fontVariantNumeric: 'tabular-nums' }}>
              <Clock className="w-4 h-4" />
              <span>{formatTime(timeRemaining)} remaining</span>
            </div>

            <div className="ns-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div className="ns-kpi-card" style={{ padding: '14px' }}>
                <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Waves className="w-3.5 h-3.5 text-cyan-400" /> EEG Calm
                </span>
                <div className="ns-kpi-value" style={{ fontSize: '1.5rem', color: '#22d3ee' }}>
                  {calmScore}%
                </div>
              </div>
              <div className="ns-kpi-card" style={{ padding: '14px' }}>
                <span className="ns-kpi-label">Alpha Band %</span>
                <div className="ns-kpi-value" style={{ fontSize: '1.5rem', color: '#818cf8' }}>
                  {alphaPct.toFixed(1)}%
                </div>
              </div>
              <div className="ns-kpi-card" style={{ padding: '14px' }}>
                <span className="ns-kpi-label">EEG Stress</span>
                <div className="ns-kpi-value" style={{ fontSize: '1.5rem', color: '#fb7185' }}>
                  {stressScore}%
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
