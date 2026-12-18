import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  Check,
  Contrast,
  Layers,
  Maximize2,
  MousePointerClick,
  Move,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CAMERA_MOTIONS, DEFAULT_VISUAL_STYLE, TRANSITION_OPTIONS } from '@/constants/presets';
import { Slider } from '@/components/ui/Slider';
import { playheadBus, useEditorStore } from '@/store/useEditorStore';
import type { CameraMotionType, TransitionType } from '@/types/editor';

const TRANS_ICONS: Record<TransitionType, React.ComponentType<{ className?: string }>> = {
  none: Ban,
  fade: Sparkles,
  'dip-black': Contrast,
  'slide-left': ArrowLeft,
  'slide-right': ArrowRight,
  'slide-up': ArrowUp,
  'zoom-in': Maximize2,
};

const MOTION_ICONS: Record<CameraMotionType, React.ComponentType<{ className?: string }>> = {
  none: Ban,
  'zoom-in': ZoomIn,
  'zoom-out': ZoomOut,
  'pan-left': ArrowLeft,
  'pan-right': ArrowRight,
  'pan-up': ArrowUp,
  float: Move,
};

export const TransitionsPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<'transitions' | 'camera'>('transitions');
  const [edge, setEdge] = useState<'in' | 'out'>('in');
  const clips = useEditorStore((s) => s.project.clips);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const selectClip = useEditorStore((s) => s.selectClip);
  const updateClipTransition = useEditorStore((s) => s.updateClipTransition);
  const updateClipVisual = useEditorStore((s) => s.updateClipVisual);
  const applyTransitionToAll = useEditorStore((s) => s.applyTransitionToAll);
  const beginHistoryGroup = useEditorStore((s) => s.beginHistoryGroup);
  const endHistoryGroup = useEditorStore((s) => s.endHistoryGroup);

  const selectedClip = clips.find(
    (c) => c.id === selectedClipId && (c.kind === 'video' || c.kind === 'image' || c.kind === 'generated'),
  );
  const visualClips = clips.filter((c) => c.kind === 'video' || c.kind === 'image' || c.kind === 'generated');
  const visual = selectedClip?.visual ?? DEFAULT_VISUAL_STYLE;

  const currentSpec = selectedClip ? (edge === 'in' ? selectedClip.transitionIn : selectedClip.transitionOut) : undefined;
  const activeType: TransitionType = currentSpec?.type ?? 'none';
  const duration = currentSpec?.duration ?? 0.6;
  const maxDur = selectedClip ? Math.max(0.2, Math.min(2, Math.round(selectedClip.duration * 5) / 10)) : 2;
  const activeMotion: CameraMotionType = visual.motion ?? 'none';

  const selectNearestVisual = () => {
    const t = playheadBus.get();
    const under = visualClips.find((c) => t >= c.startTime && t <= c.startTime + c.duration);
    if (under) selectClip(under.id);
    else if (visualClips[0]) selectClip(visualClips[0].id);
  };

  return (
    <div className="space-y-4">
      {!selectedClip ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] p-4 text-center space-y-2.5">
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <MousePointerClick className="h-4.5 w-4.5" />
          </div>
          <div className="text-xs font-bold text-[var(--text-primary)]">Pick a video or photo clip</div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Add smooth fades & slides between clips, or gentle slow-zoom motion to bring photos to life.
          </p>
          {visualClips.length > 0 && (
            <button
              type="button"
              onClick={selectNearestVisual}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              Select clip at playhead
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-text)] truncate">
          Clip: {selectedClip.name}
        </div>
      )}

      {/* Main mode switch: Transitions vs Camera Motion */}
      <div className="grid grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-1">
        <button
          type="button"
          onClick={() => setSubTab('transitions')}
          className={`rounded-lg py-1.5 text-[11px] font-bold transition-all ${
            subTab === 'transitions'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Transitions
        </button>
        <button
          type="button"
          onClick={() => setSubTab('camera')}
          className={`rounded-lg py-1.5 text-[11px] font-bold transition-all ${
            subTab === 'camera'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Zoom & Pan
        </button>
      </div>

      {subTab === 'transitions' ? (
        <>
          <div className="grid grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-1">
            {(['in', 'out'] as const).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => setEdge(side)}
                className={`rounded-lg py-1 text-[11px] font-semibold transition-all ${
                  edge === side
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {side === 'in' ? 'Clip Start (In)' : 'Clip End (Out)'}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            {TRANSITION_OPTIONS.map((opt) => {
              const Icon = TRANS_ICONS[opt.id];
              const active = Boolean(selectedClip) && activeType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!selectedClip}
                  onClick={() => {
                    if (!selectedClip) return;
                    updateClipTransition(
                      selectedClip.id,
                      edge,
                      opt.id === 'none' ? undefined : { type: opt.id, duration: Math.min(duration, maxDur) },
                      `Set ${edge === 'in' ? 'intro' : 'outro'} to ${opt.name}`,
                    );
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-all disabled:opacity-55 ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      active ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[var(--text-primary)]">{opt.name}</div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">{opt.description}</div>
                  </div>
                  {active && <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />}
                </button>
              );
            })}
          </div>

          {selectedClip && activeType !== 'none' && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
              <Slider
                label="Transition Length"
                value={Math.min(duration, maxDur)}
                min={0.2}
                max={maxDur}
                step={0.1}
                defaultValue={0.6}
                formatValue={(v) => `${v.toFixed(1)}s`}
                onDragStart={() => beginHistoryGroup('Change transition length')}
                onDragEnd={endHistoryGroup}
                onChange={(v) => updateClipTransition(selectedClip.id, edge, { type: activeType, duration: v })}
              />
            </div>
          )}

          {selectedClip && visualClips.length > 1 && (
            <button
              type="button"
              onClick={() =>
                applyTransitionToAll(
                  edge,
                  activeType === 'none' ? undefined : { type: activeType, duration: Math.min(duration, 2) },
                )
              }
              className="flex h-8.5 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              <Layers className="h-3.5 w-3.5" />
              Apply to All Clips’ {edge === 'in' ? 'Starts' : 'Ends'}
            </button>
          )}
        </>
      ) : (
        <>
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            Add gentle camera movement (Ken Burns effect) so photos and slides feel alive.
          </p>
          <div className="space-y-1.5">
            {CAMERA_MOTIONS.map((m) => {
              const Icon = MOTION_ICONS[m.id];
              const active = Boolean(selectedClip) && activeMotion === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={!selectedClip}
                  onClick={() =>
                    selectedClip && updateClipVisual(selectedClip.id, { motion: m.id }, `Set camera motion: ${m.name}`)
                  }
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-all disabled:opacity-55 ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      active ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[var(--text-primary)]">{m.name}</div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">{m.description}</div>
                  </div>
                  {active && <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />}
                </button>
              );
            })}
          </div>

          {selectedClip && activeMotion !== 'none' && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
              <Slider
                label="Movement Strength"
                value={Math.round((visual.motionStrength ?? 0.55) * 100)}
                min={15}
                max={100}
                step={5}
                defaultValue={55}
                formatValue={(v) => (v < 40 ? 'Subtle' : v < 75 ? 'Medium' : 'Strong')}
                onDragStart={() => beginHistoryGroup('Adjust motion strength')}
                onDragEnd={endHistoryGroup}
                onChange={(v) => updateClipVisual(selectedClip.id, { motionStrength: v / 100 })}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};
