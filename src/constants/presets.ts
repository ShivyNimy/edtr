import type {
  AspectRatioId,
  AudioStyle,
  CameraMotionType,
  CropRect,
  MaskShape,
  OverlayEffectType,
  StickerId,
  StickerStyle,
  TextAnimationType,
  TextStyle,
  TransitionType,
  VisualStyle,
} from '@/types/editor';

export interface AspectRatioOption {
  id: AspectRatioId;
  label: string;
  hint: string;
  widthRatio: number;
  heightRatio: number;
}

export const ASPECT_RATIOS: AspectRatioOption[] = [
  { id: '16:9', label: '16:9', hint: 'YouTube & Widescreen', widthRatio: 16, heightRatio: 9 },
  { id: '9:16', label: '9:16', hint: 'Reels, TikTok & Shorts', widthRatio: 9, heightRatio: 16 },
  { id: '1:1', label: '1:1', hint: 'Square Post', widthRatio: 1, heightRatio: 1 },
  { id: '4:5', label: '4:5', hint: 'Portrait Feed', widthRatio: 4, heightRatio: 5 },
];

export function getDimensionsForAspect(
  ratio: AspectRatioId,
  shortEdge = 720,
): { width: number; height: number } {
  const opt = ASPECT_RATIOS.find((r) => r.id === ratio) ?? ASPECT_RATIOS[0];
  let w: number;
  let h: number;
  if (opt.widthRatio >= opt.heightRatio) {
    h = shortEdge;
    w = Math.round((shortEdge * opt.widthRatio) / opt.heightRatio);
  } else {
    w = shortEdge;
    h = Math.round((shortEdge * opt.heightRatio) / opt.widthRatio);
  }
  return {
    width: w % 2 === 0 ? w : w + 1,
    height: h % 2 === 0 ? h : h + 1,
  };
}

export interface FontOption {
  id: string;
  label: string;
  family: string;
  preview: string;
}

export const FONT_OPTIONS: FontOption[] = [
  { id: 'jakarta', label: 'Friendly Sans', family: '"Plus Jakarta Sans", system-ui, sans-serif', preview: 'Aa' },
  { id: 'bricolage', label: 'Playful Display', family: '"Bricolage Grotesque", system-ui, sans-serif', preview: 'Aa' },
  { id: 'playfair', label: 'Classic Serif', family: '"Playfair Display", Georgia, serif', preview: 'Aa' },
  { id: 'mono', label: 'Modern Mono', family: '"JetBrains Mono", monospace', preview: 'Aa' },
  { id: 'impact', label: 'Bold Poster', family: 'Impact, "Arial Black", "Bricolage Grotesque", sans-serif', preview: 'AA' },
];

export const COLOR_SWATCHES = [
  '#FFFFFF',
  '#18181B',
  '#FF6B57',
  '#F59E0B',
  '#FACC15',
  '#10B981',
  '#06B6D4',
  '#3B82F6',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#F4F4F5',
];

export const BG_COLOR_SWATCHES = [
  '#0F1117',
  '#000000',
  '#1E1B4B',
  '#0F2922',
  '#2D1B24',
  '#FAF8F5',
  '#E0E7FF',
  '#FEF3C7',
];

export const MARKER_COLORS = ['#F59E0B', '#EC4899', '#10B981', '#3B82F6', '#8B5CF6', '#FF634D'];

export interface FilterPreset {
  id: string;
  name: string;
  css: string;
  swatch: string;
}

