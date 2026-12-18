import { beforeEach, describe, expect, it } from 'vitest';
import { STICKER_TEMPLATES, TEXT_TEMPLATES } from '@/constants/presets';
import { getProjectDuration } from '@/lib/timeline';
import { playheadBus, useEditorStore } from '@/store/useEditorStore';

describe('editor store', () => {
  beforeEach(() => {
    useEditorStore.getState().resetProject();
    useEditorStore.setState({ past: [], future: [], toasts: [] });
    playheadBus.set(0);
  });

  it('loads the 12-second sample project and supports undo/redo', () => {
    const store = useEditorStore.getState();
    expect(store.project.clips).toHaveLength(0);

    store.loadSampleProject();
    const loaded = useEditorStore.getState();
    expect(loaded.project.name).toBe('Weekend Highlight');
    expect(loaded.project.clips.length).toBeGreaterThanOrEqual(8);
    expect(getProjectDuration(loaded.project.clips)).toBe(12);
    expect(loaded.past).toHaveLength(1);

    loaded.undo();
    expect(useEditorStore.getState().project.clips).toHaveLength(0);
    expect(useEditorStore.getState().future).toHaveLength(1);

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().project.clips.length).toBeGreaterThanOrEqual(8);
  });

  it('adds, splits, duplicates, and deletes clips cleanly', () => {
    const store = useEditorStore.getState();
    const clip = store.addClipFromAsset('starter-scene-sunrise-hills');
    expect(clip).not.toBeNull();
    expect(useEditorStore.getState().project.clips).toHaveLength(1);

    store.setCurrentTime(2, true);
    expect(useEditorStore.getState().splitAtPlayhead()).toBe(true);
    expect(useEditorStore.getState().project.clips).toHaveLength(2);

    const rightId = useEditorStore.getState().selectedClipId!;
    useEditorStore.getState().duplicateClip(rightId);
    expect(useEditorStore.getState().project.clips).toHaveLength(3);

    useEditorStore.getState().deleteClip(rightId);
    expect(useEditorStore.getState().project.clips).toHaveLength(2);
  });

  it('adds text and sticker overlays', () => {
    const store = useEditorStore.getState();
    const txt = store.addTextClip('Title', TEXT_TEMPLATES[0].style, 3);
    const stk = store.addStickerClip('Star', STICKER_TEMPLATES[1].defaultStyle, 2.5);
    const clips = useEditorStore.getState().project.clips;
    expect(clips.some((c) => c.id === txt.id && c.kind === 'text')).toBe(true);
    expect(clips.some((c) => c.id === stk.id && c.kind === 'sticker')).toBe(true);
  });

  it('coalesces continuous slider/drag edits inside a history group into one undo step', () => {
    const store = useEditorStore.getState();
    const clip = store.addClipFromAsset('starter-scene-ocean-waves')!;
    useEditorStore.setState({ past: [], future: [] });

    store.beginHistoryGroup('Scale clip');
    store.updateClipVisual(clip.id, { scale: 1.1 });
    store.updateClipVisual(clip.id, { scale: 1.25 });
    store.updateClipVisual(clip.id, { scale: 1.5 });
    store.endHistoryGroup();

    expect(useEditorStore.getState().past).toHaveLength(1);
    expect(useEditorStore.getState().project.clips[0].visual?.scale).toBe(1.5);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.clips[0].visual?.scale).toBe(1);
  });

  it('refuses to delete the last remaining video track', () => {
    const store = useEditorStore.getState();
    const videoTrack = store.project.tracks.find((t) => t.type === 'video')!;
    store.removeTrack(videoTrack.id);
    expect(useEditorStore.getState().project.tracks.some((t) => t.id === videoTrack.id)).toBe(true);

    store.addTrack('video');
    expect(useEditorStore.getState().project.tracks.filter((t) => t.type === 'video')).toHaveLength(2);
    useEditorStore.getState().removeTrack(videoTrack.id);
    expect(useEditorStore.getState().project.tracks.filter((t) => t.type === 'video')).toHaveLength(1);
  });
});
