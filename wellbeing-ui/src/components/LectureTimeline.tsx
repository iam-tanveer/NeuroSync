import { useEffect, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Clock, TrendingDown, TrendingUp, Activity } from 'lucide-react';
import { fetchCohortTimeline, TimelinePoint } from '../lib/api';

export function LectureTimeline() {
  const [livePoints, setLivePoints] = useState<TimelinePoint[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const pts = await fetchCohortTimeline();
        if (!cancelled) {
          setLivePoints(pts);
        }
      } catch {
        // ignore
      }
    };
    load();
    const id = setInterval(load, 4000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  if (livePoints.length === 0) {
    return (
      <div className="ns-panel" style={{ padding: '32px', color: '#94a3b8' }}>
        Waiting for live cohort timeline checkpoints from backend...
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

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const p = payload[0].payload;
      return (
        <div
          style={{
            background: '#0f172a',
            border: '1px solid rgba(148,163,184,0.28)',
            borderRadius: '10px',
            padding: '10px 12px',
            fontSize: '0.78rem',
            color: '#f8fafc',
          }}
        >
          <p style={{ fontWeight: 600 }}>{p.time}</p>
          <p style={{ color: '#94a3b8', marginBottom: '4px' }}>{p.topic}</p>
          <p style={{ color: '#60a5fa' }}>Focus: {p.focus}%</p>
          <p style={{ color: '#fb7185' }}>Stress: {p.stress}%</p>
          <p style={{ color: '#22d3ee' }}>Engagement: {p.engagement}%</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="ns-panel" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: '#f8fafc' }}>
              <Clock className="w-4 h-4 text-sky-400" />
              Live Cohort Timeline
            </div>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              Real rolling cohort telemetry recorded every ~4 seconds ({livePoints.length} checkpoints)
            </div>
          </div>
          <span className="ns-pill ns-pill--live">100% Live Backend Trace</span>
        </div>

        <ResponsiveContainer width="100%" height={330}>
          <AreaChart data={livePoints}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
            <XAxis dataKey="time" />
            <YAxis domain={[0, 100]} />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Area
              type="monotone"
              dataKey="focus"
              stroke="#3b82f6"
              fill="rgba(59,130,246,0.22)"
              name="Focus %"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="stress"
              stroke="#f43f5e"
              fill="rgba(244,63,94,0.2)"
              name="Stress %"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="engagement"
              stroke="#06b6d4"
              fill="rgba(6,182,212,0.18)"
              name="Engagement %"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="ns-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <TrendingUp className="w-3.5 h-3.5 text-blue-400" /> Peak Focus Checkpoint
          </span>
          <div className="ns-kpi-value" style={{ color: '#60a5fa' }}>{peakFocusPt.focus}%</div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            {peakFocusPt.time} · {peakFocusPt.topic}
          </div>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Activity className="w-3.5 h-3.5 text-cyan-400" /> Mean Engagement
          </span>
          <div className="ns-kpi-value" style={{ color: '#22d3ee' }}>
            {avgEngagement.toFixed(1)}%
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            Across {livePoints.length} sampled checkpoints
          </div>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <TrendingDown className="w-3.5 h-3.5 text-rose-400" /> Peak Stress Checkpoint
          </span>
          <div className="ns-kpi-value" style={{ color: '#fb7185' }}>{peakStressPt.stress}%</div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            {peakStressPt.time} · {peakStressPt.topic}
          </div>
        </div>
      </div>
    </div>
  );
}