export const FILTER_PRESETS: FilterPreset[] = [
  { id: 'none', name: 'Original', css: '', swatch: 'linear-gradient(135deg, #60a5fa, #f59e0b)' },
  {
    id: 'warm',
    name: 'Warm Sun',
    css: 'brightness(1.06) saturate(1.22) sepia(0.22) hue-rotate(-6deg)',
    swatch: 'linear-gradient(135deg, #fb923c, #fde047)',
  },
  {
    id: 'cool',
    name: 'Cool Breeze',
    css: 'brightness(1.03) contrast(1.05) saturate(1.05) hue-rotate(14deg)',
    swatch: 'linear-gradient(135deg, #38bdf8, #818cf8)',
  },
  {
    id: 'vivid',
    name: 'Crisp Vivid',
    css: 'contrast(1.16) saturate(1.38) brightness(1.02)',
    swatch: 'linear-gradient(135deg, #ec4899, #3b82f6)',
  },
  {
    id: 'cinema',
    name: 'Cinema Teal',
    css: 'contrast(1.18) saturate(1.12) sepia(0.14) hue-rotate(165deg) brightness(0.96)',
    swatch: 'linear-gradient(135deg, #0d9488, #f97316)',
  },
  {
    id: 'vintage',
    name: 'Vintage Film',
    css: 'sepia(0.38) contrast(1.08) brightness(0.96) saturate(0.88)',
    swatch: 'linear-gradient(135deg, #d97706, #78716c)',
  },
  {
    id: 'golden',
    name: 'Golden Hour',
    css: 'sepia(0.28) saturate(1.42) brightness(1.08) contrast(1.06)',
    swatch: 'linear-gradient(135deg, #f59e0b, #ef4444)',
  },
  {
    id: 'fresh',
    name: 'Fresh Pop',
    css: 'brightness(1.1) contrast(1.08) saturate(1.24)',
    swatch: 'linear-gradient(135deg, #34d399, #38bdf8)',
  },
  {
    id: 'matte',
    name: 'Soft Matte',
    css: 'contrast(0.88) brightness(1.08) saturate(0.86)',
    swatch: 'linear-gradient(135deg, #a78bfa, #cbd5e1)',
  },
  {
    id: 'sunset',
    name: 'Sunset Glow',
    css: 'contrast(1.08) saturate(1.32) sepia(0.24) hue-rotate(-18deg) brightness(1.04)',
    swatch: 'linear-gradient(135deg, #f43f5e, #fb923c)',
  },
  {
    id: 'noir',
    name: 'Noir B&W',
    css: 'grayscale(1) contrast(1.26) brightness(0.98)',
    swatch: 'linear-gradient(135deg, #18181b, #a1a1aa)',
  },
  {
    id: 'dreamy',
    name: 'Pastel Dream',
    css: 'brightness(1.12) saturate(0.92) contrast(0.92) hue-rotate(-10deg)',
    swatch: 'linear-gradient(135deg, #f9a8d4, #bae6fd)',
  },
];

export interface OverlayEffectOption {
  id: OverlayEffectType;
  name: string;
  description: string;
  swatch: string;
}

export const OVERLAY_EFFECTS: OverlayEffectOption[] = [
  { id: 'none', name: 'None', description: 'Clean original clip', swatch: 'linear-gradient(135deg, #334155, #1e293b)' },
  { id: 'sparkle-dust', name: 'Sparkle Dust', description: 'Soft twinkling magic motes', swatch: 'linear-gradient(135deg, #312e81, #fbbf24)' },
  { id: 'snowfall', name: 'Gentle Snow', description: 'Cozy drifting snowflakes', swatch: 'linear-gradient(135deg, #0ea5e9, #e0f2fe)' },
  { id: 'confetti-rain', name: 'Confetti Pop', description: 'Falling party confetti', swatch: 'linear-gradient(135deg, #ec4899, #facc15)' },
  { id: 'heart-float', name: 'Floating Hearts', description: 'Warm rising mini hearts', swatch: 'linear-gradient(135deg, #f43f5e, #fda4af)' },
  { id: 'film-frame', name: 'Retro Film', description: 'Subtle warm cinema dust & flicker', swatch: 'linear-gradient(135deg, #78350f, #d6d3d1)' },
];

export interface CameraMotionOption {
  id: CameraMotionType;
  name: string;
  description: string;
}

export const CAMERA_MOTIONS: CameraMotionOption[] = [
  { id: 'none', name: 'Still', description: 'No camera movement' },
  { id: 'zoom-in', name: 'Slow Zoom In', description: 'Gently pulls closer — great for photos' },
  { id: 'zoom-out', name: 'Slow Zoom Out', description: 'Smoothly reveals the wider scene' },
  { id: 'pan-left', name: 'Drift Left', description: 'Glides softly from right to left' },
  { id: 'pan-right', name: 'Drift Right', description: 'Glides softly from left to right' },
  { id: 'pan-up', name: 'Rise Up', description: 'Tilts gently upward' },
  { id: 'float', name: 'Gentle Float', description: 'Subtle breathing handheld motion' },
];

export interface MaskShapeOption {
  id: MaskShape;
  name: string;
}

export const MASK_SHAPES: MaskShapeOption[] = [
  { id: 'none', name: 'Normal' },
  { id: 'rounded', name: 'Soft Box' },
  { id: 'circle', name: 'Circle' },
  { id: 'arch', name: 'Arch' },
  { id: 'heart', name: 'Heart' },
  { id: 'star', name: 'Star' },
];

export interface PipLayoutOption {
  id: string;
  name: string;
  patch: Partial<VisualStyle>;
}

