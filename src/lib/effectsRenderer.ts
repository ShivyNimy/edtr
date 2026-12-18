import { clamp } from '@/lib/time';
import type { MaskShape, OverlayEffectType } from '@/types/editor';

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Trace a decorative mask clip path centered at (0, 0) for a rectangle (w × h). */
export function traceMaskShape(
  ctx: CanvasRenderingContext2D,
  shape: MaskShape,
  w: number,
  h: number,
  borderRadius = 0,
): void {
  const r = Math.min(w, h) / 2;
  ctx.beginPath();

  switch (shape) {
    case 'circle': {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.closePath();
      return;
    }

    case 'rounded': {
      const rad = Math.min(w, h) * 0.2;
      ctx.roundRect(-w / 2, -h / 2, w, h, rad);
      return;
    }

    case 'arch': {
      const halfW = r * 0.88;
      const halfH = h / 2;
      ctx.moveTo(-halfW, halfH);
      ctx.lineTo(-halfW, -halfH + halfW);
      ctx.arc(0, -halfH + halfW, halfW, Math.PI, 0, false);
      ctx.lineTo(halfW, halfH);
      ctx.closePath();
      return;
    }

    case 'star': {
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 0.96 : r * 0.44;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      return;
    }

    case 'heart': {
      const s = r / 80;
      ctx.moveTo(0, 62 * s);
      ctx.bezierCurveTo(-18 * s, 44 * s, -78 * s, 12 * s, -78 * s, -26 * s);
      ctx.bezierCurveTo(-78 * s, -62 * s, -44 * s, -78 * s, -16 * s, -62 * s);
      ctx.bezierCurveTo(-6 * s, -56 * s, 0, -46 * s, 0, -42 * s);
      ctx.bezierCurveTo(0, -46 * s, 6 * s, -56 * s, 16 * s, -62 * s);
      ctx.bezierCurveTo(44 * s, -78 * s, 78 * s, -62 * s, 78 * s, -26 * s);
      ctx.bezierCurveTo(78 * s, 12 * s, 18 * s, 44 * s, 0, 62 * s);
      ctx.closePath();
      return;
    }

    default: {
      if (borderRadius > 0) {
        const rad = Math.max(0, Math.min(borderRadius, w / 2, h / 2));
        ctx.roundRect(-w / 2, -h / 2, w, h, rad);
      } else {
        ctx.rect(-w / 2, -h / 2, w, h);
      }
    }
  }
}

