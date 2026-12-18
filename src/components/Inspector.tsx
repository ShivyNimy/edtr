import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  Blend,
  Bold,
  Bookmark,
  BookmarkPlus,
  ChevronDown,
  Copy,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  Italic,
  Layers,
  Lightbulb,
  Music,
  Palette,
  RotateCcw,
  RotateCw,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Unlink,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ASPECT_RATIOS,
  BG_COLOR_SWATCHES,
  COLOR_SWATCHES,
  DEFAULT_AUDIO_STYLE,
  DEFAULT_CROP,
  DEFAULT_VISUAL_STYLE,
  FONT_OPTIONS,
  MASK_SHAPES,
  PIP_LAYOUTS,
  TEXT_ANIMATIONS,
  getDimensionsForAspect,
} from '@/constants/presets';
import { Slider } from '@/components/ui/Slider';
import { formatMarkersAsChapters } from '@/lib/srt';
import { formatShortTime } from '@/lib/time';
import { computeCropForRatio, getProjectDuration } from '@/lib/timeline';
import { useEditorStore } from '@/store/useEditorStore';
import type { Clip, TextAnimationType } from '@/types/editor';

const Section: React.FC<{
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, defaultOpen = true, action, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[var(--border-subtle)] pb-3.5 last:border-b-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left group"
          aria-expanded={open}
        >
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${
              open ? '' : '-rotate-90'
            }`}
          />
          <div className="min-w-0">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors">
              {title}
            </h3>
            {subtitle && !open && (
              <p className="truncate text-[10px] text-[var(--text-muted)] opacity-80">{subtitle}</p>
            )}
          </div>
        </button>
        {open && action}
      </div>
      {open && <div className="mt-3 space-y-3">{children}</div>}
    </div>
  );
};

const ColorRow: React.FC<{
  value: string;
  swatches: string[];
  onChange: (color: string) => void;
}> = ({ value, swatches, onChange }) => (
  <div className="flex flex-wrap items-center gap-1.5">
    {swatches.map((hex) => {
      const active = value.toLowerCase() === hex.toLowerCase();
      return (
        <button
          key={hex}
          type="button"
          onClick={() => onChange(hex)}
          aria-label={`Color ${hex}`}
          className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
            active ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-surface)] border-black/20' : 'border-black/15'
          }`}
          style={{ backgroundColor: hex }}
        />
      );
    })}
    <label
      title="Pick custom color"
      className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-[var(--border-strong)] bg-gradient-to-tr from-rose-400 via-amber-300 to-indigo-500 text-[10px] font-bold text-white"
    >
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  </div>
);

const PositionGrid: React.FC<{ onPick: (x: number, y: number) => void }> = ({ onPick }) => {
  const xs = [-0.28, 0, 0.28];
  const ys = [-0.32, 0, 0.32];
  return (
    <div className="grid grid-cols-3 gap-1 w-24">
      {ys.map((y, yi) =>
        xs.map((x, xi) => (
          <button
            key={`${xi}-${yi}`}
            type="button"
            onClick={() => onPick(x, y)}
            title="Snap position"
            className="flex h-6 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]" />
          </button>
        )),
      )}
    </div>
  );
};

const SPEED_PRESETS = [0.5, 1, 1.5, 2];

