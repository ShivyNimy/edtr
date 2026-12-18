import { STARTER_AUDIO, STARTER_SCENES } from '@/constants/starterMedia';
import {
  computeWaveformPeaks,
  encodeWav,
  SYNTH_SAMPLE_RATE,
  synthesizeAudioSamples,
} from '@/lib/audioSynth';
import { createId } from '@/lib/id';
import { getSceneThumbnail } from '@/lib/sceneRenderer';
import { deleteMediaBlob, loadMediaBlob, saveMediaBlob } from '@/lib/storage';
import type { MediaAsset } from '@/types/editor';

export function buildStarterAssets(): Record<string, MediaAsset> {
  const assets: Record<string, MediaAsset> = {};
  for (const scene of STARTER_SCENES) {
    assets[scene.assetId] = {
      id: scene.assetId,
      kind: 'generated',
      name: scene.name,
      mimeType: 'application/x-edtr-scene',
      duration: scene.defaultDuration,
      width: 1280,
      height: 720,
      hasAudio: false,
      generatorId: scene.id,
      isStarter: true,
      createdAt: 0,
    };
  }
  for (const track of STARTER_AUDIO) {
    assets[track.assetId] = {
      id: track.assetId,
      kind: 'audio',
      name: track.name,
      mimeType: 'audio/wav',
      duration: track.duration,
      hasAudio: true,
      synthId: track.id,
      isStarter: true,
      createdAt: 0,
    };
  }
  return assets;
}

class MediaManager {
  private blobs = new Map<string, Blob>();
  private urls = new Map<string, string>();
  private videoPool = new Map<string, { assetId: string; el: HTMLVideoElement }>();
  private audioPool = new Map<string, { assetId: string; el: HTMLAudioElement }>();
  private imagePool = new Map<string, HTMLImageElement>();
  private synthWaveforms = new Map<string, number[]>();
  private onMediaReadyListeners = new Set<() => void>();
  private previewAudio: HTMLAudioElement | null = null;
  private previewAudioId: string | null = null;
  private previewListeners = new Set<(activeId: string | null) => void>();

  subscribeReady(cb: () => void): () => void {
    this.onMediaReadyListeners.add(cb);
    return () => this.onMediaReadyListeners.delete(cb);
  }

  private notifyReady(): void {
    for (const cb of this.onMediaReadyListeners) cb();
  }

  subscribePreview(cb: (activeId: string | null) => void): () => void {
    this.previewListeners.add(cb);
    return () => this.previewListeners.delete(cb);
  }

  private notifyPreview(): void {
    for (const cb of this.previewListeners) cb(this.previewAudioId);
  }

  registerBlob(assetId: string, blob: Blob): string {
    const existing = this.urls.get(assetId);
    if (existing) URL.revokeObjectURL(existing);
    this.blobs.set(assetId, blob);
    const url = URL.createObjectURL(blob);
    this.urls.set(assetId, url);
    return url;
  }

  getBlob(assetId: string): Blob | undefined {
    const starter = STARTER_AUDIO.find((a) => a.assetId === assetId);
    if (starter && !this.blobs.has(assetId)) {
      this.ensureStarterAudio(starter.id);
    }
    return this.blobs.get(assetId);
  }

  getUrl(assetId: string): string | undefined {
    const starter = STARTER_AUDIO.find((a) => a.assetId === assetId);
    if (starter && !this.urls.has(assetId)) {
      this.ensureStarterAudio(starter.id);
    }
    return this.urls.get(assetId);
  }

  hasAssetLoaded(asset: MediaAsset): boolean {
    if (asset.kind === 'generated') return true;
    if (asset.synthId) return true;
    return this.urls.has(asset.id);
  }

  ensureStarterAudio(synthId: string): { url: string; waveform: number[]; blob: Blob; duration: number } {
    const def = STARTER_AUDIO.find((a) => a.id === synthId);
    const assetId = def?.assetId ?? `starter-audio-${synthId}`;
    const existingUrl = this.urls.get(assetId);
    const existingBlob = this.blobs.get(assetId);
    const existingWave = this.synthWaveforms.get(synthId);
    if (existingUrl && existingBlob && existingWave) {
      return { url: existingUrl, waveform: existingWave, blob: existingBlob, duration: def?.duration ?? 4 };
    }
    const samples = synthesizeAudioSamples(synthId, SYNTH_SAMPLE_RATE);
    const wav = encodeWav(samples, SYNTH_SAMPLE_RATE);
    const blob = new Blob([wav], { type: 'audio/wav' });
    const url = this.registerBlob(assetId, blob);
    const waveform = computeWaveformPeaks(samples, 96);
    this.synthWaveforms.set(synthId, waveform);
    return { url, waveform, blob, duration: samples.length / SYNTH_SAMPLE_RATE };
  }

