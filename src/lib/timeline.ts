import { DEFAULT_AUDIO_STYLE, MIN_CLIP_DURATION } from '@/constants/presets';
import { createId } from '@/lib/id';
import { clamp, roundTime } from '@/lib/time';
import type { Clip, ClipKind, Project, Track, TrackType } from '@/types/editor';

export function getTrackTypeForClipKind(kind: ClipKind): TrackType {
  if (kind === 'text' || kind === 'sticker') return 'overlay';
  if (kind === 'audio') return 'audio';
  return 'video';
}

export function isClipCompatibleWithTrack(kind: ClipKind, trackType: TrackType): boolean {
  return getTrackTypeForClipKind(kind) === trackType;
}

export function getProjectDuration(clips: Clip[]): number {
  if (clips.length === 0) return 0;
  let maxEnd = 0;
  for (const clip of clips) {
    const end = clip.startTime + clip.duration;
    if (end > maxEnd) maxEnd = end;
  }
  return roundTime(maxEnd);
}

/** Find the end of the last clip on a given track (useful for appending). */
export function getTrackEndTime(clips: Clip[], trackId: string): number {
  let maxEnd = 0;
  for (const clip of clips) {
    if (clip.trackId === trackId) {
      maxEnd = Math.max(maxEnd, clip.startTime + clip.duration);
    }
  }
  return roundTime(maxEnd);
}

/** Find a non-overlapping start time on a track at or after preferredStart. */
export function findAvailableStart(
  clips: Clip[],
  trackId: string,
  preferredStart: number,
  duration: number,
  ignoreClipId?: string,
): number {
  const start0 = Math.max(0, roundTime(preferredStart));
  const others = clips
    .filter((c) => c.trackId === trackId && c.id !== ignoreClipId)
    .sort((a, b) => a.startTime - b.startTime);

  let candidate = start0;
  for (const other of others) {
    const otherEnd = other.startTime + other.duration;
    if (candidate + duration <= other.startTime + 0.001) {
      break;
    }
    if (candidate < otherEnd - 0.001) {
      candidate = otherEnd;
    }
  }
  return roundTime(candidate);
}

export interface SnapResult {
  time: number;
  snappedTo: number | null;
}

/** Snap a candidate clip start/end time against 0, playhead, and other clip edges. */
export function snapTime(
  candidateStart: number,
  clipDuration: number | null,
  clips: Clip[],
  playheadTime: number,
  thresholdSeconds: number,
  ignoreClipId?: string,
  extraTargets: number[] = [],
): SnapResult {
  const raw = Math.max(0, candidateStart);
  const targets = new Set<number>([0, roundTime(playheadTime)]);
  for (const t of extraTargets) targets.add(roundTime(t));
  for (const clip of clips) {
    if (clip.id === ignoreClipId) continue;
    targets.add(roundTime(clip.startTime));
    targets.add(roundTime(clip.startTime + clip.duration));
  }

  let bestDelta = thresholdSeconds + 1;
  let bestStart = raw;
  let snappedTo: number | null = null;

  for (const target of targets) {
    const deltaStart = Math.abs(raw - target);
    if (deltaStart <= thresholdSeconds && deltaStart < bestDelta) {
      bestDelta = deltaStart;
      bestStart = target;
      snappedTo = target;
    }
    if (clipDuration !== null) {
      const candidateEnd = raw + clipDuration;
      const deltaEnd = Math.abs(candidateEnd - target);
      if (deltaEnd <= thresholdSeconds && deltaEnd < bestDelta && target - clipDuration >= 0) {
        bestDelta = deltaEnd;
        bestStart = target - clipDuration;
        snappedTo = target;
      }
    }
  }

  return {
    time: roundTime(Math.max(0, bestStart)),
    snappedTo,
  };
}

