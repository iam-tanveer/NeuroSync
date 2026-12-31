import { Activity, AlertTriangle, Focus, Sparkles } from 'lucide-react';
import { NS_COLORS } from '../lib/theme';

interface MetricCardsProps {
  liveFocus: number;
  liveStress: number;
  liveEngagement: number;
  highStressStudents: number;
  studentsTotal: number;
  isLiveConnected: boolean;
  error?: string | null;
}

export function MetricCards({
  liveFocus,
  liveStress,
  liveEngagement,
  highStressStudents,
  studentsTotal,
  isLiveConnected,
  error,
}: MetricCardsProps) {
  const focusVal = Math.round(liveFocus);
  const stressVal = Math.round(liveStress);
  const engagementVal = Math.round(liveEngagement);
  const stressRatioPct =
    studentsTotal > 0 ? Math.round((highStressStudents / studentsTotal) * 100) : 0;

  const renderNumber = (formatted: string, color: string) => {
    if (error) {
      return <span style={{ fontSize: '1rem', color: NS_COLORS.stressText }}>Offline</span>;
    }
    if (!isLiveConnected) {
      return <div className="ns-skeleton" style={{ height: '30px', width: '84px' }} />;
    }
    return <span style={{ color }}>{formatted}</span>;
  };

  return (
    <section className="ns-metric-strip" aria-label="Cohort telemetry summary">
      <div className="ns-metric-cell">
        <div className="ns-metric-head">
          <span className="ns-metric-label">
            <Focus size={13} style={{ color: NS_COLORS.focusText }} aria-hidden="true" />
            Cohort Focus
          </span>
          {isLiveConnected && (
            <span className={focusVal >= 50 ? 'ns-pill ns-pill--focus' : 'ns-pill ns-pill--warn'}>
              {focusVal >= 50 ? 'On Target' : 'Low'}
            </span>
          )}
        </div>
        <div className="ns-metric-val">{renderNumber(`${focusVal}%`, NS_COLORS.focusText)}</div>
        <div className="ns-bar-track" aria-hidden="true">
          <div
            className="ns-bar-fill"
            style={{ width: `${isLiveConnected ? focusVal : 0}%`, background: NS_COLORS.focus }}
          />
        </div>
      </div>

      <div className="ns-metric-cell">
        <div className="ns-metric-head">
          <span className="ns-metric-label">
            <Activity size={13} style={{ color: NS_COLORS.stressText }} aria-hidden="true" />
            Cohort Stress
          </span>
          {isLiveConnected && (
            <span className={stressVal >= 42 ? 'ns-pill ns-pill--danger' : 'ns-pill ns-pill--live'}>
              {stressVal >= 42 ? 'Elevated' : 'Nominal'}
            </span>
          )}
        </div>
        <div className="ns-metric-val">{renderNumber(`${stressVal}%`, NS_COLORS.stressText)}</div>
        <div className="ns-bar-track" aria-hidden="true">
          <div
            className="ns-bar-fill"
            style={{ width: `${isLiveConnected ? stressVal : 0}%`, background: NS_COLORS.stress }}
          />
        </div>
      </div>

      <div className="ns-metric-cell">
        <div className="ns-metric-head">
          <span className="ns-metric-label">
            <Sparkles size={13} style={{ color: NS_COLORS.engagementText }} aria-hidden="true" />
            Engagement
          </span>
          <span className="ns-mono" style={{ fontSize: '0.72rem', color: 'var(--ns-text-muted)' }}>
            β/(α+θ)
          </span>
        </div>
        <div className="ns-metric-val">
          {renderNumber(`${engagementVal}%`, NS_COLORS.engagementText)}
        </div>
        <div className="ns-bar-track" aria-hidden="true">
          <div
            className="ns-bar-fill"
            style={{
              width: `${isLiveConnected ? engagementVal : 0}%`,
              background: NS_COLORS.engagement,
            }}
          />
        </div>
      </div>

      <div className="ns-metric-cell">
        <div className="ns-metric-head">
          <span className="ns-metric-label">
            <AlertTriangle size={13} style={{ color: NS_COLORS.warningText }} aria-hidden="true" />
            High-Stress Nodes
          </span>
          {isLiveConnected && (
            <span className="ns-mono" style={{ fontSize: '0.72rem', color: 'var(--ns-text-muted)' }}>
              {stressRatioPct}%
            </span>
          )}
        </div>
        <div className="ns-metric-val">
          {renderNumber(`${highStressStudents}/${studentsTotal}`, NS_COLORS.warningText)}
        </div>
        <div className="ns-bar-track" aria-hidden="true">
          <div
            className="ns-bar-fill"
            style={{
              width: `${isLiveConnected ? stressRatioPct : 0}%`,
              background: stressRatioPct >= 35 ? NS_COLORS.stress : NS_COLORS.warning,
            }}
          />
        </div>
      </div>
    </section>
  );
}