  getStarterSceneThumb(sceneId: string): string {
    return getSceneThumbnail(sceneId, 1.4, 240, 135);
  }

  getVideoElement(clipId: string, assetId: string): HTMLVideoElement | null {
    if (typeof document === 'undefined') return null;
    const url = this.getUrl(assetId);
    if (!url) return null;
    const entry = this.videoPool.get(clipId);
    if (entry && entry.assetId === assetId) return entry.el;

    if (entry) {
      entry.el.pause();
      entry.el.src = '';
    }
    const video = document.createElement('video');
    video.src = url;
    video.preload = 'auto';
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.addEventListener('loadeddata', () => this.notifyReady());
    video.addEventListener('seeked', () => this.notifyReady());
    video.load();
    this.videoPool.set(clipId, { assetId, el: video });
    return video;
  }

  getAudioElement(clipId: string, assetId: string): HTMLAudioElement | null {
    if (typeof document === 'undefined') return null;
    const url = this.getUrl(assetId);
    if (!url) return null;
    const entry = this.audioPool.get(clipId);
    if (entry && entry.assetId === assetId) return entry.el;

    if (entry) {
      entry.el.pause();
      entry.el.src = '';
    }
    const audio = document.createElement('audio');
    audio.src = url;
    audio.preload = 'auto';
    audio.load();
    this.audioPool.set(clipId, { assetId, el: audio });
    return audio;
  }

