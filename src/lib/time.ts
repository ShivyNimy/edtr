export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTime(seconds: number): number {
  return Math.round(Math.max(0, seconds) * 1000) / 1000;
}

/** Format seconds as MM:SS.d (or H:MM:SS.d when >= 1 hour). */
export function formatTimecode(seconds: number, showTenths = true): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10 + 1e-6) % 10;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  const base = hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
  return showTenths ? `${base}.${tenths}` : base;
}

/** Compact label for timeline ruler ticks and clip badges (e.g. "1.5s", "1:05"). */
export function formatShortTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  if (safe < 60) {
    const rounded = Math.round(safe * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}s` : `${rounded.toFixed(1)}s`;
  }
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value < 10 && idx > 0 ? value.toFixed(1) : Math.round(value)} ${units[idx]}`;
}

export interface RulerTickConfig {
  majorStep: number;
  minorStep: number;
}

const NICE_STEPS = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];

/** Choose pleasant ruler tick spacing given pixels-per-second. */
export function getRulerTickConfig(pxPerSecond: number): RulerTickConfig {
  const safePps = Math.max(4, pxPerSecond);
  const targetMajorPx = 88;
  const rawStep = targetMajorPx / safePps;
  const majorStep = NICE_STEPS.find((s) => s >= rawStep) ?? NICE_STEPS[NICE_STEPS.length - 1];

  let minorStep = majorStep / 5;
  if (majorStep === 1 || majorStep === 0.5 || majorStep === 0.25) minorStep = majorStep / 2;
  if (majorStep === 2) minorStep = 0.5;
  if (majorStep === 15) minorStep = 5;
  if (majorStep === 30) minorStep = 10;
  if (majorStep === 60) minorStep = 15;
  return { majorStep, minorStep };
}
