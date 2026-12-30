import { useState, useEffect } from 'react';
import { Button } from '../ui/button';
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
import { Clock, Brain, Activity, Trash2, Database } from 'lucide-react';
import { toast } from 'sonner';
import { clearSessionHistory, fetchSessionHistory, SessionRecord } from '../../lib/api';

export function SessionAnalytics() {
  const [sessionsData, setSessionsData] = useState<SessionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = () => {
    setLoading(true);
    fetchSessionHistory()
      .then((rows) => setSessionsData(rows))
      .catch(() => setSessionsData([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleClear = async () => {
    try {
      await clearSessionHistory();
      setSessionsData([]);
      toast.success('Cleared recorded session history');
    } catch {
      toast.error('Failed to clear session history');
    }
  };

  if (loading) {
    return (
      <div className="ns-panel" style={{ padding: '32px', color: '#94a3b8' }}>
        Loading recorded sessions from SQLite...
      </div>
    );
  }

  if (sessionsData.length === 0) {
    return (
      <div className="ns-panel" style={{ padding: '42px 24px', textAlign: 'center' }}>
        <Database className="w-8 h-8 text-sky-400 mx-auto mb-3" />
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#f8fafc', marginBottom: '6px' }}>
          No Recorded Sessions Yet
        </h3>
        <p style={{ fontSize: '0.9rem', color: '#94a3b8', maxWidth: '480px', margin: '0 auto' }}>
          To keep analytics 100% real with zero placeholder data, sessions only appear here once
          you run the <strong>Live EEG</strong> tab for 3+ seconds and click{' '}
          <strong>End &amp; Save Session</strong>.
        </p>
      </div>
    );
  }

  const totalSec = sessionsData.reduce(
    (acc, s) => acc + (s.durationSeconds ?? s.duration * 60),
    0
  );
  const avgFocus = Math.round(
    sessionsData.reduce((acc, s) => acc + s.avgFocus, 0) / sessionsData.length
  );
  const avgStress = Math.round(
    sessionsData.reduce((acc, s) => acc + s.avgStress, 0) / sessionsData.length
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <span className="ns-pill ns-pill--live">
          <Database className="w-3.5 h-3.5" />
          {sessionsData.length} Real SQLite-Persisted Session{sessionsData.length === 1 ? '' : 's'}
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={handleClear}
          style={{
            background: 'rgba(15,23,42,0.75)',
            color: '#fda4af',
            borderColor: 'rgba(244,63,94,0.3)',
          }}
        >
          <Trash2 className="w-3.5 h-3.5 mr-1.5" />
          Clear History
        </Button>
      </div>

      {/* Real KPI Summary */}
      <div className="ns-kpi-grid">
        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Clock className="w-3.5 h-3.5 text-cyan-400" /> Recorded Time
          </span>
          <div className="ns-kpi-value">
            {totalSec < 60 ? `${totalSec}s` : `${Math.round(totalSec / 60)}m`}
          </div>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            Across {sessionsData.length} saved run{sessionsData.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Brain className="w-3.5 h-3.5 text-blue-400" /> Mean Focus
          </span>
          <div className="ns-kpi-value" style={{ color: '#60a5fa' }}>{avgFocus}%</div>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Mean classifier focus prob</span>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Activity className="w-3.5 h-3.5 text-rose-400" /> Mean Stress
          </span>
          <div className="ns-kpi-value" style={{ color: '#fb7185' }}>{avgStress}%</div>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Mean classifier stress prob</span>
        </div>
      </div>

      {/* Real Session Trend */}
      <div className="ns-panel" style={{ padding: '20px' }}>
        <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
          Recorded Sessions Trajectory
        </div>
        <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '12px' }}>
          Mean Focus, Stress, and Calm across your actual saved EEG runs
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={sessionsData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
            <XAxis dataKey="date" />
            <YAxis domain={[0, 100]} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                border: '1px solid rgba(148,163,184,0.25)',
                borderRadius: '10px',
                color: '#f8fafc',
              }}
            />
            <Legend />
            <Area type="monotone" dataKey="avgFocus" stroke="#3b82f6" fill="rgba(59,130,246,0.22)" name="Focus %" />
            <Area type="monotone" dataKey="avgCalm" stroke="#06b6d4" fill="rgba(6,182,212,0.18)" name="Calm %" />
            <Area type="monotone" dataKey="avgStress" stroke="#f43f5e" fill="rgba(244,63,94,0.2)" name="Stress %" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Session Log Table */}
      <div className="ns-panel" style={{ padding: '20px', overflowX: 'auto' }}>
        <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '12px' }}>
          Session Log
        </div>
        <table className="ns-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Scenario</th>
              <th>Duration</th>
              <th>Dominant State</th>
              <th>Focus</th>
              <th>Calm</th>
              <th>Stress</th>
            </tr>
          </thead>
          <tbody>
            {sessionsData.map((s) => (
              <tr key={s.id}>
                <td>{s.date}</td>
                <td><span className="ns-pill">{s.scenario}</span></td>
                <td>{s.durationSeconds ? `${s.durationSeconds}s` : `${s.duration}m`}</td>
                <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{s.dominantState}</td>
                <td style={{ color: '#60a5fa' }}>{s.avgFocus}%</td>
                <td style={{ color: '#22d3ee' }}>{s.avgCalm}%</td>
                <td style={{ color: '#fb7185' }}>{s.avgStress}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
