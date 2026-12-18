import { useEffect } from 'react';
import { getProjectDuration } from '@/lib/timeline';
import { playheadBus, useEditorStore } from '@/store/useEditorStore';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useEditorStore.getState();

      if (e.key === 'Escape') {
        if (state.editingTextClipId) {
          state.setEditingTextClipId(null);
          return;
        }
        if (state.tourStep !== null) {
          state.setTourStep(null);
          return;
        }
        if (state.projectsOpen) {
          state.setProjectsOpen(false);
          return;
        }
        if (state.helpOpen) {
          state.setHelpOpen(false);
          return;
        }
        if (state.exportOpen) {
          state.setExportOpen(false);
          return;
        }
        if (state.selectedClipId) {
          state.selectClip(null);
          return;
        }
        if (state.sidebarOpen) {
          state.setSidebarOpen(false);
          return;
        }
        if (state.inspectorOpen) {
          state.setInspectorOpen(false);
        }
        return;
      }

      if (isTypingTarget(e.target) || state.editingTextClipId) return;

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) state.redo();
        else state.undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        state.redo();
        return;
      }
      if (mod && key === 'd') {
        e.preventDefault();
        if (state.selectedClipId) state.duplicateClip(state.selectedClipId);
        return;
      }

      if (state.exportOpen || state.helpOpen || state.projectsOpen || state.recordMode) return;

      if (e.code === 'Space' || key === 'k') {
        e.preventDefault();
        state.togglePlay();
        return;
      }
      if (key === 's' && !mod) {
        e.preventDefault();
        state.splitAtPlayhead();
        return;
      }
      if (e.key === '[' && !mod) {
        e.preventDefault();
        state.trimToPlayhead('left');
        return;
      }
      if (e.key === ']' && !mod) {
        e.preventDefault();
        state.trimToPlayhead('right');
        return;
      }
      if (key === 'b' && !mod) {
        e.preventDefault();
        state.addMarker();
        return;
      }
      if (key === 'g' && !mod) {
        e.preventDefault();
        state.toggleGrid();
        return;
      }
      if (key === 'f' && !mod) {
        e.preventDefault();
        void state.freezeFrame();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedClipId) {
        e.preventDefault();
        if (e.shiftKey) state.rippleDeleteClip(state.selectedClipId);
        else state.deleteClip(state.selectedClipId);
        return;
      }
      if (key === 'm' && !mod) {
        e.preventDefault();
        state.toggleMasterMute();
        return;
      }
      if (e.key === 'ArrowLeft' || key === 'j') {
        e.preventDefault();
        const step = e.shiftKey || key === 'j' ? 1 : 0.1;
        state.setIsPlaying(false);
        state.setCurrentTime(Math.max(0, playheadBus.get() - step), true);
        return;
      }
      if (e.key === 'ArrowRight' || key === 'l') {
        e.preventDefault();
        const step = e.shiftKey || key === 'l' ? 1 : 0.1;
        const max = Math.max(getProjectDuration(state.project.clips), playheadBus.get() + step);
        state.setIsPlaying(false);
        state.setCurrentTime(Math.min(max, playheadBus.get() + step), true);
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        state.setIsPlaying(false);
        state.setCurrentTime(0, true);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        state.setIsPlaying(false);
        state.setCurrentTime(getProjectDuration(state.project.clips), true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
