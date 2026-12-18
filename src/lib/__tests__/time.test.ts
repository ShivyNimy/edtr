import { describe, expect, it } from 'vitest';
import {
  clamp,
  formatFileSize,
  formatShortTime,
  formatTimecode,
  getRulerTickConfig,
  roundTime,
} from '@/lib/time';

describe('time utilities', () => {
  it('formats timecodes cleanly with and without tenths', () => {
    expect(formatTimecode(0)).toBe('00:00.0');
    expect(formatTimecode(4.25)).toBe('00:04.2');
    expect(formatTimecode(65.9)).toBe('01:05.9');
    expect(formatTimecode(3661.4)).toBe('1:01:01.4');
    expect(formatTimecode(12.7, false)).toBe('00:12');
    expect(formatTimecode(-5)).toBe('00:00.0');
  });

  it('formats short human-friendly durations', () => {
    expect(formatShortTime(0)).toBe('0s');
    expect(formatShortTime(4)).toBe('4s');
    expect(formatShortTime(1.5)).toBe('1.5s');
    expect(formatShortTime(65)).toBe('1:05');
  });

  it('formats file sizes', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(5.4 * 1024 * 1024)).toBe('5.4 MB');
  });

  it('chooses sensible ruler tick steps across zoom levels', () => {
    const zoomedIn = getRulerTickConfig(200);
    const zoomedOut = getRulerTickConfig(20);
    expect(zoomedIn.majorStep).toBeLessThan(zoomedOut.majorStep);
    expect(zoomedIn.minorStep).toBeLessThan(zoomedIn.majorStep);
    expect(zoomedOut.minorStep).toBeLessThan(zoomedOut.majorStep);
  });

  it('clamps and rounds safely', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-2, 0, 10)).toBe(0);
    expect(clamp(99, 0, 10)).toBe(10);
    expect(clamp(Number.NaN, 2, 8)).toBe(2);
    expect(roundTime(1.23456)).toBe(1.235);
    expect(roundTime(-3)).toBe(0);
  });
});
