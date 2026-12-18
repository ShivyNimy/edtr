import React from 'react';
import { Compass, Download, Keyboard, Scissors, Sparkles, UploadCloud, X } from 'lucide-react';
import { useEditorStore } from '@/store/useEditorStore';

const STEPS = [
  {
    icon: UploadCloud,
    color: 'bg-[var(--accent-soft)] text-[var(--accent)]',
    title: '1. Add clips or starter scenes',
    body: 'Drop videos, photos, or music anywhere on the screen — or pick animated Starter Scenes and built-in music on the left.',
  },
  {
    icon: Scissors,
    color: 'bg-[var(--coral-soft)] text-[var(--coral)]',
    title: '2. Trim, split & decorate',
    body: 'Drag the left or right edge of any clip to shorten it. Press S to split at the red playhead. Drag titles directly on the video, or double-click text to type.',
  },
  {
    icon: Download,
    color: 'bg-emerald-500/12 text-emerald-500',
    title: '3. Export privately',
    body: 'Hit Export Video to pick 720p or 1080p and download straight to your device. Everything runs locally in your browser.',
  },
];

const SHORTCUTS = [
  { keys: 'Space', desc: 'Play or pause' },
  { keys: 'S', desc: 'Split clip at red line' },
  { keys: '[ / ]', desc: 'Trim start / end here' },
  { keys: 'Del / ⌫', desc: 'Delete (leave gap)' },
  { keys: 'Shift + Del', desc: 'Delete & close gap' },
  { keys: 'F', desc: 'Freeze frame (2.5s)' },
  { keys: 'B', desc: 'Add chapter bookmark' },
  { keys: 'G', desc: 'Toggle alignment grid' },
  { keys: 'Ctrl + Z', desc: 'Undo last step' },
  { keys: 'Ctrl + Shift + Z', desc: 'Redo' },
  { keys: 'Ctrl + D', desc: 'Duplicate clip' },
  { keys: '← / →', desc: 'Nudge playhead 0.1s' },
  { keys: 'J / L', desc: 'Jump back / ahead 1s' },
  { keys: 'M', desc: 'Mute preview sound' },
  { keys: 'Ctrl + Scroll', desc: 'Zoom timeline in / out' },
];

export const HelpModal: React.FC = () => {
  const open = useEditorStore((s) => s.helpOpen);
  const setHelpOpen = useEditorStore((s) => s.setHelpOpen);
  const startTour = useEditorStore((s) => s.startTour);
  const isEmpty = useEditorStore((s) => s.project.clips.length === 0);
  const loadSampleProject = useEditorStore((s) => s.loadSampleProject);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setHelpOpen(false);
      }}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        style={{ boxShadow: 'var(--shadow-pop)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div>
            <h2 id="help-title" className="text-sm font-extrabold text-[var(--text-primary)]">
              How to use edtr
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">Everything you need in 3 simple steps</p>
          </div>
          <button
            type="button"
            onClick={() => setHelpOpen(false)}
            aria-label="Close guide"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-5 space-y-5">
          <div className="space-y-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3"
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${step.color}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-[var(--text-primary)]">{step.title}</div>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">{step.body}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
              <Keyboard className="h-4 w-4 text-[var(--accent)]" />
              Handy Keyboard Shortcuts
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {SHORTCUTS.map((sc) => (
                <div
                  key={sc.keys}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="text-[var(--text-secondary)]">{sc.desc}</span>
                  <kbd className="shrink-0 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-primary)]">
                    {sc.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-5 py-3">
          {isEmpty ? (
            <button
              type="button"
              onClick={() => {
                loadSampleProject();
                setHelpOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--accent)] hover:text-white transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Open Sample Video
            </button>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">Tip: You can undo almost any change with Ctrl+Z.</span>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setHelpOpen(false);
                startTour();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--accent)]" />
              Interactive Tour
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              Got it!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
