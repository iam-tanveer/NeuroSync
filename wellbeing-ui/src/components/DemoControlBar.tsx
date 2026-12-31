import { useRef, useState } from 'react';
import { Pause, Play, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { configureStream, StreamStatus, uploadEegFile } from '../lib/api';
import { formatScenarioLabel } from '../lib/theme';

const SCENARIOS = [
  { id: 'lecture_arc', label: 'Lecture Arc' },
  { id: 'calm', label: 'Calm' },
  { id: 'focus', label: 'Focus' },
  { id: 'stress', label: 'Stress' },
];

interface DemoControlBarProps {
  status: StreamStatus | null;
  offline: boolean;
  onStatusChange: (next: StreamStatus) => void;
}

export function DemoControlBar({
  status,
  offline,
  onStatusChange,
}: DemoControlBarProps) {
  const [uploading, setUploading] = useState(false);
  const [updatingScenario, setUpdatingScenario] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleScenario = async (scenario: string) => {
    setUpdatingScenario(scenario);
    try {
      const updated = await configureStream({ scenario, paused: false });
      onStatusChange(updated);
      toast.success(`EEG stream switched to ${formatScenarioLabel(scenario)}`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to switch EEG scenario');
    } finally {
      setUpdatingScenario(null);
    }
  };

  const handleTogglePause = async () => {
    if (!status) return;
    try {
      const updated = await configureStream({ paused: !status.paused });
      onStatusChange(updated);
      toast.success(updated.paused ? 'EEG stream paused' : 'EEG stream resumed');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to toggle playback');
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadEegFile(file);
      onStatusChange(res.status);
      toast.success(
        `Loaded ${res.filename} (${res.duration_sec}s @ ${res.sampling_rate} Hz)`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Could not parse EEG file (.npz or .csv)');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const isPaused = Boolean(status?.paused);

  return (
    <div className="ns-toolbar-group" role="region" aria-label="EEG stream controls">
      <div className="ns-segmented" role="group" aria-label="Replay scenario presets">
        {SCENARIOS.map((sc) => {
          const active = status?.scenario === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              className="ns-btn ns-btn--seg"
              aria-pressed={active}
              disabled={offline || updatingScenario === sc.id}
              onClick={() => handleScenario(sc.id)}
            >
              {sc.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="ns-btn ns-btn--sm"
        aria-pressed={isPaused}
        aria-label={isPaused ? 'Resume EEG stream' : 'Pause EEG stream'}
        disabled={offline || !status}
        onClick={handleTogglePause}
      >
        {isPaused ? (
          <>
            <Play size={13} aria-hidden="true" />
            <span>Resume</span>
          </>
        ) : (
          <>
            <Pause size={13} aria-hidden="true" />
            <span>Pause</span>
          </>
        )}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept=".npz,.csv"
        aria-label="Upload custom EEG recording file (.npz or .csv)"
        style={{ display: 'none' }}
        onChange={handleUpload}
      />
      <button
        type="button"
        className="ns-btn ns-btn--sm"
        disabled={offline || uploading}
        aria-busy={uploading}
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload size={13} aria-hidden="true" />
        <span>{uploading ? 'Loading...' : 'Upload EEG'}</span>
      </button>
    </div>
  );
}
