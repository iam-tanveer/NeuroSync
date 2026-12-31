import { lazy, Suspense, useState } from 'react';
import { Activity, Cpu, Database, Target, Wind } from 'lucide-react';
import { AppShell, type AppNavItem } from './AppShell';
import { LiveSession } from './student/LiveSession';
import type { ThemeMode } from '../lib/theme';

const SessionAnalytics = lazy(() =>
  import('./student/SessionAnalytics').then((m) => ({ default: m.SessionAnalytics }))
);

const FocusTrainer = lazy(() =>
  import('./student/FocusTrainer').then((m) => ({ default: m.FocusTrainer }))
);

const GuidedMeditation = lazy(() =>
  import('./student/GuidedMeditation').then((m) => ({ default: m.GuidedMeditation }))
);

const ModelLabPanel = lazy(() =>
  import('./ModelLabPanel').then((m) => ({ default: m.ModelLabPanel }))
);

interface StudentDashboardProps {
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onLogout?: () => void;
  onSwitchRole?: (role: 'instructor' | 'student') => void;
}

type StudentView = 'session' | 'history' | 'trainer' | 'meditation' | 'lab';

const VIEW_META: Record<StudentView, { title: string; subtitle: string }> = {
  session: {
    title: 'Live EEG',
    subtitle: '4-channel filtered waveforms, live state probabilities & spectral bands',
  },
  history: {
    title: 'Session History',
    subtitle: 'SQLite-persisted EEG recordings, trends & CSV export',
  },
  trainer: {
    title: 'Focus Trainer',
    subtitle: 'Real-time focus probability threshold neurofeedback',
  },
  meditation: {
    title: 'Biofeedback',
    subtitle: 'Guided breathing cadence with live Calm & 8–12 Hz Alpha tracking',
  },
  lab: {
    title: 'Model & DSP Lab',
    subtitle: '4-fold purged blocked-CV benchmarks, confusion matrix & signal chain',
  },
};

function StudentTabSkeleton() {
  return (
    <div className="ns-stack" role="status" aria-live="polite">
      <span className="sr-only">Loading student view...</span>
      <div className="ns-skeleton" style={{ height: '92px' }} />
      <div className="ns-skeleton" style={{ height: '340px' }} />
    </div>
  );
}

export function StudentDashboard({
  themeMode,
  onToggleTheme,
  onLogout,
  onSwitchRole,
}: StudentDashboardProps) {
  const [activeView, setActiveView] = useState<StudentView>('session');
  const [predictedState, setPredictedState] = useState<string | undefined>(undefined);

  const navItems: AppNavItem[] = [
    {
      id: 'session',
      label: 'Live EEG',
      icon: <Activity size={16} aria-hidden="true" />,
      badge: '4-Ch',
    },
    {
      id: 'history',
      label: 'Session History',
      icon: <Database size={16} aria-hidden="true" />,
    },
    {
      id: 'trainer',
      label: 'Focus Trainer',
      icon: <Target size={16} aria-hidden="true" />,
    },
    {
      id: 'meditation',
      label: 'Biofeedback',
      icon: <Wind size={16} aria-hidden="true" />,
    },
    {
      id: 'lab',
      label: 'Model & DSP Lab',
      icon: <Cpu size={16} aria-hidden="true" />,
    },
  ];

  const meta = VIEW_META[activeView];

  return (
    <AppShell
      role="student"
      navItems={navItems}
      activeNav={activeView}
      onSelectNav={(id) => setActiveView(id as StudentView)}
      viewTitle={meta.title}
      viewSubtitle={meta.subtitle}
      predictedState={predictedState}
      themeMode={themeMode}
      onToggleTheme={onToggleTheme}
      onSwitchRole={onSwitchRole}
      onLogout={onLogout}
    >
      {activeView === 'session' && (
        <LiveSession onPredictedStateChange={setPredictedState} />
      )}

      {activeView === 'history' && (
        <Suspense fallback={<StudentTabSkeleton />}>
          <SessionAnalytics onStartLiveSession={() => setActiveView('session')} />
        </Suspense>
      )}

      {activeView === 'trainer' && (
        <Suspense fallback={<StudentTabSkeleton />}>
          <FocusTrainer />
        </Suspense>
      )}

      {activeView === 'meditation' && (
        <Suspense fallback={<StudentTabSkeleton />}>
          <GuidedMeditation />
        </Suspense>
      )}

      {activeView === 'lab' && (
        <Suspense fallback={<StudentTabSkeleton />}>
          <ModelLabPanel />
        </Suspense>
      )}
    </AppShell>
  );
}
