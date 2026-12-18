import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { useEditorStore } from '@/store/useEditorStore';

interface TourStep {
  target: string;
  title: string;
  body: string;
}

const STEPS: TourStep[] = [
  {
    target: 'sidebar',
    title: '1. Open any tool from the floating belt',
    body: 'Click Media, Templates, Text, Captions, Stickers, Audio, Looks, or Motion to pop open a clean craft sheet beside your video — press Esc or × anytime to keep the mat wide open.',
  },
  {
    target: 'preview',
    title: '2. Edit right on the frame',
    body: 'Click a title or sticker to drag it around, resize from the corners, or spin it using the rotation handle. Double-click any text to type straight onto the screen.',
  },
  {
    target: 'timeline',
    title: '3. Flip between Storyboard & Tracks',
    body: 'Start in Storyboard to reorder numbered scene cards and add transitions in one click — then switch to Tracks whenever you want frame-accurate trimming, markers, or audio layers.',
  },
  {
    target: 'export',
    title: '4. Save privately to your device',
    body: 'When your cut feels right, press Export to pick 720p or 1080p (or a custom time range) and download it straight from your browser — nothing is ever uploaded.',
  },
];

export const GuidedTour: React.FC = () => {
  const stepIdx = useEditorStore((s) => s.tourStep);
  const setTourStep = useEditorStore((s) => s.setTourStep);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (stepIdx === null) return;
    const step = STEPS[stepIdx];
    if (!step) {
      setTourStep(null);
      return;
    }
    const measure = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) setRect(el.getBoundingClientRect());
      else setRect(null);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [stepIdx, setTourStep]);

  if (stepIdx === null) return null;
  const step = STEPS[stepIdx];
  if (!step) return null;

  const isLast = stepIdx === STEPS.length - 1;
  const cardW = 320;
  const cardH = 190;

  let left = Math.max(16, (window.innerWidth - cardW) / 2);
  let top = Math.max(64, (window.innerHeight - cardH) / 2);

  if (rect) {
    if (step.target === 'sidebar') {
      left = Math.max(16, Math.min(window.innerWidth - cardW - 16, rect.left + rect.width / 2 - cardW / 2));
      top = rect.bottom + 14;
    } else if (step.target === 'preview') {
      left = Math.max(16, Math.min(window.innerWidth - cardW - 16, rect.left + rect.width / 2 - cardW / 2));
      top = Math.max(68, rect.top + 24);
    } else if (step.target === 'timeline') {
      left = Math.max(16, Math.min(window.innerWidth - cardW - 16, rect.left + rect.width / 2 - cardW / 2));
      top = Math.max(68, rect.top - cardH - 18);
    } else if (step.target === 'export') {
      left = Math.max(16, rect.right - cardW);
      top = rect.bottom + 14;
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      <div className="absolute inset-0 bg-black/40" onClick={() => setTourStep(null)} />

      {/* Highlight ring */}
      {rect && (
        <div
          style={{
            left: rect.left - 4,
            top: rect.top - 4,
            width: rect.width + 8,
            height: rect.height + 8,
          }}
          className="pointer-events-none fixed rounded-2xl border-2 border-[var(--accent)] shadow-[0_0_0_6px_rgba(232,80,42,0.30)] transition-all duration-200"
        />
      )}

      {/* Floating tooltip card */}
      <div
        style={{ left, top, width: cardW, boxShadow: 'var(--shadow-pop)' }}
        className="studio-card fixed rounded-2xl p-4 space-y-3 transition-all duration-200"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)]">{step.title}</h3>
          <button
            type="button"
            onClick={() => setTourStep(null)}
            aria-label="Close tour"
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{step.body}</p>
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, i) => (
              <span
                key={s.target}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIdx ? 'w-5 bg-[var(--accent)]' : 'w-1.5 bg-[var(--border-strong)]'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setTourStep(stepIdx - 1)}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-3 w-3" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? setTourStep(null) : setTourStep(stepIdx + 1))}
              className="btn-tactile inline-flex h-8 items-center gap-1 rounded-xl px-3.5 text-xs font-bold"
            >
              {isLast ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Let’s edit!
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="h-3 w-3" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
