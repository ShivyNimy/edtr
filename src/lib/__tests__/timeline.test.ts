import { describe, expect, it } from 'vitest';
import { DEFAULT_AUDIO_STYLE, DEFAULT_VISUAL_STYLE, MIN_CLIP_DURATION } from '@/constants/presets';
import {
  createDefaultTracks,
  detachAudioFromClip,
  findAvailableStart,
  findSplittableClip,
  getProjectDuration,
  isClipCompatibleWithTrack,
  resolveTrackPlacement,
  setClipSpeed,
  snapTime,
  splitClipAtTime,
  trimClipLeft,
  trimClipRight,
} from '@/lib/timeline';
import type { Clip } from '@/types/editor';

function makeVideoClip(overrides: Partial<Clip> = {}): Clip {
  return {
    id: 'c1',
    trackId: 'track_video_1',
    kind: 'video',
    name: 'Clip 1',
    startTime: 0,
    duration: 10,
    sourceStart: 0,
    sourceDuration: 15,
    speed: 1,
    assetId: 'asset_1',
    visual: { ...DEFAULT_VISUAL_STYLE },
    audio: { ...DEFAULT_AUDIO_STYLE },
    ...overrides,
  };
}

describe('timeline operations', () => {
  it('checks track compatibility by clip kind', () => {
    expect(isClipCompatibleWithTrack('video', 'video')).toBe(true);
    expect(isClipCompatibleWithTrack('image', 'video')).toBe(true);
    expect(isClipCompatibleWithTrack('generated', 'video')).toBe(true);
    expect(isClipCompatibleWithTrack('text', 'overlay')).toBe(true);
    expect(isClipCompatibleWithTrack('sticker', 'overlay')).toBe(true);
    expect(isClipCompatibleWithTrack('audio', 'audio')).toBe(true);
    expect(isClipCompatibleWithTrack('audio', 'video')).toBe(false);
    expect(isClipCompatibleWithTrack('text', 'video')).toBe(false);
  });

  it('computes project duration', () => {
    expect(getProjectDuration([])).toBe(0);
    expect(
      getProjectDuration([
        makeVideoClip({ id: 'a', startTime: 0, duration: 4 }),
        makeVideoClip({ id: 'b', startTime: 5, duration: 6.5 }),
      ]),
    ).toBe(11.5);
  });

  it('finds first non-overlapping start time', () => {
    const clips = [
      makeVideoClip({ id: 'a', startTime: 0, duration: 4 }),
      makeVideoClip({ id: 'b', startTime: 6, duration: 3 }),
    ];
    expect(findAvailableStart(clips, 'track_video_1', 4, 2)).toBe(4);
    expect(findAvailableStart(clips, 'track_video_1', 4, 3)).toBe(9);
    expect(findAvailableStart(clips, 'track_video_1', 1, 2)).toBe(4);
  });

  it('snaps to zero, playhead, and other clip edges', () => {
    const other = makeVideoClip({ id: 'other', startTime: 5, duration: 4 });
    expect(snapTime(0.08, 2, [other], 12, 0.15)).toEqual({ time: 0, snappedTo: 0 });
    expect(snapTime(4.92, 2, [other], 12, 0.15)).toEqual({ time: 5, snappedTo: 5 });
    // Snap by clip end edge
    expect(snapTime(2.94, 2, [other], 12, 0.15)).toEqual({ time: 3, snappedTo: 5 });
    // Snap to playhead
    expect(snapTime(11.9, 2, [other], 12, 0.15)).toEqual({ time: 12, snappedTo: 12 });
    // No snap when outside threshold
    expect(snapTime(2.0, 1, [other], 12, 0.15)).toEqual({ time: 2, snappedTo: null });
  });

  it('prevents overlapping placement when moving clips', () => {
    const a = makeVideoClip({ id: 'a', startTime: 4, duration: 4 });
    const moving = makeVideoClip({ id: 'm', startTime: 0, duration: 2 });
    // Moving into [4, 8] from left snaps right before 4 -> 2
    expect(resolveTrackPlacement([a, moving], 'track_video_1', 3.5, 2, 'm')).toBe(2);
    // Moving near right side snaps after 8 -> 8
    expect(resolveTrackPlacement([a, moving], 'track_video_1', 7.2, 2, 'm')).toBe(8);
  });

  it('splits a clip accurately preserving sourceStart and clearing inner transitions', () => {
    const clip = makeVideoClip({
      startTime: 2,
      duration: 6,
      sourceStart: 1,
      speed: 1.5,
      transitionIn: { type: 'fade', duration: 0.5 },
      transitionOut: { type: 'dip-black', duration: 0.5 },
      audio: { volume: 0.8, muted: false, fadeIn: 0.5, fadeOut: 0.5 },
    });

    // Too close to edge -> null
    expect(splitClipAtTime(clip, 2.05)).toBeNull();
    expect(splitClipAtTime(clip, 7.95)).toBeNull();

    const result = splitClipAtTime(clip, 4);
    expect(result).not.toBeNull();
    const [left, right] = result!;
    expect(left.id).toBe(clip.id);
    expect(left.startTime).toBe(2);
    expect(left.duration).toBe(2);
    expect(left.transitionIn).toEqual({ type: 'fade', duration: 0.5 });
    expect(left.transitionOut).toBeUndefined();
    expect(left.audio?.fadeOut).toBe(0);

    expect(right.id).not.toBe(clip.id);
    expect(right.startTime).toBe(4);
    expect(right.duration).toBe(4);
    expect(right.sourceStart).toBe(4); // 1 + 2 * 1.5
    expect(right.transitionIn).toBeUndefined();
    expect(right.transitionOut).toEqual({ type: 'dip-black', duration: 0.5 });
    expect(right.audio?.fadeIn).toBe(0);
  });

  it('trims left and right respecting source bounds, min duration, and siblings', () => {
    const prev = makeVideoClip({ id: 'prev', startTime: 0, duration: 2 });
    const mid = makeVideoClip({ id: 'mid', startTime: 3, duration: 4, sourceStart: 2, sourceDuration: 8 });
    const next = makeVideoClip({ id: 'next', startTime: 10, duration: 3 });

    // Left trim stopped by prev sibling (2)
    const trimmedL = trimClipLeft(mid, 0.5, [prev, mid, next]);
    expect(trimmedL.startTime).toBe(2);
    expect(trimmedL.duration).toBe(5);
    expect(trimmedL.sourceStart).toBe(1);

    // Left trim clamped to min duration
    const tinyL = trimClipLeft(mid, 9, [prev, mid, next]);
    expect(tinyL.duration).toBe(MIN_CLIP_DURATION);

    // Right trim stopped by sourceDuration (sourceStart 2 -> max 6s span -> end 9)
    const trimmedR = trimClipRight(mid, 12, [prev, mid, next]);
    expect(trimmedR.duration).toBe(6);

    // Right trim stopped by closer next sibling
    const closerNext = makeVideoClip({ id: 'next', startTime: 8, duration: 2 });
    const trimmedRSib = trimClipRight(mid, 12, [prev, mid, closerNext]);
    expect(trimmedRSib.duration).toBe(5);
  });

  it('adjusts duration proportionally when changing speed', () => {
    const clip = makeVideoClip({ duration: 6, sourceStart: 0, sourceDuration: 12, speed: 1 });
    const faster = setClipSpeed(clip, 2, [clip]);
    expect(faster.speed).toBe(2);
    expect(faster.duration).toBe(3);

    const slower = setClipSpeed(clip, 0.5, [clip]);
    expect(slower.speed).toBe(0.5);
    expect(slower.duration).toBe(12);
  });

  it('detaches audio from a video clip and mutes the original video', () => {
    const clip = makeVideoClip({ startTime: 1, duration: 5, sourceStart: 0.5 });
    const detached = detachAudioFromClip(clip, 'track_audio_1', [clip]);
    expect(detached).not.toBeNull();
    expect(detached!.mutedVideo.audio?.muted).toBe(true);
    expect(detached!.audioClip.kind).toBe('audio');
    expect(detached!.audioClip.trackId).toBe('track_audio_1');
    expect(detached!.audioClip.startTime).toBe(1);
    expect(detached!.audioClip.sourceStart).toBe(0.5);
    expect(detached!.audioClip.audio?.muted).toBe(false);
  });

  it('finds splittable clip respecting selection and locked tracks', () => {
    const tracks = createDefaultTracks();
    tracks[1].locked = true; // lock video track
    const vid = makeVideoClip({ id: 'v', trackId: 'track_video_1', startTime: 0, duration: 5 });
    const txt: Clip = {
      id: 't',
      trackId: 'track_overlay_1',
      kind: 'text',
      name: 'Title',
      startTime: 1,
      duration: 4,
      sourceStart: 0,
      speed: 1,
    };
    expect(findSplittableClip([vid, txt], tracks, 2, 'v')?.id).toBe('t');
    tracks[1].locked = false;
    expect(findSplittableClip([vid, txt], tracks, 2, 'v')?.id).toBe('v');
    expect(findSplittableClip([vid, txt], tracks, 2, null)?.id).toBe('t'); // topmost track
  });
});
