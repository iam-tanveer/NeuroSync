import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Radio,
  UserCheck,
} from 'lucide-react';
import { StateDistributionItem, StudentNode } from '../lib/api';
import { NS_COLORS } from '../lib/theme';

interface RealTimeMonitorProps {
  activeStudents: number;
  highStressStudents: number;
  stateDistribution: StateDistributionItem[];
  studentNodes: StudentNode[];
  moduleLabel: string;
  sourceMode: string;
  error: string | null;
}

type NodeFilter = 'all' | 'stress' | 'focus' | 'calm';

const STATE_BAR_COLOR: Record<string, string> = {
  focus: NS_COLORS.focus,
  calm: NS_COLORS.calm,
  stress: NS_COLORS.stress,
};

const STATE_PILL_CLASS: Record<string, string> = {
  focus: 'ns-pill ns-pill--focus',
  calm: 'ns-pill ns-pill--calm',
  stress: 'ns-pill ns-pill--danger',
};

export function RealTimeMonitor({
  activeStudents,
  highStressStudents,
  stateDistribution,
  studentNodes,
  moduleLabel,
  sourceMode,
  error,
}: RealTimeMonitorProps) {
  const [filter, setFilter] = useState<NodeFilter>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<number>(1);

  const counts = useMemo(() => {
    let stress = 0;
    let focus = 0;
    let calm = 0;
    for (const n of studentNodes) {
      if (n.state === 'stress') stress += 1;
      else if (n.state === 'focus') focus += 1;
      else if (n.state === 'calm') calm += 1;
    }
    return { all: studentNodes.length, stress, focus, calm };
  }, [studentNodes]);

  const filteredNodes = useMemo(() => {
    if (filter === 'all') return studentNodes;
    return studentNodes.filter((n) => n.state === filter);
  }, [studentNodes, filter]);

  const selectedNode = useMemo(() => {
    return (
      studentNodes.find((n) => n.id === selectedNodeId) ||
      studentNodes[0] ||
      null
    );
  }, [studentNodes, selectedNodeId]);

  const watchlistNodes = useMemo(() => {
    return [...studentNodes]
      .sort((a, b) => b.stress - a.stress)
      .slice(0, 5);
  }, [studentNodes]);

  return (
    <div className="ns-stack">
      {error && (
        <div className="ns-banner ns-banner--high" role="alert">
          <div className="ns-banner-left">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span>
              <strong style={{ color: 'var(--ns-text)' }}>Backend Connection Error:</strong>{' '}
              {error}. Ensure the FastAPI server is running on port 8000.
            </span>
          </div>
        </div>
      )}

      {/* Master-Detail Classroom Cockpit */}
      <div className="ns-master-detail">
        {/* Left Master Stage: 6x4 Classroom Seating Grid + Stacked Distribution */}
        <div className="ns-stack">
          <section className="ns-surface ns-surface-pad" aria-label="24-student classroom EEG matrix">
            <div className="ns-section-head">
              <div>
                <h2 className="ns-section-title">
                  <Radio
                    size={15}
                    style={{ color: error ? NS_COLORS.stressText : NS_COLORS.liveText }}
                    aria-hidden="true"
                  />
                  <span>Classroom Matrix · {moduleLabel}</span>
                </h2>
                <p className="ns-section-sub">
                  <span className="ns-mono">S-01</span> is the active EEG stream;{' '}
                  <span className="ns-mono">S-02..S-24</span> sample staggered 8s Muse 2 windows (
                  {sourceMode === 'live_lsl' ? 'Live LSL + Cohort' : 'Real-EEG Replay'}).
                </p>
              </div>

              <div className="ns-segmented" role="group" aria-label="Filter classroom nodes by state">
                {(
                  [
                    { id: 'all', label: `All (${counts.all || 24})` },
                    { id: 'stress', label: `Stress (${counts.stress})` },
                    { id: 'focus', label: `Focus (${counts.focus})` },
                    { id: 'calm', label: `Calm (${counts.calm})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="ns-btn ns-btn--seg"
                    aria-pressed={filter === item.id}
                    onClick={() => setFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {studentNodes.length === 0 ? (
              <div className="ns-classroom-grid" aria-busy="true">
                {Array.from({ length: 18 }).map((_, idx) => (
                  <div key={idx} className="ns-skeleton" style={{ height: '74px' }} />
                ))}
              </div>
            ) : filteredNodes.length === 0 ? (
              <div className="ns-empty-state" style={{ padding: '32px 16px' }}>
                <p style={{ color: 'var(--ns-text-secondary)', fontSize: '0.88rem', margin: 0 }}>
                  No students are currently in the <strong>{filter}</strong> state.
                </p>
                <button
                  type="button"
                  className="ns-btn ns-btn--sm"
                  onClick={() => setFilter('all')}
                >
                  Show all {studentNodes.length} nodes
                </button>
              </div>
            ) : (
              <div className="ns-classroom-grid">
                {filteredNodes.map((node) => {
                  const dominantPct = Math.round(Math.max(node.focus, node.stress, node.calm));
                  const isSelected = selectedNode?.id === node.id;
                  const barColor = STATE_BAR_COLOR[node.state] || NS_COLORS.focus;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={`ns-seat ns-seat--${node.state}`}
                      aria-pressed={isSelected}
                      aria-label={`${node.label}${node.id === 1 ? ' live stream' : ''}, ${node.state}, Focus ${node.focus}%, Stress ${node.stress}%, Calm ${node.calm}%`}
                      onClick={() => setSelectedNodeId(node.id)}
                    >
                      <div className="ns-seat-top">
                        <span className="ns-seat-id">
                          {node.label}
                          {node.id === 1 ? ' · LIVE' : ''}
                        </span>
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '999px',
                            background: barColor,
                          }}
                          aria-hidden="true"
                        />
                      </div>

                      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '4px' }}>
                        <span className="ns-seat-state">{node.state}</span>
                        <span className="ns-seat-conf">{dominantPct}%</span>
                      </div>

                      <div className="ns-bar-track" style={{ height: '4px' }} aria-hidden="true">
                        <div
                          className="ns-bar-fill"
                          style={{ width: `${dominantPct}%`, background: barColor }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Clean Proportional Stacked Distribution Bar (Replaces redundant Pie+Bar) */}
            <div
              style={{
                marginTop: '20px',
                paddingTop: '16px',
                borderTop: '1px solid var(--ns-border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '10px',
                  fontSize: '0.8rem',
                }}
              >
                <span style={{ fontWeight: 600, color: 'var(--ns-text)' }}>
                  Cohort State Distribution
                </span>
                <span className="ns-mono" style={{ color: 'var(--ns-text-muted)' }}>
                  {activeStudents || 24} total nodes
                </span>
              </div>

              <div className="ns-stacked-bar" role="img" aria-label="Proportional cognitive state distribution">
                {stateDistribution.map((item) =>
                  item.value > 0 ? (
                    <div
                      key={item.name}
                      className="ns-stacked-seg"
                      style={{ width: `${item.value}%`, background: item.color }}
                      title={`${item.name}: ${item.count} students (${item.value}%)`}
                    />
                  ) : null
                )}
              </div>

              <div className="ns-legend-grid">
                {stateDistribution.map((item) => (
                  <span key={item.name} className="ns-legend-item">
                    <span
                      style={{
                        width: '9px',
                        height: '9px',
                        borderRadius: '3px',
                        background: item.color,
                        flexShrink: 0,
                      }}
                      aria-hidden="true"
                    />
                    <span>{item.name}</span>
                    <strong className="ns-mono" style={{ color: 'var(--ns-text)', fontSize: '0.76rem' }}>
                      {item.count} ({item.value}%)
                    </strong>
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Right Sticky Detail Rail: Selected Student Inspector + Stress Watchlist */}
        <aside className="ns-inspector-rail" aria-label="Selected student inspector and stress watchlist">
          <div className="ns-rail-section">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span className="ns-section-title" style={{ fontSize: '0.88rem' }}>
                <UserCheck size={15} style={{ color: NS_COLORS.focusText }} aria-hidden="true" />
                <span>Node Inspector</span>
              </span>
              {selectedNode && (
                <span className={STATE_PILL_CLASS[selectedNode.state] || 'ns-pill'}>
                  {selectedNode.state.toUpperCase()}
                </span>
              )}
            </div>

            {selectedNode ? (
              <>
                <div>
                  <div className="ns-mono" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    {selectedNode.label}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ns-text-muted)' }}>
                    {selectedNode.id === 1
                      ? 'Active primary Muse 2 EEG stream'
                      : 'Staggered 8s cohort EEG window'}
                  </div>
                </div>

                <div className="ns-stack" style={{ gap: '10px' }} aria-live="polite">
                  <div className="ns-meter-row">
                    <div className="ns-meter-head">
                      <span style={{ color: 'var(--ns-text-secondary)' }}>Focus Probability</span>
                      <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.focusText }}>
                        {selectedNode.focus.toFixed(1)}%
                      </span>
                    </div>
                    <div className="ns-bar-track">
                      <div
                        className="ns-bar-fill"
                        style={{ width: `${selectedNode.focus}%`, background: NS_COLORS.focus }}
                      />
                    </div>
                  </div>

                  <div className="ns-meter-row">
                    <div className="ns-meter-head">
                      <span style={{ color: 'var(--ns-text-secondary)' }}>Calm / Alpha</span>
                      <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.calmText }}>
                        {selectedNode.calm.toFixed(1)}%
                      </span>
                    </div>
                    <div className="ns-bar-track">
                      <div
                        className="ns-bar-fill"
                        style={{ width: `${selectedNode.calm}%`, background: NS_COLORS.calm }}
                      />
                    </div>
                  </div>

                  <div className="ns-meter-row">
                    <div className="ns-meter-head">
                      <span style={{ color: 'var(--ns-text-secondary)' }}>Stress Load</span>
                      <span className="ns-mono" style={{ fontWeight: 600, color: NS_COLORS.stressText }}>
                        {selectedNode.stress.toFixed(1)}%
                      </span>
                    </div>
                    <div className="ns-bar-track">
                      <div
                        className="ns-bar-fill"
                        style={{ width: `${selectedNode.stress}%`, background: NS_COLORS.stress }}
                      />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="ns-skeleton" style={{ height: '124px' }} />
            )}
          </div>

          <div className="ns-rail-section">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span className="ns-section-title" style={{ fontSize: '0.88rem' }}>
                {highStressStudents > 0 ? (
                  <AlertTriangle size={15} style={{ color: NS_COLORS.warningText }} aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={15} style={{ color: NS_COLORS.liveText }} aria-hidden="true" />
                )}
                <span>Stress Watchlist</span>
              </span>
              <span className={highStressStudents > 0 ? 'ns-pill ns-pill--danger' : 'ns-pill ns-pill--live'}>
                {highStressStudents} ≥ 45%
              </span>
            </div>

            {watchlistNodes.length === 0 ? (
              <div className="ns-stack" style={{ gap: '8px' }}>
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="ns-skeleton" style={{ height: '38px' }} />
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {watchlistNodes.map((node) => {
                  const elevated = node.stress >= 45;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className="ns-watch-btn"
                      aria-pressed={selectedNode?.id === node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <span className="ns-mono" style={{ fontWeight: 600, fontSize: '0.8rem' }}>
                          {node.label}
                        </span>
                        <span style={{ fontSize: '0.76rem', color: 'var(--ns-text-muted)', textTransform: 'capitalize' }}>
                          {node.state}
                        </span>
                      </span>

                      <span
                        className="ns-mono"
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          color: elevated ? NS_COLORS.stressText : 'var(--ns-text-secondary)',
                        }}
                      >
                        {node.stress.toFixed(0)}% stress
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