  getImageElement(assetId: string): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    const url = this.getUrl(assetId);
    if (!url) return null;
    const cached = this.imagePool.get(assetId);
    if (cached && cached.src === url) return cached;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => this.notifyReady();
    img.src = url;
    this.imagePool.set(assetId, img);
    return img;
  }

  getAllVideoEntries(): Array<[string, HTMLVideoElement]> {
    return Array.from(this.videoPool.entries()).map(([id, v]) => [id, v.el]);
  }

  getAllAudioEntries(): Array<[string, HTMLAudioElement]> {
    return Array.from(this.audioPool.entries()).map(([id, a]) => [id, a.el]);
  }

  pauseAllMedia(): void {
    for (const { el } of this.videoPool.values()) {
      if (!el.paused) el.pause();
    }
    for (const { el } of this.audioPool.values()) {
      if (!el.paused) el.pause();
    }
  }

  prunePools(activeClipIds: Set<string>): void {
    for (const [clipId, { el }] of this.videoPool.entries()) {
      if (!activeClipIds.has(clipId)) {
        el.pause();
        el.src = '';
        this.videoPool.delete(clipId);
      }
    }
    for (const [clipId, { el }] of this.audioPool.entries()) {
      if (!activeClipIds.has(clipId)) {
        el.pause();
        el.src = '';
        this.audioPool.delete(clipId);
      }
    }
  }

  removeAsset(assetId: string): void {
    const url = this.urls.get(assetId);
    if (url) URL.revokeObjectURL(url);
    this.urls.delete(assetId);
    this.blobs.delete(assetId);
    this.imagePool.delete(assetId);
    for (const [clipId, entry] of this.videoPool.entries()) {
      if (entry.assetId === assetId) {
        entry.el.pause();
        entry.el.src = '';
        this.videoPool.delete(clipId);
      }
    }
    for (const [clipId, entry] of this.audioPool.entries()) {
      if (entry.assetId === assetId) {
        entry.el.pause();
        entry.el.src = '';
        this.audioPool.delete(clipId);
      }
    }
    void deleteMediaBlob(assetId);
  }

  toggleAudioPreview(assetId: string, synthId?: string): void {
    if (this.previewAudioId === assetId) {
      this.stopAudioPreview();
      return;
    }
    this.stopAudioPreview();
    if (synthId) this.ensureStarterAudio(synthId);
    const url = this.getUrl(assetId);
    if (!url) return;
    const audio = new Audio(url);
    audio.volume = 0.85;
    audio.onended = () => {
      if (this.previewAudioId === assetId) {
        this.previewAudioId = null;
        this.notifyPreview();
      }
    };
    this.previewAudio = audio;
    this.previewAudioId = assetId;
    this.notifyPreview();
    void audio.play().catch(() => {
      this.stopAudioPreview();
    });
  }

  stopAudioPreview(): void {
    if (this.previewAudio) {
      this.previewAudio.pause();
      this.previewAudio.src = '';
      this.previewAudio = null;
    }
    if (this.previewAudioId !== null) {
      this.previewAudioId = null;
      this.notifyPreview();
    }
  }

  async restorePersistedAssets(assets: Record<string, MediaAsset>): Promise<string[]> {
    const missingIds: string[] = [];
    for (const asset of Object.values(assets)) {
      if (asset.isStarter || asset.kind === 'generated') continue;
      const blob = await loadMediaBlob(asset.id);
      if (blob) {
        this.registerBlob(asset.id, blob);
      } else {
        missingIds.push(asset.id);
      }
    }
    this.notifyReady();
    return missingIds;
  }

  async importFile(
    file: File,
    onEnrich?: (assetId: string, patch: Partial<MediaAsset>) => void,
  ): Promise<MediaAsset> {
    const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Untitled';
    const mime = file.type || '';
    const lower = file.name.toLowerCase();

    const isVideo = mime.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/.test(lower);
    const isImage = mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/.test(lower);
    const isAudio = mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/.test(lower);

    if (!isVideo && !isImage && !isAudio) {
      throw new Error(`"${file.name}" isn’t a supported video, photo, or audio file.`);
    }

    const assetId = createId('asset');
    const url = this.registerBlob(assetId, file);
    const storedInDb = await saveMediaBlob(assetId, file);

    if (isImage) {
      const dims = await probeImage(url);
      const thumb = await makeImageThumbnail(url, dims.width, dims.height);
      const asset: MediaAsset = {
        id: assetId,
        kind: 'image',
        name: cleanName,
        mimeType: mime || 'image/png',
        duration: 4,
        width: dims.width,
        height: dims.height,
        sizeBytes: file.size,
        thumbnail: thumb,
        storedInDb,
        createdAt: Date.now(),
      };
      return asset;
    }

    if (isAudio) {
      const duration = await probeAudioDuration(url);
      const asset: MediaAsset = {
        id: assetId,
        kind: 'audio',
        name: cleanName,
        mimeType: mime || 'audio/mpeg',
        duration: Math.max(0.5, duration),
        hasAudio: true,
        sizeBytes: file.size,
        storedInDb,
        createdAt: Date.now(),
      };
      // Decode waveform asynchronously so import feels instant
      void extractWaveformFromBlob(file).then((waveform) => {
        if (waveform && onEnrich) onEnrich(assetId, { waveform });
      });
      return asset;
    }

    // Video
    const meta = await probeVideo(url);
    const asset: MediaAsset = {
      id: assetId,
      kind: 'video',
      name: cleanName,
      mimeType: mime || 'video/mp4',
      duration: Math.max(0.5, meta.duration),
      width: meta.width,
      height: meta.height,
      hasAudio: meta.hasAudio,
      sizeBytes: file.size,
      thumbnail: meta.thumbnail,
      filmstrip: meta.thumbnail ? [meta.thumbnail] : undefined,
      storedInDb,
      createdAt: Date.now(),
    };

    // Generate filmstrip asynchronously
    void extractVideoFilmstrip(url, meta.duration, 8).then((frames) => {
      if (frames.length > 0 && onEnrich) {
        onEnrich(assetId, { filmstrip: frames, thumbnail: frames[0] });
      }
    });

    return asset;
  }
}

function probeImage(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1280, height: img.naturalHeight || 720 });
    img.onerror = () => reject(new Error('Could not read that image.'));
    img.src = url;
  });
}

