import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Button } from './ui/button';
import { RealTimeMonitor } from './RealTimeMonitor';
import { LectureTimeline } from './LectureTimeline';
import { MetricCards } from './MetricCards';
import { InstructorAdvice } from './InstructorAdvice';
import { DemoControlBar } from './DemoControlBar';
import { ModelLabPanel } from './ModelLabPanel';
import { useRealTimeMonitorData } from './useRealTimeMonitorData';
import { Brain, LogOut } from 'lucide-react';

interface InstructorDashboardContentProps {
  onLogout?: () => void;
}

export function InstructorDashboardContent({ onLogout }: InstructorDashboardContentProps) {
  const monitor = useRealTimeMonitorData();
  const isLiveConnected = !monitor.error && monitor.activeStudents > 0;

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
                background: 'linear-gradient(135deg, #2563eb, #06b6d4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#f8fafc', margin: 0 }}>
                NeuroSync · Instructor Command Center
              </h1>
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: 0 }}>
                24-student real-EEG cohort simulation, live timeline & ML evaluation lab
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

        <InstructorAdvice criticalAlert={monitor.criticalAlert} />

        <MetricCards
          liveFocus={monitor.classFocus}
          liveStress={monitor.classStress}
          liveEngagement={monitor.classEngagement}
          highStressStudents={monitor.highStressStudents}
          studentsTotal={monitor.activeStudents || 24}
          isLiveConnected={isLiveConnected}
        />

        <Tabs defaultValue="realtime" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <TabsList className="ns-tabs-list" style={{ height: 'auto' }}>
            <TabsTrigger value="realtime" className="ns-tab-btn">Live Cohort</TabsTrigger>
            <TabsTrigger value="timeline" className="ns-tab-btn">Cohort Timeline</TabsTrigger>
            <TabsTrigger value="lab" className="ns-tab-btn">Model & DSP Lab</TabsTrigger>
          </TabsList>

          <TabsContent value="realtime">
            <RealTimeMonitor
              classFocus={monitor.classFocus}
              classStress={monitor.classStress}
              classEngagement={monitor.classEngagement}
              activeStudents={monitor.activeStudents}
              highStressStudents={monitor.highStressStudents}
              stateDistribution={monitor.stateDistribution}
              studentNodes={monitor.studentNodes}
              moduleLabel={monitor.moduleLabel}
              sourceMode={monitor.sourceMode}
              error={monitor.error}
            />
          </TabsContent>

          <TabsContent value="timeline">
            <LectureTimeline />
          </TabsContent>

          <TabsContent value="lab">
            <ModelLabPanel />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
