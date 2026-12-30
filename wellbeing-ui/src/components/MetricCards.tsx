import { Brain, Focus, Activity, Sparkles } from 'lucide-react';

interface MetricCardsProps {
  liveFocus: number;
  liveStress: number;
  liveEngagement: number;
  highStressStudents: number;
  studentsTotal: number;
  isLiveConnected: boolean;
}

export function MetricCards({
  liveFocus,
  liveStress,
  liveEngagement,
  highStressStudents,
  studentsTotal,
  isLiveConnected,
}: MetricCardsProps) {
  const focusVal = Math.round(liveFocus);
  const stressVal = Math.round(liveStress);
  const engagementVal = Math.round(liveEngagement);

  return (
    <div className="ns-kpi-grid">
      <div className="ns-kpi-card">
        <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Focus className="w-3.5 h-3.5 text-blue-400" /> Cohort Focus
        </span>
        <div className="ns-kpi-value" style={{ color: '#60a5fa' }}>
          {isLiveConnected ? `${focusVal}%` : '—'}
        </div>
        <div className="ns-progress-track">
          <div className="ns-progress-fill" style={{ width: `${focusVal}%`, background: '#3b82f6' }} />
        </div>
      </div>

      <div className="ns-kpi-card">
        <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Activity className="w-3.5 h-3.5 text-rose-400" /> Cohort Stress
        </span>
        <div className="ns-kpi-value" style={{ color: '#fb7185' }}>
          {isLiveConnected ? `${stressVal}%` : '—'}
        </div>
        <div className="ns-progress-track">
          <div className="ns-progress-fill" style={{ width: `${stressVal}%`, background: '#f43f5e' }} />
        </div>
      </div>

      <div className="ns-kpi-card">
        <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Spectral Engagement
        </span>
        <div className="ns-kpi-value" style={{ color: '#22d3ee' }}>
          {isLiveConnected ? `${engagementVal}%` : '—'}
        </div>
        <div className="ns-progress-track">
          <div className="ns-progress-fill" style={{ width: `${engagementVal}%`, background: '#06b6d4' }} />
        </div>
      </div>

      <div className="ns-kpi-card">
        <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Brain className="w-3.5 h-3.5 text-amber-400" /> High-Stress Nodes
        </span>
        <div className="ns-kpi-value" style={{ color: '#fbbf24' }}>
          {isLiveConnected ? `${highStressStudents}/${studentsTotal}` : '—'}
        </div>
        <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
          Students with stress prob ≥ 45%
        </span>
      </div>
    </div>
  );
}
