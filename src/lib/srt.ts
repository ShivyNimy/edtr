import { clamp, roundTime } from '@/lib/time';
import type { Clip, TimelineMarker } from '@/types/editor';

export interface CaptionCue {
  startTime: number;
  endTime: number;
  text: string;
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const mins = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function parseSrtTimestamp(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const s = parseInt(match[3], 10);
  const ms = parseInt(match[4].padEnd(3, '0'), 10);
  return roundTime(h * 3600 + m * 60 + s + ms / 1000);
}

/** Parse standard SubRip (.srt) text into sorted caption cues. */
export function parseSrt(content: string): CaptionCue[] {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: CaptionCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const [rawStart, rawEnd] = lines[timeLineIdx].split('-->');
    if (!rawStart || !rawEnd) continue;
    const startTime = parseSrtTimestamp(rawStart);
    const endTime = parseSrtTimestamp(rawEnd.trim().split(/\s+/)[0]);
    if (startTime === null || endTime === null || endTime <= startTime + 0.05) continue;
    const text = lines
      .slice(timeLineIdx + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (!text) continue;
    cues.push({ startTime, endTime, text });
  }

  return cues.sort((a, b) => a.startTime - b.startTime);
}

/** Export text/caption clips to valid .srt subtitle format. */
export function serializeClipsToSrt(clips: Clip[], onlyCaptions = false): string {
  const filtered = clips
    .filter((c) => c.kind === 'text' && c.text?.content.trim() && (!onlyCaptions || c.text.isCaption))
    .sort((a, b) => a.startTime - b.startTime);

  return filtered
    .map((clip, idx) => {
      const start = formatSrtTimestamp(clip.startTime);
      const end = formatSrtTimestamp(clip.startTime + clip.duration);
      return `${idx + 1}\n${start} --> ${end}\n${clip.text!.content.trim()}`;
    })
    .join('\n\n');
}

/**
 * Split a plain script into readable, comfortably timed caption cues.
 * Splits by blank lines/newlines first, and wraps long paragraphs into ~7-9 word chunks.
 */
export function scriptToCaptionCues(
  script: string,
  startAt = 0,
  options: { secondsPerLine?: number; autoPace?: boolean; gapSeconds?: number } = {},
): CaptionCue[] {
  const autoPace = options.autoPace ?? true;
  const fixedDur = clamp(options.secondsPerLine ?? 2.4, 0.6, 12);
  const gap = clamp(options.gapSeconds ?? 0.08, 0, 1);

  const rawLines = script
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const line of rawLines) {
    const words = line.split(/\s+/);
    if (words.length <= 10) {
      chunks.push(line);
      continue;
    }
    // Split long sentences smoothly into ~8-word caption bites
    for (let i = 0; i < words.length; i += 8) {
      chunks.push(words.slice(i, i + 8).join(' '));
    }
  }

  let cursor = Math.max(0, roundTime(startAt));
  return chunks.map((text) => {
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const dur = autoPace ? roundTime(clamp(0.9 + wordCount * 0.4, 1.4, 5.5)) : fixedDur;
    const cue: CaptionCue = {
      startTime: cursor,
      endTime: roundTime(cursor + dur),
      text,
    };
    cursor = roundTime(cursor + dur + gap);
    return cue;
  });
}

/** Format timeline markers as copy-pasteable YouTube chapter timestamps. */
export function formatMarkersAsChapters(markers: TimelineMarker[]): string {
  const sorted = [...markers].sort((a, b) => a.time - b.time);
  return sorted
    .map((m) => {
      const total = Math.max(0, Math.floor(m.time));
      const h = Math.floor(total / 3600);
      const mins = Math.floor((total % 3600) / 60);
      const secs = total % 60;
      const stamp =
        h > 0
          ? `${h}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
          : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      return `${stamp} ${m.label.trim() || 'Chapter'}`;
    })
    .join('\n');
}
