import { beforeEach, describe, expect, it } from 'vitest';
import { CAPTION_STYLES, DEFAULT_VISUAL_STYLE } from '@/constants/presets';
import { STARTER_AUDIO, STARTER_SCENES } from '@/constants/starterMedia';
import { buildFilterString, computeCameraMotion } from '@/lib/compositor';
import { parseProjectBackup, serializeProjectBackup } from '@/lib/storage';
import { createTemplateProject, VIDEO_TEMPLATES } from '@/lib/templates';
import {
  closeTrackGaps,
  computeCropForRatio,
  getProjectDuration,
  rippleDeleteClip,
  snapTime,
  trimClipToPlayhead,
} from '@/lib/timeline';
import { playheadBus, useEditorStore } from '@/store/useEditorStore';
import type { Clip } from '@/types/editor';

const makeClip = (id: string, startTime: number, duration: number, trackId = 'v1'): Clip => ({
  id,
  trackId,
  kind: 'generated',
  name: id,
  startTime,
  duration,
  sourceStart: 0,
  speed: 1,
  visual: { ...DEFAULT_VISUAL_STYLE },
});

describe('timeline v2 operations', () => {
  it('ripple-deletes a clip and shifts trailing clips on the same track left', () => {
    const clips = [makeClip('a', 0, 3), makeClip('b', 3, 2), makeClip('c', 6, 3), makeClip('other', 5, 2, 'a1')];
    const next = rippleDeleteClip(clips, 'b');
    expect(next.map((c) => c.id)).toEqual(['a', 'c', 'other']);
    expect(next.find((c) => c.id === 'a')!.startTime).toBe(0);
    expect(next.find((c) => c.id === 'c')!.startTime).toBe(4);
    expect(next.find((c) => c.id === 'other')!.startTime).toBe(5);
  });

  it('closes gaps on a single track without disturbing other tracks', () => {
    const clips = [makeClip('a', 1.5, 2), makeClip('b', 6, 3), makeClip('c', 12, 1), makeClip('audio', 4, 5, 'a1')];
    const next = closeTrackGaps(clips, 'v1');
    expect(next.find((c) => c.id === 'a')!.startTime).toBe(0);
    expect(next.find((c) => c.id === 'b')!.startTime).toBe(2);
    expect(next.find((c) => c.id === 'c')!.startTime).toBe(5);
    expect(next.find((c) => c.id === 'audio')!.startTime).toBe(4);
  });

  it('trims a clip start or end to the playhead while updating sourceStart', () => {
    const clip: Clip = { ...makeClip('v', 2, 6), kind: 'video', sourceStart: 1, speed: 1, sourceDuration: 20 };
    const trimmedLeft = trimClipToPlayhead(clip, 4, 'left', [], false);
    expect(trimmedLeft).not.toBeNull();
    expect(trimmedLeft!.startTime).toBe(4);
    expect(trimmedLeft!.duration).toBe(4);
    expect(trimmedLeft!.sourceStart).toBe(3);

    const trimmedRight = trimClipToPlayhead(clip, 5.5, 'right', [], false);
    expect(trimmedRight).not.toBeNull();
    expect(trimmedRight!.startTime).toBe(2);
    expect(trimmedRight!.duration).toBe(3.5);
  });

  it('snaps to extraTargets such as chapter markers', () => {
    const res = snapTime(4.92, null, [], 0, 0.2, undefined, [5.0]);
    expect(res.time).toBe(5.0);
    expect(res.snappedTo).toBe(5.0);
  });

  it('computes symmetric crop rects for target aspect ratios', () => {
    const square = computeCropForRatio(16 / 9, 1);
    expect(square.top).toBe(0);
    expect(square.bottom).toBe(0);
    expect(square.left).toBeCloseTo(square.right, 4);
    expect(square.left).toBeGreaterThan(0.15);

    const wide = computeCropForRatio(9 / 16, 16 / 9);
    expect(wide.left).toBe(0);
    expect(wide.top).toBeGreaterThan(0.2);
  });
});

