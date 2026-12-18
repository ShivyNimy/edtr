import { useEffect, useRef } from 'react';
import { mediaManager } from '@/lib/mediaManager';
import { loadProjectSnapshot, saveProjectSnapshot } from '@/lib/storage';
import { useEditorStore } from '@/store/useEditorStore';

export function useAutosave(): void {
  const hydratedRef = useRef(false);
  const project = useEditorStore((s) => s.project);
  const assets = useEditorStore((s) => s.assets);
  const theme = useEditorStore((s) => s.theme);

  // Sync theme attribute on <html>
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Restore saved project & IndexedDB media on mount
  useEffect(() => {
    const { project: savedProject, assets: savedAssets } = loadProjectSnapshot();
    if (savedProject) {
      useEditorStore.getState().hydrateProject(savedProject, savedAssets);
      // Warm waveforms for any starter audio clips referenced in the restored project
      const allAssets = useEditorStore.getState().assets;
      for (const clip of savedProject.clips) {
        const asset = clip.assetId ? allAssets[clip.assetId] : undefined;
        if (asset?.synthId && !asset.waveform) {
          const synth = mediaManager.ensureStarterAudio(asset.synthId);
          useEditorStore.getState().enrichAsset(asset.id, { waveform: synth.waveform });
        }
      }
      void mediaManager.restorePersistedAssets(savedAssets).then((missingIds) => {
        if (missingIds.length > 0) {
          useEditorStore
            .getState()
            .pushToast(
              `${missingIds.length} media file${missingIds.length > 1 ? 's' : ''} couldn’t be restored from browser storage.`,
              'warning',
            );
        }
      });
    }
    hydratedRef.current = true;
  }, []);

  // Debounced autosave
  useEffect(() => {
    if (!hydratedRef.current) return;
    useEditorStore.getState().setSaveStatus('saving');
    const timer = window.setTimeout(() => {
      saveProjectSnapshot(project, assets);
      useEditorStore.getState().setSaveStatus('saved');
    }, 550);
    return () => window.clearTimeout(timer);
  }, [project, assets]);
}
