import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertCircle,
  Clock,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { fetchCohortTimeline, TimelinePoint } from '../lib/api';
import { CHART_TOOLTIP_STYLE, NS_COLORS } from '../lib/theme';

function TimelineTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as TimelinePoint;
  return (
    <div style={CHART_TOOLTIP_STYLE}>
      <div className="ns-mono" style={{ fontWeight: 600, marginBottom: '2px' }}>
        {p.time}
      </div>
      <div style={{ color: 'var(--ns-text-muted)', marginBottom: '6px' }}>{p.topic}</div>
      <div className="ns-mono" style={{ color: NS_COLORS.focusText }}>
        Focus: {p.focus}%
      </div>
      <div className="ns-mono" style={{ color: NS_COLORS.stressText }}>
        Stress: {p.stress}%
      </div>
      <div className="ns-mono" style={{ color: NS_COLORS.engagementText }}>
        Engagement: {p.engagement}%
      </div>
    </div>
  );
}

export function LectureTimeline() {
  const [livePoints, setLivePoints] = useState<TimelinePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const pts = await fetchCohortTimeline();
        if (!cancelled) {
          setLivePoints(pts);
          setError(null);
          setLoading(false);
        }
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message || 'Unable to load cohort timeline');
          setLoading(false);
        }
      }
    };

    load();
    const id = setInterval(load, 4000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [retryTick]);

  if (loading) {
    return (
      <div className="ns-stack" role="status" aria-live="polite">
        <span className="sr-only">Loading cohort timeline...</span>
        <div className="ns-skeleton" style={{ height: '90px' }} />
        <div className="ns-skeleton" style={{ height: '380px' }} />
      </div>
    );
  }

  if (error && livePoints.length === 0) {
    return (
      <div className="ns-surface ns-empty-state" role="alert">
        <div className="ns-empty-icon" style={{ color: NS_COLORS.stressText }}>
          <AlertCircle size={22} aria-hidden="true" />
        </div>
        <h2 style={{ fontSize: '1.05rem', fontWeight: 600, margin: 0 }}>
          Unable to load cohort timeline
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--ns-text-muted)', maxWidth: '46ch', margin: 0 }}>
          {error}. Verify the NeuroSync FastAPI backend is reachable on port 8000.
        </p>
        <button
          type="button"
          className="ns-btn ns-btn--primary ns-btn--sm"
          onClick={() => {
            setLoading(true);
            setRetryTick((t) => t + 1);
          }}
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (livePoints.length === 0) {
    return (
      <div className="ns-surface ns-empty-state">
        <div className="ns-empty-icon">
          <Clock size={22} aria-hidden="true" />
        </div>
        <h2 style={{ fontSize: '1.05rem', fontWeight: 600, margin: 0 }}>
          Waiting for timeline checkpoints
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--ns-text-muted)', maxWidth: '46ch', margin: 0 }}>
          Cohort snapshots append every 4 seconds as live or replayed EEG windows are classified.
        </p>
      </div>
    );
  }

  const peakFocusPt = livePoints.reduce(
    (best, cur) => (cur.focus > best.focus ? cur : best),
    livePoints[0]
  );
  const peakStressPt = livePoints.reduce(
    (best, cur) => (cur.stress > best.stress ? cur : best),
    livePoints[0]
  );
  const avgEngagement =
    livePoints.reduce((acc, cur) => acc + cur.engagement, 0) / livePoints.length;

  return (
    <div className="ns-stack">
      <section className="ns-metric-strip ns-metric-strip--3" aria-label="Timeline checkpoint highlights">
        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <TrendingUp size={13} style={{ color: NS_COLORS.focusText }} aria-hidden="true" />
            Peak Focus Checkpoint
          </span>
          <div className="ns-metric-val" style={{ color: NS_COLORS.focusText }}>
            {peakFocusPt.focus}%
          </div>
          <span className="ns-metric-meta">
            <span className="ns-mono">{peakFocusPt.time}</span> · {peakFocusPt.topic}
          </span>
        </div>

        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <Activity size={13} style={{ color: NS_COLORS.engagementText }} aria-hidden="true" />
            Mean Engagement
          </span>
          <div className="ns-metric-val" style={{ color: NS_COLORS.engagementText }}>
            {avgEngagement.toFixed(1)}%
          </div>
          <span className="ns-metric-meta">
            Across {livePoints.length} sampled checkpoints
          </span>
        </div>

        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <TrendingDown size={13} style={{ color: NS_COLORS.stressText }} aria-hidden="true" />
            Peak Stress Checkpoint
          </span>
          <div className="ns-metric-val" style={{ color: NS_COLORS.stressText }}>
            {peakStressPt.stress}%
          </div>
          <span className="ns-metric-meta">
            <span className="ns-mono">{peakStressPt.time}</span> · {peakStressPt.topic}
          </span>
        </div>
      </section>

      <section className="ns-surface ns-surface-pad" aria-label="Live cohort timeline chart">
        <div className="ns-section-head">
          <div>
            <h2 className="ns-section-title">
              <Clock size={15} style={{ color: NS_COLORS.engagementText }} aria-hidden="true" />
              <span>Rolling Lecture Trajectory</span>
            </h2>
            <p className="ns-section-sub">
              Real cohort classifications recorded every ~4 seconds ({livePoints.length} checkpoints)
            </p>
          </div>
          <span className="ns-pill ns-pill--live">Live Backend Trace</span>
        </div>

        <ResponsiveContainer width="100%" height={380}>
          <AreaChart data={livePoints} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="nsGradFocus" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={NS_COLORS.focusHex} stopOpacity={0.22} />
                <stop offset="100%" stopColor={NS_COLORS.focusHex} stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="nsGradStress" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={NS_COLORS.stressHex} stopOpacity={0.2} />
                <stop offset="100%" stopColor={NS_COLORS.stressHex} stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="nsGradEng" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={NS_COLORS.engagementHex} stopOpacity={0.18} />
                <stop offset="100%" stopColor={NS_COLORS.engagementHex} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={NS_COLORS.grid} />
            <XAxis dataKey="time" tickMargin={8} />
            <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Tooltip content={<TimelineTooltip />} />
            <Legend />
            <Area
              type="monotone"
              dataKey="focus"
              stroke={NS_COLORS.focusHex}
              strokeWidth={2}
              fill="url(#nsGradFocus)"
              name="Focus %"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="stress"
              stroke={NS_COLORS.stressHex}
              strokeWidth={2}
              fill="url(#nsGradStress)"
              name="Stress %"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="engagement"
              stroke={NS_COLORS.engagementHex}
              strokeWidth={2}
              fill="url(#nsGradEng)"
              name="Engagement %"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </section>
    </div>
  );
}
