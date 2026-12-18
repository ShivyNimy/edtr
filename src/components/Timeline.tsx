import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignJustify,
  ArrowLeftToLine,
  ArrowRightToLine,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Film,
  FoldHorizontal,
  GalleryHorizontalEnd,
  Lock,
  Magnet,
  Maximize2,
  Music,
  Plus,
  Scissors,
  Snowflake,
  Trash2,
  Type,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ClipContextMenu } from '@/components/ClipContextMenu';
import { StoryboardView } from '@/components/StoryboardView';
import { TimelineClip } from '@/components/TimelineClip';
import { importMediaFiles } from '@/lib/importer';
import { clamp, formatShortTime, getRulerTickConfig } from '@/lib/time';
import {
  findSplittableClip,
  getProjectDuration,
  isClipCompatibleWithTrack,
  snapTime,
} from '@/lib/timeline';
import { playheadBus, useEditorStore } from '@/store/useEditorStore';
import type { Clip, Track, TrackType } from '@/types/editor';

const HEADER_W = 148;
const RULER_H = 28;
const TRACK_HEIGHTS: Record<TrackType, number> = {
  overlay: 44,
  video: 66,
  audio: 50,
};

function getTrackIcon(type: TrackType) {
  if (type === 'video') return Film;
  if (type === 'audio') return Music;
  return Type;
}

function getTrackAccent(type: TrackType) {
  if (type === 'video') return 'text-blue-500';
  if (type === 'audio') return 'text-emerald-500';
  return 'text-violet-500';
}

