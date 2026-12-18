import type { StickerId } from '@/types/editor';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draw a crisp vector sticker centered at (0, 0) inside roughly a [-80, 80] box.
 * Caller handles translation, scaling, rotation, and opacity.
 */
export function drawStickerVector(
  ctx: CanvasRenderingContext2D,
  stickerId: StickerId,
  color: string,
  secondaryColor: string,
  label?: string,
): { width: number; height: number } {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (stickerId) {
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 78 : 34;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = secondaryColor;
      ctx.stroke();
      break;
    }

    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(0, 62);
      ctx.bezierCurveTo(-18, 44, -76, 12, -76, -28);
      ctx.bezierCurveTo(-76, -64, -44, -80, -16, -64);
      ctx.bezierCurveTo(-6, -58, 0, -48, 0, -44);
      ctx.bezierCurveTo(0, -48, 6, -58, 16, -64);
      ctx.bezierCurveTo(44, -80, 76, -64, 76, -28);
      ctx.bezierCurveTo(76, 12, 18, 44, 0, 62);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      // Shine dot
      ctx.fillStyle = secondaryColor;
      ctx.beginPath();
      ctx.ellipse(-34, -36, 12, 7, -0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'sparkles': {
      const drawFourPoint = (cx: number, cy: number, r: number, fill: string) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.quadraticCurveTo(cx + r * 0.14, cy - r * 0.14, cx + r, cy);
        ctx.quadraticCurveTo(cx + r * 0.14, cy + r * 0.14, cx, cy + r);
        ctx.quadraticCurveTo(cx - r * 0.14, cy + r * 0.14, cx - r, cy);
        ctx.quadraticCurveTo(cx - r * 0.14, cy - r * 0.14, cx, cy - r);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      };
      drawFourPoint(-12, 8, 60, color);
      drawFourPoint(48, -40, 28, secondaryColor);
      drawFourPoint(44, 42, 18, color);
      break;
    }

    case 'arrow-right': {
      ctx.beginPath();
      ctx.moveTo(-78, -22);
      ctx.lineTo(12, -22);
      ctx.lineTo(12, -56);
      ctx.lineTo(80, 0);
      ctx.lineTo(12, 56);
      ctx.lineTo(12, 22);
      ctx.lineTo(-78, 22);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = secondaryColor;
      ctx.stroke();
      break;
    }

    case 'arrow-curved': {
      ctx.strokeStyle = color;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(-68, -46);
      ctx.quadraticCurveTo(-18, -62, 18, -14);
      ctx.quadraticCurveTo(40, 14, 46, 52);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, 30);
      ctx.lineTo(48, 58);
      ctx.lineTo(68, 22);
      ctx.stroke();
      break;
    }

    case 'badge-pill': {
      const text = (label || 'NEW!').trim() || 'NEW!';
      ctx.font = '800 42px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(text).width;
      const bw = Math.max(152, tw + 56);
      const bh = 80;
      drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 40);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.stroke();
      ctx.fillStyle = secondaryColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 2);
      ctx.restore();
      return { width: bw, height: bh };
    }

    case 'speech-bubble': {
      const text = (label || 'Hi!').trim() || 'Hi!';
      ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(text).width;
      const bw = Math.max(156, tw + 56);
      const bh = 96;
      drawRoundedRect(ctx, -bw / 2, -bh / 2 - 8, bw, bh, 28);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-26, bh / 2 - 12);
      ctx.lineTo(-42, bh / 2 + 22);
      ctx.lineTo(4, bh / 2 - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondaryColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, -6);
      ctx.restore();
      return { width: bw, height: bh + 28 };
    }

    case 'play-button': {
      ctx.beginPath();
      ctx.arc(0, 0, 72, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = secondaryColor;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-20, -32);
      ctx.lineTo(36, 0);
      ctx.lineTo(-20, 32);
      ctx.closePath();
      ctx.fillStyle = secondaryColor;
      ctx.fill();
      break;
    }

    case 'check-badge': {
      ctx.beginPath();
      ctx.arc(0, 0, 72, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-32, 4);
      ctx.lineTo(-8, 28);
      ctx.lineTo(36, -24);
      ctx.strokeStyle = secondaryColor;
      ctx.lineWidth = 16;
      ctx.stroke();
      break;
    }

    case 'bolt': {
      ctx.beginPath();
      ctx.moveTo(12, -78);
      ctx.lineTo(-46, 8);
      ctx.lineTo(-2, 8);
      ctx.lineTo(-16, 78);
      ctx.lineTo(48, -12);
      ctx.lineTo(4, -12);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = secondaryColor;
      ctx.stroke();
      break;
    }

    case 'flame': {
      ctx.beginPath();
      ctx.moveTo(0, -78);
      ctx.bezierCurveTo(44, -40, 62, -2, 54, 34);
      ctx.bezierCurveTo(48, 62, 24, 78, 0, 78);
      ctx.bezierCurveTo(-28, 78, -54, 58, -56, 26);
      ctx.bezierCurveTo(-58, -8, -32, -26, -20, -48);
      ctx.bezierCurveTo(-18, -28, -4, -30, 0, -78);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.bezierCurveTo(22, 6, 28, 26, 20, 48);
      ctx.bezierCurveTo(14, 62, -14, 62, -20, 48);
      ctx.bezierCurveTo(-28, 26, -18, 6, 0, -14);
      ctx.closePath();
      ctx.fillStyle = secondaryColor;
      ctx.fill();
      break;
    }

    case 'sun': {
      ctx.strokeStyle = color;
      ctx.lineWidth = 10;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52);
        ctx.lineTo(Math.cos(a) * 74, Math.sin(a) * 74);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fillStyle = secondaryColor;
      ctx.fill();
      break;
    }

    case 'crown': {
      ctx.beginPath();
      ctx.moveTo(-72, 42);
      ctx.lineTo(-64, -30);
      ctx.lineTo(-22, 4);
      ctx.lineTo(0, -48);
      ctx.lineTo(22, 4);
      ctx.lineTo(64, -30);
      ctx.lineTo(72, 42);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = secondaryColor;
      ctx.stroke();
      drawRoundedRect(ctx, -74, 42, 148, 18, 9);
      ctx.fillStyle = color;
      ctx.fill();
      break;
    }

    case 'circle-ring': {
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 14;
      ctx.stroke();
      break;
    }

    case 'rounded-box': {
      drawRoundedRect(ctx, -74, -58, 148, 116, 24);
      ctx.strokeStyle = color;
      ctx.lineWidth = 12;
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
  return { width: 164, height: 164 };
}

const stickerThumbCache = new Map<string, string>();

export function getStickerThumbnail(
  stickerId: StickerId,
  color: string,
  secondaryColor: string,
  label?: string,
): string {
  const key = `${stickerId}:${color}:${secondaryColor}:${label ?? ''}`;
  const cached = stickerThumbCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.translate(60, 60);
  ctx.scale(0.54, 0.54);
  drawStickerVector(ctx, stickerId, color, secondaryColor, label);
  const url = canvas.toDataURL('image/png');
  stickerThumbCache.set(key, url);
  return url;
}
