import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Mic, Plus, Sparkles, Square, Trash2, Upload, Wand2 } from 'lucide-react';
import { CAPTION_STYLES } from '@/constants/presets';
import { parseSrt, scriptToCaptionCues, serializeClipsToSrt } from '@/lib/srt';
import { formatShortTime } from '@/lib/time';
import { playheadBus, useEditorStore } from '@/store/useEditorStore';

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const CaptionsPanel: React.FC = () => {
  const clips = useEditorStore((s) => s.project.clips);
  const projectName = useEditorStore((s) => s.project.name);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const addCaptionBatch = useEditorStore((s) => s.addCaptionBatch);
  const applyStyleToAllCaptions = useEditorStore((s) => s.applyStyleToAllCaptions);
  const updateClipText = useEditorStore((s) => s.updateClipText);
  const deleteClip = useEditorStore((s) => s.deleteClip);
  const selectClip = useEditorStore((s) => s.selectClip);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const pushToast = useEditorStore((s) => s.pushToast);

  const [script, setScript] = useState('');
  const [styleId, setStyleId] = useState(CAPTION_STYLES[0].id);
  const [autoPace, setAutoPace] = useState(true);
  const [secPerLine, setSecPerLine] = useState(2.2);
  const [dictating, setDictating] = useState(false);

  const srtInputRef = useRef<HTMLInputElement>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      try {
        recogRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const selectedStyle = CAPTION_STYLES.find((s) => s.id === styleId) ?? CAPTION_STYLES[0];

  const textClips = useMemo(
    () =>
      clips
        .filter((c) => c.kind === 'text' && c.text)
        .sort((a, b) => a.startTime - b.startTime),
    [clips],
  );

  const handleGenerate = () => {
    const trimmed = script.trim();
    if (!trimmed) {
      pushToast('Type or paste at least one line of text first.', 'warning');
      return;
    }
    const cues = scriptToCaptionCues(trimmed, playheadBus.get(), {
      autoPace,
      secondsPerLine: secPerLine,
    });
    const count = addCaptionBatch(cues, selectedStyle.style);
    if (count > 0) setScript('');
  };

  const toggleDictation = () => {
    if (dictating) {
      try {
        recogRef.current?.stop();
      } catch {
        // ignore
      }
      setDictating(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      pushToast('Live speech-to-text isn’t supported in this browser. You can paste a script or import .srt instead.', 'warning');
      return;
    }
    try {
      const recog = new Ctor();
      recog.continuous = true;
      recog.interimResults = false;
      recog.lang = navigator.language || 'en-US';
      recog.onresult = (ev) => {
        const added: string[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          const item = ev.results[i];
          if (item.isFinal !== false && item[0]?.transcript) {
            added.push(item[0].transcript.trim());
          }
        }
        if (added.length > 0) {
          setScript(added.join('\n'));
        }
      };
      recog.onerror = () => {
        setDictating(false);
        pushToast('Speech dictation stopped — check mic permission.', 'warning');
      };
      recog.onend = () => setDictating(false);
      recogRef.current = recog;
      recog.start();
      setDictating(true);
      pushToast('Listening… speak clearly, then click Stop.', 'info');
    } catch {
      pushToast('Could not start speech dictation.', 'error');
    }
  };

  const handleImportSrt = async (file: File) => {
    try {
      const raw = await file.text();
      const cues = parseSrt(raw);
      if (cues.length === 0) {
        pushToast('No valid captions were found in that .srt file.', 'warning');
        return;
      }
      addCaptionBatch(cues, selectedStyle.style);
    } catch {
      pushToast('Could not read that subtitle file.', 'error');
    }
  };

  const handleExportSrt = () => {
    const hasTagged = textClips.some((c) => c.text?.isCaption);
    const srt = serializeClipsToSrt(textClips, hasTagged);
    if (!srt) {
      pushToast('Add at least one caption first.', 'warning');
      return;
    }
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(projectName || 'edtr').replace(/[^a-z0-9-_]+/gi, '_')}.srt`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Downloaded .srt subtitles!', 'success');
  };

  return (
    <div className="space-y-4">
      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        Turn any script into nicely timed subtitles — one line per caption — or import an <code className="font-mono">.srt</code> file.
      </p>

      {/* Script box */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Write or Dictate</span>
          <button
            type="button"
            onClick={toggleDictation}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold transition-colors ${
              dictating
                ? 'bg-rose-500/15 text-rose-500'
                : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:text-[var(--accent-text)] border border-[var(--border-subtle)]'
            }`}
          >
            {dictating ? (
              <>
                <Square className="h-2.5 w-2.5 fill-current animate-rec" />
                Stop Mic
              </>
            ) : (
              <>
                <Mic className="h-3 w-3" />
                Dictate
              </>
            )}
          </button>
        </div>
        <textarea
          rows={4}
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder={'Welcome to my video!\nToday I’ll show you something cool.\nLet’s dive right in.'}
          className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2.5 text-xs leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
        />

        {/* Pacing */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <label className="flex items-center gap-1.5 font-medium text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoPace}
              onChange={(e) => setAutoPace(e.target.checked)}
              className="accent-[var(--accent)] rounded"
            />
            Auto-pace by word length
          </label>
          {!autoPace && (
            <label className="flex items-center gap-1 font-mono text-[10.5px] text-[var(--text-muted)]">
              <input
                type="number"
                min={0.8}
                max={10}
                step={0.2}
                value={secPerLine}
                onChange={(e) => setSecPerLine(parseFloat(e.target.value) || 2)}
                className="w-12 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-1.5 py-0.5 text-center text-[var(--text-primary)]"
              />
              s/line
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-xs font-bold text-white shadow-sm hover:bg-[var(--accent-hover)] transition-colors"
        >
          <Wand2 className="h-3.5 w-3.5" />
          Generate Timed Captions
        </button>
      </div>

      {/* Caption style picker */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Caption Style</h3>
          {textClips.length > 0 && (
            <button
              type="button"
              onClick={() => applyStyleToAllCaptions(selectedStyle.style)}
              className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--accent-text)] hover:underline"
            >
              <Sparkles className="h-3 w-3" />
              Apply to all
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {CAPTION_STYLES.map((preset) => {
            const active = preset.id === styleId;
            const st = preset.style;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setStyleId(preset.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition-all ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex h-9 w-full items-center justify-center rounded-lg bg-[#1E1B18] px-1.5">
                  <span
                    className="truncate text-[11px] leading-none"
                    style={{
                      fontFamily: st.fontFamily,
                      fontWeight: st.fontWeight,
                      color: st.color,
                      backgroundColor: st.backgroundEnabled ? st.backgroundColor : 'transparent',
                      padding: st.backgroundEnabled ? '3px 7px' : '0',
                      borderRadius: st.backgroundEnabled ? '6px' : '0',
                      WebkitTextStroke: st.stroke ? `0.5px ${st.strokeColor}` : undefined,
                    }}
                  >
                    Sample text
                  </span>
                </div>
                <span className="text-[10.5px] font-semibold text-[var(--text-primary)]">{preset.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* SRT Import / Export */}
      <div className="grid grid-cols-2 gap-1.5">
        <input
          ref={srtInputRef}
          type="file"
          accept=".srt,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleImportSrt(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => srtInputRef.current?.click()}
          className="flex h-8 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
        >
          <Upload className="h-3.5 w-3.5" />
          Import .SRT
        </button>
        <button
          type="button"
          disabled={textClips.length === 0}
          onClick={handleExportSrt}
          className="flex h-8 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          Export .SRT
        </button>
      </div>

      {/* Existing captions list */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            On Timeline ({textClips.length})
          </h3>
          <button
            type="button"
            onClick={() =>
              addCaptionBatch(
                [{ startTime: playheadBus.get(), endTime: playheadBus.get() + 2.5, text: 'New caption' }],
                selectedStyle.style,
              )
            }
            className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[var(--accent-text)] hover:underline"
          >
            <Plus className="h-3 w-3" />
            Add one
          </button>
        </div>

        {textClips.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-center text-[11px] text-[var(--text-muted)]">
            No captions yet. Paste lines above and hit Generate!
          </div>
        ) : (
          <div className="space-y-1.5">
            {textClips.map((clip) => {
              const active = clip.id === selectedClipId;
              return (
                <div
                  key={clip.id}
                  onClick={() => {
                    setIsPlaying(false);
                    selectClip(clip.id);
                    setCurrentTime(clip.startTime + 0.05, true);
                  }}
                  className={`rounded-xl border p-2 cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/55'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                      {formatShortTime(clip.startTime)} → {formatShortTime(clip.startTime + clip.duration)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteClip(clip.id);
                      }}
                      aria-label="Delete caption"
                      className="rounded p-0.5 text-[var(--text-muted)] hover:text-rose-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={clip.text?.content ?? ''}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateClipText(clip.id, { content: e.target.value })}
                    className="w-full rounded-lg border border-transparent bg-[var(--bg-surface)] px-2 py-1 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
