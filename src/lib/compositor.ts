import { DEFAULT_CROP, DEFAULT_VISUAL_STYLE, FILTER_PRESETS } from '@/constants/presets';
import { renderColorFinish, renderOverlayEffect, traceMaskShape } from '@/lib/effectsRenderer';
import { renderProceduralScene } from '@/lib/sceneRenderer';
import { drawStickerVector } from '@/lib/stickerRenderer';
import { clamp } from '@/lib/time';
import type {
  CameraMotionType,
  Clip,
  MediaAsset,
  Project,
  RenderedHitBox,
  TextAnimationType,
  VisualStyle,
} from '@/types/editor';

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutSine(t: number): number {
  const c = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

export function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export function buildFilterString(visual: VisualStyle): string {
  const parts: string[] = [];
  const preset = FILTER_PRESETS.find((f) => f.id === visual.filterId);
  if (preset?.css) parts.push(preset.css);
  if (Math.abs(visual.brightness) > 0.005) {
    parts.push(`brightness(${(1 + visual.brightness).toFixed(3)})`);
  }
  if (Math.abs(visual.contrast) > 0.005) {
    parts.push(`contrast(${(1 + visual.contrast).toFixed(3)})`);
  }
  if (Math.abs(visual.saturation) > 0.005) {
    parts.push(`saturate(${Math.max(0, 1 + visual.saturation).toFixed(3)})`);
  }
  if (visual.hue && Math.abs(visual.hue) > 0.5) {
    parts.push(`hue-rotate(${Math.round(visual.hue)}deg)`);
  }
  if (visual.blur > 0.05) {
    parts.push(`blur(${visual.blur.toFixed(1)}px)`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export interface CameraMotionState {
  scale: number;
  shiftX: number;
  shiftY: number;
}

/** Compute smooth Ken Burns zoom/pan/float transform for a clip over its lifetime (0..1). */
export function computeCameraMotion(
  motion: CameraMotionType | undefined,
  strength: number | undefined,
  localTime: number,
  clipDuration: number,
  w: number,
  h: number,
): CameraMotionState {
  if (!motion || motion === 'none' || clipDuration <= 0.01) {
    return { scale: 1, shiftX: 0, shiftY: 0 };
  }
  const s = clamp(strength ?? 0.55, 0.1, 1);
  const p = easeInOutSine(clamp(localTime / clipDuration, 0, 1));
  const zoomAmt = 0.24 * s;
  const panScale = 1 + 0.18 * s;
  const panPx = 0.075 * s;

  switch (motion) {
    case 'zoom-in':
      return { scale: 1 + zoomAmt * p, shiftX: 0, shiftY: 0 };
    case 'zoom-out':
      return { scale: 1 + zoomAmt * (1 - p), shiftX: 0, shiftY: 0 };
    case 'pan-left':
      return { scale: panScale, shiftX: (0.5 - p) * 2 * panPx * w, shiftY: 0 };
    case 'pan-right':
      return { scale: panScale, shiftX: (p - 0.5) * 2 * panPx * w, shiftY: 0 };
    case 'pan-up':
      return { scale: panScale, shiftX: 0, shiftY: (0.5 - p) * 2 * panPx * h };
    case 'float':
      return {
        scale: 1 + 0.08 * s + Math.sin(localTime * 1.1) * 0.025 * s,
        shiftX: Math.sin(localTime * 0.9) * 0.022 * s * w,
        shiftY: Math.cos(localTime * 0.75) * 0.018 * s * h,
      };
    default:
      return { scale: 1, shiftX: 0, shiftY: 0 };
  }
}

export interface TransitionState {
  alpha: number;
  offsetX: number;
  offsetY: number;
  scale: number;
  dipBlackAlpha: number;
}

export function computeTransitionState(
  clip: Clip,
  localTime: number,
  canvasWidth: number,
  canvasHeight: number,
): TransitionState {
  const state: TransitionState = {
    alpha: 1,
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    dipBlackAlpha: 0,
  };

  const applyPhase = (type: string, pRaw: number, isIn: boolean) => {
    const p = easeOutCubic(clamp(pRaw, 0, 1));
    switch (type) {
      case 'fade':
        state.alpha *= p;
        break;
      case 'dip-black':
        state.dipBlackAlpha = Math.max(state.dipBlackAlpha, 1 - p);
        break;
      case 'slide-left':
        state.offsetX += (isIn ? 1 - p : -(1 - p)) * canvasWidth;
        break;
      case 'slide-right':
        state.offsetX += (isIn ? -(1 - p) : 1 - p) * canvasWidth;
        break;
      case 'slide-up':
        state.offsetY += (isIn ? 1 - p : -(1 - p)) * canvasHeight;
        break;
      case 'zoom-in':
        state.scale *= isIn ? 0.84 + 0.16 * p : 1 + 0.14 * (1 - p);
        state.alpha *= p;
        break;
      default:
        break;
    }
  };

  if (clip.transitionIn && clip.transitionIn.type !== 'none' && clip.transitionIn.duration > 0) {
    const dur = Math.min(clip.transitionIn.duration, clip.duration * 0.5);
    if (dur > 0 && localTime < dur) {
      applyPhase(clip.transitionIn.type, localTime / dur, true);
    }
  }

  if (clip.transitionOut && clip.transitionOut.type !== 'none' && clip.transitionOut.duration > 0) {
    const dur = Math.min(clip.transitionOut.duration, clip.duration * 0.5);
    const remaining = clip.duration - localTime;
    if (dur > 0 && remaining < dur) {
      applyPhase(clip.transitionOut.type, remaining / dur, false);
    }
  }

  return state;
}

export interface OverlayAnimState {
  alpha: number;
  scale: number;
  offsetY: number;
  typewriterProgress: number;
}

export function computeOverlayAnimation(
  animIn: TextAnimationType,
  animOut: TextAnimationType,
  animDuration: number,
  localTime: number,
  clipDuration: number,
  refHeight: number,
): OverlayAnimState {
  const result: OverlayAnimState = {
    alpha: 1,
    scale: 1,
    offsetY: 0,
    typewriterProgress: 1,
  };
  const dur = Math.min(Math.max(0.05, animDuration), clipDuration * 0.5);

  if (animIn !== 'none' && localTime < dur) {
    const t = clamp(localTime / dur, 0, 1);
    if (animIn === 'fade') result.alpha *= easeOutCubic(t);
    else if (animIn === 'pop') {
      result.scale *= Math.max(0.01, easeOutBack(t));
      result.alpha *= clamp(t * 2.4, 0, 1);
    } else if (animIn === 'slide-up') {
      result.offsetY += (1 - easeOutCubic(t)) * refHeight * 0.08;
      result.alpha *= easeOutCubic(t);
    } else if (animIn === 'slide-down') {
      result.offsetY -= (1 - easeOutCubic(t)) * refHeight * 0.08;
      result.alpha *= easeOutCubic(t);
    } else if (animIn === 'typewriter') {
      result.typewriterProgress = clamp(t, 0, 1);
    }
  }

  const remaining = clipDuration - localTime;
  if (animOut !== 'none' && remaining < dur) {
    const t = clamp(remaining / dur, 0, 1);
    if (animOut === 'fade') result.alpha *= easeOutCubic(t);
    else if (animOut === 'pop') {
      result.scale *= Math.max(0.01, easeOutCubic(t));
      result.alpha *= clamp(t * 2, 0, 1);
    } else if (animOut === 'slide-up') {
      result.offsetY -= (1 - easeOutCubic(t)) * refHeight * 0.06;
      result.alpha *= easeOutCubic(t);
    } else if (animOut === 'slide-down') {
      result.offsetY += (1 - easeOutCubic(t)) * refHeight * 0.06;
      result.alpha *= easeOutCubic(t);
    } else if (animOut === 'typewriter') {
      result.typewriterProgress = Math.min(result.typewriterProgress, clamp(t, 0, 1));
    }
  }

  return result;
}

export function computeAudioGain(
  clip: Clip,
  localTime: number,
  trackMuted: boolean,
  masterVolume: number,
  masterMuted: boolean,
): number {
  if (masterMuted || trackMuted) return 0;
  const audio = clip.audio;
  if (!audio || audio.muted) return 0;
  if (localTime < 0 || localTime > clip.duration) return 0;

  let env = 1;
  if (audio.fadeIn > 0.01 && localTime < audio.fadeIn) {
    env *= clamp(localTime / audio.fadeIn, 0, 1);
  }
  const remaining = clip.duration - localTime;
  if (audio.fadeOut > 0.01 && remaining < audio.fadeOut) {
    env *= clamp(remaining / audio.fadeOut, 0, 1);
  }
  return clamp(audio.volume * env * masterVolume, 0, 2);
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
  }
  return hex;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth || !current) {
        current = test;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines.length > 0 ? lines : [' '];
}

export interface MediaElementResolver {
  getVideoElement: (clipId: string, assetId: string) => HTMLVideoElement | null;
  getImageElement: (assetId: string) => HTMLImageElement | null;
}

export interface RenderFrameOptions {
  editingTextClipId?: string | null;
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  project: Project,
  assetsById: Record<string, MediaAsset>,
  time: number,
  resolver: MediaElementResolver,
  options: RenderFrameOptions = {},
): RenderedHitBox[] {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const refScale = Math.min(width, height) / 1080;
  const hitBoxes: RenderedHitBox[] = [];

  // 1. Background fill
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.filter = 'none';
  ctx.fillStyle = project.backgroundColor || '#0F1117';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 2. Draw tracks from bottom-most to top-most
  for (let ti = project.tracks.length - 1; ti >= 0; ti--) {
    const track = project.tracks[ti];
    if (track.hidden || track.type === 'audio') continue;

    const activeClips = project.clips.filter(
      (c) => c.trackId === track.id && time >= c.startTime - 1e-4 && time < c.startTime + c.duration + 1e-4,
    );

    for (const clip of activeClips) {
      const localTime = clamp(time - clip.startTime, 0, clip.duration);
      const sourceTime = clip.sourceStart + localTime * (clip.speed || 1);

      if (clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'generated') {
        const visual = clip.visual ?? DEFAULT_VISUAL_STYLE;
        const asset = clip.assetId ? assetsById[clip.assetId] : undefined;
        const trans = computeTransitionState(clip, localTime, width, height);
        const motion = computeCameraMotion(visual.motion, visual.motionStrength, localTime, clip.duration, width, height);
        const crop = visual.crop ?? DEFAULT_CROP;
        const cropL = clamp(crop.left, 0, 0.45);
        const cropR = clamp(crop.right, 0, 0.45);
        const cropT = clamp(crop.top, 0, 0.45);
        const cropB = clamp(crop.bottom, 0, 0.45);

        let drawSource: CanvasImageSource | null = null;
        let srcW = width;
        let srcH = height;

        if (clip.kind === 'video' && clip.assetId) {
          const video = resolver.getVideoElement(clip.id, clip.assetId);
          if (video && video.readyState >= 2 && video.videoWidth > 0) {
            drawSource = video;
            srcW = video.videoWidth;
            srcH = video.videoHeight;
          }
        } else if (clip.kind === 'image' && clip.assetId) {
          const img = resolver.getImageElement(clip.assetId);
          if (img && img.complete && img.naturalWidth > 0) {
            drawSource = img;
            srcW = img.naturalWidth;
            srcH = img.naturalHeight;
          }
        }

        const alpha = clamp(visual.opacity * trans.alpha, 0, 1);
        if (alpha <= 0.002) continue;

        const filterStr = buildFilterString(visual);

        // Optional Blurred Fill backdrop (removes black bars on vertical/portrait media!)
        if (visual.fit === 'blur-fill' && drawSource && srcW > 0 && srcH > 0) {
          const coverScale = Math.max(width / srcW, height / srcH) * 1.12;
          const bw = srcW * coverScale;
          const bh = srcH * coverScale;
          ctx.save();
          ctx.globalAlpha = alpha * 0.95;
          ctx.filter = `blur(${Math.round(28 * refScale)}px) brightness(0.72) saturate(1.15)`;
          ctx.drawImage(drawSource, (width - bw) / 2, (height - bh) / 2, bw, bh);
          ctx.restore();
        }

        // Compute cropped source dimensions
        const sx = srcW * cropL;
        const sy = srcH * cropT;
        const sw = Math.max(2, srcW * (1 - cropL - cropR));
        const sh = Math.max(2, srcH * (1 - cropT - cropB));

        // Base display rectangle
        let drawW = width * (clip.kind === 'generated' ? 1 - cropL - cropR : 1);
        let drawH = height * (clip.kind === 'generated' ? 1 - cropT - cropB : 1);
        if (clip.kind !== 'generated' && sw > 0 && sh > 0) {
          const scaleFactor =
            visual.fit === 'cover' ? Math.max(width / sw, height / sh) : Math.min(width / sw, height / sh);
          drawW = sw * scaleFactor;
          drawH = sh * scaleFactor;
        }

        const cx = width / 2 + visual.x * width + trans.offsetX + motion.shiftX;
        const cy = height / 2 + visual.y * height + trans.offsetY + motion.shiftY;
        const totalScale = visual.scale * trans.scale * motion.scale;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.rotate((visual.rotation * Math.PI) / 180);
        ctx.scale(totalScale * (visual.flipX ? -1 : 1), totalScale * (visual.flipY ? -1 : 1));

        // Apply decorative mask shape or rounded corners
        const maskShape = visual.maskShape ?? 'none';
        if (maskShape !== 'none' || visual.borderRadius > 0 || (clip.kind === 'generated' && (cropL || cropR || cropT || cropB))) {
          traceMaskShape(ctx, maskShape, drawW, drawH, visual.borderRadius * refScale);
          ctx.clip();
        }

        if (filterStr !== 'none') {
          ctx.filter = filterStr;
        }

        if (clip.kind === 'generated' && asset?.generatorId) {
          ctx.save();
          ctx.translate(-drawW / 2 - cropL * width, -drawH / 2 - cropT * height);
          renderProceduralScene(ctx, asset.generatorId, width, height, sourceTime);
          ctx.restore();
        } else if (drawSource) {
          ctx.drawImage(drawSource, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
        } else {
          ctx.fillStyle = '#18181B';
          ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.font = `600 ${Math.round(28 * refScale)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Loading media…', 0, 0);
        }

        // Color finish (warmth, vignette, film grain, cinema letterbox bars)
        ctx.filter = 'none';
        renderColorFinish(ctx, drawW, drawH, time, {
          temperature: visual.temperature,
          vignette: visual.vignette,
          grain: visual.grain,
          letterbox: visual.letterbox,
        });

        // Animated overlay effect (sparkles, snow, confetti, hearts, retro film)
        if (visual.effectId && visual.effectId !== 'none') {
          renderOverlayEffect(ctx, visual.effectId, drawW, drawH, time);
        }

        if (trans.dipBlackAlpha > 0.005) {
          ctx.fillStyle = `rgba(0,0,0,${clamp(trans.dipBlackAlpha, 0, 1)})`;
          ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
        }
        ctx.restore();

        hitBoxes.push({
          clipId: clip.id,
          kind: clip.kind,
          cx: width / 2 + visual.x * width,
          cy: height / 2 + visual.y * height,
          width: drawW * visual.scale,
          height: drawH * visual.scale,
          rotation: visual.rotation,
        });
      } else if (clip.kind === 'text' && clip.text) {
        if (options.editingTextClipId === clip.id) continue;
        const ts = clip.text;
        const anim = computeOverlayAnimation(
          ts.animationIn,
          ts.animationOut,
          ts.animationDuration,
          localTime,
          clip.duration,
          height,
        );
        const alpha = clamp(ts.opacity * anim.alpha, 0, 1);
        if (alpha <= 0.002) continue;

        const fontSize = Math.max(12, ts.fontSize * refScale * 1.15);
        const lineHeight = fontSize * 1.24;
        const maxWidth = Math.max(80, width * ts.maxWidth);

        let visibleText = ts.content;
        if (anim.typewriterProgress < 1) {
          const count = Math.max(0, Math.ceil(ts.content.length * anim.typewriterProgress));
          visibleText = ts.content.slice(0, count);
        }

        ctx.save();
        ctx.font = `${ts.italic ? 'italic ' : ''}${ts.fontWeight} ${fontSize}px ${ts.fontFamily}`;
        const fullLines = wrapTextLines(ctx, ts.content, maxWidth);
        const drawLines = anim.typewriterProgress < 1 ? wrapTextLines(ctx, visibleText, maxWidth) : fullLines;

        let maxLineW = 0;
        for (const line of fullLines) {
          maxLineW = Math.max(maxLineW, ctx.measureText(line).width);
        }
        const padX = ts.backgroundEnabled ? ts.backgroundPadding * refScale * 1.45 : fontSize * 0.22;
        const padY = ts.backgroundEnabled ? ts.backgroundPadding * refScale * 0.95 : fontSize * 0.14;
        const boxW = Math.max(fontSize, maxLineW + padX * 2);
        const boxH = fullLines.length * lineHeight + padY * 2;

        const cx = width / 2 + ts.x * width;
        const cy = height / 2 + ts.y * height + anim.offsetY;
        const totalScale = ts.scale * anim.scale;

        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.rotate((ts.rotation * Math.PI) / 180);
        ctx.scale(totalScale, totalScale);

        if (ts.backgroundEnabled && visibleText.length > 0) {
          traceRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, ts.backgroundRadius * refScale);
          ctx.fillStyle = hexToRgba(ts.backgroundColor, ts.backgroundOpacity);
          ctx.fill();
        }

        ctx.textAlign = ts.align;
        ctx.textBaseline = 'middle';

        if (ts.shadow) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
          ctx.shadowBlur = 14 * refScale;
          ctx.shadowOffsetY = 5 * refScale;
        }

        const startY = -((fullLines.length - 1) * lineHeight) / 2;
        const textX = ts.align === 'left' ? -boxW / 2 + padX : ts.align === 'right' ? boxW / 2 - padX : 0;

        for (let i = 0; i < drawLines.length; i++) {
          const line = drawLines[i];
          const ly = startY + i * lineHeight;
          if (ts.stroke) {
            ctx.lineWidth = Math.max(2, fontSize * 0.085);
            ctx.lineJoin = 'round';
            ctx.strokeStyle = ts.strokeColor;
            ctx.strokeText(line, textX, ly);
          }
          ctx.fillStyle = ts.color;
          ctx.fillText(line, textX, ly);
        }
        ctx.restore();

        hitBoxes.push({
          clipId: clip.id,
          kind: 'text',
          cx,
          cy: height / 2 + ts.y * height,
          width: boxW * ts.scale,
          height: boxH * ts.scale,
          rotation: ts.rotation,
        });
      } else if (clip.kind === 'sticker' && clip.sticker) {
        const st = clip.sticker;
        const anim = computeOverlayAnimation(
          st.animationIn,
          st.animationOut,
          st.animationDuration,
          localTime,
          clip.duration,
          height,
        );
        const alpha = clamp(st.opacity * anim.alpha, 0, 1);
        if (alpha <= 0.002) continue;

        const baseScale = refScale * 1.45;
        const totalScale = baseScale * st.scale * anim.scale;
        const cx = width / 2 + st.x * width;
        const cy = height / 2 + st.y * height + anim.offsetY;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.rotate((st.rotation * Math.PI) / 180);
        ctx.scale(totalScale * (st.flipX ? -1 : 1), totalScale);
        ctx.shadowColor = 'rgba(0,0,0,0.28)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;
        const dims = drawStickerVector(ctx, st.stickerId, st.color, st.secondaryColor, st.label);
        ctx.restore();

        hitBoxes.push({
          clipId: clip.id,
          kind: 'sticker',
          cx,
          cy: height / 2 + st.y * height,
          width: dims.width * baseScale * st.scale,
          height: dims.height * baseScale * st.scale,
          rotation: st.rotation,
        });
      }
    }
  }

  return hitBoxes;
}
