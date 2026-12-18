import React, { useMemo } from 'react';
import { Crop, Music, Sparkles, Type, VolumeX, ZoomIn } from 'lucide-react';
import { mediaManager } from '@/lib/mediaManager';
import { getStickerThumbnail } from '@/lib/stickerRenderer';
import { formatShortTime } from '@/lib/time';
import type { Clip, MediaAsset } from '@/types/editor';

interface TimelineClipProps {
  clip: Clip;
  asset?: MediaAsset;
  pxPerSecond: number;
  selected: boolean;
  locked: boolean;
  dimmed: boolean;
  onSelect: () => void;
  onStartMove: (e: React.PointerEvent) => void;
  onStartTrim: (e: React.PointerEvent, edge: 'left' | 'right') => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

export const TimelineClip: React.FC<TimelineClipProps> = React.memo(
  ({
    clip,
    asset,
    pxPerSecond,
    selected,
    locked,
    dimmed,
    onSelect,
    onStartMove,
    onStartTrim,
    onContextMenu,
  }) => {
    const left = clip.startTime * pxPerSecond;
    const width = Math.max(18, clip.duration * pxPerSecond);

    const visualThumb = useMemo(() => {
      if (clip.kind === 'generated' && asset?.generatorId) {
        return mediaManager.getStarterSceneThumb(asset.generatorId);
      }
      return asset?.thumbnail || '';
    }, [clip.kind, asset?.generatorId, asset?.thumbnail]);

    const stickerThumb = useMemo(() => {
      if (clip.kind !== 'sticker' || !clip.sticker) return '';
      return getStickerThumbnail(
        clip.sticker.stickerId,
        clip.sticker.color,
        clip.sticker.secondaryColor,
        clip.sticker.label,
      );
    }, [clip.kind, clip.sticker]);

    const isVisual = clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'generated';
    const isText = clip.kind === 'text';
    const isSticker = clip.kind === 'sticker';
    const isAudio = clip.kind === 'audio';

    const bgStyle: React.CSSProperties = isVisual
      ? { backgroundColor: 'var(--clip-video-bg)', borderColor: selected ? 'var(--accent)' : 'var(--clip-video-border)' }
      : isText
        ? { backgroundColor: 'var(--clip-text-bg)', borderColor: selected ? 'var(--accent)' : 'var(--clip-text-border)' }
        : isSticker
          ? {
              backgroundColor: 'var(--clip-sticker-bg)',
              borderColor: selected ? 'var(--accent)' : 'var(--clip-sticker-border)',
            }
          : {
              backgroundColor: 'var(--clip-audio-bg)',
              borderColor: selected ? 'var(--accent)' : 'var(--clip-audio-border)',
            };

    const waveform = asset?.waveform;
    const tileCount = isVisual ? Math.max(1, Math.min(28, Math.ceil(width / 68))) : 0;

    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={`${clip.name}, ${formatShortTime(clip.duration)}`}
        aria-selected={selected}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          onSelect();
          if (!locked) onStartMove(e);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSelect();
          onContextMenu(e);
        }}
        style={{
          left,
          width,
          ...bgStyle,
        }}
        className={`group absolute top-1 bottom-1 overflow-hidden rounded-lg border-[1.5px] transition-shadow ${
          locked ? 'cursor-not-allowed opacity-75' : 'cursor-grab active:cursor-grabbing'
        } ${selected ? 'ring-2 ring-[var(--accent)]/40 z-10 shadow-md' : 'hover:brightness-[1.03]'} ${
          dimmed ? 'opacity-45' : ''
        }`}
      >
        {/* Visual Filmstrip Background */}
        {isVisual && (
          <div className="pointer-events-none absolute inset-0 flex overflow-hidden">
            {asset?.filmstrip && asset.filmstrip.length > 0 ? (
              Array.from({ length: tileCount }).map((_, idx) => {
                const frameIdx = Math.min(
                  asset.filmstrip!.length - 1,
                  Math.floor((idx / Math.max(1, tileCount)) * asset.filmstrip!.length),
                );
                return (
                  <img
                    key={idx}
                    src={asset.filmstrip![frameIdx]}
                    alt=""
                    draggable={false}
                    className="h-full flex-1 min-w-0 object-cover"
                  />
                );
              })
            ) : visualThumb ? (
              <div
                className="h-full w-full"
                style={{
                  backgroundImage: `url(${visualThumb})`,
                  backgroundRepeat: 'repeat-x',
                  backgroundSize: 'auto 100%',
                }}
              />
            ) : null}
            <div className="absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-black/60 to-transparent" />
          </div>
        )}

