export const API_BASE_URL =
  (import.meta as any).env?.VITE_API_URL ||
  ((import.meta as any).env?.PROD ? '/api' : 'http://127.0.0.1:8000');

export interface StreamStatus {
  mode: string;
  desired_mode: string;
  scenario: string;
  paused: boolean;
  sampling_rate: number;
  buffer_seconds: number;
  ground_truth_label: string | null;
  phase_label: string | null;
  pylsl_available: boolean;
}

export interface WaveformPoint {
  t: string;
  TP9?: number;
  AF7?: number;
  AF8?: number;
  TP10?: number;
}

export interface InsightsResponse {
  primary_state: 'focus' | 'calm' | 'stress' | 'neutral';
  probabilities: {
    focus: number;
    calm: number;
    stress: number;
    neutral: number;
  };
  ppg_metrics: {
    bpm: number | null;
    rmssd: number | null;
  };
  band_powers?: Record<string, number>;
  relative_band_powers?: Record<string, number>;
  cognitive_indices?: {
    engagement_index: number;
    alpha_theta_ratio: number;
    stress_ratio: number;
    frontal_alpha_asymmetry: number;
  };
  signal_quality?: 'good' | 'fair' | 'poor';
  clean_epoch_ratio?: number;
  waveform_preview?: WaveformPoint[];
  stream_status?: StreamStatus;
}

export interface StateDistributionItem {
  name: string;
  value: number;
  count: number;
  color: string;
}

export interface StudentNode {
  id: number;
  label: string;
  state: string;
  focus: number;
  stress: number;
  calm: number;
}

export interface ClassroomSnapshot {
  module: string;
  scenario: string;
  source_mode: string;
  students_total: number;
  students_high_stress: number;
  avg_focus: number;
  avg_stress: number;
  avg_calm: number;
  avg_engagement: number;
  state_distribution: StateDistributionItem[];
  student_nodes?: StudentNode[];
  critical_alert: {
    title: string;
    severity: 'high' | 'medium' | 'low';
    recommendation: string;
  };
  timestamp: number;
}

export interface SessionRecord {
  id: number;
  created_at: string;
  date: string;
  duration: number;
  durationSeconds?: number;
  avgFocus: number;
  avgStress: number;
  avgCalm: number;
  dominantState: string;
  scenario: string;
  completed: boolean;
}

export interface ModelInfo {
  chosen_model: string;
  classes: string[];
  n_features: number;
  total_epochs?: number;
  sessions?: Array<{
    category: string;
    filename: string;
    duration_sec: number;
    epochs: number;
    clean_epochs: number;
  }>;
  evaluation?: {
    method: string;
    chosen_model_cv_accuracy: number;
    chosen_model_cv_std: number;
    holdout_temporal_accuracy: number;
    confusion_matrix: number[][];
    benchmarks: Record<
      string,
      {
        cv_accuracy_mean: number;
        cv_accuracy_std: number;
        fold_accuracies: number[];
      }
    >;
    dataset_note: string;
  };
  top_features?: Array<{ feature: string; importance: number }>;
}

export async function fetchStreamStatus(): Promise<StreamStatus> {
  const res = await fetch(`${API_BASE_URL}/stream/status`);
  if (!res.ok) throw new Error(`Status error: ${res.statusText}`);
  return res.json();
}

export async function configureStream(body: {
  mode?: string;
  scenario?: string;
  paused?: boolean;
}): Promise<StreamStatus> {
  const res = await fetch(`${API_BASE_URL}/stream/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Config error: ${res.statusText}`);
  return res.json();
}

export async function uploadEegFile(file: File): Promise<any> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const content_base64 = btoa(binary);
  const res = await fetch(`${API_BASE_URL}/stream/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name, content_base64 }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Upload failed');
  }
  return res.json();
}

export async function recordStudentSession(payload: {
  duration_seconds: number;
  avg_focus: number;
  avg_stress: number;
  avg_calm: number;
  dominant_state: string;
  scenario: string;
  completed: boolean;
}): Promise<{ saved: SessionRecord }> {
  const res = await fetch(`${API_BASE_URL}/sessions/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Save session error: ${res.statusText}`);
  return res.json();
}

export async function fetchSessionHistory(): Promise<SessionRecord[]> {
  const res = await fetch(`${API_BASE_URL}/sessions/history`);
  if (!res.ok) throw new Error(`History error: ${res.statusText}`);
  const data = await res.json();
  return data.sessions || [];
}

export async function clearSessionHistory(): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/sessions/history`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Clear error: ${res.statusText}`);
}

export async function fetchModelInfo(): Promise<ModelInfo> {
  const res = await fetch(`${API_BASE_URL}/model/info`);
  if (!res.ok) throw new Error(`Model info error: ${res.statusText}`);
  return res.json();
}

export async function fetchClassroomSnapshot(): Promise<ClassroomSnapshot> {
  const res = await fetch(`${API_BASE_URL}/instructor/classroom`);
  if (!res.ok) throw new Error(`Classroom error: ${res.statusText}`);
  return res.json();
}

export interface TimelinePoint {
  time: string;
  focus: number;
  stress: number;
  engagement: number;
  calm: number;
  topic: string;
}

export async function fetchCohortTimeline(): Promise<TimelinePoint[]> {
  const res = await fetch(`${API_BASE_URL}/instructor/timeline`);
  if (!res.ok) throw new Error(`Timeline error: ${res.statusText}`);
  const data = await res.json();
  return data.points || [];
}