function makeImageThumbnail(url: string, width: number, height: number): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const targetH = 140;
      const targetW = Math.max(80, Math.round((width / Math.max(1, height)) * targetH));
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(320, targetW);
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const scale = Math.max(canvas.width / width, canvas.height / height);
        const dw = width * scale;
        const dh = height * scale;
        ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      } else {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = url;
  });
}

function probeAudioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const done = (dur: number) => {
      audio.src = '';
      resolve(Number.isFinite(dur) && dur > 0 ? dur : 5);
    };
    audio.onloadedmetadata = () => {
      if (audio.duration === Infinity) {
        // MediaRecorder webm workaround: seek far to discover actual duration
        audio.currentTime = 1e6;
        audio.ontimeupdate = () => {
          audio.ontimeupdate = null;
          done(audio.duration);
        };
      } else {
        done(audio.duration);
      }
    };
    audio.onerror = () => done(5);
    audio.src = url;
  });
}

interface VideoProbeResult {
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  thumbnail: string;
}

function probeVideo(url: string): Promise<VideoProbeResult> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    let settled = false;

    const finish = (thumb: string) => {
      if (settled) return;
      settled = true;
      const vAny = video as HTMLVideoElement & {
        mozHasAudio?: boolean;
        webkitAudioDecodedByteCount?: number;
        audioTracks?: { length: number };
      };
      const hasAudio =
        typeof vAny.mozHasAudio === 'boolean'
          ? vAny.mozHasAudio
          : typeof vAny.audioTracks !== 'undefined'
            ? vAny.audioTracks.length > 0
            : true; // Assume true on Chrome where audioTracks is disabled by default
      const result: VideoProbeResult = {
        duration: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5,
        width: video.videoWidth || 1280,
        height: video.videoHeight || 720,
        hasAudio,
        thumbnail: thumb,
      };
      video.src = '';
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(''), 5000);

    video.onloadeddata = () => {
      const target = Math.min(0.4, (video.duration || 1) * 0.15);
      if (target > 0.05) {
        video.currentTime = target;
      } else {
        window.clearTimeout(timer);
        finish(captureVideoFrame(video, 240));
      }
    };
    video.onseeked = () => {
      window.clearTimeout(timer);
      finish(captureVideoFrame(video, 240));
    };
    video.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error('Could not decode that video file in this browser.'));
    };
    video.src = url;
  });
}

function captureVideoFrame(video: HTMLVideoElement, maxWidth: number): string {
  const vw = video.videoWidth || 320;
  const vh = video.videoHeight || 180;
  const w = Math.min(maxWidth, vw);
  const h = Math.max(40, Math.round((vh / vw) * w));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.72);
}

async function extractVideoFilmstrip(url: string, duration: number, count: number): Promise<string[]> {
  if (typeof document === 'undefined' || !Number.isFinite(duration) || duration <= 0) return [];
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;

  const loaded = await new Promise<boolean>((resolve) => {
    const t = window.setTimeout(() => resolve(false), 6000);
    video.onloadeddata = () => {
      window.clearTimeout(t);
      resolve(true);
    };
    video.onerror = () => {
      window.clearTimeout(t);
      resolve(false);
    };
  });
  if (!loaded) {
    video.src = '';
    return [];
  }

  const frames: string[] = [];
  for (let i = 0; i < count; i++) {
    const targetTime = Math.min(duration - 0.05, (i / Math.max(1, count)) * duration + 0.05);
    await new Promise<void>((resolve) => {
      const t = window.setTimeout(() => resolve(), 900);
      video.onseeked = () => {
        window.clearTimeout(t);
        resolve();
      };
      video.currentTime = Math.max(0, targetTime);
    });
    const frame = captureVideoFrame(video, 128);
    if (frame) frames.push(frame);
  }
  video.src = '';
  return frames;
}

async function extractWaveformFromBlob(blob: Blob): Promise<number[] | null> {
  if (typeof AudioContext === 'undefined' || blob.size > 40 * 1024 * 1024) return null;
  let ctx: AudioContext | null = null;
  try {
    const arr = await blob.arrayBuffer();
    ctx = new AudioContext();
    const decoded = await ctx.decodeAudioData(arr);
    const channel = decoded.getChannelData(0);
    return computeWaveformPeaks(channel, 96);
  } catch {
    return null;
  } finally {
    if (ctx) void ctx.close();
  }
}

export const mediaManager = new MediaManager();
