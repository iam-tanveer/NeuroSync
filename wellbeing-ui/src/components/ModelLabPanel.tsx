import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertCircle,
  Cpu,
  Database,
  Layers,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { fetchModelInfo, ModelInfo } from '../lib/api';
import {
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  formatFeatureLabel,
  NS_COLORS,
} from '../lib/theme';

const CLASSES = ['calm', 'focus', 'stress'] as const;

const DSP_STAGES = [
  { num: '01', title: 'Raw Muse 2 Input', detail: '4 channels @ 256 Hz' },
  { num: '02', title: 'DC Offset Removal', detail: 'Per-channel mean detrend' },
  { num: '03', title: 'Mastoid Re-reference', detail: 'Subtract (TP9 + TP10) / 2' },
  { num: '04', title: 'Bandpass Filter', detail: '1–45 Hz · 4th-order Butterworth' },
  { num: '05', title: 'Mains Notch', detail: '50 Hz & 60 Hz IIR (Q = 30)' },
  { num: '06', title: 'Artifact Screening', detail: 'Flatline & ADC saturation check' },
  { num: '07', title: 'Welch PSD Features', detail: '35 log₁₀, rel% & neuro ratios' },
  { num: '08', title: 'Linear Classifier', detail: 'StandardScaler + LogReg' },
];

const CATEGORY_PILL: Record<string, string> = {
  calm: 'ns-pill ns-pill--calm',
  focus: 'ns-pill ns-pill--focus',
  stress: 'ns-pill ns-pill--danger',
};