describe('compositor v2 helpers', () => {
  it('computes smooth camera motion across all motion presets', () => {
    const zStart = computeCameraMotion('zoom-in', 0.8, 0, 4, 1280, 720);
    const zEnd = computeCameraMotion('zoom-in', 0.8, 4, 4, 1280, 720);
    expect(zEnd.scale).toBeGreaterThan(zStart.scale);

    const zoStart = computeCameraMotion('zoom-out', 0.8, 0, 4, 1280, 720);
    const zoEnd = computeCameraMotion('zoom-out', 0.8, 4, 4, 1280, 720);
    expect(zoEnd.scale).toBeLessThan(zoStart.scale);

    const idle = computeCameraMotion('none', 1, 2, 4, 1280, 720);
    expect(idle).toEqual({ scale: 1, shiftX: 0, shiftY: 0 });
  });

  it('includes hue-rotate when visual.hue is non-zero', () => {
    const f = buildFilterString({ ...DEFAULT_VISUAL_STYLE, hue: 45 });
    expect(f).toContain('hue-rotate(45deg)');
  });
});

describe('templates & project backup', () => {
  it('builds every starter template with valid tracks, clips, and known starter assets', () => {
    const knownAssets = new Set([
      ...STARTER_SCENES.map((s) => `starter-scene-${s.id}`),
      ...STARTER_AUDIO.map((a) => `starter-audio-${a.id}`),
    ]);
    expect(VIDEO_TEMPLATES).toHaveLength(5);
    expect(STARTER_SCENES).toHaveLength(11);
    expect(STARTER_AUDIO).toHaveLength(8);

    for (const tpl of VIDEO_TEMPLATES) {
      const proj = createTemplateProject(tpl.id);
      expect(proj.aspectRatio).toBe(tpl.aspectRatio);
      expect(proj.tracks.length).toBeGreaterThanOrEqual(3);
      expect(proj.clips.length).toBeGreaterThan(0);
      expect(getProjectDuration(proj.clips)).toBeGreaterThan(0);
      const trackIds = new Set(proj.tracks.map((t) => t.id));
      for (const clip of proj.clips) {
        expect(trackIds.has(clip.trackId)).toBe(true);
        if (clip.assetId) expect(knownAssets.has(clip.assetId)).toBe(true);
      }
    }
  });

  it('round-trips a project backup JSON and rejects invalid backups', () => {
    const proj = createTemplateProject('quick-reel');
    const json = serializeProjectBackup(proj);
    const parsed = parseProjectBackup(json);
    expect(parsed.name).toBe(proj.name);
    expect(parsed.aspectRatio).toBe('9:16');
    expect(parsed.clips).toHaveLength(proj.clips.length);

    expect(() => parseProjectBackup('not json')).toThrow();
    expect(() => parseProjectBackup(JSON.stringify({ format: 'wrong' }))).toThrow();
  });
});

