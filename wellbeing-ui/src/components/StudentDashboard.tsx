import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Button } from './ui/button';
import { Brain, LogOut } from 'lucide-react';
import { LiveSession } from './student/LiveSession';
import { SessionAnalytics } from './student/SessionAnalytics';
import { FocusTrainer } from './student/FocusTrainer';
import { GuidedMeditation } from './student/GuidedMeditation';
import { DemoControlBar } from './DemoControlBar';
import { ModelLabPanel } from './ModelLabPanel';

interface StudentDashboardProps {
  onLogout?: () => void;
}

export function StudentDashboard({ onLogout }: StudentDashboardProps) {
  return (
    <div className="ns-canvas">
      <div className="ns-container" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Header */}
        <div className="ns-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #7c3aed, #3b82f6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#f8fafc', margin: 0 }}>
                NeuroSync · Student Studio
              </h1>
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: 0 }}>
                Live 4-channel EEG telemetry, neurofeedback & recorded session analytics
              </p>
            </div>
          </div>

          {onLogout && (
            <Button
              variant="outline"
              onClick={onLogout}
              style={{
                background: 'rgba(15,23,42,0.75)',
                color: '#e2e8f0',
                borderColor: 'rgba(148,163,184,0.24)',
              }}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Switch Role
            </Button>
          )}
        </div>

        <DemoControlBar />

        <Tabs defaultValue="session" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <TabsList className="ns-tabs-list" style={{ height: 'auto' }}>
            <TabsTrigger value="session" className="ns-tab-btn">Live EEG</TabsTrigger>
            <TabsTrigger value="history" className="ns-tab-btn">Session History</TabsTrigger>
            <TabsTrigger value="trainer" className="ns-tab-btn">Focus Trainer</TabsTrigger>
            <TabsTrigger value="meditation" className="ns-tab-btn">Biofeedback</TabsTrigger>
            <TabsTrigger value="lab" className="ns-tab-btn">Model & DSP</TabsTrigger>
          </TabsList>

          <TabsContent value="session">
            <LiveSession />
          </TabsContent>

          <TabsContent value="history">
            <SessionAnalytics />
          </TabsContent>

          <TabsContent value="trainer">
            <FocusTrainer />
          </TabsContent>

          <TabsContent value="meditation">
            <GuidedMeditation />
          </TabsContent>

          <TabsContent value="lab">
            <ModelLabPanel />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
