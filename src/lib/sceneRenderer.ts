/**
 * Deterministic animated 2D canvas scenes for built-in starter clips.
 * Renders cleanly at any resolution and timestamp without CORS or network issues.
 */

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function renderProceduralScene(
  ctx: CanvasRenderingContext2D,
  sceneId: string,
  w: number,
  h: number,
  t: number,
): void {
  ctx.save();
  switch (sceneId) {
    case 'sunrise-hills': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      const lift = Math.sin(t * 0.25) * 0.04;
      sky.addColorStop(0, '#312e81');
      sky.addColorStop(0.35 + lift, '#9333ea');
      sky.addColorStop(0.62, '#fb7185');
      sky.addColorStop(0.84, '#fb923c');
      sky.addColorStop(1, '#fde68a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Soft sun rising gently
      const sunX = w * (0.52 + Math.sin(t * 0.14) * 0.03);
      const sunY = h * (0.56 - Math.min(0.14, t * 0.015));
      const sunR = Math.min(w, h) * 0.16;
      const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.6);
      glow.addColorStop(0, 'rgba(255, 247, 200, 0.95)');
      glow.addColorStop(0.4, 'rgba(253, 186, 116, 0.45)');
      glow.addColorStop(1, 'rgba(253, 186, 116, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // Drifting clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      for (let i = 0; i < 4; i++) {
        const cx = ((hash(i * 3 + 1) * 1.4 + t * (0.012 + i * 0.004)) % 1.4 - 0.2) * w;
        const cy = h * (0.2 + hash(i * 7) * 0.22);
        const rw = w * (0.14 + hash(i * 11) * 0.08);
        const rh = h * 0.035;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - rw * 0.35, cy + rh * 0.2, rw * 0.55, rh * 0.8, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + rw * 0.38, cy + rh * 0.22, rw * 0.5, rh * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layered parallax hills
      const drawHill = (baseY: number, amp: number, freq: number, phase: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += Math.max(8, w / 48)) {
          const nx = x / w;
          const y = baseY * h + Math.sin(nx * freq + phase + t * 0.16) * amp * h + Math.cos(nx * freq * 0.5 - phase) * amp * 0.5 * h;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };
      drawHill(0.68, 0.055, 5.2, 0.4, 'rgba(109, 40, 217, 0.55)');
      drawHill(0.76, 0.06, 4.1, 2.1, 'rgba(67, 56, 202, 0.78)');
      drawHill(0.86, 0.05, 3.6, 4.2, '#1e1b4b');
      break;
    }

    case 'ocean-waves': {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0369a1');
      bg.addColorStop(0.45, '#38bdf8');
      bg.addColorStop(0.62, '#bae6fd');
      bg.addColorStop(1, '#0f766e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Sun shimmer
      const sx = w * 0.72;
      const sy = h * 0.24;
      const sr = Math.min(w, h) * 0.11;
      const sg = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 2.4);
      sg.addColorStop(0, 'rgba(255,255,255,0.95)');
      sg.addColorStop(0.5, 'rgba(224,242,254,0.4)');
      sg.addColorStop(1, 'rgba(224,242,254,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Waves
      const layers = [
        { y: 0.58, amp: 0.018, freq: 8, speed: 0.7, color: 'rgba(14, 165, 233, 0.72)' },
        { y: 0.66, amp: 0.024, freq: 6.5, speed: -0.9, color: 'rgba(6, 182, 212, 0.8)' },
        { y: 0.75, amp: 0.03, freq: 5.5, speed: 1.15, color: 'rgba(13, 148, 136, 0.88)' },
        { y: 0.86, amp: 0.034, freq: 4.5, speed: -1.35, color: '#115e59' },
      ];
      for (const l of layers) {
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += Math.max(8, w / 52)) {
          const nx = x / w;
          const y = l.y * h + Math.sin(nx * l.freq + t * l.speed) * l.amp * h;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }

      // Sparkles on water
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 16; i++) {
        const px = ((hash(i * 13) + Math.sin(t + i) * 0.01) * 0.9 + 0.05) * w;
        const py = (0.62 + hash(i * 19) * 0.3) * h;
        const alpha = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.8 + i * 2.1));
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.fillRect(px, py, w * 0.028, Math.max(2, h * 0.005));
      }
      break;
    }

    case 'floating-bokeh': {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#1e1b4b');
      bg.addColorStop(0.5, '#581c87');
      bg.addColorStop(1, '#9d174d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const palette = ['#f472b6', '#c084fc', '#60a5fa', '#fbbf24', '#f9a8d4', '#818cf8'];
      for (let i = 0; i < 24; i++) {
        const speed = 0.02 + hash(i * 5) * 0.035;
        const x = ((hash(i * 2 + 1) + Math.sin(t * 0.5 + i) * 0.04 + 1) % 1) * w;
        const y = ((hash(i * 3 + 7) - t * speed + 10) % 1.2 - 0.1) * h;
        const r = Math.min(w, h) * (0.04 + hash(i * 11) * 0.11);
        const col = palette[i % palette.length];
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const alpha = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.4 + i));
        g.addColorStop(0, `${col}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
        g.addColorStop(0.7, `${col}18`);
        g.addColorStop(1, `${col}00`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'pastel-blobs': {
      ctx.fillStyle = '#fffbf5';
      ctx.fillRect(0, 0, w, h);

      const blobs = [
        { cx: 0.22, cy: 0.3, r: 0.42, color: '#fbcfe8', sx: 0.4, sy: 0.3 },
        { cx: 0.78, cy: 0.28, r: 0.45, color: '#c7d2fe', sx: -0.35, sy: 0.45 },
        { cx: 0.52, cy: 0.78, r: 0.48, color: '#fde68a', sx: 0.3, sy: -0.4 },
        { cx: 0.82, cy: 0.76, r: 0.36, color: '#a7f3d0', sx: -0.5, sy: -0.3 },
      ];
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const x = (b.cx + Math.sin(t * b.sx + i) * 0.08) * w;
        const y = (b.cy + Math.cos(t * b.sy + i) * 0.08) * h;
        const r = Math.max(w, h) * b.r;
        const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
        g.addColorStop(0, b.color);
        g.addColorStop(0.7, `${b.color}66`);
        g.addColorStop(1, `${b.color}00`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'starry-night': {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#020617');
      bg.addColorStop(0.6, '#0f172a');
      bg.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Crescent glow moon
      const mx = w * 0.78;
      const my = h * 0.24;
      const mr = Math.min(w, h) * 0.095;
      const mg = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 2.8);
      mg.addColorStop(0, 'rgba(224, 231, 255, 0.35)');
      mg.addColorStop(1, 'rgba(224, 231, 255, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, mr * 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#091024';
      ctx.beginPath();
      ctx.arc(mx + mr * 0.38, my - mr * 0.16, mr * 0.88, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling stars
      for (let i = 0; i < 65; i++) {
        const sx = hash(i * 7 + 3) * w;
        const sy = hash(i * 11 + 5) * h * 0.82;
        const sr = Math.max(1.2, Math.min(w, h) * (0.002 + hash(i * 17) * 0.004));
        const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * (1.8 + hash(i * 23) * 2.5) + i));
        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft horizon mountains
      ctx.fillStyle = '#0b1024';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += Math.max(8, w / 40)) {
        const nx = x / w;
        const y = h * (0.82 + Math.sin(nx * 5 + 1.2) * 0.05 + Math.cos(nx * 9) * 0.02);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'retro-sunset': {
      const horizon = h * 0.58;
      const sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, '#0f0728');
      sky.addColorStop(0.5, '#6b21a8');
      sky.addColorStop(0.85, '#ec4899');
      sky.addColorStop(1, '#fb923c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizon);

      // Striped sun
      const sr = Math.min(w, h) * 0.22;
      const sx = w * 0.5;
      const sy = horizon - sr * 0.25;
      const sg = ctx.createLinearGradient(sx, sy - sr, sx, sy + sr);
      sg.addColorStop(0, '#fde047');
      sg.addColorStop(0.55, '#fb923c');
      sg.addColorStop(1, '#f43f5e');
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = sg;
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      ctx.fillStyle = '#4c1d95';
      for (let i = 0; i < 6; i++) {
        const y = sy + i * (sr * 0.16);
        const stripeH = sr * (0.022 + i * 0.011);
        ctx.fillRect(sx - sr, y, sr * 2, stripeH);
      }
      ctx.restore();

      // Ground & perspective grid
      const ground = ctx.createLinearGradient(0, horizon, 0, h);
      ground.addColorStop(0, '#2e1065');
      ground.addColorStop(1, '#090418');
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizon, w, h - horizon);

      ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
      ctx.lineWidth = Math.max(1.2, h * 0.0025);
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * w * 0.04, horizon);
        ctx.lineTo(w * 0.5 + i * w * 0.24, h);
        ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const p = (i / 10 + (t * 0.32) % 0.1);
        const y = horizon + p * p * (h - horizon);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      break;
    }

    case 'mint-aurora': {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#022c22');
      bg.addColorStop(0.55, '#0f172a');
      bg.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const ribbons = [
        { y: 0.38, color: 'rgba(52, 211, 153, 0.42)', phase: 0, speed: 0.55 },
        { y: 0.48, color: 'rgba(34, 211, 238, 0.36)', phase: 1.8, speed: -0.45 },
        { y: 0.58, color: 'rgba(129, 140, 248, 0.38)', phase: 3.4, speed: 0.62 },
      ];
      for (const r of ribbons) {
        const grad = ctx.createLinearGradient(0, h * (r.y - 0.28), 0, h * (r.y + 0.25));
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, r.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += Math.max(10, w / 44)) {
          const nx = x / w;
          const y = h * (r.y + Math.sin(nx * 4.2 + t * r.speed + r.phase) * 0.11);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'forest-mist': {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#ecfdf5');
      bg.addColorStop(0.35, '#a7f3d0');
      bg.addColorStop(0.68, '#34d399');
      bg.addColorStop(1, '#064e3b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft sun haze
      const sg = ctx.createRadialGradient(w * 0.5, h * 0.32, 0, w * 0.5, h * 0.32, Math.max(w, h) * 0.45);
      sg.addColorStop(0, 'rgba(255,255,255,0.75)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);

      // Layered pine silhouettes
      const drawRidge = (baseY: number, count: number, color: string, drift: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let i = 0; i <= count; i++) {
          const x = (i / count) * w;
          const peak = h * (baseY - 0.04 - hash(i * 11 + count) * 0.09);
          const valley = h * (baseY + hash(i * 7 + count) * 0.03);
          const sway = Math.sin(t * 0.6 + i) * drift;
          ctx.lineTo(x + sway, i % 2 === 0 ? peak : valley);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };
      drawRidge(0.6, 26, 'rgba(16, 185, 129, 0.45)', 1.2);
      drawRidge(0.72, 22, 'rgba(5, 150, 105, 0.72)', 1.6);
      drawRidge(0.84, 18, '#064e3b', 2);
      break;
    }

    case 'warm-sunset': {
      ctx.fillStyle = '#fff7ed';
      ctx.fillRect(0, 0, w, h);
      const orbs = [
        { x: 0.25, y: 0.35, r: 0.52, c: '#fed7aa', sx: 0.35, sy: 0.25 },
        { x: 0.76, y: 0.3, r: 0.48, c: '#fda4af', sx: -0.3, sy: 0.4 },
        { x: 0.55, y: 0.78, r: 0.5, c: '#fdba74', sx: 0.4, sy: -0.3 },
      ];
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        const x = (o.x + Math.sin(t * o.sx + i) * 0.08) * w;
        const y = (o.y + Math.cos(t * o.sy + i) * 0.08) * h;
        const r = Math.max(w, h) * o.r;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, o.c);
        g.addColorStop(0.65, `${o.c}88`);
        g.addColorStop(1, `${o.c}00`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'slate-studio': {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(0.55, '#1e293b');
      bg.addColorStop(1, '#090d16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const sx = w * (0.5 + Math.sin(t * 0.35) * 0.14);
      const sy = h * (0.36 + Math.cos(t * 0.28) * 0.08);
      const sr = Math.max(w, h) * 0.55;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      g.addColorStop(0, 'rgba(99, 102, 241, 0.32)');
      g.addColorStop(0.5, 'rgba(56, 189, 248, 0.1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    default: {
      // confetti-pop
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#4338ca');
      bg.addColorStop(0.5, '#7c3aed');
      bg.addColorStop(1, '#ff6b57');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const colors = ['#fde047', '#34d399', '#38bdf8', '#f472b6', '#ffffff', '#fb923c'];
      for (let i = 0; i < 42; i++) {
        const x = ((hash(i * 3) + Math.sin(t * 1.4 + i) * 0.03) * 1.1 - 0.05) * w;
        const y = ((hash(i * 7) + t * (0.14 + hash(i * 11) * 0.16)) % 1.2 - 0.1) * h;
        const size = Math.min(w, h) * (0.014 + hash(i * 13) * 0.018);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * (1.8 + hash(i * 17) * 2.5) + i);
        ctx.fillStyle = colors[i % colors.length];
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-size, -size * 0.42, size * 2, size * 0.84);
        }
        ctx.restore();
      }
      break;
    }
  }
  ctx.restore();
}

const thumbCache = new Map<string, string>();

export function getSceneThumbnail(sceneId: string, time = 1.2, width = 240, height = 135): string {
  const key = `${sceneId}:${time}:${width}x${height}`;
  const existing = thumbCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  renderProceduralScene(ctx, sceneId, width, height, time);
  const url = canvas.toDataURL('image/jpeg', 0.82);
  thumbCache.set(key, url);
  return url;
}
