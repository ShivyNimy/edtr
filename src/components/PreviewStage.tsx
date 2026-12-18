import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Compass,
  Grid3x3,
  Maximize,
  Minimize,
  Monitor,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { QuickActionBar } from '@/components/QuickActionBar';
import { DEFAULT_VISUAL_STYLE, getDimensionsForAspect } from '@/constants/presets';
import { usePlaybackEngine } from '@/hooks/usePlaybackEngine';
import { captureFrameSnapshot } from '@/lib/exporter';
import { importMediaFiles } from '@/lib/importer';
import { VIDEO_TEMPLATES } from '@/lib/templates';
import { clamp, formatTimecode } from '@/lib/time';
import { getProjectDuration } from '@/lib/timeline';
import { latestHitBoxes, playheadBus, useEditorStore } from '@/store/useEditorStore';
import type { RenderedHitBox } from '@/types/editor';

function hitTestBox(px: number, py: number, box: RenderedHitBox): boolean {
  const dx = px - box.cx;
  const dy = py - box.cy;
  const rad = (-box.rotation * Math.PI) / 180;
  const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
  return Math.abs(rx) <= box.width / 2 + 8 && Math.abs(ry) <= box.height / 2 + 8;
}

export const PreviewStage: React.FC = () => {
  const aspectRatio = useEditorStore((s) => s.project.aspectRatio);
  const projectName = useEditorStore((s) => s.project.name);
  const clips = useEditorStore((s) => s.project.clips);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const editingTextClipId = useEditorStore((s) => s.editingTextClipId);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const currentTime = useEditorStore((s) => s.currentTime);
  const masterVolume = useEditorStore((s) => s.masterVolume);
  const masterMuted = useEditorStore((s) => s.masterMuted);
  const loop = useEditorStore((s) => s.loop);
  const previewSpeed = useEditorStore((s) => s.previewSpeed);
  const showGrid = useEditorStore((s) => s.showGrid);

  const selectClip = useEditorStore((s) => s.selectClip);
  const setEditingTextClipId = useEditorStore((s) => s.setEditingTextClipId);
  const togglePlay = useEditorStore((s) => s.togglePlay);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const setMasterVolume = useEditorStore((s) => s.setMasterVolume);
  const toggleMasterMute = useEditorStore((s) => s.toggleMasterMute);
  const toggleLoop = useEditorStore((s) => s.toggleLoop);
  const cyclePreviewSpeed = useEditorStore((s) => s.cyclePreviewSpeed);
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const loadTemplate = useEditorStore((s) => s.loadTemplate);
  const setRecordMode = useEditorStore((s) => s.setRecordMode);
  const startTour = useEditorStore((s) => s.startTour);
  const beginHistoryGroup = useEditorStore((s) => s.beginHistoryGroup);
  const endHistoryGroup = useEditorStore((s) => s.endHistoryGroup);
  const updateClipText = useEditorStore((s) => s.updateClipText);
  const updateClipSticker = useEditorStore((s) => s.updateClipSticker);
  const updateClipVisual = useEditorStore((s) => s.updateClipVisual);
  const pushToast = useEditorStore((s) => s.pushToast);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const timeDisplayRef = useRef<HTMLSpanElement>(null);

  const [stageSize, setStageSize] = useState({ width: 640, height: 360 });
  const [selectedBox, setSelectedBox] = useState<RenderedHitBox | null>(null);
  const [guides, setGuides] = useState<{ cx: boolean; cy: boolean }>({ cx: false, cy: false });
  const [rotatingAngle, setRotatingAngle] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasDims = useMemo(() => getDimensionsForAspect(aspectRatio, 720), [aspectRatio]);
  const totalDuration = useMemo(() => getProjectDuration(clips), [clips]);
  const isEmpty = clips.length === 0;

  const syncSelectedBox = useCallback(() => {
    const selId = useEditorStore.getState().selectedClipId;
    if (!selId) {
      setSelectedBox((prev) => (prev ? null : prev));
      return;
    }
    const found = latestHitBoxes.current.find((b) => b.clipId === selId) ?? null;
    setSelectedBox((prev) => {
      if (!prev && !found) return prev;
      if (
        prev &&
        found &&
        prev.clipId === found.clipId &&
        Math.abs(prev.cx - found.cx) < 0.5 &&
        Math.abs(prev.cy - found.cy) < 0.5 &&
        Math.abs(prev.width - found.width) < 0.5 &&
        Math.abs(prev.height - found.height) < 0.5 &&
        Math.abs(prev.rotation - found.rotation) < 0.2
      ) {
        return prev;
      }
      return found ? { ...found } : null;
    });
  }, []);

  usePlaybackEngine(canvasRef, syncSelectedBox);

  useEffect(() => {
    syncSelectedBox();
  }, [selectedClipId, syncSelectedBox]);

  // Smooth live timecode update from playheadBus
  useEffect(() => {
    const unsub = playheadBus.subscribe((t) => {
      if (timeDisplayRef.current) {
        timeDisplayRef.current.textContent = formatTimecode(t);
      }
    });
    return unsub;
  }, []);

  // Measure available stage area
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({ width: Math.max(200, rect.width - 48), height: Math.max(140, rect.height - 88) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const displaySize = useMemo(() => {
    const scale = Math.min(stageSize.width / canvasDims.width, stageSize.height / canvasDims.height);
    return {
      width: Math.max(120, Math.floor(canvasDims.width * scale)),
      height: Math.max(100, Math.floor(canvasDims.height * scale)),
      scale,
    };
  }, [stageSize, canvasDims]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * canvasDims.width,
      y: ((clientY - rect.top) / rect.height) * canvasDims.height,
    };
  };

  const startDragClip = (e: React.PointerEvent, clipId: string) => {
    const state = useEditorStore.getState();
    const clip = state.project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = state.project.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    e.preventDefault();
    setIsPlaying(false);
    const startPt = toCanvasCoords(e.clientX, e.clientY);
    const origX = clip.kind === 'text' ? clip.text!.x : clip.kind === 'sticker' ? clip.sticker!.x : (clip.visual ?? DEFAULT_VISUAL_STYLE).x;
    const origY = clip.kind === 'text' ? clip.text!.y : clip.kind === 'sticker' ? clip.sticker!.y : (clip.visual ?? DEFAULT_VISUAL_STYLE).y;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const pt = toCanvasCoords(ev.clientX, ev.clientY);
      const dx = (pt.x - startPt.x) / canvasDims.width;
      const dy = (pt.y - startPt.y) / canvasDims.height;
      if (!moved && Math.hypot(pt.x - startPt.x, pt.y - startPt.y) < 4) return;
      if (!moved) {
        moved = true;
        beginHistoryGroup('Move item on canvas');
      }

      let nx = clamp(origX + dx, -0.9, 0.9);
      let ny = clamp(origY + dy, -0.9, 0.9);
      const snapX = Math.abs(nx) < 0.018;
      const snapY = Math.abs(ny) < 0.018;
      if (snapX) nx = 0;
      if (snapY) ny = 0;
      setGuides({ cx: snapX, cy: snapY });

      if (clip.kind === 'text') updateClipText(clipId, { x: nx, y: ny });
      else if (clip.kind === 'sticker') updateClipSticker(clipId, { x: nx, y: ny });
      else updateClipVisual(clipId, { x: nx, y: ny });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setGuides({ cx: false, cy: false });
      if (moved) endHistoryGroup();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizeClip = (e: React.PointerEvent, clipId: string) => {
    e.stopPropagation();
    e.preventDefault();
    const state = useEditorStore.getState();
    const clip = state.project.clips.find((c) => c.id === clipId);
    const box = latestHitBoxes.current.find((b) => b.clipId === clipId);
    if (!clip || !box) return;

    setIsPlaying(false);
    const startPt = toCanvasCoords(e.clientX, e.clientY);
    const startDist = Math.max(12, Math.hypot(startPt.x - box.cx, startPt.y - box.cy));
    const origScale =
      clip.kind === 'text'
        ? clip.text!.scale
        : clip.kind === 'sticker'
          ? clip.sticker!.scale
          : (clip.visual ?? DEFAULT_VISUAL_STYLE).scale;

    beginHistoryGroup('Resize item');

    const onMove = (ev: PointerEvent) => {
      const pt = toCanvasCoords(ev.clientX, ev.clientY);
      const dist = Math.max(10, Math.hypot(pt.x - box.cx, pt.y - box.cy));
      const nextScale = clamp(Math.round((origScale * (dist / startDist)) * 100) / 100, 0.2, 4);
      if (clip.kind === 'text') updateClipText(clipId, { scale: nextScale });
      else if (clip.kind === 'sticker') updateClipSticker(clipId, { scale: nextScale });
      else updateClipVisual(clipId, { scale: nextScale });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      endHistoryGroup();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startRotateClip = (e: React.PointerEvent, clipId: string) => {
    e.stopPropagation();
    e.preventDefault();
    const state = useEditorStore.getState();
    const clip = state.project.clips.find((c) => c.id === clipId);
    const box = latestHitBoxes.current.find((b) => b.clipId === clipId);
    if (!clip || !box) return;

    setIsPlaying(false);
    const startPt = toCanvasCoords(e.clientX, e.clientY);
    const startAngle = Math.atan2(startPt.y - box.cy, startPt.x - box.cx);
    const origRot =
      clip.kind === 'text'
        ? clip.text!.rotation
        : clip.kind === 'sticker'
          ? clip.sticker!.rotation
          : (clip.visual ?? DEFAULT_VISUAL_STYLE).rotation;

    beginHistoryGroup('Rotate item');

    const onMove = (ev: PointerEvent) => {
      const pt = toCanvasCoords(ev.clientX, ev.clientY);
      const curAngle = Math.atan2(pt.y - box.cy, pt.x - box.cx);
      let deg = origRot + ((curAngle - startAngle) * 180) / Math.PI;
      // Normalize to -180..180
      deg = ((((deg + 180) % 360) + 360) % 360) - 180;
      if (!ev.shiftKey) {
        const snapped = Math.round(deg / 15) * 15;
        if (Math.abs(deg - snapped) < 4) deg = snapped;
      }
      deg = Math.round(deg);
      setRotatingAngle(deg);
      if (clip.kind === 'text') updateClipText(clipId, { rotation: deg });
      else if (clip.kind === 'sticker') updateClipSticker(clipId, { rotation: deg });
      else updateClipVisual(clipId, { rotation: deg });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setRotatingAngle(null);
      endHistoryGroup();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (isEmpty || editingTextClipId) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    // Prioritize overlays (text & sticker) before background video layers
    const boxes = [...latestHitBoxes.current].reverse();
    const overlayHit = boxes.find((b) => (b.kind === 'text' || b.kind === 'sticker') && hitTestBox(pt.x, pt.y, b));
    if (overlayHit) {
      selectClip(overlayHit.clipId);
      startDragClip(e, overlayHit.clipId);
      return;
    }
    const visualHit = boxes.find((b) => hitTestBox(pt.x, pt.y, b));
    if (visualHit) {
      selectClip(visualHit.clipId);
      // Only drag video/image if already scaled down or shifted (so beginners don't accidentally slide full-bleed background)
      const clip = useEditorStore.getState().project.clips.find((c) => c.id === visualHit.clipId);
      const v = clip?.visual;
      if (v && (v.scale < 0.99 || Math.abs(v.x) > 0.005 || Math.abs(v.y) > 0.005)) {
        startDragClip(e, visualHit.clipId);
      }
      return;
    }
    selectClip(null);
  };

  const handleCanvasDoubleClick = (e: React.PointerEvent | React.MouseEvent) => {
    if (isEmpty) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    const boxes = [...latestHitBoxes.current].reverse();
    const textHit = boxes.find((b) => b.kind === 'text' && hitTestBox(pt.x, pt.y, b));
    if (textHit) {
      setIsPlaying(false);
      selectClip(textHit.clipId);
      setEditingTextClipId(textHit.clipId);
    }
  };

  const handleSnapshot = () => {
    const state = useEditorStore.getState();
    const dataUrl = captureFrameSnapshot(state.project, state.assets, playheadBus.get(), 1080);
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(projectName || 'edtr').replace(/[^a-z0-9-_]+/gi, '_')}_frame.png`;
    a.click();
    pushToast('Saved current frame as PNG!', 'success');
  };

  const toggleFullscreen = () => {
    const el = canvasWrapRef.current?.parentElement;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const editingClip = editingTextClipId ? clips.find((c) => c.id === editingTextClipId) : null;
  const showSelectionBox =
    selectedBox &&
    !editingTextClipId &&
    (selectedBox.kind === 'text' ||
      selectedBox.kind === 'sticker' ||
      (() => {
        const c = clips.find((cl) => cl.id === selectedBox.clipId);
        return Boolean(c?.visual && (c.visual.scale < 0.99 || Math.abs(c.visual.x) > 0.01 || Math.abs(c.visual.y) > 0.01));
      })());

  return (
    <section className="flex min-w-0 flex-1 flex-col select-none overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,image/*,audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void importMediaFiles(e.target.files, true);
            e.target.value = '';
          }
        }}
      />

      {/* Open Cutting-Mat Cinema Stage */}
      <div
        ref={stageRef}
        data-tour="preview"
        className="relative flex flex-1 flex-col items-center justify-center gap-2.5 overflow-hidden px-4 py-1.5"
      >
        {/* Contextual floating plain-English action pill bar */}
        {!isEmpty && (
          <div className="flex h-8 w-full items-center justify-center shrink-0">
            {selectedClipId && !editingTextClipId ? (
              <QuickActionBar />
            ) : (
              <span className="truncate rounded-full bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--text-muted)] backdrop-blur-xs">
                Click any title or sticker to drag & rotate · Double-click text to edit
              </span>
            )}
          </div>
        )}

        {/* Viewfinder-bracketed Hero Cinema Frame */}
        <div
          className="relative transition-[width,height] duration-150"
          style={{ width: displaySize.width, height: displaySize.height }}
        >
          {/* Delicate cinematographer corner registration marks */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-2 -top-2 h-3 w-3 border-l-2 border-t-2 rounded-tl-[2px] transition-colors ${
              isPlaying ? 'border-[var(--accent)]' : 'border-[var(--border-strong)]'
            }`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -right-2 -top-2 h-3 w-3 border-r-2 border-t-2 rounded-tr-[2px] transition-colors ${
              isPlaying ? 'border-[var(--accent)]' : 'border-[var(--border-strong)]'
            }`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-2 -bottom-2 h-3 w-3 border-l-2 border-b-2 rounded-bl-[2px] transition-colors ${
              isPlaying ? 'border-[var(--accent)]' : 'border-[var(--border-strong)]'
            }`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -right-2 -bottom-2 h-3 w-3 border-r-2 border-b-2 rounded-br-[2px] transition-colors ${
              isPlaying ? 'border-[var(--accent)]' : 'border-[var(--border-strong)]'
            }`}
          />

        <div
          ref={canvasWrapRef}
          onPointerDown={handleCanvasPointerDown}
          onDoubleClick={handleCanvasDoubleClick}
          style={{
            boxShadow: '0 22px 54px rgba(18, 14, 9, 0.36), 0 0 0 1px rgba(25, 21, 16, 0.35)',
          }}
          className="relative h-full w-full overflow-hidden rounded-2xl bg-[#141210]"
        >
          <canvas
            ref={canvasRef}
            width={canvasDims.width}
            height={canvasDims.height}
            className="block h-full w-full"
          />

          {/* Optional Rule-of-Thirds alignment grid */}
          {showGrid && !isEmpty && (
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/30" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/30" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
              <div className="absolute inset-[8%] rounded-sm border border-dashed border-white/25" />
            </div>
          )}

          {/* Center alignment guides while dragging */}
          {guides.cx && (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--coral)]/90 shadow-[0_0_6px_rgba(255,99,77,0.8)]" />
          )}
          {guides.cy && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[var(--coral)]/90 shadow-[0_0_6px_rgba(255,99,77,0.8)]" />
          )}

          {/* Direct manipulation selection outline (rendered in unclipped wrapper below) */}

          {/* Inline text editor */}
          {editingClip?.text && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                left: `${(0.5 + editingClip.text.x) * 100}%`,
                top: `${(0.5 + editingClip.text.y) * 100}%`,
                transform: `translate(-50%, -50%) rotate(${editingClip.text.rotation}deg) scale(${editingClip.text.scale})`,
                maxWidth: `${editingClip.text.maxWidth * 100}%`,
              }}
              className="absolute z-20 min-w-[160px]"
            >
              <textarea
                autoFocus
                rows={Math.max(1, editingClip.text.content.split('\n').length)}
                value={editingClip.text.content}
                onFocus={() => beginHistoryGroup('Edit text')}
                onBlur={() => {
                  endHistoryGroup();
                  setEditingTextClipId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.currentTarget.blur();
                  }
                }}
                onChange={(e) => updateClipText(editingClip.id, { content: e.target.value })}
                style={{
                  fontFamily: editingClip.text.fontFamily,
                  fontWeight: editingClip.text.fontWeight,
                  fontStyle: editingClip.text.italic ? 'italic' : 'normal',
                  fontSize: `${Math.max(14, editingClip.text.fontSize * (Math.min(displaySize.width, displaySize.height) / 1080) * 1.15)}px`,
                  color: editingClip.text.color,
                  textAlign: editingClip.text.align,
                  backgroundColor: editingClip.text.backgroundEnabled
                    ? editingClip.text.backgroundColor
                    : 'rgba(15, 17, 23, 0.55)',
                  borderRadius: '10px',
                }}
                className="w-full resize-none border-2 border-[var(--accent)] px-3 py-1.5 leading-tight outline-none shadow-lg"
              />
              <div className="mt-1 text-center text-[10px] font-semibold text-white/80 drop-shadow">
                Click outside or press Esc to finish
              </div>
            </div>
          )}

          {/* Editorial Director's Slate empty state with 1-click templates */}
          {isEmpty && (
            <div className="absolute inset-0 flex flex-col bg-[#1A1714] overflow-hidden">
              <div className="clapper-stripe h-2 w-full shrink-0" aria-hidden="true" />
              <div className="flex flex-1 items-center justify-center overflow-y-auto px-5 py-4">
                <div className="w-full max-w-md text-center space-y-3">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#F5F0E6]/15 bg-[#F5F0E6]/6 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#D4CBB8]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E8502A]" />
                    REEL 01 · TAKE 01 · {aspectRatio}
                  </div>
                  <div className="space-y-1">
                    <h1 className="font-display text-xl sm:text-[26px] font-extrabold leading-[1.1] tracking-tight text-[#FBF9F4]">
                      Cut something{' '}
                      <span className="font-serif italic font-bold text-[#FF9A7C]">worth watching.</span>
                    </h1>
                    <p className="text-[11.5px] sm:text-xs text-[#B5AC9D] leading-relaxed">
                      Drop footage anywhere on the mat, record your screen, or open a starter reel below.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-tactile inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold"
                    >
                      <Upload className="h-3.5 w-3.5 stroke-[2.5]" />
                      Add Media
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecordMode('screen')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#F5F0E6]/22 bg-[#F5F0E6]/8 px-3.5 text-xs font-bold text-[#FBF9F4] hover:bg-[#F5F0E6]/16 transition-colors"
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      Record Screen
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {VIDEO_TEMPLATES.slice(0, 4).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => loadTemplate(tpl.id)}
                        className="group relative flex h-13 flex-col justify-between overflow-hidden rounded-xl border border-[#F5F0E6]/15 p-2 text-left hover:-translate-y-0.5 hover:border-[#F5F0E6]/55 transition-all"
                        style={{ background: tpl.gradient }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="rounded bg-black/50 px-1 font-mono text-[8.5px] font-bold text-[#FBF9F4]">
                            {tpl.aspectRatio}
                          </span>
                          <span className="font-mono text-[8.5px] font-semibold text-white/85 drop-shadow">
                            {tpl.duration}s
                          </span>
                        </div>
                        <span className="truncate font-display text-[11px] font-extrabold text-white drop-shadow">
                          {tpl.name}
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={startTour}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A99F8F] hover:text-[#FBF9F4] transition-colors"
                  >
                    <Compass className="h-3.5 w-3.5 text-[#FF9A7C]" />
                    First time here? Take the 20-second tour
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Unclipped direct-manipulation selection outline + corner resize + rotation handle */}
        {showSelectionBox && selectedBox && (
          <div className="pointer-events-none absolute inset-0 z-10">
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                startDragClip(e, selectedBox.clipId);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (selectedBox.kind === 'text') {
                  setIsPlaying(false);
                  setEditingTextClipId(selectedBox.clipId);
                }
              }}
              style={{
                left: `${(selectedBox.cx / canvasDims.width) * 100}%`,
                top: `${(selectedBox.cy / canvasDims.height) * 100}%`,
                width: `${(selectedBox.width / canvasDims.width) * 100}%`,
                height: `${(selectedBox.height / canvasDims.height) * 100}%`,
                transform: `translate(-50%, -50%) rotate(${selectedBox.rotation}deg)`,
              }}
              className="pointer-events-auto absolute cursor-move rounded-md border-2 border-[var(--accent)] shadow-[0_0_0_1px_rgba(255,255,255,0.65)]"
            >
              {/* Rotation handle stem + knob */}
              <div className="pointer-events-none absolute -top-6 left-1/2 h-6 w-0.5 -translate-x-1/2 bg-[var(--accent)]" />
              <button
                type="button"
                aria-label="Rotate"
                title="Drag to rotate (hold Shift for exact angle)"
                onPointerDown={(e) => startRotateClip(e, selectedBox.clipId)}
                className="absolute -top-9 left-1/2 flex h-5 w-5 -translate-x-1/2 cursor-grab active:cursor-grabbing items-center justify-center rounded-full border-2 border-[var(--accent)] bg-white text-[var(--accent)] shadow-sm hover:scale-115 transition-transform"
              >
                <RotateCw className="h-2.5 w-2.5" />
              </button>
              {rotatingAngle !== null && (
                <div
                  style={{ transform: `translate(-50%, 0) rotate(${-selectedBox.rotation}deg)` }}
                  className="pointer-events-none absolute -top-16 left-1/2 rounded-full bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow"
                >
                  {rotatingAngle}°
                </div>
              )}

              {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                <button
                  key={corner}
                  type="button"
                  aria-label="Resize"
                  onPointerDown={(e) => startResizeClip(e, selectedBox.clipId)}
                  className={`absolute h-3 w-3 rounded-full border-2 border-[var(--accent)] bg-white shadow-sm hover:scale-125 transition-transform ${
                    corner === 'nw'
                      ? '-left-1.5 -top-1.5 cursor-nwse-resize'
                      : corner === 'ne'
                        ? '-right-1.5 -top-1.5 cursor-nesw-resize'
                        : corner === 'sw'
                          ? '-left-1.5 -bottom-1.5 cursor-nesw-resize'
                          : '-right-1.5 -bottom-1.5 cursor-nwse-resize'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Floating Hardware Transport Capsule */}
      <div className="flex shrink-0 justify-center px-3 pt-1 pb-0.5">
        <div className="studio-card no-scrollbar flex h-11 max-w-full items-center gap-2 overflow-x-auto rounded-full px-3">
          {/* LED-style Timecode */}
          <div className="flex items-center gap-1.5 font-mono text-[11.5px] tabular-nums shrink-0 pr-1">
            <span
              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                isPlaying ? 'bg-[var(--accent)] animate-rec' : 'bg-[var(--border-strong)]'
              }`}
            />
            <span ref={timeDisplayRef} className="font-semibold text-[var(--text-primary)]">
              {formatTimecode(currentTime)}
            </span>
            <span className="text-[var(--text-muted)]">/</span>
            <span className="text-[var(--text-muted)]">{formatTimecode(totalDuration)}</span>
          </div>

          <span className="h-4 w-px bg-[var(--border-subtle)] shrink-0" />

          {/* Center Play Controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={isEmpty}
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(0, true);
              }}
              title="Jump to start (Home)"
              aria-label="Jump to start"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={isEmpty}
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(Math.max(0, playheadBus.get() - 1), true);
              }}
              title="Back 1 second (J)"
              aria-label="Back 1 second"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              disabled={isEmpty}
              onClick={togglePlay}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="btn-tactile mx-1 flex h-8 w-10 items-center justify-center rounded-full"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current ml-0.5" />}
            </button>

            <button
              type="button"
              disabled={isEmpty}
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(Math.min(totalDuration, playheadBus.get() + 1), true);
              }}
              title="Forward 1 second (L)"
              aria-label="Forward 1 second"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              disabled={isEmpty}
              onClick={toggleLoop}
              title={loop ? 'Loop playback: On' : 'Loop playback: Off'}
              aria-label="Toggle loop"
              aria-pressed={loop}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors disabled:opacity-30 ${
                loop
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              disabled={isEmpty}
              onClick={cyclePreviewSpeed}
              title="Change preview playback speed"
              className={`flex h-6.5 items-center justify-center rounded-full px-1.5 font-mono text-[10.5px] font-bold transition-colors disabled:opacity-30 ${
                previewSpeed !== 1
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              {previewSpeed}×
            </button>
          </div>

          <span className="h-4 w-px bg-[var(--border-subtle)] shrink-0" />

          {/* Right: Grid + Volume + Snapshot + Fullscreen */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleGrid}
              title="Toggle rule-of-thirds alignment grid (G)"
              aria-label="Toggle alignment grid"
              aria-pressed={showGrid}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                showGrid
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <Grid3x3 className="h-3.5 w-3.5" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMasterMute}
                title={masterMuted ? 'Unmute preview (M)' : 'Mute preview (M)'}
                aria-label={masterMuted ? 'Unmute' : 'Mute'}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
              >
                {masterMuted || masterVolume <= 0.01 ? (
                  <VolumeX className="h-3.5 w-3.5 text-[var(--coral)]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                type="range"
                aria-label="Preview volume"
                className="edtr-range !w-14"
                min={0}
                max={1}
                step={0.02}
                value={masterMuted ? 0 : masterVolume}
                onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
              />
            </div>

            <button
              type="button"
              disabled={isEmpty}
              onClick={handleSnapshot}
              title="Save current frame as PNG image"
              aria-label="Save frame snapshot"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
              aria-label="Toggle fullscreen"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
            >
              {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