/** Prevent overlap against sibling clips on the same track while moving. */
export function resolveTrackPlacement(
  clips: Clip[],
  trackId: string,
  desiredStart: number,
  duration: number,
  movingClipId: string,
): number {
  const start = Math.max(0, roundTime(desiredStart));
  const siblings = clips
    .filter((c) => c.trackId === trackId && c.id !== movingClipId)
    .sort((a, b) => a.startTime - b.startTime);

  const overlaps = (pos: number) =>
    siblings.some((s) => pos < s.startTime + s.duration - 0.001 && pos + duration > s.startTime + 0.001);

  if (!overlaps(start)) return start;

  // Try snapping cleanly to the nearest non-overlapping edge (before or after overlapping sibling)
  const candidates: number[] = [];
  for (const s of siblings) {
    const before = roundTime(s.startTime - duration);
    if (before >= 0 && !overlaps(before)) candidates.push(before);
    const after = roundTime(s.startTime + s.duration);
    if (!overlaps(after)) candidates.push(after);
  }

  if (candidates.length === 0) return start;
  candidates.sort((a, b) => Math.abs(a - start) - Math.abs(b - start));
  return candidates[0];
}

/** Split a clip at the given timeline time. Returns [left, right] or null if out of bounds. */
export function splitClipAtTime(clip: Clip, splitTime: number): [Clip, Clip] | null {
  const minSplit = clip.startTime + MIN_CLIP_DURATION;
  const maxSplit = clip.startTime + clip.duration - MIN_CLIP_DURATION;
  if (splitTime < minSplit - 1e-6 || splitTime > maxSplit + 1e-6) {
    return null;
  }

  const clampedSplit = roundTime(clamp(splitTime, minSplit, maxSplit));
  const leftDuration = roundTime(clampedSplit - clip.startTime);
  const rightDuration = roundTime(clip.duration - leftDuration);
  const speed = clip.speed || 1;

  const left: Clip = {
    ...clip,
    duration: leftDuration,
    transitionOut: undefined,
    audio: clip.audio ? { ...clip.audio, fadeOut: 0 } : undefined,
  };

  const right: Clip = {
    ...structuredClone(clip),
    id: createId('clip'),
    startTime: clampedSplit,
    duration: rightDuration,
    sourceStart: roundTime(clip.sourceStart + leftDuration * speed),
    transitionIn: undefined,
    audio: clip.audio ? { ...clip.audio, fadeIn: 0 } : undefined,
  };

  return [left, right];
}

/** Compute updated left-trimmed clip bounds. */
export function trimClipLeft(clip: Clip, newStartTime: number, siblings: Clip[]): Clip {
  const speed = clip.speed || 1;
  const clipEnd = clip.startTime + clip.duration;
  const maxStart = clipEnd - MIN_CLIP_DURATION;

  let minStart = 0;
  // Cannot trim left past sourceStart = 0 for finite media
  if (clip.sourceDuration !== undefined) {
    minStart = Math.max(minStart, clip.startTime - clip.sourceStart / speed);
  }
  // Cannot overlap previous sibling on same track
  for (const s of siblings) {
    if (s.trackId === clip.trackId && s.id !== clip.id && s.startTime + s.duration <= clip.startTime + 0.002) {
      minStart = Math.max(minStart, s.startTime + s.duration);
    }
  }

  const clampedStart = roundTime(clamp(newStartTime, minStart, maxStart));
  const delta = clampedStart - clip.startTime;
  const nextSourceStart =
    clip.sourceDuration !== undefined ? roundTime(Math.max(0, clip.sourceStart + delta * speed)) : clip.sourceStart;

  return {
    ...clip,
    startTime: clampedStart,
    duration: roundTime(clipEnd - clampedStart),
    sourceStart: nextSourceStart,
  };
}