export const Timeline: React.FC<{ height: number }> = ({ height }) => {
  const project = useEditorStore((s) => s.project);
  const assets = useEditorStore((s) => s.assets);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const pxPerSecond = useEditorStore((s) => s.pxPerSecond);
  const snapping = useEditorStore((s) => s.snapping);
  const snapGuideTime = useEditorStore((s) => s.snapGuideTime);
  const timelineMode = useEditorStore((s) => s.timelineMode);
  const timelineCollapsed = useEditorStore((s) => s.timelineCollapsed);
  const setTimelineMode = useEditorStore((s) => s.setTimelineMode);
  const toggleTimelineCollapsed = useEditorStore((s) => s.toggleTimelineCollapsed);

  const selectClip = useEditorStore((s) => s.selectClip);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const setPxPerSecond = useEditorStore((s) => s.setPxPerSecond);
  const toggleSnapping = useEditorStore((s) => s.toggleSnapping);
  const setSnapGuideTime = useEditorStore((s) => s.setSnapGuideTime);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const trimToPlayhead = useEditorStore((s) => s.trimToPlayhead);
  const freezeFrame = useEditorStore((s) => s.freezeFrame);
  const closeTrackGaps = useEditorStore((s) => s.closeTrackGaps);
  const addMarker = useEditorStore((s) => s.addMarker);
  const updateMarker = useEditorStore((s) => s.updateMarker);
  const deleteMarker = useEditorStore((s) => s.deleteMarker);
  const duplicateClip = useEditorStore((s) => s.duplicateClip);
  const deleteClip = useEditorStore((s) => s.deleteClip);
  const moveClip = useEditorStore((s) => s.moveClip);
  const trimClip = useEditorStore((s) => s.trimClip);
  const addTrack = useEditorStore((s) => s.addTrack);
  const removeTrack = useEditorStore((s) => s.removeTrack);
  const updateTrack = useEditorStore((s) => s.updateTrack);
  const addClipFromAsset = useEditorStore((s) => s.addClipFromAsset);
  const beginHistoryGroup = useEditorStore((s) => s.beginHistoryGroup);
  const endHistoryGroup = useEditorStore((s) => s.endHistoryGroup);
  const pushToast = useEditorStore((s) => s.pushToast);

  const scrollRef = useRef<HTMLDivElement>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const trackMenuRef = useRef<HTMLDivElement>(null);

  const [addTrackPos, setAddTrackPos] = useState<{ left: number; bottom: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; clipId: string } | null>(null);
  const [dragHoverTrackId, setDragHoverTrackId] = useState<string | null>(null);

  const totalDuration = useMemo(() => getProjectDuration(project.clips), [project.clips]);
  const timelineSeconds = Math.max(24, Math.ceil(totalDuration + 12));
  const timelineWidth = timelineSeconds * pxPerSecond;
  const tickCfg = useMemo(() => getRulerTickConfig(pxPerSecond), [pxPerSecond]);

  const currentTime = useEditorStore((s) => s.currentTime);
  const canSplit = useMemo(
    () => Boolean(findSplittableClip(project.clips, project.tracks, currentTime, selectedClipId)),
    [project.clips, project.tracks, currentTime, selectedClipId],
  );

  // Close "+ Track" dropdown on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (trackMenuRef.current && !trackMenuRef.current.contains(e.target as Node)) setAddTrackPos(null);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  // Glide playhead needle at 60fps directly via transform
  useEffect(() => {
    const updateNeedle = (t: number) => {
      if (playheadRef.current) {
        playheadRef.current.style.transform = `translate3d(${t * pxPerSecond}px, 0, 0)`;
      }
    };
    updateNeedle(playheadBus.get());
    return playheadBus.subscribe(updateNeedle);
  }, [pxPerSecond, timelineMode, timelineCollapsed]);

  // Ctrl/Cmd + wheel zoom on timeline
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 0.87;
        setPxPerSecond(useEditorStore.getState().pxPerSecond * factor);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setPxPerSecond, timelineMode, timelineCollapsed]);

  const clientXToTime = (clientX: number): number => {
    const rect = lanesRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    return Math.max(0, (clientX - rect.left) / pxPerSecond);
  };

  const clientYToTrack = (clientY: number): Track | null => {
    const rect = lanesRef.current?.getBoundingClientRect();
    if (!rect) return null;
    let y = clientY - rect.top - RULER_H;
    if (y < 0) return project.tracks[0] ?? null;
    for (const track of project.tracks) {
      const h = TRACK_HEIGHTS[track.type];
      if (y <= h) return track;
      y -= h;
    }
    return project.tracks[project.tracks.length - 1] ?? null;
  };

  const startScrub = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setIsPlaying(false);
    setCurrentTime(clientXToTime(e.clientX), true);

    const onMove = (ev: PointerEvent) => {
      setCurrentTime(clientXToTime(ev.clientX), true);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startMoveClip = (e: React.PointerEvent, clip: Clip) => {
    e.preventDefault();
    const startX = e.clientX;
    const origStart = clip.startTime;
    const origTrackId = clip.trackId;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) < 3) return;
      if (!moved) {
        moved = true;
        setIsPlaying(false);
        beginHistoryGroup('Move clip');
      }
      const state = useEditorStore.getState();
      const rawStart = Math.max(0, origStart + dx / state.pxPerSecond);
      let nextStart = rawStart;
      let guide: number | null = null;
      if (state.snapping) {
        const markerTimes = (state.project.markers ?? []).map((m) => m.time);
        const snap = snapTime(
          rawStart,
          clip.duration,
          state.project.clips,
          playheadBus.get(),
          10 / state.pxPerSecond,
          clip.id,
          markerTimes,
        );
        nextStart = snap.time;
        guide = snap.snappedTo;
      }
      setSnapGuideTime(guide);

      const hovered = clientYToTrack(ev.clientY);
      const targetTrackId =
        hovered && !hovered.locked && isClipCompatibleWithTrack(clip.kind, hovered.type)
          ? hovered.id
          : origTrackId;

      moveClip(clip.id, targetTrackId, nextStart);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setSnapGuideTime(null);
      if (moved) endHistoryGroup();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startTrimClip = (e: React.PointerEvent, clip: Clip, edge: 'left' | 'right') => {
    e.preventDefault();
    setIsPlaying(false);
    beginHistoryGroup('Trim clip');
    const startX = e.clientX;
    const origEdge = edge === 'left' ? clip.startTime : clip.startTime + clip.duration;

    const onMove = (ev: PointerEvent) => {
      const state = useEditorStore.getState();
      const raw = Math.max(0, origEdge + (ev.clientX - startX) / state.pxPerSecond);
      let next = raw;
      let guide: number | null = null;
      if (state.snapping) {
        const markerTimes = (state.project.markers ?? []).map((m) => m.time);
        const snap = snapTime(
          raw,
          null,
          state.project.clips,
          playheadBus.get(),
          9 / state.pxPerSecond,
          clip.id,
          markerTimes,
        );
        next = snap.time;
        guide = snap.snappedTo;
      }
      setSnapGuideTime(guide);
      trimClip(clip.id, edge, next);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setSnapGuideTime(null);
      endHistoryGroup();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleFitZoom = () => {
    const viewW = (scrollRef.current?.clientWidth ?? 900) - HEADER_W - 60;
    const targetDur = Math.max(6, totalDuration);
    setPxPerSecond(clamp(viewW / targetDur, 16, 220));
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
  };

  const handleTrackDrop = (e: React.DragEvent, track: Track) => {
    e.preventDefault();
    setDragHoverTrackId(null);
    const dropTime = clientXToTime(e.clientX);
    const assetId = e.dataTransfer.getData('application/x-edtr-asset');
    if (assetId && assets[assetId]) {
      const asset = assets[assetId];
      const compatible = isClipCompatibleWithTrack(asset.kind, track.type) && !track.locked;
      addClipFromAsset(assetId, {
        trackId: compatible ? track.id : undefined,
        startTime: dropTime,
      });
      pushToast(`Added "${asset.name}"`, 'success');
      return;
    }
    if (e.dataTransfer.files?.length) {
      void importMediaFiles(e.dataTransfer.files, true);
    }
  };

  const videoTrackCount = project.tracks.filter((t) => t.type === 'video').length;
  const activeContextClip = contextMenu ? project.clips.find((c) => c.id === contextMenu.clipId) ?? null : null;

  // Build ruler ticks
  const ticks = useMemo(() => {
    const list: Array<{ t: number; major: boolean }> = [];
    const steps = Math.ceil(timelineSeconds / tickCfg.minorStep);
    for (let i = 0; i <= steps; i++) {
      const t = Math.round(i * tickCfg.minorStep * 1000) / 1000;
      const ratio = t / tickCfg.majorStep;
      const major = Math.abs(ratio - Math.round(ratio)) < 0.01;
      list.push({ t, major });
    }
    return list;
  }, [timelineSeconds, tickCfg]);

  const sceneCount = project.clips.filter(
    (c) => c.kind === 'video' || c.kind === 'image' || c.kind === 'generated',
  ).length;

  return (
    <section
      data-tour="timeline"
      style={{ height }}
      className="studio-card mx-3 mb-2.5 flex shrink-0 flex-col overflow-hidden rounded-2xl select-none transition-[height] duration-150"
    >
      {/* Subtle analog film-perforation accent stripe */}
      <div className="sprocket-strip h-[4px] w-full shrink-0 opacity-75" aria-hidden="true" />

      {/* Floating Reel Deck Header */}
      <div
        className={`no-scrollbar flex h-10 shrink-0 items-center justify-between gap-2 overflow-x-auto bg-[var(--bg-surface)] px-2.5 ${
          timelineCollapsed ? '' : 'border-b border-[var(--border-subtle)]'
        }`}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Signature Storyboard ⇄ Tracks Switcher */}
          <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-0.5">
            <button
              type="button"
              onClick={() => setTimelineMode('storyboard')}
              className={`flex h-6.5 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-all ${
                timelineMode === 'storyboard'
                  ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="Arrange scenes as simple numbered cards"
            >
              <GalleryHorizontalEnd className="h-3 w-3" />
              <span>Storyboard</span>
            </button>
            <button
              type="button"
              onClick={() => setTimelineMode('tracks')}
              className={`flex h-6.5 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-all ${
                timelineMode === 'tracks'
                  ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="Precision multi-track timeline"
            >
              <AlignJustify className="h-3 w-3" />
              <span>Tracks</span>
            </button>
          </div>

          <div className="h-4 w-px bg-[var(--border-subtle)]" />

          {timelineMode === 'tracks' ? (
            <div className="flex items-center gap-0.5 sm:gap-1">
              <button
                type="button"
                disabled={!canSplit}
                onClick={() => splitAtPlayhead()}
                title="Split clip at red playhead (S)"
                className={`flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-bold transition-colors disabled:opacity-35 ${
                  canSplit
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] hover:bg-[var(--accent)] hover:text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Scissors className="h-3.5 w-3.5" />
                <span>Split</span>
              </button>

              <button
                type="button"
                disabled={!canSplit}
                onClick={() => trimToPlayhead('left')}
                title="Cut everything before the red line ([)"
                aria-label="Trim start to playhead"
                className="flex h-7 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-35 transition-colors"
              >
                <ArrowLeftToLine className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                disabled={!canSplit}
                onClick={() => trimToPlayhead('right')}
                title="Cut everything after the red line (])"
                aria-label="Trim end to playhead"
                className="flex h-7 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-35 transition-colors"
              >
                <ArrowRightToLine className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                disabled={project.clips.length === 0}
                onClick={() => void freezeFrame()}
                title="Freeze current video frame for 2.5 seconds (F)"
                className="hidden sm:flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-35 transition-colors"
              >
                <Snowflake className="h-3.5 w-3.5" style={{ color: 'var(--pigment-video)' }} />
                <span className="hidden lg:inline">Freeze</span>
              </button>

              <button
                type="button"
                disabled={!selectedClipId}
                onClick={() => selectedClipId && duplicateClip(selectedClipId)}
                title="Duplicate selected clip (Ctrl+D)"
                className="flex h-7 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-35 transition-colors"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                disabled={!selectedClipId}
                onClick={() => selectedClipId && deleteClip(selectedClipId)}
                title="Delete selected clip (Del · Shift+Del to close gap)"
                className="flex h-7 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-35 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>

              <div className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />

              <button
                type="button"
                disabled={project.clips.length === 0}
                onClick={() => closeTrackGaps()}
                title="Slide video clips left to remove empty black gaps"
                className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-35 transition-colors"
              >
                <FoldHorizontal className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Close Gaps</span>
              </button>

              <button
                type="button"
                onClick={() => addMarker()}
                title="Add chapter bookmark at playhead (B)"
                className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors"
              >
                <BookmarkPlus className="h-3.5 w-3.5" style={{ color: 'var(--pigment-sticker)' }} />
                <span className="hidden xl:inline">Mark</span>
              </button>

              <button
                type="button"
                onClick={toggleSnapping}
                title="Magnet snap helps clips line up cleanly"
                className={`flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition-colors ${
                  snapping
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                <Magnet className="h-3.5 w-3.5" />
              </button>

              {/* Add Track Dropdown */}
              <div ref={trackMenuRef} className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    if (addTrackPos) {
                      setAddTrackPos(null);
                    } else {
                      const r = e.currentTarget.getBoundingClientRect();
                      setAddTrackPos({
                        left: Math.min(r.left, window.innerWidth - 208),
                        bottom: window.innerHeight - r.top + 8,
                      });
                    }
                  }}
                  title="Add another layer to your timeline"
                  className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Track</span>
                </button>
                {addTrackPos && (
                  <div
                    className="studio-card fixed w-48 rounded-2xl p-1.5 z-50"
                    style={{ left: addTrackPos.left, bottom: addTrackPos.bottom, boxShadow: 'var(--shadow-pop)' }}
                  >
                    {([
                      { type: 'overlay', label: 'Text & Stickers', icon: Type, color: 'var(--pigment-text)' },
                      { type: 'video', label: 'Overlay Video / Photo', icon: Film, color: 'var(--pigment-video)' },
                      { type: 'audio', label: 'Music / Audio', icon: Music, color: 'var(--pigment-audio)' },
                    ] as const).map(({ type, label, icon: Icon, color }) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          addTrack(type);
                          setAddTrackPos(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        <span style={{ color }}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] font-medium text-[var(--text-muted)] px-1">
                {sceneCount} scene{sceneCount === 1 ? '' : 's'} · {formatShortTime(totalDuration)}
              </span>
              <button
                type="button"
                disabled={!canSplit}
                onClick={() => splitAtPlayhead()}
                title="Split scene at red playhead (S)"
                className="flex h-7 items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2 text-xs font-bold text-[var(--accent-text)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-35 transition-colors"
              >
                <Scissors className="h-3.5 w-3.5" />
                <span>Split</span>
              </button>
              <button
                type="button"
                onClick={() => addMarker()}
                title="Add chapter bookmark at playhead (B)"
                className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
              >
                <BookmarkPlus className="h-3.5 w-3.5" style={{ color: 'var(--pigment-sticker)' }} />
                <span className="hidden sm:inline">Bookmark</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Zoom Controls (Tracks) + Collapse Deck Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          {timelineMode === 'tracks' && !timelineCollapsed && (
            <>
              <button
                type="button"
                onClick={() => setPxPerSecond(pxPerSecond / 1.25)}
                title="Zoom out timeline"
                aria-label="Zoom out"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                aria-label="Timeline zoom"
                className="edtr-range !w-20 hidden sm:block"
                min={16}
                max={240}
                step={2}
                value={pxPerSecond}
                onChange={(e) => setPxPerSecond(parseFloat(e.target.value))}
              />
              <button
                type="button"
                onClick={() => setPxPerSecond(pxPerSecond * 1.25)}
                title="Zoom in timeline"
                aria-label="Zoom in"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFitZoom}
                title="Fit entire video into view"
                className="flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              >
                <Maximize2 className="h-3 w-3" />
                Fit
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleTimelineCollapsed}
            title={timelineCollapsed ? 'Expand reel deck' : 'Collapse reel deck for a bigger preview'}
            aria-label={timelineCollapsed ? 'Expand deck' : 'Collapse deck'}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            {timelineCollapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Body: Storyboard Cards OR Multi-Track Timeline */}
      {!timelineCollapsed && timelineMode === 'storyboard' ? (
        <StoryboardView />
      ) : !timelineCollapsed ? (
      <div
        ref={scrollRef}
        className="relative flex-1 overflow-auto"
        onClick={() => selectClip(null)}
      >
        <div className="flex min-w-full" style={{ width: HEADER_W + timelineWidth }}>
          {/* Sticky Left Track Headers */}
          <div
            style={{ width: HEADER_W }}
            className="sticky left-0 z-30 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            {/* Corner spacer aligned with ruler */}
            <div
              style={{ height: RULER_H }}
              className="sticky top-0 z-10 flex items-center border-b border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
            >
              Layers
            </div>

            {project.tracks.map((track) => {
              const Icon = getTrackIcon(track.type);
              const canRemove = !(track.type === 'video' && videoTrackCount <= 1);
              return (
                <div
                  key={track.id}
                  style={{ height: TRACK_HEIGHTS[track.type] }}
                  className="group flex flex-col justify-center gap-1 border-b border-[var(--border-subtle)] px-2.5"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${getTrackAccent(track.type)}`} />
                    <span className="truncate text-[11px] font-bold text-[var(--text-primary)]" title={track.name}>
                      {track.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {track.type !== 'audio' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateTrack(track.id, { hidden: !track.hidden });
                        }}
                        title={track.hidden ? 'Show layer' : 'Hide layer'}
                        className={`flex h-5 w-5 items-center justify-center rounded ${
                          track.hidden
                            ? 'text-[var(--coral)] bg-[var(--coral-soft)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {track.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </button>
                    )}
                    {track.type !== 'overlay' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateTrack(track.id, { muted: !track.muted });
                        }}
                        title={track.muted ? 'Unmute track' : 'Mute track'}
                        className={`flex h-5 w-5 items-center justify-center rounded ${
                          track.muted
                            ? 'text-[var(--coral)] bg-[var(--coral-soft)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {track.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTrack(track.id, { locked: !track.locked });
                      }}
                      title={track.locked ? 'Unlock track' : 'Lock track'}
                      className={`flex h-5 w-5 items-center justify-center rounded ${
                        track.locked
                          ? 'text-amber-500 bg-amber-500/12'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {track.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    {canRemove && project.tracks.length > 3 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeTrack(track.id);
                        }}
                        title="Remove track"
                        className="ml-auto flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:bg-rose-500/10 hover:text-rose-500 transition-opacity"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Time Ruler & Clip Lanes */}
          <div ref={lanesRef} className="relative flex-1" style={{ width: timelineWidth }}>
            {/* Time Ruler */}
            <div
              style={{ height: RULER_H }}
              onPointerDown={startScrub}
              className="sticky top-0 z-20 cursor-ew-resize border-b border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]"
            >
              {ticks.map(({ t, major }) => (
                <div
                  key={t}
                  style={{ left: t * pxPerSecond }}
                  className="pointer-events-none absolute bottom-0 flex flex-col items-start"
                >
                  {major && (
                    <span className="mb-0.5 pl-1 font-mono text-[9.5px] font-medium text-[var(--text-muted)] tabular-nums">
                      {formatShortTime(t)}
                    </span>
                  )}
                  <span
                    className={`w-px ${major ? 'h-2.5 bg-[var(--border-strong)]' : 'h-1.5 bg-[var(--border-subtle)]'}`}
                  />
                </div>
              ))}

              {/* Chapter Markers / Bookmarks on Ruler */}
              {(project.markers ?? []).map((marker) => (
                <button
                  key={marker.id}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsPlaying(false);
                    setCurrentTime(marker.time, true);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    const next = window.prompt('Rename chapter bookmark:', marker.label);
                    if (next && next.trim()) updateMarker(marker.id, { label: next.trim() });
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    deleteMarker(marker.id);
                  }}
                  style={{ left: marker.time * pxPerSecond, backgroundColor: marker.color }}
                  title={`${marker.label} (${formatShortTime(marker.time)}) — Click to jump · Double-click to rename · Right-click to remove`}
                  className="absolute bottom-0.5 -translate-x-1/2 z-10 h-3.5 w-3 rounded-t-sm shadow-xs hover:scale-125 transition-transform"
                  aria-label={`Bookmark: ${marker.label}`}
                />
              ))}
            </div>

            {/* Track Lanes */}
            {project.tracks.map((track, idx) => {
              const trackClips = project.clips.filter((c) => c.trackId === track.id);
              const isHover = dragHoverTrackId === track.id;
              return (
                <div
                  key={track.id}
                  data-local-drop="true"
                  style={{ height: TRACK_HEIGHTS[track.type] }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'copy';
                    if (dragHoverTrackId !== track.id) setDragHoverTrackId(track.id);
                  }}
                  onDragLeave={() => {
                    if (dragHoverTrackId === track.id) setDragHoverTrackId(null);
                  }}
                  onDrop={(e) => handleTrackDrop(e, track)}
                  onPointerDown={(e) => {
                    if (e.target === e.currentTarget) {
                      selectClip(null);
                      startScrub(e);
                    }
                  }}
                  className={`relative border-b border-[var(--border-subtle)] transition-colors ${
                    isHover
                      ? 'bg-[var(--accent-soft)]/70'
                      : idx % 2 === 0
                        ? 'bg-[var(--bg-track)]'
                        : 'bg-[var(--bg-track-alt)]'
                  }`}
                >
                  {trackClips.length === 0 && project.clips.length === 0 && track.type === 'video' && (
                    <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[11px] font-medium text-[var(--text-muted)]">
                      Drop your videos, photos, or starter scenes here →
                    </div>
                  )}

                  {trackClips.map((clip) => (
                    <TimelineClip
                      key={clip.id}
                      clip={clip}
                      asset={clip.assetId ? assets[clip.assetId] : undefined}
                      pxPerSecond={pxPerSecond}
                      selected={clip.id === selectedClipId}
                      locked={track.locked}
                      dimmed={track.hidden || (track.muted && clip.kind === 'audio')}
                      onSelect={() => selectClip(clip.id)}
                      onStartMove={(e) => startMoveClip(e, clip)}
                      onStartTrim={(e, edge) => startTrimClip(e, clip, edge)}
                      onContextMenu={(e) => setContextMenu({ x: e.clientX, y: e.clientY, clipId: clip.id })}
                    />
                  ))}
                </div>
              );
            })}

            {/* Magnet Snap Guide Line */}
            {snapGuideTime !== null && (
              <div
                style={{ left: snapGuideTime * pxPerSecond }}
                className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[var(--accent)] shadow-[0_0_6px_var(--accent)]"
              />
            )}

            {/* Gliding Coral Playhead */}
            <div
              ref={playheadRef}
              style={{ transform: `translate3d(${playheadBus.get() * pxPerSecond}px, 0, 0)` }}
              className="pointer-events-none absolute inset-y-0 left-0 z-25 will-change-transform"
            >
              <div
                onPointerDown={startScrub}
                title="Drag to scrub through your video"
                className="pointer-events-auto -ml-[7px] mt-[2px] flex h-[15px] w-[14px] cursor-ew-resize items-center justify-center rounded-t-[4px] bg-[var(--coral)] shadow-md"
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%)' }}
              />
              <div className="-ml-px -mt-px h-full w-[2px] bg-[var(--coral)] shadow-[0_0_6px_rgba(255,99,77,0.55)]" />
            </div>
          </div>
        </div>
      </div>
      ) : null}

      {/* Right-click Clip Context Menu */}
      {contextMenu && activeContextClip && (
        <ClipContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          clip={activeContextClip}
          onClose={() => setContextMenu(null)}
        />
      )}
    </section>
  );
};
