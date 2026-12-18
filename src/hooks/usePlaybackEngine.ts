import { useEffect, useRef } from 'react';
import { computeAudioGain, renderFrame } from '@/lib/compositor';
import { mediaManager } from '@/lib/mediaManager';
import { clamp } from '@/lib/time';
import { getProjectDuration } from '@/lib/timeline';
import { latestHitBoxes, playheadBus, useEditorStore } from '@/store/useEditorStore';

const resolver = {
  getVideoElement: (clipId: string, assetId: string) => mediaManager.getVideoElement(clipId, assetId),
  getImageElement: (assetId: string) => mediaManager.getImageElement(assetId),
};

function syncMediaElements(time: number, isPlaying: boolean): void {
  const { project, masterVolume, masterMuted, previewSpeed } = useEditorStore.getState();
  const mutedTracks = new Set(project.tracks.filter((t) => t.muted).map((t) => t.id));
  const hiddenTracks = new Set(project.tracks.filter((t) => t.hidden).map((t) => t.id));
  const activeVideoIds = new Set<string>();
  const activeAudioIds = new Set<string>();

  for (const clip of project.clips) {
    if (!clip.assetId) continue;
    const inRange = time >= clip.startTime - 0.02 && time < clip.startTime + clip.duration - 0.005;
    if (!inRange) continue;

    const localTime = clamp(time - clip.startTime, 0, clip.duration);
    const speed = clip.speed || 1;
    const effectiveRate = clamp(speed * (isPlaying ? previewSpeed : 1), 0.25, 4);
    const sourceTime = clip.sourceStart + localTime * speed;

    if (clip.kind === 'video' && !hiddenTracks.has(clip.trackId)) {
      const video = mediaManager.getVideoElement(clip.id, clip.assetId);
      if (!video) continue;
      activeVideoIds.add(clip.id);
      if (Math.abs(video.playbackRate - effectiveRate) > 0.01) {
        video.playbackRate = effectiveRate;
      }
      const gain = computeAudioGain(clip, localTime, mutedTracks.has(clip.trackId), masterVolume, masterMuted);
      video.muted = !isPlaying || gain <= 0.002;
      video.volume = clamp(gain, 0, 1);

      const safeTarget = Number.isFinite(video.duration)
        ? clamp(sourceTime, 0, Math.max(0, video.duration - 0.03))
        : Math.max(0, sourceTime);

      if (isPlaying) {
        if (Math.abs(video.currentTime - safeTarget) > 0.22 && video.readyState >= 1) {
          try {
            video.currentTime = safeTarget;
          } catch {
            // ignore seek while not ready
          }
        }
        if (video.paused && video.readyState >= 2) {
          void video.play().catch(() => {});
        }
      } else {
        if (!video.paused) video.pause();
        if (Math.abs(video.currentTime - safeTarget) > 0.03 && video.readyState >= 1) {
          try {
            video.currentTime = safeTarget;
          } catch {
            // ignore
          }
        }
      }
    } else if (clip.kind === 'audio') {
      const audio = mediaManager.getAudioElement(clip.id, clip.assetId);
      if (!audio) continue;
      activeAudioIds.add(clip.id);
      if (Math.abs(audio.playbackRate - effectiveRate) > 0.01) {
        audio.playbackRate = effectiveRate;
      }
      const gain = computeAudioGain(clip, localTime, mutedTracks.has(clip.trackId), masterVolume, masterMuted);
      audio.muted = !isPlaying || gain <= 0.002;
      audio.volume = clamp(gain, 0, 1);

      const safeTarget = Number.isFinite(audio.duration)
        ? clamp(sourceTime, 0, Math.max(0, audio.duration - 0.03))
        : Math.max(0, sourceTime);

      if (isPlaying) {
        if (Math.abs(audio.currentTime - safeTarget) > 0.22 && audio.readyState >= 1) {
          try {
            audio.currentTime = safeTarget;
          } catch {
            // ignore
          }
        }
        if (audio.paused && audio.readyState >= 2) {
          void audio.play().catch(() => {});
        }
      } else if (!audio.paused) {
        audio.pause();
      }
    }
  }

  for (const [id, el] of mediaManager.getAllVideoEntries()) {
    if (!activeVideoIds.has(id) && !el.paused) el.pause();
  }
  for (const [id, el] of mediaManager.getAllAudioEntries()) {
    if (!activeAudioIds.has(id) && !el.paused) el.pause();
  }
}

export function usePlaybackEngine(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  onFrameRendered?: () => void,
): void {
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const project = useEditorStore((s) => s.project);
  const assets = useEditorStore((s) => s.assets);
  const editingTextClipId = useEditorStore((s) => s.editingTextClipId);
  const masterVolume = useEditorStore((s) => s.masterVolume);
  const masterMuted = useEditorStore((s) => s.masterMuted);
  const onFrameRef = useRef(onFrameRendered);
  onFrameRef.current = onFrameRendered;

  // Prune DOM pools when clips are removed
  useEffect(() => {
    mediaManager.prunePools(new Set(project.clips.map((c) => c.id)));
  }, [project.clips]);

  // Draw helper
  const drawAt = (time: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const st = useEditorStore.getState();
    latestHitBoxes.current = renderFrame(ctx, st.project, st.assets, time, resolver, {
      editingTextClipId: st.editingTextClipId,
    });
    onFrameRef.current?.();
  };

  // Re-draw when project, assets, editing text, or volume changes while paused
  useEffect(() => {
    const t = playheadBus.get();
    syncMediaElements(t, isPlaying);
    drawAt(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, assets, editingTextClipId, masterVolume, masterMuted]);

  // Subscribe to media ready/seeked events + external scrubs
  useEffect(() => {
    const unsubReady = mediaManager.subscribeReady(() => {
      if (!useEditorStore.getState().isPlaying) {
        drawAt(playheadBus.get());
      }
    });
    const unsubBus = playheadBus.subscribe((t) => {
      if (!useEditorStore.getState().isPlaying) {
        syncMediaElements(t, false);
        drawAt(t);
      }
    });
    // Also re-draw once bundled fonts settle
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(() => drawAt(playheadBus.get()));
    }
    return () => {
      unsubReady();
      unsubBus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Main playback loop
  useEffect(() => {
    if (!isPlaying) {
      syncMediaElements(playheadBus.get(), false);
      drawAt(playheadBus.get());
      return;
    }

    let rafId = 0;
    let lastPerf = performance.now();
    let lastStoreSync = lastPerf;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastPerf) / 1000);
      lastPerf = now;

      const state = useEditorStore.getState();
      if (!state.isPlaying) return;

      const duration = getProjectDuration(state.project.clips);
      let nextTime = playheadBus.get() + dt * state.previewSpeed;

      if (duration <= 0) {
        state.setIsPlaying(false);
        return;
      }

      if (nextTime >= duration) {
        if (state.loop) {
          nextTime = 0;
        } else {
          nextTime = duration;
          playheadBus.set(nextTime);
          syncMediaElements(nextTime, false);
          drawAt(nextTime);
          state.setCurrentTime(nextTime, false);
          state.setIsPlaying(false);
          return;
        }
      }

      playheadBus.set(nextTime);
      syncMediaElements(nextTime, true);
      drawAt(nextTime);

      if (now - lastStoreSync >= 80) {
        lastStoreSync = now;
        state.setCurrentTime(nextTime, false);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      mediaManager.pauseAllMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);
}
