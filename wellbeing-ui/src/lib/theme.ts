import { useEffect, useState, type CSSProperties } from 'react';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'neurosync-theme';

export function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  document.body.classList.remove('dark');
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage failures
  }
}

export function useThemeMode(): [ThemeMode, () => void] {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return [theme, toggleTheme];
}

/* CSS-variable-backed tokens so both Light & Dark themes update live */
export const NS_COLORS = {
  focus: 'var(--ns-focus)',
  focusText: 'var(--ns-focus-text)',
  focusHex: '#2563eb',
  calm: 'var(--ns-calm)',
  calmText: 'var(--ns-calm-text)',
  calmHex: '#0d9488',
  stress: 'var(--ns-stress)',
  stressText: 'var(--ns-stress-text)',
  stressHex: '#e11d48',
  engagement: 'var(--ns-engagement)',
  engagementText: 'var(--ns-engagement-text)',
  engagementHex: '#0284c7',
  warning: 'var(--ns-amber)',
  warningText: 'var(--ns-amber-text)',
  warningHex: '#d97706',
  live: 'var(--ns-emerald)',
  liveText: 'var(--ns-emerald-text)',
  liveHex: '#059669',
  spectral: 'var(--ns-spectral)',
  spectralText: 'var(--ns-spectral-text)',
  spectralHex: '#6366f1',
  grid: 'var(--ns-chart-grid)',
} as const;

export const EEG_BAND_META: Array<{
  key: 'delta' | 'theta' | 'alpha' | 'beta' | 'gamma';
  symbol: string;
  label: string;
  range: string;
  color: string;
}> = [
  { key: 'delta', symbol: 'δ', label: 'Delta', range: '1–4 Hz', color: '#6366f1' },
  { key: 'theta', symbol: 'θ', label: 'Theta', range: '4–8 Hz', color: '#8b5cf6' },
  { key: 'alpha', symbol: 'α', label: 'Alpha', range: '8–12 Hz', color: '#0d9488' },
  { key: 'beta', symbol: 'β', label: 'Beta', range: '12–30 Hz', color: '#2563eb' },
  { key: 'gamma', symbol: 'γ', label: 'Gamma', range: '30–45 Hz', color: '#059669' },
];

export const EEG_CHANNELS = [
  { id: 'TP9', region: 'Left Temporal', color: '#6366f1' },
  { id: 'AF7', region: 'Left Frontal', color: '#0d9488' },
  { id: 'AF8', region: 'Right Frontal', color: '#d97706' },
  { id: 'TP10', region: 'Right Temporal', color: '#2563eb' },
] as const;

export type EegChannelId = (typeof EEG_CHANNELS)[number]['id'];

export const CHART_TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: 'var(--ns-surface)',
  border: '1px solid var(--ns-border-strong)',
  borderRadius: '10px',
  boxShadow: 'var(--ns-shadow-md)',
  color: 'var(--ns-text)',
  fontSize: '0.8125rem',
  padding: '10px 12px',
};

export const CHART_TOOLTIP_LABEL_STYLE: CSSProperties = {
  color: 'var(--ns-text-muted)',
  fontWeight: 600,
  marginBottom: '4px',
};

export function formatFeatureLabel(raw: string): string {
  const ratioMap: Record<string, string> = {
    engagement_index: 'Engagement β/(α+θ)',
    alpha_theta_ratio: 'Alpha / Theta Ratio',
    stress_ratio: 'Stress Ratio β/α',
    frontal_alpha_asymmetry: 'Frontal Alpha Asym.',
    frontal_beta_theta_ratio: 'Frontal β/θ Ratio',
  };
  if (ratioMap[raw]) return ratioMap[raw];

  const parts = raw.split('_');
  if (parts.length === 3) {
    const [ch, band, kind] = parts;
    const bandLabel = band.charAt(0).toUpperCase() + band.slice(1);
    const kindLabel = kind === 'log' ? 'log₁₀' : 'rel%';
    return `${ch} ${bandLabel} (${kindLabel})`;
  }
  return raw.replace(/_/g, ' ');
}

export function formatScenarioLabel(scenario: string): string {
  const labels: Record<string, string> = {
    lecture_arc: 'Lecture Arc',
    calm: 'Calm',
    focus: 'Focus',
    stress: 'Stress',
    custom: 'Custom Upload',
    custom_upload: 'Custom Upload',
  };
  return labels[scenario] || scenario.replace(/_/g, ' ');
}
