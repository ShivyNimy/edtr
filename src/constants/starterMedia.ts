export interface StarterSceneDef {
  id: string;
  assetId: string;
  name: string;
  mood: string;
  defaultDuration: number;
  previewGradient: string;
}

export const STARTER_SCENES: StarterSceneDef[] = [
  {
    id: 'sunrise-hills',
    assetId: 'starter-scene-sunrise-hills',
    name: 'Sunrise Hills',
    mood: 'Warm intro',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(180deg, #4338ca 0%, #f97316 58%, #fde047 100%)',
  },
  {
    id: 'ocean-waves',
    assetId: 'starter-scene-ocean-waves',
    name: 'Ocean Breeze',
    mood: 'Calm travel',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(180deg, #0284c7 0%, #06b6d4 52%, #0f766e 100%)',
  },
  {
    id: 'floating-bokeh',
    assetId: 'starter-scene-floating-bokeh',
    name: 'Dreamy Bokeh',
    mood: 'Soft backdrop',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(135deg, #312e81 0%, #9333ea 52%, #ec4899 100%)',
  },
  {
    id: 'pastel-blobs',
    assetId: 'starter-scene-pastel-blobs',
    name: 'Pastel Studio',
    mood: 'Bright & playful',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(135deg, #fef3c7 0%, #fbcfe8 48%, #c7d2fe 100%)',
  },
  {
    id: 'forest-mist',
    assetId: 'starter-scene-forest-mist',
    name: 'Forest Mist',
    mood: 'Peaceful nature',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(180deg, #a7f3d0 0%, #10b981 48%, #064e3b 100%)',
  },
  {
    id: 'warm-sunset',
    assetId: 'starter-scene-warm-sunset',
    name: 'Peach Glow',
    mood: 'Product & lifestyle',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(135deg, #ffedd5 0%, #fdba74 50%, #fb7185 100%)',
  },
  {
    id: 'starry-night',
    assetId: 'starter-scene-starry-night',
    name: 'Starry Night',
    mood: 'Cozy outro',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(180deg, #020617 0%, #1e1b4b 65%, #312e81 100%)',
  },
  {
    id: 'retro-sunset',
    assetId: 'starter-scene-retro-sunset',
    name: 'Retro Horizon',
    mood: 'Energetic vibe',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(180deg, #1e1b4b 0%, #db2777 55%, #f59e0b 100%)',
  },
  {
    id: 'mint-aurora',
    assetId: 'starter-scene-mint-aurora',
    name: 'Aurora Glow',
    mood: 'Modern minimal',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(135deg, #042f2e 0%, #0d9488 50%, #6366f1 100%)',
  },
  {
    id: 'confetti-pop',
    assetId: 'starter-scene-confetti-pop',
    name: 'Party Confetti',
    mood: 'Celebration',
    defaultDuration: 4,
    previewGradient: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #ff6b57 100%)',
  },
  {
    id: 'slate-studio',
    assetId: 'starter-scene-slate-studio',
    name: 'Studio Spotlight',
    mood: 'Clean tutorial',
    defaultDuration: 4.5,
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%)',
  },
];

export type StarterAudioCategory = 'music' | 'sfx';

export interface StarterAudioDef {
  id: string;
  assetId: string;
  name: string;
  category: StarterAudioCategory;
  tag: string;
  duration: number;
  accent: string;
}

export const STARTER_AUDIO: StarterAudioDef[] = [
  {
    id: 'sunny-plucks',
    assetId: 'starter-audio-sunny-plucks',
    name: 'Sunny Plucks',
    category: 'music',
    tag: 'Upbeat · Happy',
    duration: 12,
    accent: '#F59E0B',
  },
  {
    id: 'upbeat-groove',
    assetId: 'starter-audio-upbeat-groove',
    name: 'Bright Groove',
    category: 'music',
    tag: 'Pop · Reels',
    duration: 12,
    accent: '#EC4899',
  },
  {
    id: 'lofi-breeze',
    assetId: 'starter-audio-lofi-breeze',
    name: 'Lo-Fi Breeze',
    category: 'music',
    tag: 'Chill · Warm',
    duration: 12,
    accent: '#8B5CF6',
  },
  {
    id: 'calm-horizon',
    assetId: 'starter-audio-calm-horizon',
    name: 'Calm Horizon',
    category: 'music',
    tag: 'Ambient · Soft',
    duration: 12,
    accent: '#06B6D4',
  },
  {
    id: 'sfx-pop',
    assetId: 'starter-audio-sfx-pop',
    name: 'Soft Pop',
    category: 'sfx',
    tag: 'Bubble click',
    duration: 0.4,
    accent: '#EC4899',
  },
  {
    id: 'sfx-chime',
    assetId: 'starter-audio-sfx-chime',
    name: 'Sparkle Chime',
    category: 'sfx',
    tag: 'Bright ding',
    duration: 1.2,
    accent: '#10B981',
  },
  {
    id: 'sfx-whoosh',
    assetId: 'starter-audio-sfx-whoosh',
    name: 'Air Whoosh',
    category: 'sfx',
    tag: 'Transition sweep',
    duration: 0.65,
    accent: '#3B82F6',
  },
  {
    id: 'sfx-rise',
    assetId: 'starter-audio-sfx-rise',
    name: 'Reveal Rise',
    category: 'sfx',
    tag: 'Upward shimmer',
    duration: 1.1,
    accent: '#6366F1',
  },
];