export const PIP_LAYOUTS: PipLayoutOption[] = [
  { id: 'full', name: 'Full', patch: { x: 0, y: 0, scale: 1, borderRadius: 0, maskShape: 'none', crop: { top: 0, right: 0, bottom: 0, left: 0 } } },
  { id: 'pip-br', name: 'Bottom Right', patch: { x: 0.3, y: 0.28, scale: 0.34, borderRadius: 28, maskShape: 'none' } },
  { id: 'pip-bl', name: 'Bottom Left', patch: { x: -0.3, y: 0.28, scale: 0.34, borderRadius: 28, maskShape: 'none' } },
  { id: 'pip-tr', name: 'Top Right', patch: { x: 0.3, y: -0.28, scale: 0.34, borderRadius: 28, maskShape: 'none' } },
  { id: 'pip-circle', name: 'Round Bubble', patch: { x: -0.32, y: 0.28, scale: 0.34, borderRadius: 0, maskShape: 'circle' } },
  { id: 'split-left', name: 'Left Half', patch: { x: -0.25, y: 0, scale: 1, borderRadius: 0, maskShape: 'none', crop: { top: 0, right: 0.45, bottom: 0, left: 0 } } },
  { id: 'split-right', name: 'Right Half', patch: { x: 0.25, y: 0, scale: 1, borderRadius: 0, maskShape: 'none', crop: { top: 0, right: 0, bottom: 0, left: 0.45 } } },
];

export interface TransitionOption {
  id: TransitionType;
  name: string;
  description: string;
}

export const TRANSITION_OPTIONS: TransitionOption[] = [
  { id: 'none', name: 'None', description: 'Crisp direct cut' },
  { id: 'fade', name: 'Smooth Fade', description: 'Gentle dissolve in or out' },
  { id: 'dip-black', name: 'Dip to Black', description: 'Classic cinema fade' },
  { id: 'slide-left', name: 'Slide Left', description: 'Glides in from the right' },
  { id: 'slide-right', name: 'Slide Right', description: 'Glides in from the left' },
  { id: 'slide-up', name: 'Slide Up', description: 'Rises smoothly into view' },
  { id: 'zoom-in', name: 'Zoom Pop', description: 'Soft energetic zoom' },
];

export interface TextAnimationOption {
  id: TextAnimationType;
  name: string;
}

export const TEXT_ANIMATIONS: TextAnimationOption[] = [
  { id: 'none', name: 'None' },
  { id: 'fade', name: 'Fade' },
  { id: 'pop', name: 'Pop' },
  { id: 'slide-up', name: 'Slide Up' },
  { id: 'slide-down', name: 'Slide Down' },
  { id: 'typewriter', name: 'Typewriter' },
];

export const DEFAULT_CROP: CropRect = { top: 0, right: 0, bottom: 0, left: 0 };

export const DEFAULT_VISUAL_STYLE: VisualStyle = {
  fit: 'cover',
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flipX: false,
  flipY: false,
  opacity: 1,
  borderRadius: 0,
  filterId: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
  hue: 0,
  temperature: 0,
  vignette: 0,
  grain: 0,
  letterbox: 0,
  crop: { ...DEFAULT_CROP },
  maskShape: 'none',
  motion: 'none',
  motionStrength: 0.55,
  effectId: 'none',
};

export const DEFAULT_AUDIO_STYLE: AudioStyle = {
  volume: 1,
  muted: false,
  fadeIn: 0,
  fadeOut: 0,
};

export interface TextTemplate {
  id: string;
  name: string;
  subtitle: string;
  duration: number;
  style: TextStyle;
}

const baseText: TextStyle = {
  content: 'Your Title Here',
  fontFamily: FONT_OPTIONS[0].family,
  fontSize: 72,
  fontWeight: 800,
  italic: false,
  align: 'center',
  color: '#FFFFFF',
  backgroundColor: '#18181B',
  backgroundEnabled: false,
  backgroundOpacity: 0.72,
  backgroundPadding: 20,
  backgroundRadius: 18,
  shadow: true,
  stroke: false,
  strokeColor: '#18181B',
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  opacity: 1,
  maxWidth: 0.84,
  animationIn: 'pop',
  animationOut: 'fade',
  animationDuration: 0.45,
};

