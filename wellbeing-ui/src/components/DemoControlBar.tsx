import { useState, useEffect, useRef } from 'react';
import { Button } from './ui/button';
import {
  Radio,
  Cpu,
  Upload,
  Pause,
  Play,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  configureStream,
  fetchStreamStatus,
  StreamStatus,
  uploadEegFile,
} from '../lib/api';

const SCENARIOS = [
  { id: 'lecture_arc', label: 'Lecture Arc' },
  { id: 'calm', label: 'Calm' },
  { id: 'focus', label: 'Focus' },
  { id: 'stress', label: 'Stress' },
];

export function DemoControlBar({
  predictedState,
}: {
  predictedState?: string;
}) {
  const [status, setStatus] = useState<StreamStatus | null>(null);
  const [offline, setOffline] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshStatus = async () => {
    try {
      const s = await fetchStreamStatus();
      setStatus(s);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  };

  useEffect(() => {
    refreshStatus();
    const id = setInterval(refreshStatus, 2500);
    return () => clearInterval(id);
  }, []);

  const handleScenario = async (scenario: string) => {
    try {
      const updated = await configureStream({ scenario, paused: false });
      setStatus(updated);
      toast.success(`Switched EEG stream to "${scenario}"`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update scenario');
    }
  };

  const handleTogglePause = async () => {
    if (!status) return;
    try {
      const updated = await configureStream({ paused: !status.paused });
      setStatus(updated);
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
      setStatus(res.status);
      toast.success(
        `Loaded ${res.filename} (${res.duration_sec}s @ ${res.sampling_rate} Hz)`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Could not parse EEG file');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const isLive = status?.mode === 'live_lsl';

  return (
    <div className="ns-control-bar">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
        {offline ? (
          <span className="ns-pill ns-pill--danger">
            <WifiOff className="w-3.5 h-3.5" />
            Backend Offline
          </span>
        ) : isLive ? (
          <span className="ns-pill ns-pill--live">
            <Radio className="w-3.5 h-3.5" />
            Live Muse 2 LSL ({status?.sampling_rate} Hz)
          </span>
        ) : (
          <span className="ns-pill ns-pill--replay">
            <Cpu className="w-3.5 h-3.5" />
            Replay · Real Muse 2 EEG
          </span>
        )}

        {status?.phase_label && !offline && (
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            {status.phase_label}
          </span>
        )}

        {status?.ground_truth_label && predictedState && !offline && (
          <span className="ns-pill ns-pill--live">
            <CheckCircle2 className="w-3.5 h-3.5" />
            GT: <strong style={{ textTransform: 'uppercase' }}>{status.ground_truth_label}</strong>
            {' → '}
            <strong style={{ textTransform: 'uppercase' }}>{predictedState}</strong>
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
        {SCENARIOS.map((sc) => {
          const active = status?.scenario === sc.id;
          return (
            <Button
              key={sc.id}
              size="sm"
              variant={active ? 'default' : 'outline'}
              style={{
                height: '30px',
                fontSize: '0.78rem',
                background: active ? '#2563eb' : 'rgba(30,41,59,0.7)',
                color: active ? '#ffffff' : '#cbd5e1',
                borderColor: active ? '#3b82f6' : 'rgba(148,163,184,0.22)',
              }}
              disabled={offline}
              onClick={() => handleScenario(sc.id)}
            >
              {sc.label}
            </Button>
          );
        })}

        <Button
          size="sm"
          variant="outline"
          style={{
            height: '30px',
            background: 'rgba(30,41,59,0.7)',
            color: '#cbd5e1',
            borderColor: 'rgba(148,163,184,0.22)',
          }}
          disabled={offline || !status}
          onClick={handleTogglePause}
          title={status?.paused ? 'Resume EEG stream' : 'Pause EEG stream'}
        >
          {status?.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".npz,.csv"
          style={{ display: 'none' }}
          onChange={handleUpload}
        />
        <Button
          size="sm"
          variant="outline"
          style={{
            height: '30px',
            fontSize: '0.78rem',
            background: 'rgba(30,41,59,0.7)',
            color: '#cbd5e1',
            borderColor: 'rgba(148,163,184,0.22)',
          }}
          disabled={offline || uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="w-3.5 h-3.5 mr-1.5" />
          {uploading ? 'Loading...' : 'Upload .npz/.csv'}
        </Button>
      </div>
    </div>
  );
}