const KIND_META: Record<Clip['kind'], { label: string; icon: React.ComponentType<{ className?: string }>; pill: string }> = {
  video: { label: 'Video Clip', icon: Film, pill: 'bg-blue-500/12 text-blue-600 dark:text-blue-400' },
  image: { label: 'Photo', icon: ImageIcon, pill: 'bg-sky-500/12 text-sky-600 dark:text-sky-400' },
  generated: { label: 'Animated Scene', icon: Sparkles, pill: 'bg-[var(--accent-soft)] text-[var(--accent-text)]' },
  text: { label: 'Text', icon: Type, pill: 'bg-violet-500/12 text-violet-600 dark:text-violet-400' },
  sticker: { label: 'Sticker', icon: Shapes, pill: 'bg-amber-500/12 text-amber-600 dark:text-amber-400' },
  audio: { label: 'Audio', icon: Music, pill: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400' },
};

export const Inspector: React.FC = () => {
  const project = useEditorStore((s) => s.project);
  const assets = useEditorStore((s) => s.assets);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const inspectorOpen = useEditorStore((s) => s.inspectorOpen);
  const setInspectorOpen = useEditorStore((s) => s.setInspectorOpen);
  const mobileOpen = useEditorStore((s) => s.mobileInspectorOpen);
  const setMobileOpen = useEditorStore((s) => s.setMobileInspectorOpen);
  const setAspectRatio = useEditorStore((s) => s.setAspectRatio);
  const setBackgroundColor = useEditorStore((s) => s.setBackgroundColor);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const openLeftTab = useEditorStore((s) => s.openTab);
  const updateClip = useEditorStore((s) => s.updateClip);
  const updateClipVisual = useEditorStore((s) => s.updateClipVisual);
  const updateClipAudio = useEditorStore((s) => s.updateClipAudio);
  const updateClipText = useEditorStore((s) => s.updateClipText);
  const updateClipSticker = useEditorStore((s) => s.updateClipSticker);
  const moveClipLayer = useEditorStore((s) => s.moveClipLayer);
  const applyLookToAll = useEditorStore((s) => s.applyLookToAll);
  const addMarker = useEditorStore((s) => s.addMarker);
  const deleteMarker = useEditorStore((s) => s.deleteMarker);
  const trimClip = useEditorStore((s) => s.trimClip);
  const changeClipSpeed = useEditorStore((s) => s.changeClipSpeed);
  const duplicateClip = useEditorStore((s) => s.duplicateClip);
  const deleteClip = useEditorStore((s) => s.deleteClip);
  const detachAudio = useEditorStore((s) => s.detachAudio);
  const beginHistoryGroup = useEditorStore((s) => s.beginHistoryGroup);
  const endHistoryGroup = useEditorStore((s) => s.endHistoryGroup);
  const pushToast = useEditorStore((s) => s.pushToast);

  const clip = project.clips.find((c) => c.id === selectedClipId) ?? null;
  const markers = [...(project.markers ?? [])].sort((a, b) => a.time - b.time);
  const visualCount = project.clips.filter(
    (c) => c.kind === 'video' || c.kind === 'image' || c.kind === 'generated',
  ).length;

  if (!inspectorOpen && !mobileOpen) return null;

  const closeAll = () => {
    setInspectorOpen(false);
    setMobileOpen(false);
  };

  const wrapShell = (content: React.ReactNode) => (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-25 bg-black/25 backdrop-blur-[1px] lg:hidden"
          onClick={closeAll}
          aria-hidden="true"
        />
      )}
      <aside
        className={`studio-card animate-sheet-right ${
          mobileOpen ? 'fixed right-3 top-[106px] bottom-3 z-35 flex w-[280px]' : 'hidden'
        } ${
          inspectorOpen ? 'lg:static lg:z-20 lg:flex lg:h-full lg:w-[260px] xl:w-[278px]' : 'lg:hidden'
        } shrink-0 flex-col overflow-hidden rounded-2xl select-none`}
      >
        {content}
      </aside>
    </>
  );

  if (!clip) {
    const duration = getProjectDuration(project.clips);
    return wrapShell(
      <>
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
          <h2 className="font-display text-sm font-extrabold tracking-tight text-[var(--text-primary)]">Canvas Settings</h2>
          <button
            type="button"
            onClick={closeAll}
            title="Close card"
            aria-label="Close inspector"
            className="flex h-7 w-7 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          <Section title="Video Size">
            <div className="grid grid-cols-2 gap-1.5">
              {ASPECT_RATIOS.map((opt) => {
                const active = project.aspectRatio === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAspectRatio(opt.id)}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.label}</div>
                    <div className="truncate text-[10px] text-[var(--text-muted)]">{opt.hint}</div>
                  </button>
                );
              })}
            </div>
          </Section>

          <Section title="Background Color">
            <ColorRow value={project.backgroundColor} swatches={BG_COLOR_SWATCHES} onChange={setBackgroundColor} />
          </Section>

          <Section title="Summary">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[var(--bg-surface-soft)] p-2.5">
                <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">Length</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[var(--text-primary)]">
                  {formatShortTime(duration)}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface-soft)] p-2.5">
                <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">Clips</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[var(--text-primary)]">
                  {project.clips.length}
                </div>
              </div>
            </div>
          </Section>

          <Section
            title="Chapters & Bookmarks"
            subtitle={markers.length === 0 ? 'Mark moments for YouTube' : `${markers.length} saved`}
            defaultOpen={markers.length > 0}
            action={
              <button
                type="button"
                onClick={() => addMarker()}
                className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[var(--accent-text)] hover:underline"
              >
                <BookmarkPlus className="h-3 w-3" />
                Add
              </button>
            }
          >
            {markers.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                Press <kbd className="rounded border border-[var(--border-strong)] px-1 font-mono text-[10px]">B</kbd> on the timeline to drop a bookmark at the red line.
              </p>
            ) : (
              <div className="space-y-1.5">
                {markers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2 rounded-lg bg-[var(--bg-surface-soft)] px-2 py-1.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentTime(m.time, true);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left hover:text-[var(--accent-text)]"
                    >
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: m.color }} />
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">{formatShortTime(m.time)}</span>
                      <span className="truncate font-semibold text-[var(--text-primary)]">{m.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMarker(m.id)}
                      aria-label="Delete bookmark"
                      className="text-[var(--text-muted)] hover:text-rose-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(formatMarkersAsChapters(markers));
                    pushToast('Copied YouTube chapters!', 'success');
                  }}
                  className="flex h-7.5 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  <Bookmark className="h-3 w-3 text-amber-500" />
                  Copy YouTube Chapters
                </button>
              </div>
            )}
          </Section>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Quick Tips
            </div>
            <ul className="space-y-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              <li>1. Click any clip below to crop, add shapes, resize, or change speed.</li>
              <li>2. Use <strong>Templates</strong> or <strong>Captions</strong> on the left to build fast.</li>
              <li>
                3. Press <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1 font-mono text-[10px]">S</kbd> to split or <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1 font-mono text-[10px]">F</kbd> to freeze a frame.
              </li>
            </ul>
          </div>
        </div>
      </>,
    );
  }

  const meta = KIND_META[clip.kind];
  const KindIcon = meta.icon;

  return wrapShell(
    <>
      {/* Contextual Header with inline clip rename */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2.5">
        <div className="min-w-0 flex-1">
          <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${meta.pill}`}>
            <KindIcon className="h-3 w-3" />
            {meta.label}
          </span>
          <input
            type="text"
            aria-label="Clip name"
            maxLength={50}
            value={clip.name}
            onFocus={() => beginHistoryGroup('Rename clip')}
            onBlur={endHistoryGroup}
            onChange={(e) => updateClip(clip.id, { name: e.target.value })}
            className="mt-1 w-full truncate rounded-md border border-transparent bg-transparent px-0.5 text-xs font-bold text-[var(--text-primary)] outline-none hover:border-[var(--border-subtle)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface-soft)]"
          />
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => duplicateClip(clip.id)}
            title="Duplicate (Ctrl+D)"
            aria-label="Duplicate clip"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => deleteClip(clip.id)}
            title="Delete (Del)"
            aria-label="Delete clip"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={closeAll}
            title="Hide inspector"
            aria-label="Close inspector"
            className="flex h-7 w-7 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* VIDEO / IMAGE / GENERATED */}
        {(clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'generated') && (() => {
          const v = clip.visual ?? DEFAULT_VISUAL_STYLE;
          const a = clip.audio ?? DEFAULT_AUDIO_STYLE;
          const crop = v.crop ?? DEFAULT_CROP;
          const asset = clip.assetId ? assets[clip.assetId] : undefined;
          const projDims = getDimensionsForAspect(project.aspectRatio, 720);
          const sourceAspect =
            asset?.width && asset?.height ? asset.width / asset.height : projDims.width / projDims.height;
          const maxVidFade = Math.max(0.1, Math.min(4, Math.round(clip.duration * 5) / 10));
          return (
            <>
              <Section
                title="Size & Position"
                subtitle="Fit, zoom, rotate & flip"
                action={
                  <button
                    type="button"
                    onClick={() =>
                      updateClipVisual(
                        clip.id,
                        { x: 0, y: 0, scale: 1, rotation: 0, flipX: false, flipY: false, borderRadius: 0 },
                        'Reset transform',
                      )
                    }
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                }
              >
                {clip.kind !== 'generated' && (
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-1">
                    {([
                      { id: 'cover', label: 'Fill' },
                      { id: 'contain', label: 'Fit' },
                      { id: 'blur-fill', label: 'Blur Bars' },
                    ] as const).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => updateClipVisual(clip.id, { fit: mode.id }, `Set fit to ${mode.label}`)}
                        className={`rounded-lg py-1.5 text-[10.5px] font-bold transition-all ${
                          v.fit === mode.id
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                )}

                <Slider
                  label="Zoom / Scale"
                  value={Math.round(v.scale * 100)}
                  min={20}
                  max={250}
                  step={1}
                  defaultValue={100}
                  formatValue={(n) => `${n}%`}
                  onDragStart={() => beginHistoryGroup('Scale clip')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipVisual(clip.id, { scale: n / 100 })}
                />
                <Slider
                  label="Rotate"
                  value={Math.round(v.rotation)}
                  min={-180}
                  max={180}
                  step={1}
                  defaultValue={0}
                  formatValue={(n) => `${n}°`}
                  onDragStart={() => beginHistoryGroup('Rotate clip')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipVisual(clip.id, { rotation: n })}
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateClipVisual(clip.id, { rotation: ((v.rotation + 90 + 180) % 360) - 180 }, 'Rotate 90°')}
                    className="flex h-8 items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    90°
                  </button>
                  <button
                    type="button"
                    onClick={() => updateClipVisual(clip.id, { flipX: !v.flipX }, 'Flip horizontal')}
                    className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold ${
                      v.flipX
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                    Flip
                  </button>
                  <button
                    type="button"
                    onClick={() => updateClipVisual(clip.id, { flipY: !v.flipY }, 'Flip vertical')}
                    className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold ${
                      v.flipY
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <FlipVertical2 className="h-3.5 w-3.5" />
                    Flip
                  </button>
                </div>

                <Slider
                  label="Opacity"
                  value={Math.round(v.opacity * 100)}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={100}
                  formatValue={(n) => `${n}%`}
                  onDragStart={() => beginHistoryGroup('Change opacity')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipVisual(clip.id, { opacity: n / 100 })}
                />
                <Slider
                  label="Round Corners"
                  value={Math.round(v.borderRadius)}
                  min={0}
                  max={120}
                  step={2}
                  defaultValue={0}
                  formatValue={(n) => `${n}px`}
                  onDragStart={() => beginHistoryGroup('Round corners')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipVisual(clip.id, { borderRadius: n })}
                />
              </Section>

              <Section
                title="Crop & Shape"
                subtitle="Trim edges or cut into a circle, heart or star"
                defaultOpen={
                  (v.maskShape ?? 'none') !== 'none' ||
                  crop.top > 0 ||
                  crop.right > 0 ||
                  crop.bottom > 0 ||
                  crop.left > 0
                }
                action={
                  <button
                    type="button"
                    onClick={() =>
                      updateClipVisual(clip.id, { crop: { ...DEFAULT_CROP }, maskShape: 'none' }, 'Reset crop & shape')
                    }
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                }
              >
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)]">Cutout Shape</span>
                  <div className="grid grid-cols-3 gap-1">
                    {MASK_SHAPES.map((shape) => {
                      const active = (v.maskShape ?? 'none') === shape.id;
                      return (
                        <button
                          key={shape.id}
                          type="button"
                          onClick={() =>
                            updateClipVisual(clip.id, { maskShape: shape.id }, `Set shape: ${shape.name}`)
                          }
                          className={`rounded-lg border py-1.5 text-[10.5px] font-semibold transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {shape.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)]">Quick Crop Ratio</span>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: 'Free', ratio: null },
                      { label: '16:9', ratio: 16 / 9 },
                      { label: '1:1', ratio: 1 },
                      { label: '9:16', ratio: 9 / 16 },
                    ].map((r) => (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() =>
                          updateClipVisual(
                            clip.id,
                            {
                              crop: r.ratio ? computeCropForRatio(sourceAspect, r.ratio) : { ...DEFAULT_CROP },
                            },
                            `Crop ${r.label}`,
                          )
                        }
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] py-1 text-[10.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(['left', 'right', 'top', 'bottom'] as const).map((side) => (
                  <Slider
                    key={side}
                    label={`Crop ${side[0].toUpperCase()}${side.slice(1)}`}
                    value={Math.round(crop[side] * 100)}
                    min={0}
                    max={45}
                    step={1}
                    defaultValue={0}
                    formatValue={(n) => `${n}%`}
                    onDragStart={() => beginHistoryGroup('Crop clip')}
                    onDragEnd={endHistoryGroup}
                    onChange={(n) => updateClipVisual(clip.id, { crop: { ...crop, [side]: n / 100 } })}
                  />
                ))}
              </Section>

              <Section
                title="Layout & Layer"
                subtitle="Picture-in-Picture & split screen"
                defaultOpen={false}
              >
                <div className="grid grid-cols-2 gap-1.5">
                  {PIP_LAYOUTS.map((layout) => (
                    <button
                      key={layout.id}
                      type="button"
                      onClick={() => updateClipVisual(clip.id, layout.patch, `Layout: ${layout.name}`)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-1.5 text-[10.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
                    >
                      {layout.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => moveClipLayer(clip.id, 'up')}
                    className="flex h-8 items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <ArrowUpFromLine className="h-3.5 w-3.5" />
                    Float Above
                  </button>
                  <button
                    type="button"
                    onClick={() => moveClipLayer(clip.id, 'down')}
                    className="flex h-8 items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    Move Below
                  </button>
                </div>
              </Section>

              <Section title="Timing & Speed">
                {clip.kind === 'video' ? (
                  <>
                    <div className="grid grid-cols-4 gap-1">
                      {SPEED_PRESETS.map((sp) => {
                        const active = Math.abs(clip.speed - sp) < 0.02;
                        return (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => changeClipSpeed(clip.id, sp)}
                            className={`rounded-lg py-1.5 text-[11px] font-bold transition-all ${
                              active
                                ? 'bg-[var(--accent)] text-white'
                                : 'border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                            }`}
                          >
                            {sp}×
                          </button>
                        );
                      })}
                    </div>
                    <Slider
                      label="Custom Speed"
                      value={clip.speed}
                      min={0.25}
                      max={4}
                      step={0.05}
                      defaultValue={1}
                      formatValue={(n) => `${n.toFixed(2)}×`}
                      onDragStart={() => beginHistoryGroup('Change clip speed')}
                      onDragEnd={endHistoryGroup}
                      onChange={(n) => changeClipSpeed(clip.id, n)}
                    />
                  </>
                ) : (
                  <Slider
                    label="Show On Screen For"
                    value={clip.duration}
                    min={0.5}
                    max={20}
                    step={0.1}
                    defaultValue={4}
                    formatValue={(n) => `${n.toFixed(1)}s`}
                    onDragStart={() => beginHistoryGroup('Change clip length')}
                    onDragEnd={endHistoryGroup}
                    onChange={(n) => trimClip(clip.id, 'right', clip.startTime + n)}
                  />
                )}
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>Starts at {formatShortTime(clip.startTime)}</span>
                  <span>Length {formatShortTime(clip.duration)}</span>
                </div>
              </Section>

              {clip.kind === 'video' && (
                <Section title="Clip Audio">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateClipAudio(clip.id, { muted: !a.muted }, a.muted ? 'Unmute clip' : 'Mute clip')}
                      className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${
                        a.muted
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)]'
                      }`}
                    >
                      {a.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      {a.muted ? 'Muted' : 'Sound On'}
                    </button>
                    <button
                      type="button"
                      onClick={() => detachAudio(clip.id)}
                      className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                      title="Move this video's sound to the Audio track"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      Detach Audio
                    </button>
                  </div>
                  <Slider
                    label="Volume"
                    value={Math.round(a.volume * 100)}
                    min={0}
                    max={200}
                    step={5}
                    defaultValue={100}
                    disabled={a.muted}
                    formatValue={(n) => `${n}%`}
                    onDragStart={() => beginHistoryGroup('Change volume')}
                    onDragEnd={endHistoryGroup}
                    onChange={(n) => updateClipAudio(clip.id, { volume: n / 100 })}
                  />
                  <Slider
                    label="Fade In"
                    value={Math.min(a.fadeIn, maxVidFade)}
                    min={0}
                    max={maxVidFade}
                    step={0.1}
                    defaultValue={0}
                    disabled={a.muted}
                    formatValue={(n) => `${n.toFixed(1)}s`}
                    onDragStart={() => beginHistoryGroup('Change fade in')}
                    onDragEnd={endHistoryGroup}
                    onChange={(n) => updateClipAudio(clip.id, { fadeIn: n })}
                  />
                  <Slider
                    label="Fade Out"
                    value={Math.min(a.fadeOut, maxVidFade)}
                    min={0}
                    max={maxVidFade}
                    step={0.1}
                    defaultValue={0}
                    disabled={a.muted}
                    formatValue={(n) => `${n.toFixed(1)}s`}
                    onDragStart={() => beginHistoryGroup('Change fade out')}
                    onDragEnd={endHistoryGroup}
                    onChange={(n) => updateClipAudio(clip.id, { fadeOut: n })}
                  />
                </Section>
              )}

              <Section title="Look & Motion">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => openLeftTab('filters')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                  >
                    <Palette className="h-3.5 w-3.5" />
                    Looks & FX
                  </button>
                  <button
                    type="button"
                    onClick={() => openLeftTab('transitions')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                  >
                    <Blend className="h-3.5 w-3.5" />
                    Motion
                  </button>
                </div>
                {visualCount > 1 && (
                  <button
                    type="button"
                    onClick={() => applyLookToAll(clip.id)}
                    className="flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Copy Look to All Clips
                  </button>
                )}
              </Section>
            </>
          );
        })()}

        {/* TEXT CLIP */}
        {clip.kind === 'text' && clip.text && (() => {
          const t = clip.text;
          return (
            <>
              <Section title="Words">
                <textarea
                  rows={3}
                  value={t.content}
                  placeholder="Type your text…"
                  onFocus={() => beginHistoryGroup('Edit text')}
                  onBlur={endHistoryGroup}
                  onChange={(e) => updateClipText(clip.id, { content: e.target.value })}
                  className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </Section>

              <Section title="Font & Style">
                <div className="grid grid-cols-1 gap-1">
                  {FONT_OPTIONS.map((f) => {
                    const active = t.fontFamily === f.family;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateClipText(clip.id, { fontFamily: f.family }, `Change font to ${f.label}`)}
                        style={{ fontFamily: f.family }}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-bold'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <span>{f.label}</span>
                        <span className="opacity-70">{f.preview}</span>
                      </button>
                    );
                  })}
                </div>

                <Slider
                  label="Text Size"
                  value={t.fontSize}
                  min={22}
                  max={140}
                  step={2}
                  defaultValue={68}
                  formatValue={(n) => `${n}`}
                  onDragStart={() => beginHistoryGroup('Resize text')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipText(clip.id, { fontSize: n })}
                />

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateClipText(clip.id, { fontWeight: t.fontWeight >= 700 ? 500 : 800 }, 'Toggle bold')
                    }
                    title="Bold"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                      t.fontWeight >= 700
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateClipText(clip.id, { italic: !t.italic }, 'Toggle italic')}
                    title="Italic"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                      t.italic
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <div className="mx-1 h-5 w-px bg-[var(--border-subtle)]" />
                  {([
                    { id: 'left', icon: AlignLeft },
                    { id: 'center', icon: AlignCenter },
                    { id: 'right', icon: AlignRight },
                  ] as const).map(({ id, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateClipText(clip.id, { align: id }, 'Align text')}
                      title={`Align ${id}`}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                        t.align === id
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
              </Section>

              <Section title="Colors & Backdrop">
                <ColorRow
                  value={t.color}
                  swatches={COLOR_SWATCHES}
                  onChange={(color) => updateClipText(clip.id, { color }, 'Change text color')}
                />
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => updateClipText(clip.id, { backgroundEnabled: !t.backgroundEnabled }, 'Toggle text pill')}
                    className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                      t.backgroundEnabled
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Box
                  </button>
                  <button
                    type="button"
                    onClick={() => updateClipText(clip.id, { shadow: !t.shadow }, 'Toggle text shadow')}
                    className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                      t.shadow
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Shadow
                  </button>
                  <button
                    type="button"
                    onClick={() => updateClipText(clip.id, { stroke: !t.stroke }, 'Toggle text outline')}
                    className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                      t.stroke
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Outline
                  </button>
                </div>
                {t.backgroundEnabled && (
                  <div className="space-y-3 rounded-xl bg-[var(--bg-surface-soft)] p-2.5">
                    <ColorRow
                      value={t.backgroundColor}
                      swatches={COLOR_SWATCHES}
                      onChange={(backgroundColor) =>
                        updateClipText(clip.id, { backgroundColor }, 'Change box color')
                      }
                    />
                    <Slider
                      label="Box Opacity"
                      value={Math.round(t.backgroundOpacity * 100)}
                      min={15}
                      max={100}
                      step={5}
                      defaultValue={80}
                      formatValue={(n) => `${n}%`}
                      onDragStart={() => beginHistoryGroup('Change box opacity')}
                      onDragEnd={endHistoryGroup}
                      onChange={(n) => updateClipText(clip.id, { backgroundOpacity: n / 100 })}
                    />
                  </div>
                )}
              </Section>

              <Section title="Placement & Animation">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">Quick Snap</span>
                  <PositionGrid onPick={(x, y) => updateClipText(clip.id, { x, y }, 'Position text')} />
                </div>
                <Slider
                  label="Rotate"
                  value={Math.round(t.rotation)}
                  min={-45}
                  max={45}
                  step={1}
                  defaultValue={0}
                  formatValue={(n) => `${n}°`}
                  onDragStart={() => beginHistoryGroup('Rotate text')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipText(clip.id, { rotation: n })}
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    <span>Animate In</span>
                    <select
                      value={t.animationIn}
                      onChange={(e) =>
                        updateClipText(clip.id, { animationIn: e.target.value as TextAnimationType }, 'Change animation')
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                    >
                      {TEXT_ANIMATIONS.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    <span>Animate Out</span>
                    <select
                      value={t.animationOut}
                      onChange={(e) =>
                        updateClipText(clip.id, { animationOut: e.target.value as TextAnimationType }, 'Change animation')
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                    >
                      {TEXT_ANIMATIONS.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </Section>
            </>
          );
        })()}

        {/* STICKER CLIP */}
        {clip.kind === 'sticker' && clip.sticker && (() => {
          const st = clip.sticker;
          const hasLabel = st.stickerId === 'badge-pill' || st.stickerId === 'speech-bubble';
          return (
            <>
              {hasLabel && (
                <Section title="Label Text">
                  <input
                    type="text"
                    maxLength={24}
                    value={st.label ?? ''}
                    onFocus={() => beginHistoryGroup('Edit sticker label')}
                    onBlur={endHistoryGroup}
                    onChange={(e) => updateClipSticker(clip.id, { label: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </Section>
              )}

              <Section title="Colors">
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[var(--text-secondary)]">Main Color</span>
                    <ColorRow
                      value={st.color}
                      swatches={COLOR_SWATCHES}
                      onChange={(color) => updateClipSticker(clip.id, { color }, 'Change sticker color')}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[var(--text-secondary)]">Accent / Text</span>
                    <ColorRow
                      value={st.secondaryColor}
                      swatches={COLOR_SWATCHES}
                      onChange={(secondaryColor) =>
                        updateClipSticker(clip.id, { secondaryColor }, 'Change sticker accent')
                      }
                    />
                  </div>
                </div>
              </Section>

              <Section title="Size & Placement">
                <Slider
                  label="Size"
                  value={Math.round(st.scale * 100)}
                  min={25}
                  max={280}
                  step={5}
                  defaultValue={100}
                  formatValue={(n) => `${n}%`}
                  onDragStart={() => beginHistoryGroup('Resize sticker')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipSticker(clip.id, { scale: n / 100 })}
                />
                <Slider
                  label="Rotate"
                  value={Math.round(st.rotation)}
                  min={-180}
                  max={180}
                  step={1}
                  defaultValue={0}
                  formatValue={(n) => `${n}°`}
                  onDragStart={() => beginHistoryGroup('Rotate sticker')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipSticker(clip.id, { rotation: n })}
                />
                <Slider
                  label="Opacity"
                  value={Math.round(st.opacity * 100)}
                  min={0}
                  max={100}
                  step={5}
                  defaultValue={100}
                  formatValue={(n) => `${n}%`}
                  onDragStart={() => beginHistoryGroup('Change opacity')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipSticker(clip.id, { opacity: n / 100 })}
                />
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => updateClipSticker(clip.id, { flipX: !st.flipX }, 'Flip sticker')}
                    className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${
                      st.flipX
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)]'
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                    Flip
                  </button>
                  <PositionGrid onPick={(x, y) => updateClipSticker(clip.id, { x, y }, 'Position sticker')} />
                </div>
              </Section>

              <Section title="Animation">
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    <span>Animate In</span>
                    <select
                      value={st.animationIn}
                      onChange={(e) =>
                        updateClipSticker(clip.id, { animationIn: e.target.value as TextAnimationType }, 'Change animation')
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] outline-none"
                    >
                      {TEXT_ANIMATIONS.filter((a) => a.id !== 'typewriter').map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    <span>Animate Out</span>
                    <select
                      value={st.animationOut}
                      onChange={(e) =>
                        updateClipSticker(clip.id, { animationOut: e.target.value as TextAnimationType }, 'Change animation')
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] outline-none"
                    >
                      {TEXT_ANIMATIONS.filter((a) => a.id !== 'typewriter').map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </Section>
            </>
          );
        })()}

        {/* AUDIO CLIP */}
        {clip.kind === 'audio' && (() => {
          const a = clip.audio ?? DEFAULT_AUDIO_STYLE;
          const maxFade = Math.max(0.1, Math.min(4, Math.round(clip.duration * 5) / 10));
          return (
            <>
              <Section title="Volume & Fades">
                <button
                  type="button"
                  onClick={() => updateClipAudio(clip.id, { muted: !a.muted }, a.muted ? 'Unmute audio' : 'Mute audio')}
                  className={`flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold ${
                    a.muted
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)]'
                  }`}
                >
                  {a.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  {a.muted ? 'Audio Muted' : 'Audio Active'}
                </button>
                <Slider
                  label="Volume"
                  value={Math.round(a.volume * 100)}
                  min={0}
                  max={200}
                  step={5}
                  defaultValue={100}
                  disabled={a.muted}
                  formatValue={(n) => `${n}%`}
                  onDragStart={() => beginHistoryGroup('Change volume')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipAudio(clip.id, { volume: n / 100 })}
                />
                <Slider
                  label="Fade In"
                  value={Math.min(a.fadeIn, maxFade)}
                  min={0}
                  max={maxFade}
                  step={0.1}
                  defaultValue={0}
                  formatValue={(n) => `${n.toFixed(1)}s`}
                  onDragStart={() => beginHistoryGroup('Change fade in')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipAudio(clip.id, { fadeIn: n })}
                />
                <Slider
                  label="Fade Out"
                  value={Math.min(a.fadeOut, maxFade)}
                  min={0}
                  max={maxFade}
                  step={0.1}
                  defaultValue={0}
                  formatValue={(n) => `${n.toFixed(1)}s`}
                  onDragStart={() => beginHistoryGroup('Change fade out')}
                  onDragEnd={endHistoryGroup}
                  onChange={(n) => updateClipAudio(clip.id, { fadeOut: n })}
                />
              </Section>

              <Section title="Speed">
                <div className="grid grid-cols-4 gap-1">
                  {SPEED_PRESETS.map((sp) => {
                    const active = Math.abs(clip.speed - sp) < 0.02;
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => changeClipSpeed(clip.id, sp)}
                        className={`rounded-lg py-1.5 text-[11px] font-bold ${
                          active
                            ? 'bg-[var(--accent)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {sp}×
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>Starts at {formatShortTime(clip.startTime)}</span>
                  <span>Length {formatShortTime(clip.duration)}</span>
                </div>
              </Section>
            </>
          );
        })()}
      </div>
    </>,
  );
};
