import { useState, useEffect, useRef } from 'react';
import {
  API_BASE_URL,
  InsightsResponse,
  StreamStatus,
  WaveformPoint,
} from '../../lib/api';

export interface MuseDataState {
  focusScore: number;
  stressScore: number;
  calmScore: number;
  primaryState: string;
  probabilities: {
    focus: number;
    calm: number;
    stress: number;
    neutral: number;
  };
  bpm: number | null;
  bandPowers: Record<string, number>;
  relativeBandPowers: Record<string, number>;
  cognitiveIndices: {
    engagement_index: number;
    alpha_theta_ratio: number;
    stress_ratio: number;
    frontal_alpha_asymmetry: number;
  };
  signalQuality: 'good' | 'fair' | 'poor';
  waveformPreview: WaveformPoint[];
  streamStatus: StreamStatus | null;
  sessionDuration: number;
  isLoading: boolean;
  error: string | null;
}

const DEFAULT_STATE: MuseDataState = {
  focusScore: 0,
  stressScore: 0,
  calmScore: 0,
  primaryState: 'neutral',
  probabilities: { focus: 0, calm: 0, stress: 0, neutral: 1 },
  bpm: null,
  bandPowers: { delta: 0, theta: 0, alpha: 0, beta: 0, gamma: 0 },
  relativeBandPowers: { delta: 20, theta: 20, alpha: 20, beta: 20, gamma: 20 },
  cognitiveIndices: {
    engagement_index: 0,
    alpha_theta_ratio: 0,
    stress_ratio: 0,
    frontal_alpha_asymmetry: 0,
  },
  signalQuality: 'good',
  waveformPreview: [],
  streamStatus: null,
  sessionDuration: 0,
  isLoading: false,
  error: null,
};

function mapInsightsToState(
  json: InsightsResponse,
  prevDuration: number
): MuseDataState {
  return {
    focusScore: Math.round((json.probabilities.focus ?? 0) * 100),
    stressScore: Math.round((json.probabilities.stress ?? 0) * 100),
    calmScore: Math.round((json.probabilities.calm ?? 0) * 100),
    primaryState: json.primary_state,
    probabilities: json.probabilities,
    bpm: json.ppg_metrics?.bpm ?? null,
    bandPowers: json.band_powers ?? DEFAULT_STATE.bandPowers,
    relativeBandPowers:
      json.relative_band_powers ?? DEFAULT_STATE.relativeBandPowers,
    cognitiveIndices: json.cognitive_indices ?? DEFAULT_STATE.cognitiveIndices,
    signalQuality: json.signal_quality ?? 'good',
    waveformPreview: json.waveform_preview ?? [],
    streamStatus: json.stream_status ?? null,
    sessionDuration: prevDuration,
    isLoading: false,
    error: null,
  };
}

export function useMuseData(isSessionActive: boolean): MuseDataState {
  const [data, setData] = useState<MuseDataState>(DEFAULT_STATE);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!isSessionActive) {
      if (timerRef.current) clearInterval(timerRef.current);
      if (pollRef.current) clearInterval(pollRef.current);
      if (eventSourceRef.current) eventSourceRef.current.close();
      timerRef.current = null;
      pollRef.current = null;
      eventSourceRef.current = null;
      setData(DEFAULT_STATE);
      return;
    }

    let cancelled = false;
    setData((prev) => ({ ...prev, isLoading: true, error: null }));

    const fetchOnce = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/student/insights?window_seconds=10`
        );
        if (!res.ok) throw new Error(`Backend error: ${res.statusText}`);
        const json: InsightsResponse = await res.json();
        if (!cancelled) {
          setData((prev) => mapInsightsToState(json, prev.sessionDuration));
        }
      } catch (e: any) {
        if (!cancelled) {
          setData((prev) => ({
            ...prev,
            isLoading: false,
            error: e?.message || 'Unable to reach NeuroSync backend',
          }));
        }
      }
    };

    // Fetch immediately for zero startup delay, then subscribe to SSE stream
    fetchOnce();

    if (typeof EventSource !== 'undefined') {
      const es = new EventSource(
        `${API_BASE_URL}/stream/insights?window_seconds=10`
      );
      eventSourceRef.current = es;
      es.onmessage = (event) => {
        if (cancelled) return;
        try {
          const parsed = JSON.parse(event.data);
          const student: InsightsResponse = parsed.student || parsed;
          setData((prev) => mapInsightsToState(student, prev.sessionDuration));
        } catch {
          // ignore malformed event frames
        }
      };
      es.onerror = () => {
        // Fallback polling keeps working if SSE temporarily drops
        if (!pollRef.current) {
          pollRef.current = setInterval(fetchOnce, 2500);
        }
      };
    } else {
      pollRef.current = setInterval(fetchOnce, 2000);
    }

    timerRef.current = setInterval(() => {
      setData((prev) => ({ ...prev, sessionDuration: prev.sessionDuration + 1 }));
    }, 1000);

    return () => {
      cancelled = true;
      if (timerRef.current) clearInterval(timerRef.current);
      if (pollRef.current) clearInterval(pollRef.current);
      if (eventSourceRef.current) eventSourceRef.current.close();
    };
  }, [isSessionActive]);

  return data;
}
