import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Cpu, Layers, ShieldCheck, Activity } from 'lucide-react';
import { fetchModelInfo, ModelInfo } from '../lib/api';

const CLASSES = ['calm', 'focus', 'stress'];

export function ModelLabPanel() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchModelInfo()
      .then(setInfo)
      .catch((e) => setError(e?.message || 'Unable to load model metrics'));
  }, []);

  if (error) {
    return (
      <div className="ns-panel" style={{ padding: '24px', color: '#fda4af' }}>
        Could not load model metrics from backend: {error}
      </div>
    );
  }

  if (!info || !info.evaluation) {
    return (
      <div className="ns-panel" style={{ padding: '24px', color: '#94a3b8' }}>
        Loading ML & DSP diagnostics...
      </div>
    );
  }

  const evalData = info.evaluation;
  const benchmarkRows = Object.entries(evalData.benchmarks).map(([name, b]) => ({
    name: name.replace('Classifier', ''),
    accuracy: Number((b.cv_accuracy_mean * 100).toFixed(1)),
    std: Number((b.cv_accuracy_std * 100).toFixed(1)),
    isChosen: name === info.chosen_model,
  }));

  const featureRows = (info.top_features || []).slice(0, 8).map((f) => ({
    feature: f.feature,
    importance: Number((f.importance * 100).toFixed(1)),
  }));

  const cm = evalData.confusion_matrix || [];
  const maxCmVal = Math.max(1, ...cm.flat());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Top Specs */}
      <div className="ns-kpi-grid">
        <div className="ns-kpi-card">
          <div className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Cpu className="w-3.5 h-3.5 text-sky-400" />
            Production Model
          </div>
          <div className="ns-kpi-value" style={{ fontSize: '1.35rem' }}>
            {info.chosen_model}
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            Selected via 4-fold purged blocked CV
          </div>
        </div>

        <div className="ns-kpi-card">
          <div className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Blocked-CV Accuracy
          </div>
          <div className="ns-kpi-value" style={{ color: '#34d399' }}>
            {(evalData.chosen_model_cv_accuracy * 100).toFixed(1)}%
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            ±{(evalData.chosen_model_cv_std * 100).toFixed(1)}% across 4 contiguous blocks
          </div>
        </div>

        <div className="ns-kpi-card">
          <div className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            EEG Feature Space
          </div>
          <div className="ns-kpi-value">{info.n_features}</div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            Log10 + relative PSD bands & neuro ratios
          </div>
        </div>

        <div className="ns-kpi-card">
          <div className="ns-kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            Evaluated Epochs
          </div>
          <div className="ns-kpi-value">{info.total_epochs ?? 171}</div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            4.0s sliding windows (1.0s step @ 256 Hz)
          </div>
        </div>
      </div>

      {/* DSP Architecture Strip */}
      <div className="ns-panel" style={{ padding: '20px' }}>
        <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '8px' }}>
          Signal Processing Chain
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', fontSize: '0.82rem' }}>
          {[
            'Raw Muse 2 (256 Hz)',
            'DC Detrend',
            'Linked-Mastoid Re-ref (TP9+TP10)/2',
            '1–45 Hz 4th-Order Butterworth',
            '50/60 Hz Notch',
            'Artifact & Flatline Check',
            'Welch PSD (δ, θ, α, β, γ)',
            'StandardScaler + LogReg',
          ].map((step, i, arr) => (
            <span key={step} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span className="ns-pill">{step}</span>
              {i < arr.length - 1 && <span style={{ color: '#64748b' }}>→</span>}
            </span>
          ))}
        </div>
      </div>

      {/* Benchmarks + Confusion Matrix */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '4px' }}>
            Classifier Comparison (4-Fold Purged Temporal CV)
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '14px' }}>
            2s boundary purge prevents overlapping-window leakage
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={benchmarkRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
              <XAxis dataKey="name" />
              <YAxis domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: '10px',
                  color: '#f8fafc',
                }}
                formatter={(v: number) => [`${v}%`, 'CV Accuracy']}
              />
              <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
                {benchmarkRows.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={entry.isChosen ? '#10b981' : '#3b82f6'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '4px' }}>
            Confusion Matrix ({info.chosen_model})
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '14px' }}>
            Rows = true state · Columns = predicted state
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '80px repeat(3, 1fr)', gap: '8px', alignItems: 'center' }}>
            <div />
            {CLASSES.map((c) => (
              <div key={c} style={{ textAlign: 'center', fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase' }}>
                Pred {c}
              </div>
            ))}
            {CLASSES.map((rowLabel, rIdx) => (
              <div key={rowLabel} style={{ display: 'contents' }}>
                <div style={{ fontSize: '0.78rem', color: '#cbd5e1', textTransform: 'uppercase', fontWeight: 500 }}>
                  True {rowLabel}
                </div>
                {CLASSES.map((colLabel, cIdx) => {
                  const val = cm[rIdx]?.[cIdx] ?? 0;
                  const alpha = 0.14 + (val / maxCmVal) * 0.55;
                  const isDiag = rIdx === cIdx;
                  return (
                    <div
                      key={`${rowLabel}-${colLabel}`}
                      className="ns-cm-cell"
                      style={{
                        background: isDiag
                          ? `rgba(16, 185, 129, ${alpha})`
                          : `rgba(244, 63, 94, ${Math.min(0.45, alpha * 0.65)})`,
                        border: '1px solid rgba(148,163,184,0.18)',
                        color: '#f8fafc',
                      }}
                    >
                      {val}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <p style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '16px', lineHeight: 1.5 }}>
            <strong>Honest Scope Note:</strong> {evalData.dataset_note}
          </p>
        </div>
      </div>

      {/* Top Feature Importances */}
      {featureRows.length > 0 && (
        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '4px' }}>
            Top Discriminative Spectral & Ratio Features
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '12px' }}>
            Relative contribution across non-redundant channels (TP9, AF7, AF8)
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={featureRows} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
              <XAxis type="number" />
              <YAxis type="category" dataKey="feature" width={145} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: '10px',
                  color: '#f8fafc',
                }}
                formatter={(v: number) => [`${v}%`, 'Importance']}
              />
              <Bar dataKey="importance" fill="#06b6d4" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
