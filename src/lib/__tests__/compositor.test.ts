import { describe, expect, it } from 'vitest';
import { DEFAULT_AUDIO_STYLE, DEFAULT_VISUAL_STYLE, getDimensionsForAspect } from '@/constants/presets';
import {
  buildFilterString,
  computeAudioGain,
  computeOverlayAnimation,
  computeTransitionState,
} from '@/lib/compositor';
import type { Clip } from '@/types/editor';

describe('compositor helpers', () => {
  it('computes even pixel dimensions for every aspect ratio', () => {
    expect(getDimensionsForAspect('16:9', 720)).toEqual({ width: 1280, height: 720 });
    expect(getDimensionsForAspect('9:16', 1080)).toEqual({ width: 1080, height: 1920 });
    expect(getDimensionsForAspect('1:1', 720)).toEqual({ width: 720, height: 720 });
    const portrait = getDimensionsForAspect('4:5', 720);
    expect(portrait.width % 2).toBe(0);
    expect(portrait.height % 2).toBe(0);
    expect(portrait).toEqual({ width: 720, height: 900 });
  });

  it('builds CSS canvas filter strings accurately', () => {
    expect(buildFilterString(DEFAULT_VISUAL_STYLE)).toBe('none');
    const noir = buildFilterString({ ...DEFAULT_VISUAL_STYLE, filterId: 'noir', brightness: 0.2, blur: 3 });
    expect(noir).toContain('grayscale(1)');
    expect(noir).toContain('brightness(1.200)');
    expect(noir).toContain('blur(3.0px)');
  });

  it('computes fade and slide transitions at clip edges', () => {
    const clip: Clip = {
      id: 'c',
      trackId: 'tv',
      kind: 'generated',
      name: 'Scene',
      startTime: 0,
      duration: 4,
      sourceStart: 0,
      speed: 1,
      transitionIn: { type: 'fade', duration: 1 },
      transitionOut: { type: 'dip-black', duration: 1 },
    };
    expect(computeTransitionState(clip, 0, 1280, 720).alpha).toBe(0);
    expect(computeTransitionState(clip, 2, 1280, 720).alpha).toBe(1);
    expect(computeTransitionState(clip, 2, 1280, 720).dipBlackAlpha).toBe(0);
    expect(computeTransitionState(clip, 4, 1280, 720).dipBlackAlpha).toBe(1);
  });

  it('computes overlay typewriter and fade animations', () => {
    const start = computeOverlayAnimation('typewriter', 'fade', 1, 0.25, 4, 720);
    expect(start.typewriterProgress).toBeCloseTo(0.25);
    const mid = computeOverlayAnimation('typewriter', 'fade', 1, 2, 4, 720);
    expect(mid.typewriterProgress).toBe(1);
    expect(mid.alpha).toBe(1);
    const end = computeOverlayAnimation('typewriter', 'fade', 1, 4, 4, 720);
    expect(end.alpha).toBe(0);
  });

  it('computes audio gain with fades, mute, and master volume', () => {
    const clip: Clip = {
      id: 'a',
      trackId: 'ta',
      kind: 'audio',
      name: 'Music',
      startTime: 0,
      duration: 4,
      sourceStart: 0,
      speed: 1,
      audio: { ...DEFAULT_AUDIO_STYLE, volume: 0.8, fadeIn: 1, fadeOut: 1 },
    };
    expect(computeAudioGain(clip, 0, false, 1, false)).toBe(0);
    expect(computeAudioGain(clip, 0.5, false, 1, false)).toBeCloseTo(0.4);
    expect(computeAudioGain(clip, 2, false, 0.5, false)).toBeCloseTo(0.4);
    expect(computeAudioGain(clip, 3.5, false, 1, false)).toBeCloseTo(0.4);
    expect(computeAudioGain(clip, 2, true, 1, false)).toBe(0);
    expect(computeAudioGain(clip, 2, false, 1, true)).toBe(0);
  });
});
