import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Camera,
  Captions,
  CheckCircle2,
  Download,
  Film,
  Lock,
  X,
} from 'lucide-react';
import { getDimensionsForAspect } from '@/constants/presets';
import {
  captureFrameSnapshot,
  exportProjectToVideo,
  type ExportResolution,
  type ExportResult,
  getSupportedExportFormats,
} from '@/lib/exporter';
import { formatMarkersAsChapters, serializeClipsToSrt } from '@/lib/srt';
import { formatFileSize, formatTimecode } from '@/lib/time';
import { getProjectDuration } from '@/lib/timeline';
import { playheadBus, useEditorStore } from '@/store/useEditorStore';

const RESOLUTIONS: Array<{ id: ExportResolution; label: string; hint: string }> = [
  { id: 480, label: '480p', hint: 'Quick draft' },
  { id: 720, label: '720p HD', hint: 'Fast & sharp' },
  { id: 1080, label: '1080p Full HD', hint: 'Best quality' },
];

export const ExportModal: React.FC = () => {
  const open = useEditorStore((s) => s.exportOpen);
  const setExportOpen = useEditorStore((s) => s.setExportOpen);
  const project = useEditorStore((s) => s.project);
  const assets = useEditorStore((s) => s.assets);
  const pushToast = useEditorStore((s) => s.pushToast);

  const formats = useMemo(() => getSupportedExportFormats(), []);
  const duration = useMemo(() => getProjectDuration(project.clips), [project.clips]);

  const [fileName, setFileName] = useState(project.name || 'my-video');
  const [resolution, setResolution] = useState<ExportResolution>(720);
  const [fps, setFps] = useState<30 | 60>(30);
  const [formatIdx, setFormatIdx] = useState(0);
  const [useRange, setUseRange] = useState(false);
  const [rangeStart, setRangeStart] = useState(0);
  const [rangeEnd, setRangeEnd] = useState(duration);

  const [status, setStatus] = useState<'idle' | 'exporting' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<ExportResult | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setFileName(project.name || 'my-video');
      setUseRange(false);
      setRangeStart(0);
      setRangeEnd(Math.round(duration * 10) / 10);
    } else {
      abortRef.current?.abort();
      if (result) URL.revokeObjectURL(result.url);
      setResult(null);
      setStatus('idle');
      setProgress(0);
      setErrorMsg('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const chosenFormat = formats[formatIdx] ?? formats[0];
  const dims = getDimensionsForAspect(project.aspectRatio, resolution);
  const safeBaseName = fileName.trim().replace(/[^a-z0-9-_ ]+/gi, '').replace(/\s+/g, '_') || 'edtr_video';

  const effectiveStart = useRange ? Math.max(0, Math.min(rangeStart, duration - 0.1)) : 0;
  const effectiveEnd = useRange ? Math.max(effectiveStart + 0.1, Math.min(rangeEnd, duration)) : duration;
  const exportLen = Math.max(0, effectiveEnd - effectiveStart);
  const hasCaptions = project.clips.some((c) => c.kind === 'text');
  const markers = project.markers ?? [];

  const handleStartExport = async () => {
    if (!chosenFormat) return;
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setErrorMsg('');
    setStatus('exporting');
    setProgress(0.02);
    setStatusText('Getting ready…');

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const exported = await exportProjectToVideo(project, assets, {
        resolution,
        fps,
        mimeType: chosenFormat.mimeType,
        extension: chosenFormat.extension,
        startTime: useRange ? effectiveStart : 0,
        endTime: useRange ? effectiveEnd : duration,
        signal: ctrl.signal,
        onProgress: (p, text) => {
          setProgress(p);
          setStatusText(text);
        },
      });
      setResult(exported);
      setStatus('done');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatus('idle');
        setProgress(0);
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong while exporting.');
      setStatus('error');
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.url;
    a.download = `${safeBaseName}.${result.extension}`;
    a.click();
    pushToast(`Downloading ${safeBaseName}.${result.extension}`, 'success');
  };

  const handleSnapshot = () => {
    const dataUrl = captureFrameSnapshot(project, assets, playheadBus.get(), resolution);
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${safeBaseName}_cover.png`;
    a.click();
    pushToast('Saved thumbnail PNG!', 'success');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && status !== 'exporting') setExportOpen(false);
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        style={{ boxShadow: 'var(--shadow-pop)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Film className="h-4 w-4" />
            </div>
            <div>
              <h2 id="export-title" className="text-sm font-extrabold text-[var(--text-primary)]">
                Export Video
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">Save straight to your device</p>
            </div>
          </div>
          {status !== 'exporting' && (
            <button
              type="button"
              onClick={() => setExportOpen(false)}
              aria-label="Close export modal"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {status === 'idle' || status === 'error' ? (
            <>
              {duration <= 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Your timeline is empty. Add a clip or starter scene first before exporting.</span>
                </div>
              )}

              {status === 'error' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-[var(--text-secondary)]">File Name</span>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-secondary)]">Quality</span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {dims.width} × {dims.height}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {RESOLUTIONS.map((r) => {
                    const active = resolution === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setResolution(r.id)}
                        className={`rounded-xl border p-2.5 text-left transition-all ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{r.label}</div>
                        <div className="text-[10px] text-[var(--text-muted)]">{r.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-secondary)]">Smoothness</span>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-1">
                    {([30, 60] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFps(f)}
                        className={`rounded-lg py-1.5 text-xs font-bold ${
                          fps === f
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {f} fps
                      </button>
                    ))}
                  </div>
                </div>

                <label className="space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-secondary)]">Format</span>
                  <select
                    value={formatIdx}
                    onChange={(e) => setFormatIdx(Number(e.target.value))}
                    disabled={formats.length === 0}
                    className="h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  >
                    {formats.length === 0 ? (
                      <option>Not supported</option>
                    ) : (
                      formats.map((fmt, i) => (
                        <option key={fmt.mimeType} value={i}>
                          {fmt.label}
                        </option>
                      ))
                    )}
                  </select>
                </label>
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-secondary)]">Export range</span>
                  <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setUseRange(false)}
                      className={`rounded-md px-2 py-0.5 font-bold ${!useRange ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-muted)]'}`}
                    >
                      Full
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseRange(true)}
                      className={`rounded-md px-2 py-0.5 font-bold ${useRange ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-muted)]'}`}
                    >
                      Custom
                    </button>
                  </div>
                </div>
                {useRange && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="space-y-1 text-[10.5px] font-semibold text-[var(--text-muted)]">
                      <span className="flex items-center justify-between">
                        From (s)
                        <button
                          type="button"
                          onClick={() => setRangeStart(Math.round(playheadBus.get() * 10) / 10)}
                          className="text-[var(--accent-text)] hover:underline"
                        >
                          Here
                        </button>
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, duration - 0.1)}
                        step={0.1}
                        value={rangeStart}
                        onChange={(e) => setRangeStart(parseFloat(e.target.value) || 0)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="space-y-1 text-[10.5px] font-semibold text-[var(--text-muted)]">
                      <span className="flex items-center justify-between">
                        To (s)
                        <button
                          type="button"
                          onClick={() => setRangeEnd(Math.round(playheadBus.get() * 10) / 10)}
                          className="text-[var(--accent-text)] hover:underline"
                        >
                          Here
                        </button>
                      </span>
                      <input
                        type="number"
                        min={0.1}
                        max={Math.ceil(duration * 10) / 10}
                        step={0.1}
                        value={rangeEnd}
                        onChange={(e) => setRangeEnd(parseFloat(e.target.value) || duration)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]"
                      />
                    </label>
                  </div>
                )}
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[var(--text-muted)]">Output length</span>
                  <span className="font-mono font-bold text-[var(--text-primary)]">{formatTimecode(exportLen)}</span>
                </div>
              </div>

              {(hasCaptions || markers.length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {hasCaptions && (
                    <button
                      type="button"
                      onClick={() => {
                        const hasTagged = project.clips.some((c) => c.text?.isCaption);
                        const srt = serializeClipsToSrt(project.clips, hasTagged);
                        if (!srt) return;
                        const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${safeBaseName}.srt`;
                        a.click();
                        URL.revokeObjectURL(url);
                        pushToast('Downloaded .srt captions!', 'success');
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      <Captions className="h-3.5 w-3.5 text-violet-500" />
                      Download .SRT
                    </button>
                  )}
                  {markers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const text = formatMarkersAsChapters(markers);
                        void navigator.clipboard?.writeText(text);
                        pushToast('Copied YouTube chapters to clipboard!', 'success');
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      <Bookmark className="h-3.5 w-3.5 text-amber-500" />
                      Copy Chapters ({markers.length})
                    </button>
                  )}
                </div>
              )}

              <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                100% private — exported right inside your browser with nothing uploaded.
              </p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={duration <= 0}
                  onClick={handleSnapshot}
                  title="Save current frame as a PNG thumbnail"
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40"
                >
                  <Camera className="h-4 w-4" />
                  PNG Frame
                </button>
                <button
                  type="button"
                  disabled={duration <= 0 || formats.length === 0}
                  onClick={() => void handleStartExport()}
                  className="btn-tactile flex h-10 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold"
                >
                  <Download className="h-4 w-4" />
                  Export Video
                </button>
              </div>
            </>
          ) : status === 'exporting' ? (
            <div className="py-5 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <Film className="h-7 w-7 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="text-base font-extrabold text-[var(--text-primary)]">
                  {Math.round(progress * 100)}%
                </div>
                <div className="text-xs font-medium text-[var(--text-secondary)]">{statusText}</div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-soft)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#E8502A] to-[#F4B24C] transition-all duration-150"
                  style={{ width: `${Math.max(4, Math.min(100, progress * 100))}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Please keep this browser tab visible until export finishes.
              </p>
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                <div>
                  <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                    Your video is ready!
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {result.width}×{result.height} · {formatTimecode(result.duration)} · {formatFileSize(result.blob.size)}
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl bg-black aspect-video flex items-center justify-center">
                <video src={result.url} controls playsInline className="max-h-56 w-full object-contain" />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStatus('idle')}
                  className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  Change settings
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-white shadow-sm hover:bg-[var(--accent-hover)]"
                >
                  <Download className="h-4 w-4" />
                  Download .{result.extension}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
