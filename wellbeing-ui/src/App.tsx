import { lazy, Suspense, useEffect, useState } from 'react';
import { RoleSelection } from './components/RoleSelection';
import { Toaster } from './components/ui/sonner';
import { useThemeMode } from './lib/theme';

const InstructorDashboardContent = lazy(() =>
  import('./components/InstructorDashboardContent').then((m) => ({
    default: m.InstructorDashboardContent,
  }))
);

const StudentDashboard = lazy(() =>
  import('./components/StudentDashboard').then((m) => ({
    default: m.StudentDashboard,
  }))
);

export type AppRole = 'instructor' | 'student' | null;

function readRoleFromHash(): AppRole {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (hash === 'instructor') return 'instructor';
  if (hash === 'student') return 'student';
  return null;
}

function ShellLoadingFallback() {
  return (
    <div className="ns-shell" role="status" aria-live="polite">
      <span className="sr-only">Loading NeuroSync workspace...</span>
      <aside className="ns-sidebar">
        <div className="ns-stack" style={{ gap: '12px' }}>
          <div className="ns-skeleton" style={{ height: '38px' }} />
          <div className="ns-skeleton" style={{ height: '36px' }} />
          <div className="ns-skeleton" style={{ height: '140px' }} />
        </div>
      </aside>
      <div className="ns-main-col">
        <div className="ns-topbar">
          <div className="ns-skeleton" style={{ height: '24px', width: '180px' }} />
          <div className="ns-skeleton" style={{ height: '32px', width: '320px' }} />
        </div>
        <div className="ns-workspace">
          <div className="ns-skeleton" style={{ height: '96px' }} />
          <div className="ns-skeleton" style={{ height: '380px' }} />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [role, setRole] = useState<AppRole>(() => readRoleFromHash());
  const [themeMode, toggleTheme] = useThemeMode();

  useEffect(() => {
    const onHashChange = () => setRole(readRoleFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateRole = (nextRole: AppRole) => {
    setRole(nextRole);
    if (typeof window !== 'undefined') {
      const targetHash = nextRole ? `#${nextRole}` : '';
      if (window.location.hash !== targetHash) {
        if (targetHash) {
          window.location.hash = targetHash;
        } else {
          window.history.pushState(null, '', window.location.pathname + window.location.search);
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  return (
    <>
      <a href="#main-content" className="ns-skip-link">
        Skip to main content
      </a>

      {role === 'instructor' ? (
        <Suspense fallback={<ShellLoadingFallback />}>
          <InstructorDashboardContent
            themeMode={themeMode}
            onToggleTheme={toggleTheme}
            onLogout={() => navigateRole(null)}
            onSwitchRole={(next) => navigateRole(next)}
          />
        </Suspense>
      ) : role === 'student' ? (
        <Suspense fallback={<ShellLoadingFallback />}>
          <StudentDashboard
            themeMode={themeMode}
            onToggleTheme={toggleTheme}
            onLogout={() => navigateRole(null)}
            onSwitchRole={(next) => navigateRole(next)}
          />
        </Suspense>
      ) : (
        <RoleSelection
          themeMode={themeMode}
          onToggleTheme={toggleTheme}
          onSelectRole={(next) => navigateRole(next)}
        />
      )}

      <Toaster themeMode={themeMode} />
    </>
  );
}
