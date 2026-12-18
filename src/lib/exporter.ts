import { getDimensionsForAspect } from '@/constants/presets';
import { renderFrame } from '@/lib/compositor';
import { mediaManager } from '@/lib/mediaManager';
import { getProjectDuration } from '@/lib/timeline';
import type { MediaAsset, Project } from '@/types/editor';

export type ExportResolution = 480 | 720 | 1080;

export interface ExportFormatOption {
  mimeType: string;
  extension: string;
  label: string;
  note: string;
}

const CANDIDATE_FORMATS: ExportFormatOption[] = [
  { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', extension: 'mp4', label: 'MP4 (H.264)', note: 'Best compatibility' },
  { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4', note: 'Universal format' },
  { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', label: 'WebM (VP9)', note: 'High quality, small file' },
  { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', label: 'WebM (VP8)', note: 'Fast & reliable' },
  { mimeType: 'video/webm', extension: 'webm', label: 'WebM', note: 'Standard web video' },
];

export function getSupportedExportFormats(): ExportFormatOption[] {
  if (typeof MediaRecorder === 'undefined') return [];
  const found: ExportFormatOption[] = [];
  const seenLabels = new Set<string>();
  for (const fmt of CANDIDATE_FORMATS) {
    if (MediaRecorder.isTypeSupported(fmt.mimeType)) {
      const key = fmt.extension === 'mp4' ? 'mp4' : fmt.label;
      if (seenLabels.has(key)) continue;
      seenLabels.add(key);
      found.push(fmt);
    }
  }
  return found;
}

export interface ExportOptions {
  resolution: ExportResolution;
  fps: 30 | 60;
  mimeType: string;
  extension: string;
  startTime?: number;
  endTime?: number;
  onProgress: (progress: number, statusText: string) => void;
  signal: AbortSignal;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  extension: string;
  width: number;
  height: number;
  duration: number;
}

async function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  const target = Math.max(0, Math.min(time, Number.isFinite(video.duration) ? video.duration - 0.02 : time));
  if (Math.abs(video.currentTime - target) < 0.04 && video.readyState >= 2) return;
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => resolve(), 600);
    const done = () => {
      window.clearTimeout(timer);
      resolve();
    };
    video.addEventListener('seeked', done, { once: true });
    video.currentTime = target;
  });
}