/** Compute updated right-trimmed clip bounds. */
export function trimClipRight(clip: Clip, newEndTime: number, siblings: Clip[]): Clip {
  const speed = clip.speed || 1;
  const minEnd = clip.startTime + MIN_CLIP_DURATION;

  let maxEnd = Number.POSITIVE_INFINITY;
  if (clip.sourceDuration !== undefined) {
    const remainingSource = Math.max(0, clip.sourceDuration - clip.sourceStart);
    maxEnd = Math.min(maxEnd, clip.startTime + remainingSource / speed);
  }
  for (const s of siblings) {
    if (s.trackId === clip.trackId && s.id !== clip.id && s.startTime >= clip.startTime + clip.duration - 0.002) {
      maxEnd = Math.min(maxEnd, s.startTime);
    }
  }

  const clampedEnd = roundTime(clamp(newEndTime, minEnd, maxEnd));
  return {
    ...clip,
    duration: roundTime(clampedEnd - clip.startTime),
  };
}

/** Adjust a clip's playback speed while keeping timeline duration synced to available source. */
export function setClipSpeed(clip: Clip, nextSpeed: number, siblings: Clip[]): Clip {
  const speed = clamp(Math.round(nextSpeed * 100) / 100, 0.25, 4);
  const oldSpeed = clip.speed || 1;
  if (clip.sourceDuration === undefined) {
    return { ...clip, speed };
  }

  const sourceSpan = clip.duration * oldSpeed;
  let desiredDuration = Math.max(MIN_CLIP_DURATION, sourceSpan / speed);
  const maxFromSource = Math.max(MIN_CLIP_DURATION, (clip.sourceDuration - clip.sourceStart) / speed);
  desiredDuration = Math.min(desiredDuration, maxFromSource);

  // Stop before next sibling on the same track
  for (const s of siblings) {
    if (s.trackId === clip.trackId && s.id !== clip.id && s.startTime >= clip.startTime + clip.duration - 0.002) {
      desiredDuration = Math.min(desiredDuration, Math.max(MIN_CLIP_DURATION, s.startTime - clip.startTime));
    }
  }

  return {
    ...clip,
    speed,
    duration: roundTime(desiredDuration),
  };
}

/** Create a detached audio clip matching a video clip, muting the original video clip. */
export function detachAudioFromClip(
  clip: Clip,
  audioTrackId: string,
  allClips: Clip[],
): { mutedVideo: Clip; audioClip: Clip } | null {
  if (clip.kind !== 'video' || !clip.assetId) return null;

  const start = findAvailableStart(allClips, audioTrackId, clip.startTime, clip.duration);
  const mutedVideo: Clip = {
    ...clip,
    audio: {
      ...(clip.audio ?? DEFAULT_AUDIO_STYLE),
      muted: true,
    },
  };
  const audioClip: Clip = {
    id: createId('clip'),
    trackId: audioTrackId,
    kind: 'audio',
    name: `${clip.name} (Audio)`,
    startTime: start,
    duration: clip.duration,
    sourceStart: clip.sourceStart,
    sourceDuration: clip.sourceDuration,
    speed: clip.speed,
    assetId: clip.assetId,
    audio: {
      ...(clip.audio ?? DEFAULT_AUDIO_STYLE),
      muted: false,
    },
  };
  return { mutedVideo, audioClip };
}

/** Find a clip to split at time (prefers selected clip if playhead sits inside it, otherwise topmost active clip). */
export function findSplittableClip(
  clips: Clip[],
  tracks: Track[],
  time: number,
  selectedClipId: string | null,
): Clip | null {
  const lockedTrackIds = new Set(tracks.filter((t) => t.locked).map((t) => t.id));
  const canSplit = (c: Clip) =>
    !lockedTrackIds.has(c.trackId) &&
    time >= c.startTime + MIN_CLIP_DURATION - 1e-6 &&
    time <= c.startTime + c.duration - MIN_CLIP_DURATION + 1e-6;

  if (selectedClipId) {
    const selected = clips.find((c) => c.id === selectedClipId);
    if (selected && canSplit(selected)) return selected;
  }

  for (const track of tracks) {
    if (track.locked) continue;
    const match = clips.find((c) => c.trackId === track.id && canSplit(c));
    if (match) return match;
  }
  return null;
}

