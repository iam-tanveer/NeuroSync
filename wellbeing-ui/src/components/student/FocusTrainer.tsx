import { useState, useEffect, useRef } from 'react';
import { Button } from '../ui/button';
import { Trophy, Target, Zap, Brain, Loader2 } from 'lucide-react';
import { useMuseData } from './useMuseData';

export function FocusTrainer() {
  const [isTraining, setIsTraining] = useState(false);
  const [trainingTime, setTrainingTime] = useState(0);
  const [targetScore, setTargetScore] = useState(65);
  const [points, setPoints] = useState(0);
  const [timeInZone, setTimeInZone] = useState(0);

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
      }
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [isTraining, targetScore]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const inZone = isTraining && focusScore >= targetScore;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="ns-kpi-grid">
        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Trophy className="w-3.5 h-3.5 text-amber-400" /> Session Points
          </span>
          <div className="ns-kpi-value" style={{ color: '#fbbf24' }}>{points}</div>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>+10 pts/sec above threshold</span>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Zap className="w-3.5 h-3.5 text-emerald-400" /> Time In Zone
          </span>
          <div className="ns-kpi-value" style={{ color: '#34d399' }}>{formatTime(timeInZone)}</div>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Target ≥ {targetScore}% focus</span>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Target className="w-3.5 h-3.5 text-sky-400" /> Engagement Index
          </span>
          <div className="ns-kpi-value" style={{ color: '#38bdf8' }}>
            {cognitiveIndices.engagement_index.toFixed(2)}
          </div>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Live β / (α + θ) spectral ratio</span>
        </div>
      </div>

      <div className="ns-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: '1.05rem', color: '#f8fafc' }}>
              EEG Neurofeedback Focus Trainer
            </div>
            <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              Switch the top bar between Calm, Focus, and Stress to test threshold feedback live
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {[50, 65, 80].map((t) => (
              <Button
                key={t}
                size="sm"
                variant={targetScore === t ? 'default' : 'outline'}
                style={{
                  background: targetScore === t ? '#2563eb' : 'rgba(30,41,59,0.7)',
                  color: targetScore === t ? '#fff' : '#cbd5e1',
                  borderColor: 'rgba(148,163,184,0.25)',
                }}
                onClick={() => setTargetScore(t)}
              >
                Target {t}%
              </Button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#e2e8f0', fontWeight: 500 }}>
              <Brain className="w-4 h-4 text-blue-400" /> Live Focus Probability
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {isTraining && (
                <span className={inZone ? 'ns-pill ns-pill--live' : 'ns-pill ns-pill--warn'}>
                  {inZone ? 'IN THE ZONE' : 'BELOW TARGET'}
                </span>
              )}
              {error ? (
                <span style={{ color: '#fda4af' }}>Offline</span>
              ) : isLoading && trainingTime < 2 ? (
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
              ) : (
                <span style={{ fontSize: '1.6rem', fontWeight: 700, color: inZone ? '#34d399' : '#60a5fa', fontVariantNumeric: 'tabular-nums' }}>
                  {focusScore}%
                </span>
              )}
            </div>
          </div>

          <div className="ns-progress-track" style={{ height: '16px' }}>
            <div
              className="ns-progress-fill"
              style={{
                width: `${focusScore}%`,
                background: inZone ? '#10b981' : '#3b82f6',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${targetScore}%`,
                width: '2px',
                background: '#f43f5e',
              }}
              title={`Target: ${targetScore}%`}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#94a3b8' }}>
            <span>0%</span>
            <span style={{ color: '#fb7185' }}>Target Threshold: {targetScore}%</span>
            <span>100%</span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '16px',
            borderRadius: '12px',
            background: 'rgba(15,23,42,0.75)',
            border: '1px solid rgba(148,163,184,0.16)',
          }}
        >
          <div>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Session Elapsed</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#f8fafc', fontVariantNumeric: 'tabular-nums' }}>
              {formatTime(trainingTime)}
            </div>
          </div>
          <Button
            size="lg"
            onClick={() => {
              if (isTraining) {
                setIsTraining(false);
              } else {
                setTrainingTime(0);
                setPoints(0);
                setTimeInZone(0);
                setIsTraining(true);
              }
            }}
            style={{
              background: isTraining ? '#e11d48' : '#2563eb',
              color: '#ffffff',
            }}
          >
            {isTraining ? 'Stop Training' : 'Start Training'}
          </Button>
        </div>
      </div>
    </div>
  );
}
