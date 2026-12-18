export type AspectRatioId = '16:9' | '9:16' | '1:1' | '4:5';

export type TrackType = 'overlay' | 'video' | 'audio';

export type ClipKind = 'video' | 'image' | 'generated' | 'audio' | 'text' | 'sticker';

export type TransitionType =
  | 'none'
  | 'fade'
  | 'dip-black'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'zoom-in';

export type TextAnimationType = 'none' | 'fade' | 'pop' | 'slide-up' | 'slide-down' | 'typewriter';

export type MaskShape = 'none' | 'circle' | 'rounded' | 'star' | 'heart' | 'arch';

export type CameraMotionType =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'pan-up'
  | 'float';

export type OverlayEffectType =
  | 'none'
  | 'sparkle-dust'
  | 'snowfall'
  | 'confetti-rain'
  | 'heart-float'
  | 'film-frame';

export type StickerId =
  | 'star'
  | 'heart'
  | 'sparkles'
  | 'arrow-right'
  | 'arrow-curved'
  | 'badge-pill'
  | 'speech-bubble'
  | 'play-button'
  | 'check-badge'
  | 'bolt'
  | 'flame'
  | 'sun'
  | 'crown'
  | 'circle-ring'
  | 'rounded-box';

export type SidebarTab =
  | 'templates'
  | 'media'
  | 'text'
  | 'captions'
  | 'elements'
  | 'audio'
  | 'filters'
  | 'transitions';

export type ThemeMode = 'light' | 'dark';

export interface CropRect {
  /** Percentage trimmed from each edge (0..0.45) */
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface TransitionSpec {
  type: TransitionType;
  duration: number;
}

export interface VisualStyle {
  fit: 'contain' | 'cover' | 'blur-fill';
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  opacity: number;
  borderRadius: number;
  filterId: string;
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  hue?: number;
  temperature?: number;
  vignette?: number;
  grain?: number;
  letterbox?: number;
  crop?: CropRect;
  maskShape?: MaskShape;
  motion?: CameraMotionType;
  motionStrength?: number;
  effectId?: OverlayEffectType;
}

export interface AudioStyle {
  volume: number;
  muted: boolean;
  fadeIn: number;
  fadeOut: number;
}

export interface TextStyle {
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: 500 | 700 | 800;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  color: string;
  backgroundColor: string;
  backgroundEnabled: boolean;
  backgroundOpacity: number;
  backgroundPadding: number;
  backgroundRadius: number;
  shadow: boolean;
  stroke: boolean;
  strokeColor: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  maxWidth: number;
  animationIn: TextAnimationType;
  animationOut: TextAnimationType;
  animationDuration: number;
  /** Marks clip as a subtitle/caption so "Apply Style to All Captions" & SRT export target it cleanly */
  isCaption?: boolean;
}

export interface StickerStyle {
  stickerId: StickerId;
  color: string;
  secondaryColor: string;
  label?: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flipX: boolean;
  opacity: number;
  animationIn: TextAnimationType;
  animationOut: TextAnimationType;
  animationDuration: number;
}

export interface Clip {
  id: string;
  trackId: string;
  kind: ClipKind;
  name: string;
  startTime: number;
  duration: number;
  sourceStart: number;
  /** Maximum finite source duration (in source seconds) for video/audio. Undefined means unbounded (still/generated/text/sticker). */
  sourceDuration?: number;
  speed: number;
  assetId?: string;
  visual?: VisualStyle;
  audio?: AudioStyle;
  transitionIn?: TransitionSpec;
  transitionOut?: TransitionSpec;
  text?: TextStyle;
  sticker?: StickerStyle;
}

export interface Track {
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  hidden: boolean;
  locked: boolean;
}

export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  color: string;
}

export type AssetKind = 'video' | 'image' | 'audio' | 'generated';

export interface MediaAsset {
  id: string;
  kind: AssetKind;
  name: string;
  mimeType: string;
  duration: number;
  width?: number;
  height?: number;
  hasAudio?: boolean;
  sizeBytes?: number;
  /** Persisted lightweight preview */
  thumbnail?: string;
  /** Extracted filmstrip thumbnails for video timeline blocks */
  filmstrip?: string[];
  /** Normalized 0..1 peak amplitudes for audio waveform rendering */
  waveform?: number[];
  /** Built-in starter scene id */
  generatorId?: string;
  /** Built-in synthesized audio track id */
  synthId?: string;
  /** Runtime flag: whether a user file blob is persisted in IndexedDB */
  storedInDb?: boolean;
  /** Runtime flag: true for built-in starter assets (not cluttering user's uploaded library unless imported) */
  isStarter?: boolean;
  createdAt: number;
}

export interface Project {
  id: string;
  name: string;
  aspectRatio: AspectRatioId;
  backgroundColor: string;
  tracks: Track[];
  clips: Clip[];
  markers?: TimelineMarker[];
  updatedAt: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  aspectRatio: AspectRatioId;
  clipCount: number;
  duration: number;
  updatedAt: number;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface RenderedHitBox {
  clipId: string;
  kind: ClipKind;
  /** Center in canvas pixels */
  cx: number;
  cy: number;
  width: number;
  height: number;
  rotation: number;
}
