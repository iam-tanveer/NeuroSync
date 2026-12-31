import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

interface InstructorAdviceProps {
  criticalAlert?: {
    title: string;
    severity: 'high' | 'medium' | 'low';
    recommendation: string;
  } | null;
}

export function InstructorAdvice({ criticalAlert }: InstructorAdviceProps) {
  const activeAlert = criticalAlert || {
    title: 'Cohort operating within balanced cognitive load',
    severity: 'low' as const,
    recommendation: 'Maintain current pacing and check in after dense concepts.',
  };

  const severityMeta =
    activeAlert.severity === 'high'
      ? {
          cls: 'ns-banner ns-banner--high',
          pillCls: 'ns-pill ns-pill--danger',
          pillLabel: 'Intervention Suggested',
          Icon: AlertTriangle,
        }
      : activeAlert.severity === 'medium'
      ? {
          cls: 'ns-banner ns-banner--medium',
          pillCls: 'ns-pill ns-pill--warn',
          pillLabel: 'Attention Dip',
          Icon: Info,
        }
      : {
          cls: 'ns-banner ns-banner--low',
          pillCls: 'ns-pill ns-pill--live',
          pillLabel: 'Balanced Load',
          Icon: CheckCircle2,
        };

  const Icon = severityMeta.Icon;

  return (
    <div className={severityMeta.cls} role="status" aria-live="polite">
      <div className="ns-banner-left">
        <Icon size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
        <div>
          <strong style={{ color: 'var(--ns-text)', fontWeight: 600 }}>
            {activeAlert.title}.
          </strong>{' '}
          <span style={{ color: 'var(--ns-text-secondary)' }}>{activeAlert.recommendation}</span>
        </div>
      </div>

      <span className={severityMeta.pillCls}>{severityMeta.pillLabel}</span>
    </div>
  );
}
