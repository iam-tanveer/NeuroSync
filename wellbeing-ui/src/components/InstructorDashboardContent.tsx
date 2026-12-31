import { lazy, Suspense, useState } from 'react';
import { Activity, Clock, Cpu } from 'lucide-react';
import { AppShell, type AppNavItem } from './AppShell';
import { RealTimeMonitor } from './RealTimeMonitor';
import { MetricCards } from './MetricCards';
import { InstructorAdvice } from './InstructorAdvice';
import { useRealTimeMonitorData } from './useRealTimeMonitorData';
import type { ThemeMode } from '../lib/theme';

const LectureTimeline = lazy(() =>
  import('./LectureTimeline').then((m) => ({ default: m.LectureTimeline }))
);

const ModelLabPanel = lazy(() =>
  import('./ModelLabPanel').then((m) => ({ default: m.ModelLabPanel }))
);

interface InstructorDashboardContentProps {
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onLogout?: () => void;
  onSwitchRole?: (role: 'instructor' | 'student') => void;
}

type InstructorView = 'cohort' | 'timeline' | 'lab';

const VIEW_META: Record<InstructorView, { title: string; subtitle: string }> = {
  cohort: {
    title: 'Live Cohort',
    subtitle: '24-student real-EEG classroom matrix & live probability inspector',
  },
  timeline: {
    title: 'Cohort Timeline',
    subtitle: 'Rolling lecture focus, stress & engagement checkpoints',
  },
  lab: {
    title: 'Model & DSP Lab',
    subtitle: '4-fold purged blocked-CV benchmarks, confusion matrix & signal chain',
  },
};

function PanelSkeleton() {
  return (
    <div className="ns-stack" role="status" aria-live="polite">
      <span className="sr-only">Loading panel...</span>
      <div className="ns-skeleton" style={{ height: '92px' }} />
      <div className="ns-skeleton" style={{ height: '360px' }} />
    </div>
  );
}

export function InstructorDashboardContent({
  themeMode,
  onToggleTheme,
  onLogout,
  onSwitchRole,
}: InstructorDashboardContentProps) {
  const [activeView, setActiveView] = useState<InstructorView>('cohort');
  const monitor = useRealTimeMonitorData();
  const isLiveConnected = !monitor.error && monitor.activeStudents > 0;
  const primaryPredictedState = monitor.studentNodes[0]?.state;

  const navItems: AppNavItem[] = [
    {
      id: 'cohort',
      label: 'Live Cohort',
      icon: <Activity size={16} aria-hidden="true" />,
      badge: isLiveConnected ? `${monitor.activeStudents}` : undefined,
    },
    {
      id: 'timeline',
      label: 'Cohort Timeline',
      icon: <Clock size={16} aria-hidden="true" />,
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
      role="instructor"
      navItems={navItems}
      activeNav={activeView}
      onSelectNav={(id) => setActiveView(id as InstructorView)}
      viewTitle={meta.title}
      viewSubtitle={activeView === 'cohort' ? `${monitor.moduleLabel} · ${meta.subtitle}` : meta.subtitle}
      predictedState={primaryPredictedState}
      themeMode={themeMode}
      onToggleTheme={onToggleTheme}
      onSwitchRole={onSwitchRole}
      onLogout={onLogout}
    >
      {activeView === 'cohort' && (
        <>
          <MetricCards
            liveFocus={monitor.classFocus}
            liveStress={monitor.classStress}
            liveEngagement={monitor.classEngagement}
            highStressStudents={monitor.highStressStudents}
            studentsTotal={monitor.activeStudents || 24}
            isLiveConnected={isLiveConnected}
            error={monitor.error}
          />

          <InstructorAdvice criticalAlert={monitor.criticalAlert} />

          <RealTimeMonitor
            activeStudents={monitor.activeStudents}
            highStressStudents={monitor.highStressStudents}
            stateDistribution={monitor.stateDistribution}
            studentNodes={monitor.studentNodes}
            moduleLabel={monitor.moduleLabel}
            sourceMode={monitor.sourceMode}
            error={monitor.error}
          />
        </>
      )}

      {activeView === 'timeline' && (
        <Suspense fallback={<PanelSkeleton />}>
          <LectureTimeline />
        </Suspense>
      )}

      {activeView === 'lab' && (
        <Suspense fallback={<PanelSkeleton />}>
          <ModelLabPanel />
        </Suspense>
      )}
    </AppShell>
  );
}
