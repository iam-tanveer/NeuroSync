import { Brain, Activity, Users, Zap, AlertCircle, Loader2 } from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { StateDistributionItem, StudentNode } from '../lib/api';

interface RealTimeMonitorProps {
  classFocus: number;
  classStress: number;
  classEngagement: number;
  activeStudents: number;
  highStressStudents: number;
  stateDistribution: StateDistributionItem[];
  studentNodes: StudentNode[];
  moduleLabel: string;
  sourceMode: string;
  error: string | null;
}

export function RealTimeMonitor({
  classFocus,
  classStress,
  classEngagement,
  activeStudents,
  highStressStudents,
  stateDistribution,
  studentNodes,
  moduleLabel,
  sourceMode,
  error,
}: RealTimeMonitorProps) {
  const renderMetric = (value: number, color: string) => {
    if (error) return <span style={{ color: '#fda4af', fontSize: '1.1rem' }}>Offline</span>;
    if (activeStudents === 0) return <Loader2 className="w-6 h-6 animate-spin text-slate-400" />;
    return <span style={{ color }}>{value.toFixed(1)}%</span>;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Live Status Strip */}
      <div
        className="ns-panel"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          borderColor: 'rgba(16,185,129,0.28)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '999px',
              background: '#10b981',
              boxShadow: '0 0 12px #10b981',
            }}
          />
          <div>
            <div style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.95rem' }}>
              Simulated Cohort Telemetry · {moduleLabel}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              {activeStudents || 24} virtual students sampled from real Muse 2 EEG windows ·{' '}
              {highStressStudents} high stress
            </div>
          </div>
        </div>
        <span className="ns-pill ns-pill--live">
          {sourceMode === 'live_lsl' ? 'Live LSL + Cohort' : 'Real-EEG Cohort Simulation'}
        </span>
      </div>

      {error && (
        <div
          className="ns-panel"
          style={{
            padding: '14px 18px',
            borderColor: 'rgba(244,63,94,0.45)',
            background: 'rgba(244,63,94,0.1)',
            color: '#fecdd3',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.88rem',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            <strong>Backend Connection Error:</strong> {error}. Make sure the FastAPI backend is running on port 8000.
          </span>
        </div>
      )}

      {/* 3 Core Cohort Cards */}
      <div className="ns-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Brain className="w-3.5 h-3.5 text-blue-400" /> Mean Cohort Focus
          </span>
          <div className="ns-kpi-value">{renderMetric(classFocus, '#60a5fa')}</div>
          <div className="ns-progress-track">
            <div className="ns-progress-fill" style={{ width: `${classFocus}%`, background: '#3b82f6' }} />
          </div>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Activity className="w-3.5 h-3.5 text-rose-400" /> Mean Cohort Stress
          </span>
          <div className="ns-kpi-value">{renderMetric(classStress, '#fb7185')}</div>
          <div className="ns-progress-track">
            <div className="ns-progress-fill" style={{ width: `${classStress}%`, background: '#f43f5e' }} />
          </div>
        </div>

        <div className="ns-kpi-card">
          <span className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Zap className="w-3.5 h-3.5 text-cyan-400" /> Mean Engagement
          </span>
          <div className="ns-kpi-value">{renderMetric(classEngagement, '#22d3ee')}</div>
          <div className="ns-progress-track">
            <div className="ns-progress-fill" style={{ width: `${classEngagement}%`, background: '#06b6d4' }} />
          </div>
        </div>
      </div>

      {/* 24-Student Live EEG Node Grid */}
      {studentNodes.length > 0 && (
        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontWeight: 600, color: '#f8fafc' }}>
                24-Student Cohort Matrix (Real-EEG Inference)
              </div>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                S-01 tracks the active stream; S-02..S-24 sample staggered 8s Muse 2 EEG windows
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', fontSize: '0.75rem' }}>
              <span className="ns-pill ns-pill--replay">Focus</span>
              <span className="ns-pill ns-pill--live">Calm</span>
              <span className="ns-pill ns-pill--danger">Stress</span>
            </div>
          </div>
          <div className="ns-cohort-grid">
            {studentNodes.map((n) => (
              <div
                key={n.id}
                className={`ns-student-node ns-student-node--${n.state}`}
                title={`${n.label}: ${n.state} (Focus ${n.focus}%, Stress ${n.stress}%, Calm ${n.calm}%)`}
              >
                <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#cbd5e1' }}>
                  {n.label}
                </div>
                <div style={{ fontSize: '0.72rem', textTransform: 'capitalize', color: '#f8fafc', marginTop: '2px' }}>
                  {n.state}
                </div>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>
                  {Math.round(Math.max(n.focus, n.stress, n.calm))}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Distribution Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
            <Users className="w-4 h-4 text-sky-400" />
            Cognitive State Distribution
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '12px' }}>
            Aggregated across {activeStudents || 24} simulated nodes
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={stateDistribution}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ value }) => (value > 0 ? `${value}%` : '')}
                outerRadius={78}
                dataKey="value"
                isAnimationActive={false}
              >
                {stateDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: '10px',
                  color: '#f8fafc',
                }}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
            State Share (%)
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '12px' }}>
            Live proportion of cohort per cognitive state
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={stateDistribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
              <XAxis dataKey="name" angle={-15} textAnchor="end" height={64} />
              <YAxis domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: '10px',
                  color: '#f8fafc',
                }}
              />
              <Bar dataKey="value" name="Share %" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {stateDistribution.map((entry, index) => (
                  <Cell key={`bar-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