export function ModelLabPanel() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchModelInfo()
      .then((data) => {
        if (active) {
          setInfo(data);
          setError(null);
          setLoading(false);
        }
      })
      .catch((e) => {
        if (active) {
          setError(e?.message || 'Unable to load model metrics');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [retryTick]);

  if (loading) {
    return (
      <div className="ns-stack" role="status" aria-live="polite">
        <span className="sr-only">Loading ML and DSP diagnostics...</span>
        <div className="ns-skeleton" style={{ height: '94px' }} />
        <div className="ns-skeleton" style={{ height: '140px' }} />
        <div className="ns-two-col">
          <div className="ns-skeleton" style={{ height: '280px' }} />
          <div className="ns-skeleton" style={{ height: '280px' }} />
        </div>
      </div>
    );
  }

  if (error || !info?.evaluation) {
    return (
      <div className="ns-surface ns-empty-state" role="alert">
        <div className="ns-empty-icon" style={{ color: NS_COLORS.stressText }}>
          <AlertCircle size={22} aria-hidden="true" />
        </div>
        <h2 style={{ fontSize: '1.05rem', fontWeight: 600, margin: 0 }}>
          Could not load ML &amp; DSP diagnostics
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--ns-text-muted)', maxWidth: '48ch', margin: 0 }}>
          {error || 'Model evaluation metrics were not returned by the backend.'}
        </p>
        <button
          type="button"
          className="ns-btn ns-btn--primary ns-btn--sm"
          onClick={() => setRetryTick((t) => t + 1)}
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const evalData = info.evaluation;
  const benchmarkRows = Object.entries(evalData.benchmarks)
    .map(([name, b]) => ({
      name: name.replace('Classifier', '').replace('_RBF', ' (RBF)'),
      accuracy: Number((b.cv_accuracy_mean * 100).toFixed(1)),
      std: Number((b.cv_accuracy_std * 100).toFixed(1)),
      isChosen: name === info.chosen_model,
    }))
    .sort((a, b) => b.accuracy - a.accuracy);

  const featureRows = (info.top_features || []).slice(0, 8).map((f) => ({
    rawFeature: f.feature,
    feature: formatFeatureLabel(f.feature),
    importance: Number((f.importance * 100).toFixed(1)),
  }));

  const cm = evalData.confusion_matrix || [];
  const maxCmVal = Math.max(1, ...cm.flat());
  const sessions = info.sessions || [];

  return (
    <div className="ns-stack">
      {/* Hairline Model Spec Strip */}
      <section className="ns-metric-strip" aria-label="Model benchmark specifications">
        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <Cpu size={13} style={{ color: NS_COLORS.engagementText }} aria-hidden="true" />
            Production Model
          </span>
          <div className="ns-metric-val ns-metric-val--sm">{info.chosen_model}</div>
          <span className="ns-metric-meta">4-fold purged blocked CV</span>
        </div>

        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <ShieldCheck size={13} style={{ color: NS_COLORS.liveText }} aria-hidden="true" />
            Blocked-CV Accuracy
          </span>
          <div className="ns-metric-val" style={{ color: NS_COLORS.liveText }}>
            {(evalData.chosen_model_cv_accuracy * 100).toFixed(1)}%
          </div>
          <span className="ns-metric-meta">
            <span className="ns-mono">±{(evalData.chosen_model_cv_std * 100).toFixed(1)}%</span>{' '}
            across 4 temporal blocks
          </span>
        </div>

        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <Layers size={13} style={{ color: NS_COLORS.spectralText }} aria-hidden="true" />
            EEG Feature Space
          </span>
          <div className="ns-metric-val">{info.n_features}</div>
          <span className="ns-metric-meta">Log₁₀ + relative PSD &amp; ratios</span>
        </div>

        <div className="ns-metric-cell">
          <span className="ns-metric-label">
            <Activity size={13} style={{ color: NS_COLORS.calmText }} aria-hidden="true" />
            Evaluated Epochs
          </span>
          <div className="ns-metric-val">{info.total_epochs ?? 171}</div>
          <span className="ns-metric-meta">4.0s windows (1.0s step @ 256 Hz)</span>
        </div>
      </section>

      {/* Hairline 4x2 Signal Processing Chain */}
      <section aria-label="EEG signal processing pipeline">
        <div className="ns-section-head" style={{ marginBottom: '10px' }}>
          <div>
            <h2 className="ns-section-title">Signal Processing Chain</h2>
            <p className="ns-section-sub">
              Zero-phase <span className="ns-mono">filtfilt</span> preprocessing executed per incoming EEG epoch
            </p>
          </div>
        </div>

        <ol className="ns-dsp-flow" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {DSP_STAGES.map((stage) => (
            <li key={stage.num} className="ns-dsp-cell">
              <span className="ns-mono" style={{ fontSize: '0.68rem', fontWeight: 600, color: NS_COLORS.focusText }}>
                STAGE {stage.num}
              </span>
              <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ns-text)' }}>
                {stage.title}
              </span>
              <span style={{ fontSize: '0.74rem', color: 'var(--ns-text-muted)' }}>
                {stage.detail}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Row 1: Classifier Benchmarks + Semantic Confusion Matrix */}
      <div className="ns-two-col">
        <section className="ns-surface ns-surface-pad" aria-label="Classifier accuracy comparison">
          <div className="ns-section-head">
            <div>
              <h2 className="ns-section-title">Classifier Comparison</h2>
              <p className="ns-section-sub">
                2s boundary purge prevents overlapping-window train/test leakage
              </p>
            </div>
            <span className="ns-pill ns-pill--live">Selected: {info.chosen_model}</span>
          </div>

          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={benchmarkRows} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={NS_COLORS.grid} />
              <XAxis dataKey="name" tickMargin={8} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                formatter={(v: number, _name: string, item: any) => [
                  `${v}% (±${item?.payload?.std ?? 0}%)`,
                  item?.payload?.isChosen ? 'CV Accuracy · Selected' : 'CV Accuracy',
                ]}
              />
              <Bar dataKey="accuracy" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {benchmarkRows.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={entry.isChosen ? NS_COLORS.liveHex : NS_COLORS.focusHex}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="ns-surface ns-surface-pad" aria-label="Classifier confusion matrix">
          <div className="ns-section-head">
            <div>
              <h2 className="ns-section-title">Confusion Matrix ({info.chosen_model})</h2>
              <p className="ns-section-sub">
                Rows show ground truth; columns show predicted state and per-class recall
              </p>
            </div>
          </div>

          <div className="ns-table-wrap">
            <table className="ns-cm-table">
              <thead>
                <tr>
                  <th scope="col" style={{ textAlign: 'left' }}>
                    True \ Pred
                  </th>
                  {CLASSES.map((c) => (
                    <th key={c} scope="col">
                      {c}
                    </th>
                  ))}
                  <th scope="col">Recall</th>
                </tr>
              </thead>
              <tbody>
                {CLASSES.map((rowLabel, rIdx) => {
                  const row = cm[rIdx] || [0, 0, 0];
                  const rowSum = row.reduce((a, b) => a + b, 0) || 1;
                  const recallPct = Math.round(((row[rIdx] ?? 0) / rowSum) * 100);
                  return (
                    <tr key={rowLabel}>
                      <th scope="row">{rowLabel}</th>
                      {CLASSES.map((colLabel, cIdx) => {
                        const val = row[cIdx] ?? 0;
                        const isDiag = rIdx === cIdx;
                        const ratio = val / maxCmVal;
                        return (
                          <td
                            key={`${rowLabel}-${colLabel}`}
                            className="ns-cm-cell"
                            style={{
                              background: isDiag
                                ? `rgba(16, 185, 129, ${0.14 + ratio * 0.24})`
                                : val > 0
                                ? `rgba(225, 29, 72, ${0.08 + ratio * 0.22})`
                                : 'var(--ns-surface-inset)',
                              color: 'var(--ns-text)',
                            }}
                          >
                            {val}
                          </td>
                        );
                      })}
                      <td
                        className="ns-mono"
                        style={{
                          textAlign: 'center',
                          fontWeight: 600,
                          fontSize: '0.82rem',
                          color: NS_COLORS.liveText,
                        }}
                      >
                        {recallPct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p
            style={{
              fontSize: '0.79rem',
              color: 'var(--ns-text-secondary)',
              marginTop: '14px',
              marginBottom: 0,
              lineHeight: 1.5,
              padding: '10px 12px',
              borderRadius: '8px',
              background: 'var(--ns-surface-inset)',
              border: '1px solid var(--ns-border)',
            }}
          >
            <strong style={{ color: 'var(--ns-text)' }}>Evaluation Scope:</strong>{' '}
            {evalData.dataset_note}
          </p>
        </section>
      </div>

      {/* Row 2: Discriminative Features + Muse 2 Recording Clean-Epoch Audit */}
      <div className="ns-two-col">
        {featureRows.length > 0 && (
          <section className="ns-surface ns-surface-pad" aria-label="Top discriminative EEG features">
            <div className="ns-section-head">
              <div>
                <h2 className="ns-section-title">Top Discriminative Spectral Features</h2>
                <p className="ns-section-sub">
                  Relative model contribution across non-redundant electrodes (TP9, AF7, AF8)
                </p>
              </div>
            </div>

            <ResponsiveContainer width="100%" height={252}>
              <BarChart
                data={featureRows}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={NS_COLORS.grid} />
                <XAxis type="number" tickFormatter={(v) => `${v}%`} />
                <YAxis type="category" dataKey="feature" width={156} />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  formatter={(v: number) => [`${v}%`, 'Relative Weight']}
                />
                <Bar
                  dataKey="importance"
                  fill={NS_COLORS.calmHex}
                  radius={[0, 6, 6, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </section>
        )}

        {sessions.length > 0 && (
          <section className="ns-surface ns-surface-pad" aria-label="Training recordings clean epoch audit">
            <div className="ns-section-head">
              <div>
                <h2 className="ns-section-title">
                  <Database size={15} style={{ color: NS_COLORS.focusText }} aria-hidden="true" />
                  <span>Muse 2 Recording &amp; Epoch Audit</span>
                </h2>
                <p className="ns-section-sub">
                  Clean-epoch yield after flatline and ADC saturation rejection
                </p>
              </div>
            </div>

            <div className="ns-table-wrap">
              <table className="ns-table">
                <thead>
                  <tr>
                    <th>State</th>
                    <th>Recording</th>
                    <th>Duration</th>
                    <th>Clean / Total</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => {
                    const cleanPct =
                      s.epochs > 0 ? Math.round((s.clean_epochs / s.epochs) * 100) : 0;
                    return (
                      <tr key={s.filename}>
                        <td>
                          <span
                            className={CATEGORY_PILL[s.category] || 'ns-pill'}
                            style={{ textTransform: 'capitalize' }}
                          >
                            {s.category}
                          </span>
                        </td>
                        <td className="ns-mono" style={{ fontSize: '0.78rem' }}>
                          {s.filename}
                        </td>
                        <td className="ns-mono">{s.duration_sec}s</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="ns-mono" style={{ minWidth: '46px' }}>
                              {s.clean_epochs}/{s.epochs}
                            </span>
                            <div
                              className="ns-bar-track"
                              style={{ minWidth: '64px', flex: 1 }}
                              aria-hidden="true"
                            >
                              <div
                                className="ns-bar-fill"
                                style={{
                                  width: `${cleanPct}%`,
                                  background: cleanPct >= 75 ? NS_COLORS.live : NS_COLORS.warning,
                                }}
                              />
                            </div>
                            <span
                              className="ns-mono"
                              style={{ fontSize: '0.74rem', color: 'var(--ns-text-muted)' }}
                            >
                              {cleanPct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