describe('editor store v2 actions', () => {
  beforeEach(() => {
    useEditorStore.getState().resetProject();
    useEditorStore.setState({ past: [], future: [], toasts: [] });
    playheadBus.set(0);
  });

  it('manages timeline markers', () => {
    const s = useEditorStore.getState();
    s.addMarker('Intro', 0);
    s.addMarker('Chorus', 8.5);
    const markers = useEditorStore.getState().project.markers ?? [];
    expect(markers).toHaveLength(2);

    useEditorStore.getState().updateMarker(markers[1].id, { label: 'Main Hook' });
    expect(useEditorStore.getState().project.markers?.[1].label).toBe('Main Hook');

    useEditorStore.getState().deleteMarker(markers[0].id);
    expect(useEditorStore.getState().project.markers).toHaveLength(1);
  });

  it('adds timed captions on a dedicated Captions track and restyles them together', () => {
    const count = useEditorStore.getState().addCaptionBatch(
      [
        { startTime: 0, endTime: 2, text: 'First' },
        { startTime: 2.1, endTime: 4, text: 'Second' },
      ],
      CAPTION_STYLES[0].style,
    );
    expect(count).toBe(2);
    const capTrack = useEditorStore.getState().project.tracks.find((t) => t.name === 'Captions');
    expect(capTrack).toBeDefined();

    useEditorStore.getState().applyStyleToAllCaptions(CAPTION_STYLES[1].style);
    const captions = useEditorStore.getState().project.clips.filter((c) => c.kind === 'text');
    expect(captions.every((c) => c.text?.color === CAPTION_STYLES[1].style.color)).toBe(true);
    expect(captions.map((c) => c.text?.content)).toEqual(['First', 'Second']);
  });

  it('moves clips up to a new overlay video track and applies looks/transitions to all clips', () => {
    const s = useEditorStore.getState();
    const c1 = s.addClipFromAsset('starter-scene-sunrise-hills')!;
    const c2 = s.addClipFromAsset('starter-scene-forest-mist')!;
    s.updateClipVisual(c1.id, { filterId: 'cinema', effectId: 'sparkle-dust' });
    s.applyLookToAll(c1.id);

    const updatedC2 = useEditorStore.getState().project.clips.find((c) => c.id === c2.id)!;
    expect(updatedC2.visual?.filterId).toBe('cinema');
    expect(updatedC2.visual?.effectId).toBe('sparkle-dust');

    useEditorStore.getState().applyTransitionToAll('in', { type: 'fade', duration: 0.5 });
    expect(useEditorStore.getState().project.clips.every((c) => c.transitionIn?.type === 'fade')).toBe(true);

    useEditorStore.getState().moveClipLayer(c2.id, 'up');
    expect(useEditorStore.getState().project.tracks.filter((t) => t.type === 'video')).toHaveLength(2);
  });

  it('lowers music volume while keeping short SFX untouched, and cycles preview controls', () => {
    const s = useEditorStore.getState();
    s.addClipFromAsset('starter-audio-upbeat-groove');
    s.addClipFromAsset('starter-audio-sfx-pop');
    s.balanceMusicForVoice();

    const music = useEditorStore.getState().project.clips.find((c) => c.assetId === 'starter-audio-upbeat-groove')!;
    const sfx = useEditorStore.getState().project.clips.find((c) => c.assetId === 'starter-audio-sfx-pop')!;
    expect(music.audio?.volume).toBeCloseTo(0.24, 2);
    expect(sfx.audio?.volume ?? 1).toBeGreaterThan(0.5);

    expect(useEditorStore.getState().loop).toBe(false);
    useEditorStore.getState().toggleLoop();
    expect(useEditorStore.getState().loop).toBe(true);

    expect(useEditorStore.getState().previewSpeed).toBe(1);
    useEditorStore.getState().cyclePreviewSpeed();
    expect(useEditorStore.getState().previewSpeed).toBe(1.5);

    useEditorStore.getState().toggleGrid();
    expect(useEditorStore.getState().showGrid).toBe(true);
  });

  it('reorders visual scenes cleanly in Storyboard mode with undo and toggles deck state', () => {
    const s = useEditorStore.getState();
    const a = s.addClipFromAsset('starter-scene-sunrise-hills')!;
    const b = s.addClipFromAsset('starter-scene-ocean-waves')!;
    const c = s.addClipFromAsset('starter-scene-forest-mist')!;

    expect(useEditorStore.getState().timelineMode).toBe('storyboard');
    useEditorStore.getState().reorderVisualClip(a.id, 'right');

    const ordered = [...useEditorStore.getState().project.clips]
      .sort((x, y) => x.startTime - y.startTime)
      .map((x) => x.id);
    expect(ordered).toEqual([b.id, a.id, c.id]);
    expect(useEditorStore.getState().project.clips.find((x) => x.id === b.id)!.startTime).toBe(0);
    expect(useEditorStore.getState().project.clips.find((x) => x.id === a.id)!.startTime).toBeCloseTo(b.duration, 3);

    useEditorStore.getState().undo();
    const undone = [...useEditorStore.getState().project.clips]
      .sort((x, y) => x.startTime - y.startTime)
      .map((x) => x.id);
    expect(undone).toEqual([a.id, b.id, c.id]);

    useEditorStore.getState().setTimelineMode('tracks');
    expect(useEditorStore.getState().timelineMode).toBe('tracks');
    useEditorStore.getState().toggleTimelineCollapsed();
    expect(useEditorStore.getState().timelineCollapsed).toBe(true);
    useEditorStore.getState().setTimelineMode('storyboard');
    expect(useEditorStore.getState().timelineCollapsed).toBe(false);
  });
});