export const TEXT_TEMPLATES: TextTemplate[] = [
  {
    id: 'big-title',
    name: 'Big Title',
    subtitle: 'Bold opening headline',
    duration: 3.5,
    style: {
      ...baseText,
      content: 'Your Story Starts Here',
      fontFamily: FONT_OPTIONS[1].family,
      fontSize: 88,
      fontWeight: 800,
      animationIn: 'pop',
    },
  },
  {
    id: 'subtitle',
    name: 'Clean Caption',
    subtitle: 'Easy-to-read subtitle bar',
    duration: 3.5,
    style: {
      ...baseText,
      content: 'Add your caption right here',
      fontSize: 42,
      fontWeight: 700,
      y: 0.34,
      backgroundEnabled: true,
      backgroundColor: '#0F1117',
      backgroundOpacity: 0.78,
      backgroundPadding: 16,
      backgroundRadius: 14,
      shadow: false,
      animationIn: 'fade',
      isCaption: true,
    },
  },
  {
    id: 'lower-third',
    name: 'Name Tag',
    subtitle: 'Speaker label in corner',
    duration: 4,
    style: {
      ...baseText,
      content: 'Alex Rivera\nCreator & Filmmaker',
      fontSize: 38,
      fontWeight: 700,
      align: 'left',
      x: -0.22,
      y: 0.32,
      backgroundEnabled: true,
      backgroundColor: '#5B5CE6',
      backgroundOpacity: 0.94,
      backgroundPadding: 18,
      backgroundRadius: 16,
      shadow: true,
      animationIn: 'slide-up',
    },
  },
  {
    id: 'pop-sticker',
    name: 'Highlight Pill',
    subtitle: 'Bright callout badge',
    duration: 3,
    style: {
      ...baseText,
      content: 'WATCH THIS!',
      fontFamily: FONT_OPTIONS[1].family,
      fontSize: 56,
      fontWeight: 800,
      color: '#18181B',
      backgroundEnabled: true,
      backgroundColor: '#FACC15',
      backgroundOpacity: 1,
      backgroundPadding: 20,
      backgroundRadius: 999,
      rotation: -4,
      shadow: true,
      animationIn: 'pop',
    },
  },
  {
    id: 'editorial',
    name: 'Classic Serif',
    subtitle: 'Warm cinematic title',
    duration: 4,
    style: {
      ...baseText,
      content: 'A Quiet Morning',
      fontFamily: FONT_OPTIONS[2].family,
      fontSize: 80,
      fontWeight: 700,
      italic: true,
      color: '#FFFBEB',
      animationIn: 'fade',
      animationDuration: 0.7,
    },
  },
  {
    id: 'typewriter',
    name: 'Typewriter Note',
    subtitle: 'Types out letter by letter',
    duration: 4,
    style: {
      ...baseText,
      content: 'Chapter 01 — Let’s go.',
      fontFamily: FONT_OPTIONS[3].family,
      fontSize: 44,
      fontWeight: 500,
      backgroundEnabled: true,
      backgroundColor: '#18181B',
      backgroundOpacity: 0.65,
      backgroundPadding: 16,
      backgroundRadius: 10,
      animationIn: 'typewriter',
      animationDuration: 1.4,
    },
  },
  {
    id: 'end-card',
    name: 'End Card',
    subtitle: 'Friendly sign-off message',
    duration: 3.5,
    style: {
      ...baseText,
      content: 'Thanks for watching!',
      fontFamily: FONT_OPTIONS[1].family,
      fontSize: 74,
      fontWeight: 800,
      color: '#FFFFFF',
      backgroundEnabled: true,
      backgroundColor: '#FF6B57',
      backgroundOpacity: 0.96,
      backgroundPadding: 26,
      backgroundRadius: 24,
      animationIn: 'pop',
    },
  },
];

export interface CaptionStylePreset {
  id: string;
  name: string;
  style: Omit<TextStyle, 'content'>;
}