/** Render warm/cool color temperature tint, radial vignette, grain, and cinema letterbox bars inside [-w/2, w/2]. */
export function renderColorFinish(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  opts: { temperature?: number; vignette?: number; grain?: number; letterbox?: number },
): void {
  const temp = opts.temperature ?? 0;
  if (Math.abs(temp) > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle =
      temp > 0
        ? `rgba(255, 160, 64, ${clamp(temp * 0.72, 0, 0.5).toFixed(3)})`
        : `rgba(80, 175, 255, ${clamp(-temp * 0.72, 0, 0.5).toFixed(3)})`;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  const vignette = opts.vignette ?? 0;
  if (vignette > 0.01) {
    ctx.save();
    const outerR = Math.hypot(w, h) * 0.56;
    const grad = ctx.createRadialGradient(0, 0, outerR * 0.42, 0, 0, outerR);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${clamp(vignette * 0.85, 0, 0.88).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  const grain = opts.grain ?? 0;
  if (grain > 0.01) {
    ctx.save();
    const frameSeed = Math.floor(t * 20) * 19.3;
    const count = Math.min(260, Math.round(grain * 520));
    const size = Math.max(1.5, Math.min(w, h) * 0.0028);
    for (let i = 0; i < count; i++) {
      const gx = (hash(frameSeed + i * 3.1) - 0.5) * w;
      const gy = (hash(frameSeed + i * 7.7) - 0.5) * h;
      const bright = i % 2 === 0;
      const alpha = clamp(grain * 0.42 * (0.4 + hash(i + frameSeed)), 0.02, 0.28);
      ctx.fillStyle = bright ? `rgba(255,255,255,${alpha.toFixed(2)})` : `rgba(0,0,0,${alpha.toFixed(2)})`;
      ctx.fillRect(gx, gy, size, size);
    }
    ctx.restore();
  }

  const letterbox = opts.letterbox ?? 0;
  if (letterbox > 0.01) {
    ctx.save();
    const barH = h * clamp(letterbox * 0.14, 0, 0.16);
    ctx.fillStyle = '#000000';
    ctx.fillRect(-w / 2, -h / 2, w, barH);
    ctx.fillRect(-w / 2, h / 2 - barH, w, barH);
    ctx.restore();
  }
}

/** Draw fun deterministic animated overlay effects centered at (0, 0) in [-w/2, w/2]. */
export function renderOverlayEffect(
  ctx: CanvasRenderingContext2D,
  effectId: OverlayEffectType,
  w: number,
  h: number,
  t: number,
): void {
  if (effectId === 'none') return;
  const minDim = Math.min(w, h);
  ctx.save();

  if (effectId === 'sparkle-dust') {
    for (let i = 0; i < 36; i++) {
      const x = (((hash(i * 5 + 1) + Math.sin(t * 0.7 + i) * 0.03) % 1) - 0.5) * w;
      const y = (((hash(i * 9 + 3) - t * (0.04 + hash(i * 11) * 0.05) + 10) % 1) - 0.5) * h;
      const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * (2.6 + hash(i * 13) * 3) + i * 2));
      const r = minDim * (0.005 + hash(i * 17) * 0.012) * pulse;
      ctx.fillStyle = i % 3 === 0 ? `rgba(253, 224, 71, ${pulse.toFixed(2)})` : `rgba(255, 255, 255, ${(pulse * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
      ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
      ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
      ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
      ctx.closePath();
      ctx.fill();
    }
  } else if (effectId === 'snowfall') {
    for (let i = 0; i < 48; i++) {
      const sway = Math.sin(t * (1.1 + hash(i * 7)) + i) * 0.04;
      const x = (((hash(i * 3 + 2) + sway + 1) % 1) - 0.5) * w;
      const y = (((hash(i * 5 + 7) + t * (0.08 + hash(i * 11) * 0.12)) % 1.1) - 0.55) * h;
      const r = minDim * (0.003 + hash(i * 19) * 0.007);
      const alpha = 0.45 + hash(i * 23) * 0.45;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effectId === 'confetti-rain') {
    const palette = ['#facc15', '#34d399', '#38bdf8', '#f472b6', '#fb923c', '#a78bfa'];
    for (let i = 0; i < 44; i++) {
      const x = (((hash(i * 3) + Math.sin(t * 1.5 + i) * 0.03 + 1) % 1) - 0.5) * w;
      const y = (((hash(i * 7) + t * (0.16 + hash(i * 11) * 0.18)) % 1.16) - 0.58) * h;
      const sz = minDim * (0.011 + hash(i * 13) * 0.013);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * (2.2 + hash(i * 17) * 3) + i);
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(-sz, -sz * 0.4, sz * 2, sz * 0.8);
      ctx.restore();
    }
  } else if (effectId === 'heart-float') {
    const colors = ['#fb7185', '#f43f5e', '#fda4af', '#f472b6'];
    for (let i = 0; i < 20; i++) {
      const life = (hash(i * 7) + t * (0.14 + hash(i * 11) * 0.1)) % 1;
      const x = (hash(i * 3) - 0.5) * w * 0.9 + Math.sin(t * 2 + i) * w * 0.03;
      const y = (0.52 - life * 1.08) * h;
      const alpha = Math.sin(Math.PI * life) * 0.88;
      const s = minDim * (0.008 + hash(i * 13) * 0.01) * (0.7 + 0.4 * Math.sin(Math.PI * life));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s / 10, s / 10);
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-12, 0, -14, -12, -4, -12);
      ctx.bezierCurveTo(-1, -12, 0, -9, 0, -8);
      ctx.bezierCurveTo(0, -9, 1, -12, 4, -12);
      ctx.bezierCurveTo(14, -12, 12, 0, 0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (effectId === 'film-frame') {
    // Soft warm flicker + vertical retro hairlines + rounded inner vignette border
    const flicker = 0.04 + 0.03 * Math.sin(t * 17.3);
    ctx.fillStyle = `rgba(255, 224, 178, ${flicker.toFixed(3)})`;
    ctx.fillRect(-w / 2, -h / 2, w, h);

    const seed = Math.floor(t * 12);
    ctx.strokeStyle = 'rgba(255, 250, 235, 0.22)';
    ctx.lineWidth = Math.max(1, minDim * 0.0018);
    for (let i = 0; i < 2; i++) {
      if (hash(seed * 3 + i) > 0.45) {
        const sx = (hash(seed * 11 + i * 5) - 0.5) * w;
        ctx.beginPath();
        ctx.moveTo(sx, -h / 2);
        ctx.lineTo(sx + (hash(seed + i) - 0.5) * 8, h / 2);
        ctx.stroke();
      }
    }

    const pad = minDim * 0.024;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.lineWidth = pad * 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  }

  ctx.restore();
}
