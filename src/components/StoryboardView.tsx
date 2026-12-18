import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Blend,
  Copy,
  Film,
  Layers,
  Music,
  Plus,
  Sparkles,
  Trash2,
  Type,
  ZoomIn,
} from 'lucide-react';
import { mediaManager } from '@/lib/mediaManager';
import { formatShortTime } from '@/lib/time';
import { useEditorStore } from '@/store/useEditorStore';
import type { Clip, MediaAsset } from '@/types/editor';

const SlideCard: React.FC<{
  clip: Clip;
  asset?: MediaAsset;
  index: number;
  total: number;
  selected: boolean;
  onSelect: () => void;
  onMove: (dir: 'left' | 'right') => void;
  onDuplicate: () => void;
  onDelete: () => void;
}> = ({ clip, asset, index, total, selected, onSelect, onMove, onDuplicate, onDelete }) => {
  const thumb = useMemo(() => {
    if (clip.kind === 'generated' && asset?.generatorId) {
      return mediaManager.getStarterSceneThumb(asset.generatorId);
    }
    return asset?.thumbnail || asset?.filmstrip?.[0] || '';
  }, [clip.kind, asset?.generatorId, asset?.thumbnail, asset?.filmstrip]);

  const hasEffect = Boolean(clip.visual?.effectId && clip.visual.effectId !== 'none');
  const hasMotion = Boolean(clip.visual?.motion && clip.visual.motion !== 'none');
  const num = String(index + 1).padStart(2, '0');

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group relative flex w-[148px] shrink-0 flex-col overflow-hidden rounded-2xl border-[1.5px] bg-[var(--bg-surface)] p-1.5 text-left transition-all cursor-pointer ${
        selected
          ? 'border-[var(--accent)] ring-3 ring-[var(--accent)]/20 -translate-y-0.5 shadow-md'
          : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:-translate-y-0.5 shadow-xs'
      }`}
    >
      {/* Thumbnail Film Gate */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#1A1714]">
        {thumb ? (
          <img src={thumb} alt={clip.name} className="h-full w-full object-cover" draggable={false} />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-white/40">
            <Film className="h-5 w-5" />
          </div>
        )}

        {/* Frame Number Stamp */}
        <span className="absolute left-1.5 top-1.5 rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#FBF9F4] backdrop-blur-xs">
          {num}
        </span>

        {/* Duration Chip */}
        <span className="absolute right-1.5 bottom-1.5 rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#FBF9F4] tabular-nums">
          {formatShortTime(clip.duration)}
        </span>

        {/* Effect / Motion badges */}
        {(hasEffect || hasMotion) && (
          <div className="absolute left-1.5 bottom-1.5 flex items-center gap-1">
            {hasEffect && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[#1A1714]" title="Has overlay effect">
                <Sparkles className="h-2.5 w-2.5" />
              </span>
            )}
            {hasMotion && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-sky-400 text-[#1A1714]" title="Has zoom/pan motion">
                <ZoomIn className="h-2.5 w-2.5" />
              </span>
            )}
          </div>
        )}

        {/* Quick hover/selected action bar */}
        <div
          className={`absolute inset-x-1 top-1 flex items-center justify-end gap-0.5 transition-opacity ${
            selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {index > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMove('left');
              }}
              title="Move scene earlier"
              aria-label="Move earlier"
              className="flex h-5.5 w-5.5 items-center justify-center rounded-md bg-black/75 text-white hover:bg-[var(--accent)]"
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
          )}
          {index < total - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMove('right');
              }}
              title="Move scene later"
              aria-label="Move later"
              className="flex h-5.5 w-5.5 items-center justify-center rounded-md bg-black/75 text-white hover:bg-[var(--accent)]"
            >
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicate();
            }}
            title="Duplicate scene"
            aria-label="Duplicate scene"
            className="flex h-5.5 w-5.5 items-center justify-center rounded-md bg-black/75 text-white hover:bg-[var(--accent)]"
          >
            <Copy className="h-2.5 w-2.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Remove scene & close gap"
            aria-label="Remove scene"
            className="flex h-5.5 w-5.5 items-center justify-center rounded-md bg-black/75 text-white hover:bg-rose-600"
          >
            <Trash2 className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      {/* Caption under Polaroid gate */}
      <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
        <span className="truncate text-[11px] font-bold text-[var(--text-primary)]">{clip.name}</span>
        {Math.abs(clip.speed - 1) > 0.02 && (
          <span className="shrink-0 rounded bg-[var(--bg-surface-soft)] px-1 font-mono text-[9px] font-bold text-[var(--text-secondary)]">
            {clip.speed}×
          </span>
        )}
      </div>
    </div>
  );
};

