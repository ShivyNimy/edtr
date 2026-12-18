import React, { useEffect, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { GuidedTour } from '@/components/GuidedTour';
import { Inspector } from '@/components/Inspector';
import { LeftSidebar, Toolbelt } from '@/components/LeftSidebar';
import { PreviewStage } from '@/components/PreviewStage';
import { Timeline } from '@/components/Timeline';
import { TopBar } from '@/components/TopBar';
import { ExportModal } from '@/components/modals/ExportModal';
import { HelpModal } from '@/components/modals/HelpModal';
import { ProjectsModal } from '@/components/modals/ProjectsModal';
import { RecordModal } from '@/components/modals/RecordModal';
import { ToastHost } from '@/components/ui/ToastHost';
import { useAutosave } from '@/hooks/useAutosave';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { importMediaFiles } from '@/lib/importer';
import { clamp } from '@/lib/time';
import { useEditorStore } from '@/store/useEditorStore';

export default function App() {
  useAutosave();
  useKeyboardShortcuts();

  const timelineCollapsed = useEditorStore((s) => s.timelineCollapsed);
  const [timelineHeight, setTimelineHeight] = useState(228);
  const [fileDragActive, setFileDragActive] = useState(false);

  // Full-window drag-and-drop for files (ignoring internal asset drags)
  useEffect(() => {
    let depth = 0;
    const isFileDrag = (e: DragEvent) =>
      Boolean(e.dataTransfer?.types.includes('Files')) &&
      !e.dataTransfer?.types.includes('application/x-edtr-asset');

    const onEnter = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      depth += 1;
      setFileDragActive(true);
    };
    const onOver = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
    };
    const onLeave = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setFileDragActive(false);
    };
    const onDrop = (e: DragEvent) => {
      depth = 0;
      setFileDragActive(false);
      if (e.dataTransfer?.files?.length) {
        e.preventDefault();
        if ((e.target as HTMLElement | null)?.closest('[data-local-drop="true"]')) return;
        void importMediaFiles(e.dataTransfer.files, true);
      }
    };

    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  const startResizeTimeline = (e: React.PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = timelineHeight;
    const onMove = (ev: PointerEvent) => {
      const maxH = Math.max(220, window.innerHeight * 0.56);
      setTimelineHeight(clamp(startH + (startY - ev.clientY), 168, maxH));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="cutting-mat flex h-screen w-screen flex-col overflow-hidden text-[var(--text-primary)]">
      {/* Floating top capsules */}
      <TopBar />

      {/* Centered floating pigment-coded creative toolbelt */}
      <Toolbelt />

      {/* Open cutting-mat workspace: floating craft sheet | hero stage | floating dial card */}
      <main className="flex min-h-0 flex-1 items-stretch gap-3 overflow-hidden px-3 py-1.5">
        <LeftSidebar />
        <PreviewStage />
        <Inspector />
      </main>

      {/* Tactile drag pill to resize the bottom reel deck */}
      {!timelineCollapsed && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize bottom deck height"
          onPointerDown={startResizeTimeline}
          title="Drag to resize reel deck"
          className="group flex h-2.5 shrink-0 cursor-ns-resize items-center justify-center z-20"
        >
          <span className="h-1 w-12 rounded-full bg-[var(--border-strong)] opacity-55 group-hover:w-20 group-hover:bg-[var(--accent)] group-hover:opacity-100 transition-all" />
        </div>
      )}

      {/* Floating Storyboard / Tracks Reel Deck */}
      <Timeline height={timelineCollapsed ? 48 : timelineHeight} />

      {/* Global file drop overlay */}
      {fileDragActive && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-app)]/70 backdrop-blur-xs p-6">
          <div className="studio-card flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-[var(--accent)] px-12 py-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent)] text-white shadow-md">
              <UploadCloud className="h-7 w-7" />
            </div>
            <div className="font-display text-xl font-extrabold text-[var(--text-primary)]">
              Drop clips onto the cutting mat
            </div>
            <div className="text-xs text-[var(--text-secondary)]">MP4, WebM, MOV, PNG, JPG, MP3, WAV & more</div>
          </div>
        </div>
      )}

      <ExportModal />
      <HelpModal />
      <ProjectsModal />
      <RecordModal />
      <GuidedTour />
      <ToastHost />
    </div>
  );
}