        {/* Audio Waveform Background */}
        {isAudio && (
          <div className="pointer-events-none absolute inset-0 flex items-center px-1 opacity-75">
            <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-[72%] w-full">
              {(waveform && waveform.length > 0 ? waveform : Array.from({ length: 48 }, (_, i) => 0.25 + ((i * 37) % 10) * 0.06)).map(
                (amp, idx, arr) => {
                  const barW = 100 / arr.length;
                  const h = Math.max(2.5, amp * 28);
                  return (
                    <rect
                      key={idx}
                      x={idx * barW + barW * 0.16}
                      y={(32 - h) / 2}
                      width={Math.max(0.4, barW * 0.68)}
                      height={h}
                      rx={0.4}
                      fill="currentColor"
                      className="text-emerald-600/65 dark:text-emerald-300/70"
                    />
                  );
                },
              )}
            </svg>
            {/* Subtle fade-in / fade-out ramps */}
            {clip.audio && clip.audio.fadeIn > 0.05 && (
              <div
                className="absolute left-0 inset-y-0 bg-gradient-to-r from-black/25 to-transparent"
                style={{ width: Math.min(width * 0.5, clip.audio.fadeIn * pxPerSecond) }}
              />
            )}
            {clip.audio && clip.audio.fadeOut > 0.05 && (
              <div
                className="absolute right-0 inset-y-0 bg-gradient-to-l from-black/25 to-transparent"
                style={{ width: Math.min(width * 0.5, clip.audio.fadeOut * pxPerSecond) }}
              />
            )}
          </div>
        )}

        {/* Transition Corner Badges */}
        {isVisual && clip.transitionIn && clip.transitionIn.type !== 'none' && (
          <div
            title={`Intro transition: ${clip.transitionIn.type}`}
            className="pointer-events-none absolute left-0 bottom-0 h-3.5 w-3.5 bg-white/85"
            style={{ clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }}
          />
        )}
        {isVisual && clip.transitionOut && clip.transitionOut.type !== 'none' && (
          <div
            title={`Outro transition: ${clip.transitionOut.type}`}
            className="pointer-events-none absolute right-0 bottom-0 h-3.5 w-3.5 bg-white/85"
            style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
          />
        )}

        {/* Clip Foreground Label */}
        {width >= 34 && (
          <div
            className={`pointer-events-none relative flex items-center gap-1.5 px-2.5 ${
              isVisual ? 'pt-1 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]' : 'h-full'
            }`}
            style={
              isText
                ? { color: 'var(--clip-text-text)' }
                : isSticker
                  ? { color: 'var(--clip-sticker-text)' }
                  : isAudio
                    ? { color: 'var(--clip-audio-text)' }
                    : undefined
            }
          >
            {isText && <Type className="h-3.5 w-3.5 shrink-0 opacity-80" />}
            {isSticker && stickerThumb && (
              <img src={stickerThumb} alt="" className="h-5 w-5 shrink-0 object-contain" draggable={false} />
            )}
            {isAudio && <Music className="h-3 w-3 shrink-0 opacity-85" />}

            <span className="truncate text-[11px] font-bold leading-none">
              {isText ? clip.text?.content.replace(/\n/g, ' ') || clip.name : clip.name}
            </span>

            {clip.audio?.muted && <VolumeX className="h-3 w-3 shrink-0 opacity-85" />}
            {isVisual && clip.visual?.effectId && clip.visual.effectId !== 'none' && (
              <span title="Animated overlay effect" className="shrink-0">
                <Sparkles className="h-3 w-3 text-amber-300" />
              </span>
            )}
            {isVisual && clip.visual?.motion && clip.visual.motion !== 'none' && (
              <span title="Camera zoom/pan motion" className="shrink-0">
                <ZoomIn className="h-3 w-3 text-sky-300" />
              </span>
            )}
            {isVisual &&
              ((clip.visual?.crop &&
                (clip.visual.crop.top > 0 ||
                  clip.visual.crop.right > 0 ||
                  clip.visual.crop.bottom > 0 ||
                  clip.visual.crop.left > 0)) ||
                (clip.visual?.maskShape && clip.visual.maskShape !== 'none')) && (
                <span title="Cropped or shaped" className="shrink-0">
                  <Crop className="h-3 w-3 text-violet-200" />
                </span>
              )}
            {Math.abs(clip.speed - 1) > 0.02 && (
              <span className="shrink-0 rounded bg-black/45 px-1 py-0.5 font-mono text-[9px] font-bold text-white leading-none">
                {clip.speed}×
              </span>
            )}
            {width >= 110 && (
              <span className="ml-auto shrink-0 font-mono text-[9.5px] font-semibold opacity-80 tabular-nums">
                {formatShortTime(clip.duration)}
              </span>
            )}
          </div>
        )}

        {/* Left & Right Trim Handles */}
        {!locked && (
          <>
            <div
              role="separator"
              aria-label="Trim start"
              title="Drag to trim start"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelect();
                onStartTrim(e, 'left');
              }}
              className="absolute inset-y-0 left-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center group/trim"
            >
              <span
                className={`h-5 w-1 rounded-full transition-all ${
                  selected
                    ? 'bg-[var(--accent)] opacity-100 shadow-xs'
                    : 'bg-white/90 opacity-0 group-hover:opacity-90 group-hover/trim:bg-[var(--accent)]'
                }`}
              />
            </div>
            <div
              role="separator"
              aria-label="Trim end"
              title="Drag to trim end"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelect();
                onStartTrim(e, 'right');
              }}
              className="absolute inset-y-0 right-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center group/trim"
            >
              <span
                className={`h-5 w-1 rounded-full transition-all ${
                  selected
                    ? 'bg-[var(--accent)] opacity-100 shadow-xs'
                    : 'bg-white/90 opacity-0 group-hover:opacity-90 group-hover/trim:bg-[var(--accent)]'
                }`}
              />
            </div>
          </>
        )}
      </div>
    );
  },
);

TimelineClip.displayName = 'TimelineClip';
