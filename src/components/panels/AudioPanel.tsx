import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Music2, Pause, Play, Plus, SlidersHorizontal, Square, Upload, Volume2 } from 'lucide-react';
import { STARTER_AUDIO } from '@/constants/starterMedia';
import { importMediaFiles } from '@/lib/importer';
import { mediaManager } from '@/lib/mediaManager';
import { formatShortTime, formatTimecode } from '@/lib/time';
import { useEditorStore } from '@/store/useEditorStore';

export const AudioPanel: React.FC = () => {
  const assets = useEditorStore((s) => s.assets);
  const addClipFromAsset = useEditorStore((s) => s.addClipFromAsset);
  const balanceMusicForVoice = useEditorStore((s) => s.balanceMusicForVoice);
  const hasAudioClips = useEditorStore((s) => s.project.clips.some((c) => c.kind === 'audio'));
  const pushToast = useEditorStore((s) => s.pushToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = mediaManager.subscribePreview(setPreviewId);
    return () => {
      unsub();
      mediaManager.stopAudioPreview();
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      recStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const userAudio = useMemo(
    () =>
      Object.values(assets)
        .filter((a) => !a.isStarter && a.kind === 'audio')
        .sort((a, b) => b.createdAt - a.createdAt),
    [assets],
  );

  const musicTracks = STARTER_AUDIO.filter((a) => a.category === 'music');
  const sfxTracks = STARTER_AUDIO.filter((a) => a.category === 'sfx');

  const startVoiceover = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      pushToast('Microphone recording isn’t available in this browser.', 'warning');
      return;
    }
    try {
      mediaManager.stopAudioPreview();
      useEditorStore.getState().setIsPlaying(false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recStreamRef.current = stream;
      recChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recChunksRef.current, { type: mimeType || 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        recStreamRef.current = null;
        if (blob.size > 200) {
          const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const file = new File([blob], `Voiceover ${stamp}.webm`, { type: blob.type });
          void importMediaFiles([file], true);
        }
      };

      recorder.start(150);
      setIsRecording(true);
      setRecSeconds(0);
      const startTs = Date.now();
      recTimerRef.current = window.setInterval(() => {
        setRecSeconds((Date.now() - startTs) / 1000);
      }, 100);
    } catch {
      pushToast('Couldn’t access microphone — check browser permissions.', 'error');
    }
  };

  const stopVoiceover = () => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    setIsRecording(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleAdd = (assetId: string, name: string) => {
    mediaManager.stopAudioPreview();
    addClipFromAsset(assetId, { mode: 'playhead' });
    pushToast(`Added "${name}" to Audio`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Upload & Record Voiceover */}
      <div className="space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              void importMediaFiles(e.target.files, true);
              e.target.value = '';
            }
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-3 text-center hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50 transition-all"
          >
            <Upload className="h-4 w-4 text-[var(--accent)]" />
            <span className="text-[11px] font-bold text-[var(--text-primary)]">Upload Audio</span>
          </button>

          {isRecording ? (
            <button
              type="button"
              onClick={stopVoiceover}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-rose-500 bg-rose-500/10 px-2 py-3 text-center text-rose-600 dark:text-rose-400 transition-all"
            >
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-rec" />
                <Square className="h-3.5 w-3.5 fill-current" />
              </span>
              <span className="font-mono text-[11px] font-bold tabular-nums">
                Stop · {formatTimecode(recSeconds)}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startVoiceover()}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-3 text-center hover:border-[var(--coral)] hover:bg-[var(--coral-soft)] transition-all"
            >
              <Mic className="h-4 w-4 text-[var(--coral)]" />
              <span className="text-[11px] font-bold text-[var(--text-primary)]">Record Voice</span>
            </button>
          )}
        </div>

        {hasAudioClips && (
          <button
            type="button"
            onClick={balanceMusicForVoice}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/18 transition-colors"
            title="Softens background music to 24% with gentle fades so speech stands out"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Lower Music for Voice
          </button>
        )}
      </div>

      {/* User Audio */}
      {userAudio.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Your Audio</h3>
          <div className="space-y-1.5">
            {userAudio.map((asset) => {
              const playing = previewId === asset.id;
              return (
                <div
                  key={asset.id}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2"
                >
                  <button
                    type="button"
                    onClick={() => mediaManager.toggleAudioPreview(asset.id)}
                    aria-label={playing ? 'Stop preview' : 'Preview audio'}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25"
                  >
                    {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current ml-0.5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">{asset.name}</div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">{formatShortTime(asset.duration)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdd(asset.id, asset.name)}
                    className="flex h-7 items-center gap-1 rounded-lg bg-[var(--accent)] px-2 text-[11px] font-bold text-white hover:bg-[var(--accent-hover)]"
                  >
                    <Plus className="h-3 w-3" />
                    Add
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Starter Music */}
      <section className="space-y-2">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Starter Music</h3>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Built-in royalty-free loops — click play to listen.</p>
        </div>
        <div className="space-y-1.5">
          {musicTracks.map((track) => {
            const playing = previewId === track.assetId;
            return (
              <div
                key={track.id}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2 hover:border-[var(--border-strong)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => mediaManager.toggleAudioPreview(track.assetId, track.id)}
                  aria-label={playing ? `Pause ${track.name}` : `Play ${track.name}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-xs transition-transform active:scale-95"
                  style={{ backgroundColor: track.accent }}
                >
                  {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current ml-0.5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 truncate text-xs font-semibold text-[var(--text-primary)]">
                    <Music2 className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
                    <span className="truncate">{track.name}</span>
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">
                    {track.tag} · {formatShortTime(track.duration)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdd(track.assetId, track.name)}
                  className="flex h-7 items-center gap-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sound Effects */}
      <section className="space-y-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Sound Effects</h3>
        <div className="space-y-1.5">
          {sfxTracks.map((track) => {
            const playing = previewId === track.assetId;
            return (
              <div
                key={track.id}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2"
              >
                <button
                  type="button"
                  onClick={() => mediaManager.toggleAudioPreview(track.assetId, track.id)}
                  aria-label={playing ? `Pause ${track.name}` : `Play ${track.name}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  {playing ? <Pause className="h-3 w-3 fill-current" /> : <Volume2 className="h-3.5 w-3.5" style={{ color: track.accent }} />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-[var(--text-primary)]">{track.name}</div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">{track.tag}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdd(track.assetId, track.name)}
                  className="flex h-7 items-center gap-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
