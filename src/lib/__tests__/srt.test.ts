import { describe, expect, it } from 'vitest';
import {
  formatMarkersAsChapters,
  formatSrtTimestamp,
  parseSrt,
  scriptToCaptionCues,
  serializeClipsToSrt,
} from '@/lib/srt';
import { TEXT_TEMPLATES } from '@/constants/presets';
import type { Clip } from '@/types/editor';

describe('SRT, captions & chapters helpers', () => {
  it('formats timestamps as HH:MM:SS,mmm', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(65.432)).toBe('00:01:05,432');
    expect(formatSrtTimestamp(3661.05)).toBe('01:01:01,050');
    expect(formatSrtTimestamp(-5)).toBe('00:00:00,000');
  });

  it('parses valid SRT files including CRLF, dot decimals, and multiline text', () => {
    const raw = [
      '1',
      '00:00:00,500 --> 00:00:02,750',
      'Hello world!',
      '',
      '2',
      '00:00:03.000 --> 00:00:05.250',
      'Second line one',
      'Second line two',
      '',
      'invalid block',
      'no timestamp here',
    ].join('\r\n');

    const cues = parseSrt(raw);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toEqual({ startTime: 0.5, endTime: 2.75, text: 'Hello world!' });
    expect(cues[1]).toEqual({ startTime: 3, endTime: 5.25, text: 'Second line one\nSecond line two' });
  });

  it('serializes text clips sorted by time and honors onlyCaptions flag', () => {
    const baseText = { ...TEXT_TEMPLATES[0].style };
    const clips: Clip[] = [
      {
        id: 't2',
        trackId: 'tr',
        kind: 'text',
        name: 'Cap',
        startTime: 4,
        duration: 2,
        sourceStart: 0,
        speed: 1,
        text: { ...baseText, content: 'Caption two', isCaption: true },
      },
      {
        id: 't1',
        trackId: 'tr',
        kind: 'text',
        name: 'Title',
        startTime: 0.5,
        duration: 3,
        sourceStart: 0,
        speed: 1,
        text: { ...baseText, content: 'Big Title', isCaption: false },
      },
    ];

    const all = serializeClipsToSrt(clips, false);
    expect(all).toContain('Big Title');
    expect(all).toContain('Caption two');
    expect(all.indexOf('Big Title')).toBeLessThan(all.indexOf('Caption two'));

    const onlyCaps = serializeClipsToSrt(clips, true);
    expect(onlyCaps).not.toContain('Big Title');
    expect(onlyCaps).toContain('Caption two');
  });

  it('splits a script into timed caption cues with auto-pace or fixed duration', () => {
    const cues = scriptToCaptionCues('Hi!\nThis is a noticeably longer sentence with many words in it.', 1, {
      autoPace: true,
      gapSeconds: 0.1,
    });
    expect(cues.length).toBeGreaterThanOrEqual(2);
    expect(cues[0].startTime).toBe(1);
    expect(cues[1].startTime).toBeCloseTo(cues[0].endTime + 0.1, 3);
    for (const c of cues) {
      expect(c.endTime).toBeGreaterThan(c.startTime);
    }

    const fixed = scriptToCaptionCues('Line A\nLine B', 0, { autoPace: false, secondsPerLine: 2, gapSeconds: 0 });
    expect(fixed).toHaveLength(2);
    expect(fixed[0].endTime - fixed[0].startTime).toBeCloseTo(2, 3);
    expect(fixed[1].startTime).toBeCloseTo(2, 3);
  });

  it('formats timeline markers as sorted YouTube chapter lines', () => {
    const out = formatMarkersAsChapters([
      { id: 'm2', time: 125, label: 'Demo', color: '#fff' },
      { id: 'm1', time: 0, label: 'Intro', color: '#fff' },
      { id: 'm3', time: 3723, label: 'Wrap Up', color: '#fff' },
    ]);
    const lines = out.split('\n');
    expect(lines).toEqual(['00:00 Intro', '02:05 Demo', '1:02:03 Wrap Up']);
  });
});
