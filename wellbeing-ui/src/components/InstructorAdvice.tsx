import { AlertCircle } from 'lucide-react';

interface InstructorAdviceProps {
  criticalAlert?: {
    title: string;
    severity: 'high' | 'medium' | 'low';
    recommendation: string;
  } | null;
}

export function InstructorAdvice({ criticalAlert }: InstructorAdviceProps) {
  const activeAlert = criticalAlert || {
    title: 'Cohort operating within normal cognitive load',
    severity: 'low' as const,
    recommendation: 'Continue current pacing and check in after dense concepts.',
  };

  const borderColor =
    activeAlert.severity === 'high'
      ? 'rgba(244,63,94,0.45)'
      : activeAlert.severity === 'medium'
      ? 'rgba(245,158,11,0.45)'
      : 'rgba(16,185,129,0.35)';

  const bgColor =
    activeAlert.severity === 'high'
      ? 'rgba(244,63,94,0.1)'
      : activeAlert.severity === 'medium'
      ? 'rgba(245,158,11,0.1)'
      : 'rgba(16,185,129,0.08)';

  const textColor =
    activeAlert.severity === 'high'
      ? '#fecdd3'
      : activeAlert.severity === 'medium'
      ? '#fde68a'
      : '#a7f3d0';

  return (
    <div
      className="ns-panel"
      style={{
        padding: '14px 18px',
        borderColor,
        background: bgColor,
        color: textColor,
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        fontSize: '0.9rem',
      }}
    >
      <AlertCircle className="w-4 h-4 shrink-0" />
      <div>
        <strong>Cohort Intervention Engine:</strong> {activeAlert.title} —{' '}
        <span style={{ color: '#f8fafc' }}>{activeAlert.recommendation}</span>
      </div>
    </div>
  );
}
