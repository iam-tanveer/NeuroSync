import { useEffect, useMemo, useState } from 'react';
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
  ArrowUpDown,
  Brain,
  Clock,
  Database,
  Download,
  Play,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../ui/alert-dialog';
import { clearSessionHistory, fetchSessionHistory, SessionRecord } from '../../lib/api';
import {
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  formatScenarioLabel,
  NS_COLORS,
} from '../../lib/theme';

interface SessionAnalyticsProps {
  onStartLiveSession?: () => void;
}

type SortKey = 'date' | 'duration' | 'avgFocus' | 'avgCalm' | 'avgStress';

const STATE_BADGE_MAP: Record<string, string> = {
  focus: 'ns-pill ns-pill--focus',
  calm: 'ns-pill ns-pill--calm',
  stress: 'ns-pill ns-pill--danger',
};

export function SessionAnalytics({ onStartLiveSession }: SessionAnalyticsProps) {
  const [sessionsData, setSessionsData] = useState<SessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchSessionHistory()
      .then((rows) => {
        if (active) setSessionsData(rows);
      })
      .catch(() => {
        if (active) setSessionsData([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleClear = async () => {
    setClearing(true);
    try {
      await clearSessionHistory();
      setSessionsData([]);
      toast.success('Cleared recorded session history');
    } catch {
      toast.error('Failed to clear session history');
    } finally {
      setClearing(false);
    }
  };

  const handleExportCsv = () => {
    if (!sessionsData.length) return;
    const header = [
      'id',
      'timestamp',
      'scenario',
      'duration_seconds',
      'dominant_state',
      'avg_focus_pct',
      'avg_calm_pct',
      'avg_stress_pct',
    ];
    const rows = sessionsData.map((s) => [
      s.id,
      `"${(s.created_at || s.date).replace(/"/g, '""')}"`,
      s.scenario,
      s.durationSeconds ?? s.duration * 60,
      s.dominantState,
      s.avgFocus,
      s.avgCalm,
      s.avgStress,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `neurosync-sessions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${sessionsData.length} sessions as CSV`);
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const sortedSessions = useMemo(() => {
    const list = [...sessionsData];
    list.sort((a, b) => {
      let diff = 0;
      if (sortKey === 'date') {
        diff = a.id - b.id;
      } else if (sortKey === 'duration') {
        const da = a.durationSeconds ?? a.duration * 60;
        const db = b.durationSeconds ?? b.duration * 60;
        diff = da - db;
      } else {
        diff = a[sortKey] - b[sortKey];
      }
      return sortAsc ? diff : -diff;
    });
    return list;
  }, [sessionsData, sortKey, sortAsc]);

  if (loading) {
    return (
      <div className="ns-stack" role="status" aria-live="polite">
        <span className="sr-only">Loading recorded SQLite sessions...</span>
        <div className="ns-skeleton" style={{ height: '90px' }} />
        <div className="ns-skeleton" style={{ height: '300px' }} />
      </div>
    );
  }

  if (sessionsData.length === 0) {
    return (
      <section className="ns-surface ns-empty-state" aria-label="Empty session history">
        <div className="ns-empty-icon">
          <Database size={22} aria-hidden="true" />
        </div>
        <h2 style={{ fontSize: '1.08rem', fontWeight: 600, margin: 0 }}>
          No Recorded Sessions Yet
        </h2>
        <p
          style={{
            fontSize: '0.88rem',
            color: 'var(--ns-text-secondary)',
            maxWidth: '48ch',
            margin: 0,
            lineHeight: 1.55,
          }}
        >
          NeuroSync stores only real EEG runs—no mock history. Run{' '}
          <strong style={{ color: 'var(--ns-text)' }}>Live EEG</strong> for at least 3 seconds and
          click <strong style={{ color: 'var(--ns-text)' }}>End &amp; Save Session</strong>.
        </p>
        {onStartLiveSession && (
          <button
            type="button"
            className="ns-btn ns-btn--teal"
            style={{ marginTop: '8px' }}
            onClick={onStartLiveSession}
          >
            <Play size={14} aria-hidden="true" />
            <span>Open Live EEG</span>
          </button>
        )}
      </section>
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

  const ariaSortFor = (key: SortKey): 'ascending' | 'descending' | 'none' => {
    if (sortKey !== key) return 'none';
    return sortAsc ? 'ascending' : 'descending';
  };

  return (
    <div className="ns-stack">
      <section className="ns-metric-strip ns-metric-strip--3" aria-label="Recorded session averages">
        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <Clock size={13} style={{ color: NS_COLORS.calmText }} aria-hidden="true" />
            Recorded Time
          </span>
          <div className="ns-metric-val">
            {totalSec < 60 ? `${totalSec}s` : `${Math.round(totalSec / 60)}m`}
          </div>
          <span className="ns-metric-meta">
            Across {sessionsData.length} saved SQLite run{sessionsData.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <Brain size={13} style={{ color: NS_COLORS.focusText }} aria-hidden="true" />
            Mean Focus
          </span>
          <div className="ns-metric-val" style={{ color: NS_COLORS.focusText }}>
            {avgFocus}%
          </div>
          <span className="ns-metric-meta">Mean classifier focus probability</span>
        </div>

        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <Activity size={13} style={{ color: NS_COLORS.stressText }} aria-hidden="true" />
            Mean Stress
          </span>
          <div className="ns-metric-val" style={{ color: NS_COLORS.stressText }}>
            {avgStress}%
          </div>
          <span className="ns-metric-meta">Mean classifier stress probability</span>
        </div>
      </section>

      <section className="ns-surface ns-surface-pad" aria-label="Session trajectory chart">
        <div className="ns-section-head">
          <div>
            <h2 className="ns-section-title">Recorded Sessions Trajectory</h2>
            <p className="ns-section-sub">Mean Focus, Calm, and Stress across your saved EEG runs</p>
          </div>

          <div className="ns-toolbar-group">
            <button type="button" className="ns-btn ns-btn--sm" onClick={handleExportCsv}>
              <Download size={13} aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  className="ns-btn ns-btn--sm ns-btn--danger-soft"
                  disabled={clearing}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Clear History</span>
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent
                style={{
                  background: 'var(--ns-surface)',
                  borderColor: 'var(--ns-border-strong)',
                  color: 'var(--ns-text)',
                }}
              >
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear all recorded EEG sessions?</AlertDialogTitle>
                  <AlertDialogDescription style={{ color: 'var(--ns-text-secondary)' }}>
                    This permanently deletes {sessionsData.length} saved session
                    {sessionsData.length === 1 ? '' : 's'} from SQLite. Export CSV first if you want
                    a backup.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="ns-btn ns-btn--sm">Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="ns-btn ns-btn--sm ns-btn--danger"
                    onClick={handleClear}
                  >
                    Delete All Sessions
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        <ResponsiveContainer width="100%" height={270}>
          <AreaChart data={sessionsData} margin={{ top: 6, right: 10, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="nsHistFocus" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={NS_COLORS.focusHex} stopOpacity={0.22} />
                <stop offset="100%" stopColor={NS_COLORS.focusHex} stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="nsHistCalm" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={NS_COLORS.calmHex} stopOpacity={0.2} />
                <stop offset="100%" stopColor={NS_COLORS.calmHex} stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="nsHistStress" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={NS_COLORS.stressHex} stopOpacity={0.2} />
                <stop offset="100%" stopColor={NS_COLORS.stressHex} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={NS_COLORS.grid} />
            <XAxis dataKey="date" tickMargin={8} />
            <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Tooltip
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
            />
            <Legend />
            <Area
              type="monotone"
              dataKey="avgFocus"
              stroke={NS_COLORS.focusHex}
              strokeWidth={2}
              fill="url(#nsHistFocus)"
              name="Focus %"
            />
            <Area
              type="monotone"
              dataKey="avgCalm"
              stroke={NS_COLORS.calmHex}
              strokeWidth={2}
              fill="url(#nsHistCalm)"
              name="Calm %"
            />
            <Area
              type="monotone"
              dataKey="avgStress"
              stroke={NS_COLORS.stressHex}
              strokeWidth={2}
              fill="url(#nsHistStress)"
              name="Stress %"
            />
          </AreaChart>
        </ResponsiveContainer>
      </section>

      <section className="ns-surface ns-surface-pad" aria-label="Recorded session log">
        <div className="ns-section-head" style={{ marginBottom: '10px' }}>
          <div>
            <h2 className="ns-section-title">Session Log</h2>
            <p className="ns-section-sub">Click any column header to sort recorded runs</p>
          </div>
        </div>

        <div className="ns-table-wrap">
          <table className="ns-table">
            <thead>
              <tr>
                <th aria-sort={ariaSortFor('date')}>
                  <button type="button" className="ns-sort-btn" onClick={() => handleSort('date')}>
                    <span>Timestamp</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </button>
                </th>
                <th>Scenario</th>
                <th aria-sort={ariaSortFor('duration')}>
                  <button type="button" className="ns-sort-btn" onClick={() => handleSort('duration')}>
                    <span>Duration</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </button>
                </th>
                <th>Dominant State</th>
                <th aria-sort={ariaSortFor('avgFocus')}>
                  <button type="button" className="ns-sort-btn" onClick={() => handleSort('avgFocus')}>
                    <span>Focus</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </button>
                </th>
                <th aria-sort={ariaSortFor('avgCalm')}>
                  <button type="button" className="ns-sort-btn" onClick={() => handleSort('avgCalm')}>
                    <span>Calm</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </button>
                </th>
                <th aria-sort={ariaSortFor('avgStress')}>
                  <button type="button" className="ns-sort-btn" onClick={() => handleSort('avgStress')}>
                    <span>Stress</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedSessions.map((s) => (
                <tr key={s.id}>
                  <td className="ns-mono" style={{ fontSize: '0.8rem' }}>
                    {s.date}
                  </td>
                  <td>
                    <span className="ns-tag">{formatScenarioLabel(s.scenario)}</span>
                  </td>
                  <td className="ns-mono">
                    {s.durationSeconds ? `${s.durationSeconds}s` : `${s.duration}m`}
                  </td>
                  <td>
                    <span
                      className={STATE_BADGE_MAP[s.dominantState] || 'ns-pill'}
                      style={{ textTransform: 'capitalize' }}
                    >
                      {s.dominantState}
                    </span>
                  </td>
                  <td className="ns-mono" style={{ color: NS_COLORS.focusText, fontWeight: 600 }}>
                    {s.avgFocus}%
                  </td>
                  <td className="ns-mono" style={{ color: NS_COLORS.calmText, fontWeight: 600 }}>
                    {s.avgCalm}%
                  </td>
                  <td className="ns-mono" style={{ color: NS_COLORS.stressText, fontWeight: 600 }}>
                    {s.avgStress}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