export const CAPTION_STYLES: CaptionStylePreset[] = [
  {
    id: 'dark-pill',
    name: 'Clean Pill',
    style: {
      ...baseText,
      fontSize: 44,
      fontWeight: 700,
      y: 0.34,
      color: '#FFFFFF',
      backgroundEnabled: true,
      backgroundColor: '#0F1117',
      backgroundOpacity: 0.82,
      backgroundPadding: 16,
      backgroundRadius: 14,
      shadow: false,
      animationIn: 'fade',
      animationOut: 'fade',
      animationDuration: 0.18,
      isCaption: true,
    },
  },
  {
    id: 'yellow-pop',
    name: 'Bold Yellow',
    style: {
      ...baseText,
      fontFamily: FONT_OPTIONS[1].family,
      fontSize: 54,
      fontWeight: 800,
      y: 0.3,
      color: '#FACC15',
      backgroundEnabled: false,
      shadow: true,
      stroke: true,
      strokeColor: '#0F1117',
      animationIn: 'pop',
      animationOut: 'fade',
      animationDuration: 0.2,
      isCaption: true,
    },
  },
  {
    id: 'white-outline',
    name: 'Crisp Outline',
    style: {
      ...baseText,
      fontSize: 48,
      fontWeight: 800,
      y: 0.34,
      color: '#FFFFFF',
      backgroundEnabled: false,
      shadow: true,
      stroke: true,
      strokeColor: '#18181B',
      animationIn: 'slide-up',
      animationOut: 'fade',
      animationDuration: 0.2,
      isCaption: true,
    },
  },
  {
    id: 'indigo-card',
    name: 'Creator Pop',
    style: {
      ...baseText,
      fontFamily: FONT_OPTIONS[1].family,
      fontSize: 46,
      fontWeight: 800,
      y: 0.32,
      color: '#FFFFFF',
      backgroundEnabled: true,
      backgroundColor: '#5558E6',
      backgroundOpacity: 0.94,
      backgroundPadding: 16,
      backgroundRadius: 16,
      shadow: true,
      animationIn: 'pop',
      animationOut: 'fade',
      animationDuration: 0.22,
      isCaption: true,
    },
  },
  {
    id: 'warm-cream',
    name: 'Soft Paper',
    style: {
      ...baseText,
      fontSize: 42,
      fontWeight: 700,
      y: 0.34,
      color: '#18181B',
      backgroundEnabled: true,
      backgroundColor: '#FFFBEB',
      backgroundOpacity: 0.94,
      backgroundPadding: 16,
      backgroundRadius: 14,
      shadow: true,
      animationIn: 'fade',
      animationOut: 'fade',
      animationDuration: 0.18,
      isCaption: true,
    },
  },
];

export interface StickerTemplate {
  id: StickerId;
  name: string;
  defaultStyle: StickerStyle;
}

const makeSticker = (
  stickerId: StickerId,
  color: string,
  secondaryColor = '#FFFFFF',
  extra: Partial<StickerStyle> = {},
): StickerStyle => ({
  stickerId,
  color,
  secondaryColor,
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flipX: false,
  opacity: 1,
  animationIn: 'pop',
  animationOut: 'fade',
  animationDuration: 0.35,
  ...extra,
});

export const STICKER_TEMPLATES: StickerTemplate[] = [
  { id: 'sparkles', name: 'Sparkles', defaultStyle: makeSticker('sparkles', '#FACC15', '#FEF08A') },
  { id: 'star', name: 'Star', defaultStyle: makeSticker('star', '#F59E0B', '#FEF3C7') },
  { id: 'heart', name: 'Heart', defaultStyle: makeSticker('heart', '#FF5A79', '#FFE4E6') },
  { id: 'arrow-right', name: 'Arrow', defaultStyle: makeSticker('arrow-right', '#FF6B57', '#FFFFFF') },
  { id: 'arrow-curved', name: 'Pointer', defaultStyle: makeSticker('arrow-curved', '#FFFFFF', '#FF6B57') },
  {
    id: 'badge-pill',
    name: 'Badge',
    defaultStyle: makeSticker('badge-pill', '#EF4444', '#FFFFFF', { label: 'NEW!' }),
  },
  {
    id: 'speech-bubble',
    name: 'Bubble',
    defaultStyle: makeSticker('speech-bubble', '#FFFFFF', '#18181B', { label: 'Hi!' }),
  },
  { id: 'play-button', name: 'Play', defaultStyle: makeSticker('play-button', '#6366F1', '#FFFFFF') },
  { id: 'check-badge', name: 'Check', defaultStyle: makeSticker('check-badge', '#10B981', '#FFFFFF') },
  { id: 'bolt', name: 'Bolt', defaultStyle: makeSticker('bolt', '#FACC15', '#FFFFFF') },
  { id: 'flame', name: 'Flame', defaultStyle: makeSticker('flame', '#F97316', '#FDE047') },
  { id: 'sun', name: 'Sun', defaultStyle: makeSticker('sun', '#FBBF24', '#FEF08A') },
  { id: 'crown', name: 'Crown', defaultStyle: makeSticker('crown', '#F59E0B', '#FEF08A') },
  { id: 'circle-ring', name: 'Circle', defaultStyle: makeSticker('circle-ring', '#FF6B57', '#FFFFFF') },
  { id: 'rounded-box', name: 'Frame', defaultStyle: makeSticker('rounded-box', '#FFFFFF', '#6366F1') },
];

export const MIN_CLIP_DURATION = 0.25;
export const DEFAULT_IMAGE_DURATION = 4;
export const DEFAULT_GENERATED_DURATION = 4;
export const DEFAULT_STICKER_DURATION = 3;
