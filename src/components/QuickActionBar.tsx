import React from 'react';
import {
  AlignCenter,
  ArrowUpFromLine,
  Blend,
  Copy,
  Palette,
  Scissors,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_AUDIO_STYLE, DEFAULT_VISUAL_STYLE } from '@/constants/presets';
import { useEditorStore } from '@/store/useEditorStore';

/**
 * Plain-English contextual quick-action strip floating gently above the preview
 * whenever a clip is selected — so beginners never hunt for common actions.
 */
export const QuickActionBar: React.FC = () => {
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const clip = useEditorStore((s) => s.project.clips.find((c) => c.id === s.selectedClipId));
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const freezeFrame = useEditorStore((s) => s.freezeFrame);
  const duplicateClip = useEditorStore((s) => s.duplicateClip);
  const rippleDeleteClip = useEditorStore((s) => s.rippleDeleteClip);
  const deleteClip = useEditorStore((s) => s.deleteClip);
  const updateClipVisual = useEditorStore((s) => s.updateClipVisual);
  const updateClipAudio = useEditorStore((s) => s.updateClipAudio);
  const updateClipText = useEditorStore((s) => s.updateClipText);
  const updateClipSticker = useEditorStore((s) => s.updateClipSticker);
  const setEditingTextClipId = useEditorStore((s) => s.setEditingTextClipId);
  const moveClipLayer = useEditorStore((s) => s.moveClipLayer);
  const openTab = useEditorStore((s) => s.openTab);
  const setMobileInspectorOpen = useEditorStore((s) => s.setMobileInspectorOpen);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);

  if (!clip || !selectedClipId) return null;

  const isVisual = clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'generated';
  const hasAudio = clip.kind === 'video' || clip.kind === 'audio';
  const muted = Boolean(clip.audio?.muted);
  const visual = clip.visual ?? DEFAULT_VISUAL_STYLE;

  const btn =
    'inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors whitespace-nowrap';

  return (
    <div
      className="studio-card no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full px-1.5 py-1"
      aria-label="Quick clip actions"
    >
      <button type="button" className={btn} onClick={() => splitAtPlayhead(clip.id)} title="Split at red line (S)">
        <Scissors className="h-3.5 w-3.5 text-[var(--accent)]" />
        Split
      </button>

      {isVisual && (
        <>
          <button type="button" className={btn} onClick={() => openTab('filters')} title="Filters & fun effects">
            <Palette className="h-3.5 w-3.5 text-amber-500" />
            Looks
          </button>
          <button type="button" className={btn} onClick={() => openTab('transitions')} title="Transitions & zoom/pan">
            <Blend className="h-3.5 w-3.5" style={{ color: 'var(--pigment-video)' }} />
            Motion
          </button>
          {clip.kind !== 'generated' && (
            <button
              type="button"
              className={`${btn} ${visual.fit === 'blur-fill' ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]' : ''}`}
              onClick={() =>
                updateClipVisual(
                  clip.id,
                  { fit: visual.fit === 'blur-fill' ? 'cover' : 'blur-fill' },
                  'Toggle blurred background fill',
                )
              }
              title="Fill black bars with a soft blurred copy of this clip"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-500" />
              Blur Bars
            </button>
          )}
          {(clip.kind === 'video' || clip.kind === 'generated') && (
            <button
              type="button"
              className={btn}
              onClick={() => void freezeFrame(clip.id)}
              title="Pause this exact frame for 2.5s (F)"
            >
              <Snowflake className="h-3.5 w-3.5 text-cyan-500" />
              Freeze
            </button>
          )}
          <button
            type="button"
            className={btn}
            onClick={() => moveClipLayer(clip.id, 'up')}
            title="Move clip to an overlay layer above (great for Picture-in-Picture)"
          >
            <ArrowUpFromLine className="h-3.5 w-3.5 text-violet-500" />
            Float Above
          </button>
        </>
      )}

      {clip.kind === 'text' && (
        <>
          <button
            type="button"
            className={btn}
            onClick={() => {
              setIsPlaying(false);
              setEditingTextClipId(clip.id);
            }}
          >
            <Type className="h-3.5 w-3.5 text-violet-500" />
            Edit Words
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => updateClipText(clip.id, { x: 0, y: 0 }, 'Center text')}
          >
            <AlignCenter className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            Center
          </button>
        </>
      )}

      {clip.kind === 'sticker' && (
        <button
          type="button"
          className={btn}
          onClick={() => updateClipSticker(clip.id, { x: 0, y: 0, rotation: 0 }, 'Center sticker')}
        >
          <AlignCenter className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          Center
        </button>
      )}

      {hasAudio && (
        <button
          type="button"
          className={btn}
          onClick={() =>
            updateClipAudio(
              clip.id,
              { ...(clip.audio ?? DEFAULT_AUDIO_STYLE), muted: !muted },
              muted ? 'Unmute clip' : 'Mute clip',
            )
          }
        >
          {muted ? <VolumeX className="h-3.5 w-3.5 text-[var(--coral)]" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-500" />}
          {muted ? 'Unmute' : 'Mute'}
        </button>
      )}

      <div className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />

      <button
        type="button"
        className={`${btn} lg:hidden`}
        onClick={() => setMobileInspectorOpen(true)}
        title="More clip settings"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
        More
      </button>

      <button type="button" className={btn} onClick={() => duplicateClip(clip.id)} title="Duplicate (Ctrl+D)">
        <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
      </button>
      <button
        type="button"
        className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors"
        onClick={() => (isVisual ? rippleDeleteClip(clip.id) : deleteClip(clip.id))}
        title={isVisual ? 'Delete and close empty gap (Shift+Del)' : 'Delete (Del)'}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