export const StoryboardView: React.FC = () => {
  const project = useEditorStore((s) => s.project);
  const assets = useEditorStore((s) => s.assets);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const selectClip = useEditorStore((s) => s.selectClip);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const openTab = useEditorStore((s) => s.openTab);
  const reorderVisualClip = useEditorStore((s) => s.reorderVisualClip);
  const duplicateClip = useEditorStore((s) => s.duplicateClip);
  const rippleDeleteClip = useEditorStore((s) => s.rippleDeleteClip);
  const setTimelineMode = useEditorStore((s) => s.setTimelineMode);
  const addClipFromAsset = useEditorStore((s) => s.addClipFromAsset);
  const pushToast = useEditorStore((s) => s.pushToast);

  // Main bottom-most video track represents the primary narrative reel
  const mainVideoTrack = useMemo(
    () => [...project.tracks].reverse().find((t) => t.type === 'video'),
    [project.tracks],
  );

  const scenes = useMemo(() => {
    if (!mainVideoTrack) return [];
    return project.clips
      .filter((c) => c.trackId === mainVideoTrack.id)
      .sort((a, b) => a.startTime - b.startTime);
  }, [project.clips, mainVideoTrack]);

  const textCount = project.clips.filter((c) => c.kind === 'text').length;
  const stickerCount = project.clips.filter((c) => c.kind === 'sticker').length;
  const audioCount = project.clips.filter((c) => c.kind === 'audio').length;
  const overlayVideoCount = project.clips.filter(
    (c) => (c.kind === 'video' || c.kind === 'image' || c.kind === 'generated') && c.trackId !== mainVideoTrack?.id,
  ).length;

  return (
    <div
      className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-timeline)]"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-edtr-asset')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={(e) => {
        const assetId = e.dataTransfer.getData('application/x-edtr-asset');
        if (assetId && assets[assetId]) {
          e.preventDefault();
          addClipFromAsset(assetId);
          pushToast(`Added "${assets[assetId].name}"`, 'success');
        }
      }}
    >
      {/* Horizontal Filmstrip Slide Row */}
      <div className="flex flex-1 items-center gap-1.5 overflow-x-auto px-4 py-2">
        {scenes.length === 0 ? (
          <div className="flex w-full items-center justify-center gap-3">
            {[
              { num: '01', label: 'Opening shot', hint: 'Add clip or photo', tab: 'media' as const },
              { num: '02', label: 'Main moment', hint: 'Or pick a template', tab: 'templates' as const },
              { num: '03', label: 'Closing frame', hint: 'Record cam / screen', tab: 'media' as const },
            ].map((slot) => (
              <button
                key={slot.num}
                type="button"
                onClick={() => openTab(slot.tab)}
                className="flex h-[112px] w-[154px] shrink-0 flex-col items-start justify-between rounded-2xl border-[1.5px] border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/70 p-3 text-left hover:border-[var(--accent)] hover:bg-[var(--bg-surface)] transition-all"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-[var(--text-muted)]">{slot.num}</span>
                  <Plus className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[var(--text-primary)]">{slot.label}</div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">{slot.hint}</div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <>
            {scenes.map((clip, idx) => {
              const nextClip = scenes[idx + 1];
              const hasTransition = Boolean(
                (clip.transitionOut && clip.transitionOut.type !== 'none') ||
                  (nextClip?.transitionIn && nextClip.transitionIn.type !== 'none'),
              );
              return (
                <React.Fragment key={clip.id}>
                  <SlideCard
                    clip={clip}
                    asset={clip.assetId ? assets[clip.assetId] : undefined}
                    index={idx}
                    total={scenes.length}
                    selected={clip.id === selectedClipId}
                    onSelect={() => {
                      setIsPlaying(false);
                      selectClip(clip.id);
                      setCurrentTime(clip.startTime + Math.min(0.1, clip.duration / 4), true);
                    }}
                    onMove={(dir) => reorderVisualClip(clip.id, dir)}
                    onDuplicate={() => duplicateClip(clip.id)}
                    onDelete={() => rippleDeleteClip(clip.id)}
                  />
                  {nextClip && (
                    <button
                      type="button"
                      onClick={() => {
                        selectClip(nextClip.id);
                        openTab('transitions');
                      }}
                      title={hasTransition ? 'Edit transition between scenes' : 'Add transition between scenes'}
                      aria-label="Edit transition"
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border transition-all hover:scale-110 ${
                        hasTransition
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                      }`}
                    >
                      <Blend className="h-3 w-3" />
                    </button>
                  )}
                </React.Fragment>
              );
            })}

            {/* Add Scene Card */}
            <button
              type="button"
              onClick={() => openTab('media')}
              className="ml-1 flex h-[116px] w-[112px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/55 text-[var(--text-secondary)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50 hover:text-[var(--accent-text)] transition-all"
            >
              <Plus className="h-5 w-5" />
              <span className="text-[11px] font-bold">Add Scene</span>
            </button>
          </>
        )}
      </div>

      {/* Compact Layered Extras Summary Strip */}
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/70 px-3.5 text-[11px]">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => openTab('text')}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-0.5 font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)]"
          >
            <Type className="h-3 w-3" style={{ color: 'var(--pigment-text)' }} />
            {textCount} text & captions
          </button>
          <button
            type="button"
            onClick={() => openTab('audio')}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-0.5 font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)]"
          >
            <Music className="h-3 w-3" style={{ color: 'var(--pigment-audio)' }} />
            {audioCount} audio
          </button>
          {(stickerCount > 0 || overlayVideoCount > 0) && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-0.5 font-semibold text-[var(--text-muted)]">
              <Layers className="h-3 w-3" style={{ color: 'var(--pigment-sticker)' }} />
              {stickerCount + overlayVideoCount} overlays
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setTimelineMode('tracks')}
          className="shrink-0 font-bold text-[var(--accent-text)] hover:underline"
        >
          Fine-tune on Tracks →
        </button>
      </div>
    </div>
  );
};