export async function exportProjectToVideo(
  project: Project,
  assetsById: Record<string, MediaAsset>,
  options: ExportOptions,
): Promise<ExportResult> {
  const totalDuration = getProjectDuration(project.clips);
  if (totalDuration <= 0) {
    throw new Error('Add at least one clip to the timeline before exporting.');
  }
  const rangeStart = Math.max(0, Math.min(options.startTime ?? 0, totalDuration - 0.1));
  const rangeEnd = Math.max(rangeStart + 0.1, Math.min(options.endTime ?? totalDuration, totalDuration));
  const duration = rangeEnd - rangeStart;
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Your browser does not support in-browser video recording.');
  }

  const { width, height } = getDimensionsForAspect(project.aspectRatio, options.resolution);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize video renderer.');

  options.onProgress(0.03, 'Preparing media & audio…');
  mediaManager.pauseAllMedia();
  mediaManager.stopAudioPreview();

  // Build dedicated export video elements so preview pool stays untouched
  const exportVideos = new Map<string, HTMLVideoElement>();
  const videoClips = project.clips.filter((c) => c.kind === 'video' && c.assetId);
  for (const clip of videoClips) {
    const url = clip.assetId ? mediaManager.getUrl(clip.assetId) : undefined;
    if (!url) continue;
    const v = document.createElement('video');
    v.src = url;
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    await new Promise<void>((resolve) => {
      const t = window.setTimeout(() => resolve(), 3000);
      v.onloadeddata = () => {
        window.clearTimeout(t);
        resolve();
      };
      v.onerror = () => {
        window.clearTimeout(t);
        resolve();
      };
      v.load();
    });
    const initialOffset = Math.max(0, rangeStart - clip.startTime) * (clip.speed || 1);
    await seekVideo(v, clip.sourceStart + initialOffset);
    exportVideos.set(clip.id, v);
  }

  if (options.signal.aborted) {
    cleanupVideos(exportVideos);
    throw new DOMException('Export cancelled', 'AbortError');
  }

  // Decode all audible clips into Web Audio buffers and mix via MediaStreamDestination
  const mutedTrackIds = new Set(project.tracks.filter((t) => t.muted).map((t) => t.id));
  const audibleClips = project.clips.filter(
    (c) =>
      (c.kind === 'audio' || c.kind === 'video') &&
      c.assetId &&
      !mutedTrackIds.has(c.trackId) &&
      c.audio &&
      !c.audio.muted &&
      c.audio.volume > 0.001,
  );

  let audioCtx: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  const decodedCache = new Map<string, AudioBuffer>();

  if (audibleClips.length > 0 && typeof AudioContext !== 'undefined') {
    audioCtx = new AudioContext();
    audioDest = audioCtx.createMediaStreamDestination();
    for (const clip of audibleClips) {
      if (!clip.assetId || decodedCache.has(clip.assetId)) continue;
      const blob = mediaManager.getBlob(clip.assetId);
      if (!blob) continue;
      try {
        const arr = await blob.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(arr);
        decodedCache.set(clip.assetId, decoded);
      } catch {
        // Video might have no audio track or unsupported codec — skip audio for this clip
      }
    }
  }

  if (options.signal.aborted) {
    cleanupVideos(exportVideos);
    if (audioCtx) void audioCtx.close();
    throw new DOMException('Export cancelled', 'AbortError');
  }

  const resolver = {
    getVideoElement: (clipId: string) => exportVideos.get(clipId) ?? null,
    getImageElement: (assetId: string) => mediaManager.getImageElement(assetId),
  };

  // Paint initial frame
  renderFrame(ctx, project, assetsById, rangeStart, resolver);

  const canvasStream = canvas.captureStream(options.fps);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  if (audioDest && decodedCache.size > 0) {
    combinedTracks.push(...audioDest.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(combinedTracks);

  const videoBitsPerSecond =
    options.resolution === 1080 ? 6_500_000 : options.resolution === 720 ? 3_800_000 : 1_800_000;

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: options.mimeType,
    videoBitsPerSecond,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stoppedPromise = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error('Recording failed during export.'));
  });

  // Schedule audio sources cleanly
  const scheduledSources: AudioBufferSourceNode[] = [];
  if (audioCtx && audioDest && decodedCache.size > 0) {
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    const baseTime = audioCtx.currentTime + 0.06;
    for (const clip of audibleClips) {
      if (!clip.assetId || !clip.audio) continue;
      const buf = decodedCache.get(clip.assetId);
      if (!buf) continue;
      const clipEndTimeline = clip.startTime + clip.duration;
      const overlapStart = Math.max(clip.startTime, rangeStart);
      const overlapEnd = Math.min(clipEndTimeline, rangeEnd);
      if (overlapEnd <= overlapStart + 0.01) continue;

      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const speed = clip.speed || 1;
      src.playbackRate.value = speed;
      const gain = audioCtx.createGain();
      const targetVol = Math.max(0, Math.min(2, clip.audio.volume));
      const clipStartCtx = baseTime + (overlapStart - rangeStart);
      const clipEndCtx = baseTime + (overlapEnd - rangeStart);
      const origStartCtx = baseTime + (clip.startTime - rangeStart);
      const origEndCtx = baseTime + (clipEndTimeline - rangeStart);
      const fadeIn = Math.min(clip.audio.fadeIn, clip.duration * 0.5);
      const fadeOut = Math.min(clip.audio.fadeOut, clip.duration * 0.5);

      gain.gain.setValueAtTime(targetVol, clipStartCtx);
      if (fadeIn > 0.01 && overlapStart < clip.startTime + fadeIn) {
        const startRatio = Math.max(0.0001, (overlapStart - clip.startTime) / fadeIn);
        gain.gain.setValueAtTime(targetVol * startRatio, clipStartCtx);
        gain.gain.linearRampToValueAtTime(targetVol, origStartCtx + fadeIn);
      }
      if (fadeOut > 0.01 && overlapEnd > clipEndTimeline - fadeOut) {
        const fadeOutBegin = Math.max(clipStartCtx, origEndCtx - fadeOut);
        const endRatio = Math.max(0.0001, (clipEndTimeline - overlapEnd) / fadeOut);
        gain.gain.setValueAtTime(targetVol, fadeOutBegin);
        gain.gain.linearRampToValueAtTime(targetVol * endRatio, clipEndCtx);
      }

      src.connect(gain);
      gain.connect(audioDest);
      const skipIntoClip = (overlapStart - clip.startTime) * speed;
      const offset = Math.max(0, Math.min(clip.sourceStart + skipIntoClip, buf.duration - 0.02));
      const maxPlayable = Math.max(0.02, (buf.duration - offset) / speed);
      const playDur = Math.min(overlapEnd - overlapStart, maxPlayable);
      src.start(clipStartCtx, offset);
      src.stop(clipStartCtx + playDur + 0.02);
      scheduledSources.push(src);
    }
  }

  options.onProgress(0.06, 'Rendering video…');
  recorder.start(250);

  const startedAt = performance.now() + 60;
  const startedVideos = new Set<string>();

  try {
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => reject(new DOMException('Export cancelled', 'AbortError'));
      options.signal.addEventListener('abort', onAbort, { once: true });

      const step = () => {
        if (options.signal.aborted) {
          options.signal.removeEventListener('abort', onAbort);
          return;
        }
        const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
        const t = Math.min(rangeEnd, rangeStart + elapsed);

        // Keep video clips playing smoothly in sync
        for (const clip of videoClips) {
          const v = exportVideos.get(clip.id);
          if (!v) continue;
          const active = t >= clip.startTime && t < clip.startTime + clip.duration;
          if (active) {
            const desiredSrcTime = clip.sourceStart + (t - clip.startTime) * (clip.speed || 1);
            if (!startedVideos.has(clip.id)) {
              startedVideos.add(clip.id);
              v.playbackRate = clip.speed || 1;
              if (Math.abs(v.currentTime - desiredSrcTime) > 0.1) {
                v.currentTime = desiredSrcTime;
              }
              void v.play().catch(() => {});
            } else if (Math.abs(v.currentTime - desiredSrcTime) > 0.25 && v.readyState >= 2) {
              v.currentTime = desiredSrcTime;
            }
          } else if (startedVideos.has(clip.id)) {
            startedVideos.delete(clip.id);
            if (!v.paused) v.pause();
          }
        }

        renderFrame(ctx, project, assetsById, t, resolver);
        const pct = 0.06 + (Math.min(duration, elapsed) / duration) * 0.9;
        const left = Math.max(0, Math.ceil(duration - elapsed));
        options.onProgress(pct, left > 0 ? `Rendering… about ${left}s left` : 'Finishing up…');

        if (elapsed >= duration) {
          options.signal.removeEventListener('abort', onAbort);
          resolve();
        } else {
          window.requestAnimationFrame(step);
        }
      };

      window.requestAnimationFrame(step);
    });
  } finally {
    for (const src of scheduledSources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    cleanupVideos(exportVideos);
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    for (const tr of combinedStream.getTracks()) tr.stop();
    if (audioCtx) void audioCtx.close();
  }

  await stoppedPromise;
  options.onProgress(1, 'Done!');

  const blob = new Blob(chunks, { type: options.mimeType.split(';')[0] || 'video/webm' });
  const url = URL.createObjectURL(blob);
  return {
    blob,
    url,
    extension: options.extension,
    width,
    height,
    duration,
  };
}

function cleanupVideos(map: Map<string, HTMLVideoElement>): void {
  for (const v of map.values()) {
    v.pause();
    v.src = '';
  }
  map.clear();
}

export function captureFrameSnapshot(
  project: Project,
  assetsById: Record<string, MediaAsset>,
  time: number,
  resolution: ExportResolution = 1080,
): string | null {
  const { width, height } = getDimensionsForAspect(project.aspectRatio, resolution);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  renderFrame(ctx, project, assetsById, time, {
    getVideoElement: (clipId, assetId) => mediaManager.getVideoElement(clipId, assetId),
    getImageElement: (assetId) => mediaManager.getImageElement(assetId),
  });
  return canvas.toDataURL('image/png');
}
