import { useState, useEffect, useRef } from 'react';
import {
  API_BASE_URL,
  ClassroomSnapshot,
  fetchClassroomSnapshot,
  StateDistributionItem,
  StudentNode,
} from '../lib/api';

const DEFAULT_DISTRIBUTION: StateDistributionItem[] = [
  { name: 'Highly Focused', value: 35, count: 8, color: '#3b82f6' },
  { name: 'Engaged', value: 32, count: 8, color: '#06b6d4' },
  { name: 'Calm / Relaxed', value: 18, count: 4, color: '#8b5cf6' },
  { name: 'Mind Wandering', value: 10, count: 3, color: '#f59e0b' },
  { name: 'Stressed', value: 5, count: 1, color: '#ef4444' },
];

export function useRealTimeMonitorData() {
  const [classFocus, setClassFocus] = useState(72);
  const [classStress, setClassStress] = useState(24);
  const [classEngagement, setClassEngagement] = useState(78);
  const [activeStudents, setActiveStudents] = useState(0);
  const [highStressStudents, setHighStressStudents] = useState(0);
  const [stateDistribution, setStateDistribution] =
    useState<StateDistributionItem[]>(DEFAULT_DISTRIBUTION);
  const [studentNodes, setStudentNodes] = useState<StudentNode[]>([]);
  const [criticalAlert, setCriticalAlert] = useState<
    ClassroomSnapshot['critical_alert'] | null
  >(null);
  const [moduleLabel, setModuleLabel] = useState('Live Cohort');
  const [sourceMode, setSourceMode] = useState('replay');
  const [error, setError] = useState<string | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const applySnapshot = (snap: ClassroomSnapshot) => {
      if (cancelled) return;
      setClassFocus(snap.avg_focus);
      setClassStress(snap.avg_stress);
      setClassEngagement(snap.avg_engagement);
      setActiveStudents(snap.students_total);
      setHighStressStudents(snap.students_high_stress);
      if (snap.state_distribution?.length) {
        setStateDistribution(snap.state_distribution);
      }
      if (snap.student_nodes?.length) {
        setStudentNodes(snap.student_nodes);
      }
      setCriticalAlert(snap.critical_alert);
      setModuleLabel(snap.module);
      setSourceMode(snap.source_mode);
      setError(null);
    };

    const fetchOnce = async () => {
      try {
        const snap = await fetchClassroomSnapshot();
        applySnapshot(snap);
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message || 'Unable to connect to backend');
        }
      }
    };

    fetchOnce();

    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource(`${API_BASE_URL}/stream/insights?window_seconds=10`);
      es.onmessage = (event) => {
        if (cancelled) return;
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.classroom) {
            applySnapshot(parsed.classroom);
          }
        } catch {
          // ignore malformed SSE chunk
        }
      };
      es.onerror = () => {
        if (!pollRef.current) {
          pollRef.current = setInterval(fetchOnce, 2500);
        }
      };
    } else {
      pollRef.current = setInterval(fetchOnce, 2500);
    }

    return () => {
      cancelled = true;
      if (es) es.close();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  return {
    classFocus,
    classStress,
    classEngagement,
    activeStudents,
    highStressStudents,
    stateDistribution,
    studentNodes,
    criticalAlert,
    moduleLabel,
    sourceMode,
    error,
  };
}