export function createDefaultTracks(): Track[] {
  return [
    { id: 'track_overlay_1', name: 'Text & Stickers', type: 'overlay', muted: false, hidden: false, locked: false },
    { id: 'track_video_1', name: 'Video', type: 'video', muted: false, hidden: false, locked: false },
    { id: 'track_audio_1', name: 'Audio', type: 'audio', muted: false, hidden: false, locked: false },
  ];
}

export function createEmptyProject(name = 'My First Video'): Project {
  return {
    id: createId('proj'),
    name,
    aspectRatio: '16:9',
    backgroundColor: '#0F1117',
    tracks: createDefaultTracks(),
    clips: [],
    markers: [],
    updatedAt: Date.now(),
  };
}

/** Delete a clip and slide all later clips on the same track left to close the gap. */
export function rippleDeleteClip(clips: Clip[], clipId: string): Clip[] {
  const target = clips.find((c) => c.id === clipId);
  if (!target) return clips;
  const shift = target.duration;
  const targetEnd = target.startTime + target.duration;
  return clips
    .filter((c) => c.id !== clipId)
    .map((c) => {
      if (c.trackId === target.trackId && c.startTime >= targetEnd - 0.002) {
        return { ...c, startTime: roundTime(Math.max(0, c.startTime - shift)) };
      }
      return c;
    });
}

/** Pack every clip on a given track tightly from 0s with zero gaps, preserving order. */
export function closeTrackGaps(clips: Clip[], trackId: string): Clip[] {
  const trackClips = clips.filter((c) => c.trackId === trackId).sort((a, b) => a.startTime - b.startTime);
  const newStarts = new Map<string, number>();
  let cursor = 0;
  for (const c of trackClips) {
    newStarts.set(c.id, roundTime(cursor));
    cursor += c.duration;
  }
  return clips.map((c) => {
    const start = newStarts.get(c.id);
    return start !== undefined ? { ...c, startTime: start } : c;
  });
}

/** Trim the start or end of a clip directly to the playhead (optionally sliding left to keep position when trimming start). */
export function trimClipToPlayhead(
  clip: Clip,
  playheadTime: number,
  side: 'left' | 'right',
  siblings: Clip[],
  rippleLeft = true,
): Clip | null {
  if (playheadTime <= clip.startTime + 0.005 || playheadTime >= clip.startTime + clip.duration - 0.005) {
    return null;
  }
  if (side === 'left') {
    const trimmed = trimClipLeft(clip, playheadTime, siblings);
    if (Math.abs(trimmed.duration - clip.duration) < 0.01) return null;
    if (rippleLeft) {
      return { ...trimmed, startTime: clip.startTime };
    }
    return trimmed;
  }
  const trimmed = trimClipRight(clip, playheadTime, siblings);
  if (Math.abs(trimmed.duration - clip.duration) < 0.01) return null;
  return trimmed;
}

/** Compute centered crop rect percentages (0..0.45) to crop a source of sourceAspect into targetAspect. */
export function computeCropForRatio(
  sourceAspect: number,
  targetAspect: number,
): { top: number; right: number; bottom: number; left: number } {
  if (!Number.isFinite(sourceAspect) || !Number.isFinite(targetAspect) || sourceAspect <= 0 || targetAspect <= 0) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  if (Math.abs(sourceAspect - targetAspect) < 0.01) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  if (sourceAspect > targetAspect) {
    // Source is wider — trim left & right
    const keep = targetAspect / sourceAspect;
    const each = clamp(Math.round(((1 - keep) / 2) * 1000) / 1000, 0, 0.45);
    return { top: 0, right: each, bottom: 0, left: each };
  }
  // Source is taller — trim top & bottom
  const keep = sourceAspect / targetAspect;
  const each = clamp(Math.round(((1 - keep) / 2) * 1000) / 1000, 0, 0.45);
  return { top: each, right: 0, bottom: each, left: 0 };
}
