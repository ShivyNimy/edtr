import React, { useMemo, useState } from 'react';
import { Check, Layers, MousePointerClick, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { DEFAULT_VISUAL_STYLE, FILTER_PRESETS, OVERLAY_EFFECTS } from '@/constants/presets';
import { Slider } from '@/components/ui/Slider';
import { mediaManager } from '@/lib/mediaManager';
import { playheadBus, useEditorStore } from '@/store/useEditorStore';

export const FiltersPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<'color' | 'effects'>('color');
  const clips = useEditorStore((s) => s.project.clips);
  const assets = useEditorStore((s) => s.assets);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const selectClip = useEditorStore((s) => s.selectClip);
  const updateClipVisual = useEditorStore((s) => s.updateClipVisual);
  const applyLookToAll = useEditorStore((s) => s.applyLookToAll);
  const beginHistoryGroup = useEditorStore((s) => s.beginHistoryGroup);
  const endHistoryGroup = useEditorStore((s) => s.endHistoryGroup);
  const pushToast = useEditorStore((s) => s.pushToast);

  const selectedClip = clips.find(
    (c) => c.id === selectedClipId && (c.kind === 'video' || c.kind === 'image' || c.kind === 'generated'),
  );
  const visual = selectedClip?.visual ?? DEFAULT_VISUAL_STYLE;

  const sampleThumb = useMemo(() => {
    if (selectedClip?.assetId) {
      const asset = assets[selectedClip.assetId];
      if (asset?.thumbnail) return asset.thumbnail;
      if (asset?.generatorId) return mediaManager.getStarterSceneThumb(asset.generatorId);
    }
    return mediaManager.getStarterSceneThumb('sunrise-hills');
  }, [selectedClip, assets]);

  const visualClips = clips.filter((c) => c.kind === 'video' || c.kind === 'image' || c.kind === 'generated');

  const selectNearestVisual = () => {
    const t = playheadBus.get();
    const under = visualClips.find((c) => t >= c.startTime && t <= c.startTime + c.duration);
    if (under) selectClip(under.id);
    else if (visualClips[0]) selectClip(visualClips[0].id);
  };

  const handleAutoEnhance = () => {
    if (!selectedClip) return;
    updateClipVisual(
      selectedClip.id,
      { brightness: 0.05, contrast: 0.12, saturation: 0.18, temperature: 0.08, vignette: 0.18 },
      'Auto-enhance clip',
    );
    pushToast('Boosted clarity, warmth & contrast!', 'success');
  };

  const handleReset = () => {
    if (!selectedClip) return;
    updateClipVisual(
      selectedClip.id,
      {
        filterId: 'none',
        brightness: 0,
        contrast: 0,
        saturation: 0,
        blur: 0,
        hue: 0,
        temperature: 0,
        vignette: 0,
        grain: 0,
        letterbox: 0,
        effectId: 'none',
      },
      'Reset look',
    );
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
            Click any clip on the timeline to apply filters, adjust colors, or add sparkles & snow.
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
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs">
            <span className="truncate font-semibold text-[var(--accent-text)]">Styling: {selectedClip.name}</span>
            <button
              type="button"
              onClick={handleReset}
              className="ml-2 inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[var(--accent-text)] hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleAutoEnhance}
              className="flex h-8 items-center justify-center gap-1 rounded-xl bg-[var(--accent)] px-2 text-[11px] font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Auto-Enhance
            </button>
            <button
              type="button"
              disabled={visualClips.length <= 1}
              onClick={() => applyLookToAll(selectedClip.id)}
              className="flex h-8 items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40"
              title="Copy this filter & effect onto every video/photo clip"
            >
              <Layers className="h-3.5 w-3.5" />
              Apply to All
            </button>
          </div>
        </div>
      )}

      {/* Sub-tabs: Filters & Color vs Fun Effects */}
      <div className="grid grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-1">
        <button
          type="button"
          onClick={() => setSubTab('color')}
          className={`rounded-lg py-1.5 text-[11px] font-bold transition-all ${
            subTab === 'color'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Filters & Color
        </button>
        <button
          type="button"
          onClick={() => setSubTab('effects')}
          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition-all ${
            subTab === 'effects'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          Fun Effects
        </button>
      </div>

      {subTab === 'color' ? (
        <>
          <section className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">One-Click Looks</h3>
            <div className="grid grid-cols-3 gap-2">
              {FILTER_PRESETS.map((preset) => {
                const active = Boolean(selectedClip) && visual.filterId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!selectedClip}
                    onClick={() => {
                      if (selectedClip) {
                        updateClipVisual(selectedClip.id, { filterId: preset.id }, `Apply ${preset.name} filter`);
                      }
                    }}
                    className={`group flex flex-col overflow-hidden rounded-xl border text-center transition-all disabled:opacity-55 ${
                      active
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25'
                        : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1E1B18]">
                      {sampleThumb ? (
                        <img
                          src={sampleThumb}
                          alt={preset.name}
                          className="h-full w-full object-cover"
                          style={{ filter: preset.css || undefined }}
                          draggable={false}
                        />
                      ) : (
                        <div className="h-full w-full" style={{ background: preset.swatch }} />
                      )}
                      {active && (
                        <span className="absolute right-1 top-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    <span className="truncate px-1 py-1 text-[10px] font-semibold text-[var(--text-primary)] bg-[var(--bg-surface-soft)]">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Adjust Color</h3>
            <Slider
              label="Brightness"
              value={Math.round(visual.brightness * 100)}
              min={-50}
              max={50}
              step={1}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v}%`}
              onDragStart={() => beginHistoryGroup('Adjust brightness')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { brightness: v / 100 })}
            />
            <Slider
              label="Contrast"
              value={Math.round(visual.contrast * 100)}
              min={-50}
              max={50}
              step={1}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v}%`}
              onDragStart={() => beginHistoryGroup('Adjust contrast')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { contrast: v / 100 })}
            />
            <Slider
              label="Color Vibrance"
              value={Math.round(visual.saturation * 100)}
              min={-100}
              max={100}
              step={1}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v}%`}
              onDragStart={() => beginHistoryGroup('Adjust vibrance')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { saturation: v / 100 })}
            />
            <Slider
              label="Warmth"
              value={Math.round((visual.temperature ?? 0) * 100)}
              min={-50}
              max={50}
              step={1}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => (v === 0 ? 'Neutral' : v > 0 ? `Warm +${v}` : `Cool ${v}`)}
              onDragStart={() => beginHistoryGroup('Adjust warmth')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { temperature: v / 100 })}
            />
            <Slider
              label="Color Shift (Hue)"
              value={Math.round(visual.hue ?? 0)}
              min={-180}
              max={180}
              step={5}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => `${v}°`}
              onDragStart={() => beginHistoryGroup('Shift color hue')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { hue: v })}
            />
            <Slider
              label="Soft Blur"
              value={visual.blur}
              min={0}
              max={16}
              step={0.5}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => `${v.toFixed(1)}px`}
              onDragStart={() => beginHistoryGroup('Adjust blur')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { blur: v })}
            />
          </section>
        </>
      ) : (
        <>
          <section className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Animated Overlays
            </h3>
            <div className="space-y-1.5">
              {OVERLAY_EFFECTS.map((eff) => {
                const active = Boolean(selectedClip) && (visual.effectId ?? 'none') === eff.id;
                return (
                  <button
                    key={eff.id}
                    type="button"
                    disabled={!selectedClip}
                    onClick={() =>
                      selectedClip && updateClipVisual(selectedClip.id, { effectId: eff.id }, `Set effect: ${eff.name}`)
                    }
                    className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left transition-all disabled:opacity-55 ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span className="h-9 w-9 shrink-0 rounded-lg shadow-xs" style={{ background: eff.swatch }} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[var(--text-primary)]">{eff.name}</div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">{eff.description}</div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Cinema Finish</h3>
            <Slider
              label="Edge Vignette"
              value={Math.round((visual.vignette ?? 0) * 100)}
              min={0}
              max={100}
              step={5}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => `${v}%`}
              onDragStart={() => beginHistoryGroup('Adjust vignette')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { vignette: v / 100 })}
            />
            <Slider
              label="Film Grain"
              value={Math.round((visual.grain ?? 0) * 100)}
              min={0}
              max={50}
              step={2}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => `${v}%`}
              onDragStart={() => beginHistoryGroup('Adjust film grain')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { grain: v / 100 })}
            />
            <Slider
              label="Movie Bars"
              value={Math.round((visual.letterbox ?? 0) * 100)}
              min={0}
              max={100}
              step={10}
              defaultValue={0}
              disabled={!selectedClip}
              formatValue={(v) => (v === 0 ? 'Off' : `${v}%`)}
              onDragStart={() => beginHistoryGroup('Toggle movie bars')}
              onDragEnd={endHistoryGroup}
              onChange={(v) => selectedClip && updateClipVisual(selectedClip.id, { letterbox: v / 100 })}
            />
          </section>
        </>
      )}
    </div>
  );
};
