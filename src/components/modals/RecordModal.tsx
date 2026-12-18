import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Circle, FlipHorizontal2, Mic, MicOff, Monitor, Square, Video, X } from 'lucide-react';
import { importMediaFiles } from '@/lib/importer';
import { formatTimecode } from '@/lib/time';
import { useEditorStore } from '@/store/useEditorStore';

export const RecordModal: React.FC = () => {
  const mode = useEditorStore((s) => s.recordMode);
  const setRecordMode = useEditorStore((s) => s.setRecordMode);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [mirror, setMirror] = useState(true);
  const [withMic, setWithMic] = useState(true);
  const [saving, setSaving] = useState(false);

  const stopStream = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setReady(false);
    setRecording(false);
    setCountdown(null);
    setElapsed(0);
  };

  useEffect(() => {
    if (!mode) {
      stopStream();
      setError('');
      setSaving(false);
      return;
    }

    let cancelled = false;
    const init = async () => {
      setError('');
      setReady(false);
      try {
        if (!navigator.mediaDevices) {
          throw new Error('Recording requires a modern browser over HTTPS or localhost.');
        }
        let stream: MediaStream;
        if (mode === 'camera') {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: withMic,
          });
        } else {
          if (!navigator.mediaDevices.getDisplayMedia) {
            throw new Error('Screen recording isn’t supported in this browser.');
          }
          const display = await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: { ideal: 30 } },
            audio: true,
          });
          if (withMic) {
            try {
              const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
              stream = new MediaStream([
                ...display.getVideoTracks(),
                ...display.getAudioTracks(),
                ...mic.getAudioTracks(),
              ]);
            } catch {
              stream = display;
            }
          } else {
            stream = display;
          }
          // Close gracefully if user clicks browser's native "Stop sharing"
          display.getVideoTracks()[0]?.addEventListener('ended', () => {
            if (recorderRef.current && recorderRef.current.state === 'recording') {
              recorderRef.current.stop();
            } else {
              setRecordMode(null);
            }
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setReady(true);
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Permission was denied. Allow access in your browser bar to record.'
            : err instanceof Error
              ? err.message
              : 'Could not start recording device.';
        setError(msg);
      }
    };

    void init();
    return () => {
      cancelled = true;
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, withMic]);

  if (!mode) return null;

  const beginCapture = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setError('MediaRecorder is unavailable in this browser.');
      return;
    }
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = async () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRecording(false);
      const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
      if (blob.size > 500) {
        setSaving(true);
        const label = mode === 'camera' ? 'Camera' : 'Screen';
        const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const file = new File([blob], `${label} ${stamp}.webm`, { type: blob.type });
        await importMediaFiles([file], true);
      }
      setSaving(false);
      setRecordMode(null);
    };
    recorderRef.current = recorder;
    recorder.start(250);
    setRecording(true);
    const startTs = Date.now();
    timerRef.current = window.setInterval(() => {
      setElapsed((Date.now() - startTs) / 1000);
    }, 100);
  };

  const handleStartWithCountdown = () => {
    setCountdown(3);
    window.setTimeout(() => setCountdown(2), 700);
    window.setTimeout(() => setCountdown(1), 1400);
    window.setTimeout(() => {
      setCountdown(null);
      beginCapture();
    }, 2100);
  };

  const handleStop = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        style={{ boxShadow: 'var(--shadow-pop)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-title"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--coral-soft)] text-[var(--coral)]">
              {mode === 'camera' ? <Video className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
            </div>
            <div>
              <h2 id="record-title" className="text-sm font-extrabold text-[var(--text-primary)]">
                {mode === 'camera' ? 'Record Camera' : 'Record Screen'}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Your clip drops right onto the timeline when you stop
              </p>
            </div>
          </div>
          {!recording && !saving && (
            <button
              type="button"
              onClick={() => setRecordMode(null)}
              aria-label="Close recorder"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {error ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
              <AlertCircle className="h-7 w-7 text-rose-500" />
              <p className="text-xs font-medium text-[var(--text-primary)]">{error}</p>
              <button
                type="button"
                onClick={() => setRecordMode(null)}
                className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-primary)]"
              >
                Close
              </button>
            </div>
          ) : (
            <>
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-950 flex items-center justify-center">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${mode === 'camera' && mirror ? '-scale-x-100' : ''}`}
                />
                {!ready && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white/75">
                    Waiting for {mode === 'camera' ? 'camera' : 'screen share'}…
                  </div>
                )}
                {countdown !== null && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                    <span className="font-display text-7xl font-extrabold text-white drop-shadow-lg">{countdown}</span>
                  </div>
                )}
                {recording && (
                  <div className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-rose-600 px-3 py-1 font-mono text-xs font-bold text-white shadow">
                    <span className="h-2 w-2 rounded-full bg-white animate-rec" />
                    REC {formatTimecode(elapsed)}
                  </div>
                )}
                {saving && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm font-bold text-white">
                    Adding recording to your video…
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={recording || countdown !== null}
                    onClick={() => setWithMic((v) => !v)}
                    className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold disabled:opacity-45 ${
                      withMic
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {withMic ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                    Mic {withMic ? 'On' : 'Off'}
                  </button>
                  {mode === 'camera' && (
                    <button
                      type="button"
                      onClick={() => setMirror((v) => !v)}
                      className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" />
                      Mirror
                    </button>
                  )}
                </div>

                {recording ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="flex h-10 items-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white shadow hover:bg-rose-700"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    Stop & Add to Video
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!ready || countdown !== null || saving}
                    onClick={handleStartWithCountdown}
                    className="flex h-10 items-center gap-2 rounded-xl bg-[var(--coral)] px-5 text-sm font-bold text-white shadow hover:brightness-105 disabled:opacity-40"
                  >
                    <Circle className="h-4 w-4 fill-current" />
                    Start Recording
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
