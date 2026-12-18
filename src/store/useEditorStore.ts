import { create } from 'zustand';
import {
  DEFAULT_AUDIO_STYLE,
  DEFAULT_GENERATED_DURATION,
  DEFAULT_IMAGE_DURATION,
  DEFAULT_STICKER_DURATION,
  DEFAULT_VISUAL_STYLE,
  MARKER_COLORS,
  MIN_CLIP_DURATION,
} from '@/constants/presets';
import { createId } from '@/lib/id';
import { buildStarterAssets, mediaManager } from '@/lib/mediaManager';
import type { CaptionCue } from '@/lib/srt';
import {
  deleteSavedProject,
  loadProjectById,
  saveMediaBlob,
  saveProjectSnapshot,
} from '@/lib/storage';
import { createTemplateProject, VIDEO_TEMPLATES } from '@/lib/templates';
import { clamp, formatTimecode, roundTime } from '@/lib/time';
import {
  closeTrackGaps as closeTrackGapsFn,
  createEmptyProject,
  detachAudioFromClip,
  findAvailableStart,
  findSplittableClip,
  getProjectDuration,
  getTrackEndTime,
  getTrackTypeForClipKind,
  isClipCompatibleWithTrack,
  resolveTrackPlacement,
  rippleDeleteClip as rippleDeleteClipFn,
  setClipSpeed,
  splitClipAtTime,
  trimClipLeft,
  trimClipRight,
  trimClipToPlayhead,
} from '@/lib/timeline';
import type {
  AspectRatioId,
  AudioStyle,
  Clip,
  MediaAsset,
  Project,
  RenderedHitBox,
  SidebarTab,
  StickerStyle,
  TextStyle,
  ThemeMode,
  TimelineMarker,
  ToastMessage,
  Track,
  TrackType,
  TransitionSpec,
  VisualStyle,
} from '@/types/editor';

const MAX_HISTORY = 50;
const THEME_KEY = 'edtr:theme:v1';

interface HistoryEntry {
  label: string;
  project: Project;
}

/** High-frequency playhead channel so the timeline needle glides at 60fps without React churn. */
class PlayheadBus {
  private time = 0;
  private listeners = new Set<(time: number) => void>();

  get(): number {
    return this.time;
  }

  set(next: number): void {
    this.time = Math.max(0, next);
    for (const cb of this.listeners) cb(this.time);
  }

  subscribe(cb: (time: number) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}

export const playheadBus = new PlayheadBus();

/** Shared latest rendered hit-boxes from PreviewStage canvas compositor. */
export const latestHitBoxes: { current: RenderedHitBox[] } = { current: [] };

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

function cloneProject(project: Project): Project {
  return structuredClone(project);
}

function insertVideoTrack(tracks: Track[], created: Track): Track[] {
  const firstVideoIdx = tracks.findIndex((t) => t.type === 'video');
  if (firstVideoIdx === -1) {
    const firstAudioIdx = tracks.findIndex((t) => t.type === 'audio');
    if (firstAudioIdx === -1) return [...tracks, created];
    return [...tracks.slice(0, firstAudioIdx), created, ...tracks.slice(firstAudioIdx)];
  }
  return [...tracks.slice(0, firstVideoIdx), created, ...tracks.slice(firstVideoIdx)];
}

function findOrCreateTrack(
  tracks: Track[],
  type: TrackType,
  preferredTrackId?: string,
  preferBottom = true,
  preferredName?: string,
): { tracks: Track[]; trackId: string } {
  if (preferredTrackId) {
    const match = tracks.find((t) => t.id === preferredTrackId && t.type === type && !t.locked);
    if (match) return { tracks, trackId: match.id };
  }
  if (preferredName) {
    const named = tracks.find(
      (t) => t.type === type && !t.locked && t.name.toLowerCase() === preferredName.toLowerCase(),
    );
    if (named) return { tracks, trackId: named.id };
  }
  const matching = tracks.filter((t) => t.type === type && !t.locked);
  if (matching.length > 0 && !preferredName) {
    return { tracks, trackId: (preferBottom ? matching[matching.length - 1] : matching[0]).id };
  }
  const count = tracks.filter((t) => t.type === type).length + 1;
  const label =
    preferredName ?? (type === 'video' ? `Video ${count}` : type === 'audio' ? `Audio ${count}` : `Text ${count}`);
  const created: Track = {
    id: createId('track'),
    name: label,
    type,
    muted: false,
    hidden: false,
    locked: false,
  };
  const next =
    type === 'overlay'
      ? [created, ...tracks]
      : type === 'audio'
        ? [...tracks, created]
        : insertVideoTrack(tracks, created);
  return { tracks: next, trackId: created.id };
}

function warmStarterAudioForProject(
  project: Project,
  assets: Record<string, MediaAsset>,
): Record<string, MediaAsset> {
  const next = { ...assets };
  for (const clip of project.clips) {
    const asset = clip.assetId ? next[clip.assetId] : undefined;
    if (asset?.synthId && !asset.waveform) {
      const synth = mediaManager.ensureStarterAudio(asset.synthId);
      next[asset.id] = { ...asset, waveform: synth.waveform };
    }
  }
  return next;
}

export type PreviewSpeed = 0.5 | 1 | 1.5 | 2;
export type RecordMode = 'camera' | 'screen' | null;

export interface EditorState {
  project: Project;
  assets: Record<string, MediaAsset>;
  past: HistoryEntry[];
  future: HistoryEntry[];
  historyLocked: boolean;

  selectedClipId: string | null;
  editingTextClipId: string | null;

  currentTime: number;
  isPlaying: boolean;
  loop: boolean;
  previewSpeed: PreviewSpeed;
  showGrid: boolean;
  masterVolume: number;
  masterMuted: boolean;

  pxPerSecond: number;
  snapping: boolean;
  snapGuideTime: number | null;
  timelineMode: 'storyboard' | 'tracks';
  timelineCollapsed: boolean;

  activeTab: SidebarTab;
  sidebarOpen: boolean;
  mobileInspectorOpen: boolean;
  inspectorOpen: boolean;
  theme: ThemeMode;
  exportOpen: boolean;
  helpOpen: boolean;
  projectsOpen: boolean;
  recordMode: RecordMode;
  tourStep: number | null;
  saveStatus: 'saved' | 'saving';
  toasts: ToastMessage[];

  // Toast helpers
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // UI controls
  setActiveTab: (tab: SidebarTab) => void;
  openTab: (tab: SidebarTab) => void;
  setSidebarOpen: (open: boolean) => void;
  setMobileInspectorOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  setTimelineMode: (mode: 'storyboard' | 'tracks') => void;
  toggleTimelineCollapsed: () => void;
  reorderVisualClip: (clipId: string, direction: 'left' | 'right') => void;
  toggleTheme: () => void;
  setExportOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  setProjectsOpen: (open: boolean) => void;
  setRecordMode: (mode: RecordMode) => void;
  startTour: () => void;
  setTourStep: (step: number | null) => void;
  setSaveStatus: (status: 'saved' | 'saving') => void;
  setEditingTextClipId: (id: string | null) => void;

  // Selection & timeline view
  selectClip: (id: string | null) => void;
  setPxPerSecond: (pps: number) => void;
  toggleSnapping: () => void;
  setSnapGuideTime: (time: number | null) => void;

  // Playback
  setCurrentTime: (time: number, syncBus?: boolean) => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  toggleLoop: () => void;
  cyclePreviewSpeed: () => void;
  toggleGrid: () => void;
  setMasterVolume: (vol: number) => void;
  toggleMasterMute: () => void;

  // History
  beginHistoryGroup: (label: string) => void;
  endHistoryGroup: () => void;
  undo: () => void;
  redo: () => void;

  // Project settings & library
  setProjectName: (name: string) => void;
  setAspectRatio: (ratio: AspectRatioId) => void;
  setBackgroundColor: (color: string) => void;
  hydrateProject: (project: Project, assets: Record<string, MediaAsset>) => void;
  loadTemplate: (templateId: string) => void;
  loadSampleProject: () => void;
  resetProject: () => void;
  switchProject: (projectId: string) => void;
  duplicateCurrentProject: () => void;
  deleteProjectFromLibrary: (projectId: string) => void;
  importProjectObject: (project: Project) => void;

  // Tracks
  addTrack: (type: TrackType) => void;
  removeTrack: (trackId: string) => void;
  updateTrack: (trackId: string, patch: Partial<Pick<Track, 'name' | 'muted' | 'hidden' | 'locked'>>) => void;

  // Markers
  addMarker: (label?: string, time?: number) => void;
  updateMarker: (id: string, patch: Partial<Pick<TimelineMarker, 'label' | 'color' | 'time'>>) => void;
  deleteMarker: (id: string) => void;

  // Assets
  addAsset: (asset: MediaAsset) => void;
  enrichAsset: (assetId: string, patch: Partial<MediaAsset>) => void;
  removeAsset: (assetId: string) => void;

  // Clips
  addClipFromAsset: (
    assetId: string,
    opts?: { trackId?: string; startTime?: number; select?: boolean; mode?: 'append' | 'playhead' },
  ) => Clip | null;
  addTextClip: (name: string, style: TextStyle, duration: number, startTime?: number) => Clip;
  addCaptionBatch: (cues: CaptionCue[], style: Omit<TextStyle, 'content'>) => number;
  addStickerClip: (name: string, style: StickerStyle, duration?: number) => Clip;
  updateClip: (clipId: string, patch: Partial<Clip>, historyLabel?: string) => void;
  updateClipVisual: (clipId: string, patch: Partial<VisualStyle>, historyLabel?: string) => void;
  updateClipAudio: (clipId: string, patch: Partial<AudioStyle>, historyLabel?: string) => void;
  updateClipText: (clipId: string, patch: Partial<TextStyle>, historyLabel?: string) => void;
  updateClipSticker: (clipId: string, patch: Partial<StickerStyle>, historyLabel?: string) => void;
  updateClipTransition: (
    clipId: string,
    edge: 'in' | 'out',
    spec: TransitionSpec | undefined,
    historyLabel?: string,
  ) => void;
  moveClip: (clipId: string, targetTrackId: string, startTime: number) => void;
  moveClipLayer: (clipId: string, direction: 'up' | 'down') => void;
  trimClip: (clipId: string, edge: 'left' | 'right', targetTime: number) => void;
  trimToPlayhead: (side: 'left' | 'right', specificClipId?: string) => boolean;
  changeClipSpeed: (clipId: string, speed: number) => void;
  splitAtPlayhead: (specificClipId?: string) => boolean;
  duplicateClip: (clipId: string) => void;
  deleteClip: (clipId: string) => void;
  rippleDeleteClip: (clipId: string) => void;
  closeTrackGaps: (trackId?: string) => void;
  detachAudio: (clipId: string) => void;
  freezeFrame: (specificClipId?: string) => Promise<boolean>;

  // Batch & smart helpers
  applyLookToAll: (sourceClipId: string) => void;
  applyTransitionToAll: (edge: 'in' | 'out', spec: TransitionSpec | undefined) => void;
  applyStyleToAllCaptions: (style: Omit<TextStyle, 'content'>) => void;
  balanceMusicForVoice: () => void;
}

const commitMutation = (
  state: EditorState,
  label: string,
  updater: (project: Project) => Project,
): Partial<EditorState> => {
  const nextProject = updater(state.project);
  nextProject.updatedAt = Date.now();
  if (state.historyLocked) {
    return { project: nextProject };
  }
  const nextPast = [...state.past.slice(-(MAX_HISTORY - 1)), { label, project: cloneProject(state.project) }];
  return {
    project: nextProject,
    past: nextPast,
    future: [],
  };
};

const PREVIEW_SPEEDS: PreviewSpeed[] = [0.5, 1, 1.5, 2];

export const useEditorStore = create<EditorState>((set, get) => ({
  project: createEmptyProject(),
  assets: buildStarterAssets(),
  past: [],
  future: [],
  historyLocked: false,

  selectedClipId: null,
  editingTextClipId: null,

  currentTime: 0,
  isPlaying: false,
  loop: false,
  previewSpeed: 1,
  showGrid: false,
  masterVolume: 1,
  masterMuted: false,

  pxPerSecond: 72,
  snapping: true,
  snapGuideTime: null,
  timelineMode: 'storyboard',
  timelineCollapsed: false,

  activeTab: 'media',
  sidebarOpen: false,
  mobileInspectorOpen: false,
  inspectorOpen: false,
  theme: readInitialTheme(),
  exportOpen: false,
  helpOpen: false,
  projectsOpen: false,
  recordMode: null,
  tourStep: null,
  saveStatus: 'saved',
  toasts: [],

  pushToast: (text, tone = 'info') => {
    const id = createId('toast');
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 2800);
    }
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setActiveTab: (tab) =>
    set((s) => ({
      activeTab: tab,
      sidebarOpen: s.activeTab === tab ? !s.sidebarOpen : true,
    })),

  openTab: (tab) => set({ activeTab: tab, sidebarOpen: true }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setMobileInspectorOpen: (mobileInspectorOpen) => set({ mobileInspectorOpen }),
  setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
  setTimelineMode: (timelineMode) => set({ timelineMode, timelineCollapsed: false }),
  toggleTimelineCollapsed: () => set((s) => ({ timelineCollapsed: !s.timelineCollapsed })),

  toggleTheme: () =>
    set((s) => {
      const next: ThemeMode = s.theme === 'light' ? 'dark' : 'light';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(THEME_KEY, next);
      }
      return { theme: next };
    }),

  setExportOpen: (open) => {
    if (open) get().setIsPlaying(false);
    set({ exportOpen: open });
  },

  setHelpOpen: (open) => set({ helpOpen: open }),
  setProjectsOpen: (open) => set({ projectsOpen: open }),
  setRecordMode: (mode) => {
    if (mode) {
      get().setIsPlaying(false);
      mediaManager.stopAudioPreview();
    }
    set({ recordMode: mode });
  },
  startTour: () => set({ helpOpen: false, sidebarOpen: false, tourStep: 0 }),
  setTourStep: (tourStep) => set({ tourStep }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setEditingTextClipId: (editingTextClipId) => set({ editingTextClipId }),

  selectClip: (selectedClipId) =>
    set({
      selectedClipId,
      editingTextClipId: null,
      inspectorOpen: Boolean(selectedClipId),
    }),
  setPxPerSecond: (pps) => set({ pxPerSecond: clamp(Math.round(pps), 16, 240) }),
  toggleSnapping: () =>
    set((s) => {
      const next = !s.snapping;
      s.pushToast(next ? 'Magnet snap is on' : 'Magnet snap is off', 'info');
      return { snapping: next };
    }),
  setSnapGuideTime: (snapGuideTime) => set({ snapGuideTime }),

  setCurrentTime: (time, syncBus = true) => {
    const safe = roundTime(Math.max(0, time));
    if (syncBus) playheadBus.set(safe);
    set({ currentTime: safe });
  },

  setIsPlaying: (playing) => {
    if (playing) {
      mediaManager.stopAudioPreview();
      const duration = getProjectDuration(get().project.clips);
      if (duration <= 0) return;
      if (playheadBus.get() >= duration - 0.04) {
        get().setCurrentTime(0, true);
      }
    }
    set({ isPlaying: playing, editingTextClipId: null });
  },

  togglePlay: () => {
    const { isPlaying, setIsPlaying } = get();
    setIsPlaying(!isPlaying);
  },

  toggleLoop: () =>
    set((s) => {
      const next = !s.loop;
      s.pushToast(next ? 'Loop playback on' : 'Loop playback off', 'info');
      return { loop: next };
    }),

  cyclePreviewSpeed: () =>
    set((s) => {
      const idx = PREVIEW_SPEEDS.indexOf(s.previewSpeed);
      const next = PREVIEW_SPEEDS[(idx + 1) % PREVIEW_SPEEDS.length];
      s.pushToast(`Preview speed: ${next}×`, 'info');
      return { previewSpeed: next };
    }),

  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),

  setMasterVolume: (vol) => set({ masterVolume: clamp(vol, 0, 1), masterMuted: vol <= 0.001 }),
  toggleMasterMute: () => set((s) => ({ masterMuted: !s.masterMuted })),

  beginHistoryGroup: (label) =>
    set((s) => {
      if (s.historyLocked) return {};
      return {
        historyLocked: true,
        past: [...s.past.slice(-(MAX_HISTORY - 1)), { label, project: cloneProject(s.project) }],
        future: [],
      };
    }),

  endHistoryGroup: () => set({ historyLocked: false }),

  undo: () => {
    const { past, project, future, pushToast } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    set({
      project: cloneProject(prev.project),
      past: past.slice(0, -1),
      future: [{ label: prev.label, project: cloneProject(project) }, ...future.slice(0, MAX_HISTORY - 1)],
      selectedClipId: prev.project.clips.some((c) => c.id === get().selectedClipId) ? get().selectedClipId : null,
      editingTextClipId: null,
      historyLocked: false,
    });
    pushToast(`Undid: ${prev.label}`, 'info');
  },

  redo: () => {
    const { past, project, future, pushToast } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({
      project: cloneProject(next.project),
      past: [...past, { label: next.label, project: cloneProject(project) }],
      future: future.slice(1),
      editingTextClipId: null,
      historyLocked: false,
    });
    pushToast(`Redid: ${next.label}`, 'info');
  },

  setProjectName: (name) =>
    set((s) =>
      commitMutation(s, 'Rename project', (p) => ({
        ...p,
        name: name.trim() || 'Untitled Video',
      })),
    ),

  setAspectRatio: (aspectRatio) => {
    set((s) =>
      commitMutation(s, `Change size to ${aspectRatio}`, (p) => ({
        ...p,
        aspectRatio,
      })),
    );
    get().pushToast(`Canvas set to ${aspectRatio}`, 'info');
  },

  setBackgroundColor: (backgroundColor) =>
    set((s) =>
      commitMutation(s, 'Change background color', (p) => ({
        ...p,
        backgroundColor,
      })),
    ),

  hydrateProject: (project, userAssets) => {
    const mergedAssets = warmStarterAudioForProject(project, { ...buildStarterAssets(), ...userAssets });
    set({
      project: { ...project, markers: project.markers ?? [] },
      assets: mergedAssets,
      past: [],
      future: [],
      selectedClipId: null,
      currentTime: 0,
      isPlaying: false,
    });
    playheadBus.set(0);
  },

  loadTemplate: (templateId) => {
    mediaManager.pauseAllMedia();
    mediaManager.stopAudioPreview();
    const tpl = VIDEO_TEMPLATES.find((t) => t.id === templateId) ?? VIDEO_TEMPLATES[0];
    const built = createTemplateProject(tpl.id);
    const firstText = built.clips.find((c) => c.kind === 'text');
    set((s) => {
      const nextAssets = warmStarterAudioForProject(built, s.assets);
      return {
        project: built,
        assets: nextAssets,
        past: [...s.past.slice(-(MAX_HISTORY - 1)), { label: `Load "${tpl.name}"`, project: cloneProject(s.project) }],
        future: [],
        selectedClipId: firstText?.id ?? null,
        editingTextClipId: null,
        isPlaying: false,
        pxPerSecond: 68,
      };
    });
    get().setCurrentTime(1.15, true);
    get().pushToast(`Loaded "${tpl.name}" — press Space to play!`, 'success');
  },

  loadSampleProject: () => {
    get().loadTemplate('weekend-highlight');
  },

  resetProject: () => {
    mediaManager.pauseAllMedia();
    mediaManager.stopAudioPreview();
    set((s) => ({
      project: createEmptyProject(),
      past: [...s.past.slice(-(MAX_HISTORY - 1)), { label: 'Start fresh project', project: cloneProject(s.project) }],
      future: [],
      selectedClipId: null,
      editingTextClipId: null,
      isPlaying: false,
    }));
    get().setCurrentTime(0, true);
    get().pushToast('Started a fresh project', 'info');
  },

  switchProject: (projectId) => {
    const current = get().project;
    if (current.id === projectId) return;
    saveProjectSnapshot(current, get().assets);
    const loaded = loadProjectById(projectId);
    if (!loaded) {
      get().pushToast('Could not open that project.', 'error');
      return;
    }
    mediaManager.pauseAllMedia();
    mediaManager.stopAudioPreview();
    set((s) => ({
      project: { ...loaded, markers: loaded.markers ?? [] },
      assets: warmStarterAudioForProject(loaded, s.assets),
      past: [],
      future: [],
      selectedClipId: null,
      editingTextClipId: null,
      isPlaying: false,
    }));
    get().setCurrentTime(0, true);
    get().pushToast(`Opened "${loaded.name}"`, 'success');
  },

  duplicateCurrentProject: () => {
    const { project, assets, pushToast } = get();
    saveProjectSnapshot(project, assets);
    const copy: Project = {
      ...cloneProject(project),
      id: createId('proj'),
      name: `${project.name} (Copy)`,
      updatedAt: Date.now(),
    };
    saveProjectSnapshot(copy, assets);
    set({
      project: copy,
      past: [],
      future: [],
    });
    pushToast(`Created "${copy.name}"`, 'success');
  },

  deleteProjectFromLibrary: (projectId) => {
    const currentId = get().project.id;
    deleteSavedProject(projectId);
    if (currentId === projectId) {
      const fresh = createEmptyProject();
      set({ project: fresh, past: [], future: [], selectedClipId: null, isPlaying: false });
      get().setCurrentTime(0, true);
    }
    get().pushToast('Project deleted', 'info');
  },

  importProjectObject: (incoming) => {
    mediaManager.pauseAllMedia();
    const copy: Project = {
      ...cloneProject(incoming),
      id: createId('proj'),
      markers: incoming.markers ?? [],
      updatedAt: Date.now(),
    };
    set((s) => ({
      project: copy,
      assets: warmStarterAudioForProject(copy, s.assets),
      past: [],
      future: [],
      selectedClipId: null,
      isPlaying: false,
    }));
    get().setCurrentTime(0, true);
    get().pushToast(`Imported "${copy.name}"`, 'success');
  },

  addTrack: (type) => {
    set((s) =>
      commitMutation(s, `Add ${type} track`, (p) => {
        const count = p.tracks.filter((t) => t.type === type).length + 1;
        const name =
          type === 'video' ? `Overlay Video ${count}` : type === 'audio' ? `Audio ${count}` : `Text & Stickers ${count}`;
        const created: Track = {
          id: createId('track'),
          name,
          type,
          muted: false,
          hidden: false,
          locked: false,
        };
        const tracks =
          type === 'overlay'
            ? [created, ...p.tracks]
            : type === 'audio'
              ? [...p.tracks, created]
              : insertVideoTrack(p.tracks, created);
        return { ...p, tracks };
      }),
    );
  },

  removeTrack: (trackId) => {
    const { project, pushToast } = get();
    const target = project.tracks.find((t) => t.id === trackId);
    if (!target) return;
    if (target.type === 'video' && project.tracks.filter((t) => t.type === 'video').length <= 1) {
      pushToast('Keep at least one video track in your timeline.', 'warning');
      return;
    }
    set((s) => ({
      ...commitMutation(s, `Remove ${target.name}`, (p) => ({
        ...p,
        tracks: p.tracks.filter((t) => t.id !== trackId),
        clips: p.clips.filter((c) => c.trackId !== trackId),
      })),
      selectedClipId:
        s.project.clips.find((c) => c.id === s.selectedClipId)?.trackId === trackId ? null : s.selectedClipId,
    }));
  },

  updateTrack: (trackId, patch) =>
    set((s) =>
      commitMutation(s, 'Update track', (p) => ({
        ...p,
        tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
      })),
    ),

  addMarker: (label, time) => {
    const t = roundTime(time ?? playheadBus.get());
    const existing = get().project.markers ?? [];
    const marker: TimelineMarker = {
      id: createId('m'),
      time: t,
      label: label?.trim() || `Chapter ${existing.length + 1}`,
      color: MARKER_COLORS[existing.length % MARKER_COLORS.length],
    };
    set((s) =>
      commitMutation(s, 'Add marker', (p) => ({
        ...p,
        markers: [...(p.markers ?? []), marker].sort((a, b) => a.time - b.time),
      })),
    );
    get().pushToast(`Added marker "${marker.label}" at ${formatTimecode(t)}`, 'info');
  },

  updateMarker: (id, patch) =>
    set((s) =>
      commitMutation(s, 'Edit marker', (p) => ({
        ...p,
        markers: (p.markers ?? [])
          .map((m) => (m.id === id ? { ...m, ...patch } : m))
          .sort((a, b) => a.time - b.time),
      })),
    ),

  deleteMarker: (id) =>
    set((s) =>
      commitMutation(s, 'Delete marker', (p) => ({
        ...p,
        markers: (p.markers ?? []).filter((m) => m.id !== id),
      })),
    ),

  addAsset: (asset) =>
    set((s) => ({
      assets: { ...s.assets, [asset.id]: asset },
    })),

  enrichAsset: (assetId, patch) =>
    set((s) => {
      const existing = s.assets[assetId];
      if (!existing) return {};
      return {
        assets: { ...s.assets, [assetId]: { ...existing, ...patch } },
      };
    }),

  removeAsset: (assetId) => {
    const asset = get().assets[assetId];
    if (!asset || asset.isStarter) return;
    mediaManager.removeAsset(assetId);
    set((s) => {
      const nextAssets = { ...s.assets };
      delete nextAssets[assetId];
      return {
        ...commitMutation(s, `Delete ${asset.name}`, (p) => ({
          ...p,
          clips: p.clips.filter((c) => c.assetId !== assetId),
        })),
        assets: nextAssets,
        selectedClipId:
          s.project.clips.find((c) => c.id === s.selectedClipId)?.assetId === assetId ? null : s.selectedClipId,
      };
    });
  },

  addClipFromAsset: (assetId, opts = {}) => {
    const state = get();
    const asset = state.assets[assetId];
    if (!asset) return null;

    if (asset.synthId && !asset.waveform) {
      const synth = mediaManager.ensureStarterAudio(asset.synthId);
      state.enrichAsset(assetId, { waveform: synth.waveform });
    }

    const kind = asset.kind;
    const trackType = getTrackTypeForClipKind(kind);
    const { tracks, trackId } = findOrCreateTrack(state.project.tracks, trackType, opts.trackId, true);

    const isFiniteMedia = kind === 'video' || kind === 'audio';
    const duration =
      kind === 'image'
        ? DEFAULT_IMAGE_DURATION
        : kind === 'generated'
          ? asset.duration || DEFAULT_GENERATED_DURATION
          : Math.max(MIN_CLIP_DURATION, roundTime(asset.duration));

    let startTime: number;
    if (typeof opts.startTime === 'number') {
      startTime = findAvailableStart(state.project.clips, trackId, opts.startTime, duration);
    } else if (opts.mode === 'playhead') {
      startTime = findAvailableStart(state.project.clips, trackId, playheadBus.get(), duration);
    } else {
      startTime = getTrackEndTime(state.project.clips, trackId);
    }

    const videoTracks = tracks.filter((t) => t.type === 'video');
    const isOverlayVideo = kind !== 'audio' && videoTracks.length > 1 && videoTracks[0].id === trackId;

    const clip: Clip = {
      id: createId('clip'),
      trackId,
      kind,
      name: asset.name,
      startTime,
      duration,
      sourceStart: 0,
      sourceDuration: isFiniteMedia ? duration : undefined,
      speed: 1,
      assetId: asset.id,
      visual:
        kind === 'audio'
          ? undefined
          : {
              ...DEFAULT_VISUAL_STYLE,
              scale: isOverlayVideo ? 0.42 : 1,
              borderRadius: isOverlayVideo ? 24 : 0,
            },
      audio:
        kind === 'audio' || kind === 'video'
          ? {
              ...DEFAULT_AUDIO_STYLE,
              volume: kind === 'audio' && asset.isStarter ? 0.65 : 1,
            }
          : undefined,
    };

    set((s) => ({
      ...commitMutation(s, `Add ${asset.name}`, (p) => ({
        ...p,
        tracks,
        clips: [...p.clips, clip],
      })),
      selectedClipId: opts.select === false ? s.selectedClipId : clip.id,
    }));

    return clip;
  },

  addTextClip: (name, style, duration, startTime) => {
    const state = get();
    const { tracks, trackId } = findOrCreateTrack(state.project.tracks, 'overlay', undefined, true);
    const placedStart =
      typeof startTime === 'number'
        ? findAvailableStart(state.project.clips, trackId, startTime, duration)
        : findAvailableStart(state.project.clips, trackId, playheadBus.get(), duration);
    const clip: Clip = {
      id: createId('clip'),
      trackId,
      kind: 'text',
      name,
      startTime: placedStart,
      duration,
      sourceStart: 0,
      speed: 1,
      text: structuredClone(style),
    };
    set((s) => ({
      ...commitMutation(s, `Add ${name}`, (p) => ({
        ...p,
        tracks,
        clips: [...p.clips, clip],
      })),
      selectedClipId: clip.id,
    }));
    if (Math.abs(placedStart - playheadBus.get()) > 0.05) {
      get().setCurrentTime(placedStart + Math.min(0.4, duration / 2), true);
    }
    return clip;
  },

  addCaptionBatch: (cues, style) => {
    if (cues.length === 0) return 0;
    const state = get();
    const { tracks, trackId } = findOrCreateTrack(state.project.tracks, 'overlay', undefined, false, 'Captions');
    const created: Clip[] = [];
    const working = [...state.project.clips];

    for (let i = 0; i < cues.length; i++) {
      const cue = cues[i];
      const dur = Math.max(MIN_CLIP_DURATION, roundTime(cue.endTime - cue.startTime));
      const start = findAvailableStart(working, trackId, cue.startTime, dur);
      const clip: Clip = {
        id: createId('clip'),
        trackId,
        kind: 'text',
        name: `Caption ${i + 1}`,
        startTime: start,
        duration: dur,
        sourceStart: 0,
        speed: 1,
        text: { ...structuredClone(style), content: cue.text, isCaption: true },
      };
      created.push(clip);
      working.push(clip);
    }

    set((s) => ({
      ...commitMutation(s, `Add ${created.length} captions`, (p) => ({
        ...p,
        tracks,
        clips: [...p.clips, ...created],
      })),
      selectedClipId: created[0]?.id ?? s.selectedClipId,
    }));

    if (created[0]) {
      get().setCurrentTime(created[0].startTime + 0.1, true);
    }
    get().pushToast(`Added ${created.length} caption${created.length > 1 ? 's' : ''} to timeline`, 'success');
    return created.length;
  },

  addStickerClip: (name, style, duration = DEFAULT_STICKER_DURATION) => {
    const state = get();
    const { tracks, trackId } = findOrCreateTrack(state.project.tracks, 'overlay', undefined, false);
    const startTime = findAvailableStart(state.project.clips, trackId, playheadBus.get(), duration);
    const clip: Clip = {
      id: createId('clip'),
      trackId,
      kind: 'sticker',
      name,
      startTime,
      duration,
      sourceStart: 0,
      speed: 1,
      sticker: structuredClone(style),
    };
    set((s) => ({
      ...commitMutation(s, `Add ${name}`, (p) => ({
        ...p,
        tracks,
        clips: [...p.clips, clip],
      })),
      selectedClipId: clip.id,
    }));
    if (Math.abs(startTime - playheadBus.get()) > 0.05) {
      get().setCurrentTime(startTime + Math.min(0.35, duration / 2), true);
    }
    return clip;
  },

  updateClip: (clipId, patch, historyLabel = 'Edit clip') =>
    set((s) =>
      commitMutation(s, historyLabel, (p) => ({
        ...p,
        clips: p.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
      })),
    ),

  updateClipVisual: (clipId, patch, historyLabel = 'Adjust look') =>
    set((s) =>
      commitMutation(s, historyLabel, (p) => ({
        ...p,
        clips: p.clips.map((c) =>
          c.id === clipId ? { ...c, visual: { ...(c.visual ?? DEFAULT_VISUAL_STYLE), ...patch } } : c,
        ),
      })),
    ),

  updateClipAudio: (clipId, patch, historyLabel = 'Adjust audio') =>
    set((s) =>
      commitMutation(s, historyLabel, (p) => ({
        ...p,
        clips: p.clips.map((c) =>
          c.id === clipId ? { ...c, audio: { ...(c.audio ?? DEFAULT_AUDIO_STYLE), ...patch } } : c,
        ),
      })),
    ),

  updateClipText: (clipId, patch, historyLabel = 'Edit text') =>
    set((s) =>
      commitMutation(s, historyLabel, (p) => ({
        ...p,
        clips: p.clips.map((c) => (c.id === clipId && c.text ? { ...c, text: { ...c.text, ...patch } } : c)),
      })),
    ),

  updateClipSticker: (clipId, patch, historyLabel = 'Edit element') =>
    set((s) =>
      commitMutation(s, historyLabel, (p) => ({
        ...p,
        clips: p.clips.map((c) => (c.id === clipId && c.sticker ? { ...c, sticker: { ...c.sticker, ...patch } } : c)),
      })),
    ),

  updateClipTransition: (clipId, edge, spec, historyLabel = 'Change transition') =>
    set((s) =>
      commitMutation(s, historyLabel, (p) => ({
        ...p,
        clips: p.clips.map((c) => {
          if (c.id !== clipId) return c;
          return edge === 'in' ? { ...c, transitionIn: spec } : { ...c, transitionOut: spec };
        }),
      })),
    ),

  moveClip: (clipId, targetTrackId, startTime) =>
    set((s) => {
      const clip = s.project.clips.find((c) => c.id === clipId);
      const track = s.project.tracks.find((t) => t.id === targetTrackId);
      if (!clip || !track || track.locked || !isClipCompatibleWithTrack(clip.kind, track.type)) return {};
      const resolvedStart = resolveTrackPlacement(s.project.clips, targetTrackId, startTime, clip.duration, clipId);
      if (clip.trackId === targetTrackId && Math.abs(clip.startTime - resolvedStart) < 1e-4) return {};
      return commitMutation(s, 'Move clip', (p) => ({
        ...p,
        clips: p.clips.map((c) => (c.id === clipId ? { ...c, trackId: targetTrackId, startTime: resolvedStart } : c)),
      }));
    }),

  moveClipLayer: (clipId, direction) => {
    const state = get();
    const clip = state.project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const trackType = getTrackTypeForClipKind(clip.kind);
    const sameType = state.project.tracks.filter((t) => t.type === trackType);
    const idx = sameType.findIndex((t) => t.id === clip.trackId);
    if (idx === -1) return;

    let targetTrack = direction === 'up' ? sameType[idx - 1] : sameType[idx + 1];
    let updatedTracks = state.project.tracks;

    if (!targetTrack && direction === 'up') {
      const count = sameType.length + 1;
      const created: Track = {
        id: createId('track'),
        name: trackType === 'video' ? `Overlay Video ${count}` : trackType === 'audio' ? `Audio ${count}` : `Text ${count}`,
        type: trackType,
        muted: false,
        hidden: false,
        locked: false,
      };
      updatedTracks =
        trackType === 'overlay'
          ? [created, ...state.project.tracks]
          : trackType === 'audio'
            ? [...state.project.tracks, created]
            : insertVideoTrack(state.project.tracks, created);
      targetTrack = created;
    }

    if (!targetTrack || targetTrack.locked) {
      state.pushToast(direction === 'down' ? 'Already on the lowest layer.' : 'Track is locked.', 'info');
      return;
    }

    const placed = resolveTrackPlacement(state.project.clips, targetTrack.id, clip.startTime, clip.duration, clip.id);
    set((s) =>
      commitMutation(s, `Move clip ${direction} a layer`, (p) => ({
        ...p,
        tracks: updatedTracks,
        clips: p.clips.map((c) => (c.id === clipId ? { ...c, trackId: targetTrack!.id, startTime: placed } : c)),
      })),
    );
    state.pushToast(`Moved to "${targetTrack.name}"`, 'success');
  },

  trimClip: (clipId, edge, targetTime) =>
    set((s) => {
      const clip = s.project.clips.find((c) => c.id === clipId);
      if (!clip) return {};
      const track = s.project.tracks.find((t) => t.id === clip.trackId);
      if (track?.locked) return {};
      const updated =
        edge === 'left'
          ? trimClipLeft(clip, targetTime, s.project.clips)
          : trimClipRight(clip, targetTime, s.project.clips);
      if (
        Math.abs(updated.startTime - clip.startTime) < 1e-4 &&
        Math.abs(updated.duration - clip.duration) < 1e-4
      ) {
        return {};
      }
      return commitMutation(s, 'Trim clip', (p) => ({
        ...p,
        clips: p.clips.map((c) => (c.id === clipId ? updated : c)),
      }));
    }),

  trimToPlayhead: (side, specificClipId) => {
    const state = get();
    const t = playheadBus.get();
    const locked = new Set(state.project.tracks.filter((tr) => tr.locked).map((tr) => tr.id));
    const inClip = (c: Clip) => !locked.has(c.trackId) && t > c.startTime + 0.05 && t < c.startTime + c.duration - 0.05;
    let target = (specificClipId ?? state.selectedClipId)
      ? state.project.clips.find((c) => c.id === (specificClipId ?? state.selectedClipId) && inClip(c))
      : undefined;
    if (!target) {
      target = state.project.clips.find(inClip);
    }
    if (!target) {
      state.pushToast('Place the red playhead inside a clip first.', 'warning');
      return false;
    }
    const trimmed = trimClipToPlayhead(target, t, side, state.project.clips, false);
    if (!trimmed) {
      state.pushToast('That trim would make the clip too short.', 'warning');
      return false;
    }
    set((s) =>
      commitMutation(s, side === 'left' ? 'Trim start to playhead' : 'Trim end to playhead', (p) => ({
        ...p,
        clips: p.clips.map((c) => (c.id === target!.id ? trimmed : c)),
      })),
    );
    state.pushToast(side === 'left' ? 'Cut off left side of clip' : 'Cut off right side of clip', 'success');
    return true;
  },

  changeClipSpeed: (clipId, speed) =>
    set((s) => {
      const clip = s.project.clips.find((c) => c.id === clipId);
      if (!clip) return {};
      const updated = setClipSpeed(clip, speed, s.project.clips);
      return commitMutation(s, `Set speed to ${updated.speed}×`, (p) => ({
        ...p,
        clips: p.clips.map((c) => (c.id === clipId ? updated : c)),
      }));
    }),

  splitAtPlayhead: (specificClipId) => {
    const state = get();
    const time = playheadBus.get();
    const target = findSplittableClip(
      state.project.clips,
      state.project.tracks,
      time,
      specificClipId ?? state.selectedClipId,
    );
    if (!target) {
      state.pushToast('Move the playhead inside a clip to split it.', 'warning');
      return false;
    }
    const pair = splitClipAtTime(target, time);
    if (!pair) {
      state.pushToast('That slice would be too short to split.', 'warning');
      return false;
    }
    const [left, right] = pair;
    set((s) => ({
      ...commitMutation(s, 'Split clip', (p) => ({
        ...p,
        clips: p.clips.flatMap((c) => (c.id === target.id ? [left, right] : [c])),
      })),
      selectedClipId: right.id,
    }));
    state.pushToast(`Split "${target.name}" at ${formatTimecode(time)}`, 'success');
    return true;
  },

  duplicateClip: (clipId) => {
    const state = get();
    const clip = state.project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = state.project.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;
    const startTime = findAvailableStart(state.project.clips, clip.trackId, clip.startTime + clip.duration, clip.duration);
    const copy: Clip = {
      ...structuredClone(clip),
      id: createId('clip'),
      startTime,
    };
    set((s) => ({
      ...commitMutation(s, 'Duplicate clip', (p) => ({
        ...p,
        clips: [...p.clips, copy],
      })),
      selectedClipId: copy.id,
    }));
    state.pushToast(`Duplicated "${clip.name}"`, 'info');
  },

  deleteClip: (clipId) => {
    const state = get();
    const clip = state.project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = state.project.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) {
      state.pushToast('Unlock the track first to remove this clip.', 'warning');
      return;
    }
    set((s) => ({
      ...commitMutation(s, `Delete ${clip.name}`, (p) => ({
        ...p,
        clips: p.clips.filter((c) => c.id !== clipId),
      })),
      selectedClipId: s.selectedClipId === clipId ? null : s.selectedClipId,
      editingTextClipId: s.editingTextClipId === clipId ? null : s.editingTextClipId,
    }));
    state.pushToast(`Removed "${clip.name}"`, 'info');
  },

  rippleDeleteClip: (clipId) => {
    const state = get();
    const clip = state.project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = state.project.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) {
      state.pushToast('Unlock the track first to remove this clip.', 'warning');
      return;
    }
    set((s) => ({
      ...commitMutation(s, `Ripple delete ${clip.name}`, (p) => ({
        ...p,
        clips: rippleDeleteClipFn(p.clips, clipId),
      })),
      selectedClipId: s.selectedClipId === clipId ? null : s.selectedClipId,
      editingTextClipId: s.editingTextClipId === clipId ? null : s.editingTextClipId,
    }));
    state.pushToast(`Removed "${clip.name}" and closed the gap`, 'success');
  },

  closeTrackGaps: (trackId) => {
    const state = get();
    const targetTrack = trackId
      ? state.project.tracks.find((t) => t.id === trackId)
      : [...state.project.tracks].reverse().find((t) => t.type === 'video' && !t.locked);
    if (!targetTrack || targetTrack.locked) return;
    const nextClips = closeTrackGapsFn(state.project.clips, targetTrack.id);
    const changed = nextClips.some((c, i) => Math.abs(c.startTime - state.project.clips[i].startTime) > 0.005);
    if (!changed) {
      state.pushToast(`No empty gaps on "${targetTrack.name}"`, 'info');
      return;
    }
    set((s) =>
      commitMutation(s, `Close gaps on ${targetTrack.name}`, (p) => ({
        ...p,
        clips: nextClips,
      })),
    );
    state.pushToast(`Closed all gaps on "${targetTrack.name}"`, 'success');
  },

  reorderVisualClip: (clipId, direction) => {
    const state = get();
    const target = state.project.clips.find((c) => c.id === clipId);
    if (!target) return;
    const track = state.project.tracks.find((t) => t.id === target.trackId);
    if (!track || track.locked) return;
    const siblings = state.project.clips
      .filter((c) => c.trackId === target.trackId)
      .sort((a, b) => a.startTime - b.startTime);
    const idx = siblings.findIndex((c) => c.id === clipId);
    const swapIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (idx === -1 || swapIdx < 0 || swapIdx >= siblings.length) return;

    const reordered = [...siblings];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    // Pack the swapped pair smoothly starting from the earliest sibling start
    let cursor = Math.min(siblings[0].startTime, siblings[Math.min(idx, swapIdx)].startTime);
    const startMap = new Map<string, number>();
    for (const c of reordered) {
      startMap.set(c.id, roundTime(cursor));
      cursor += c.duration;
    }

    set((s) =>
      commitMutation(s, `Move "${target.name}" ${direction}`, (p) => ({
        ...p,
        clips: p.clips.map((c) => (startMap.has(c.id) ? { ...c, startTime: startMap.get(c.id)! } : c)),
      })),
    );
    const newStart = startMap.get(clipId) ?? target.startTime;
    get().setCurrentTime(newStart + 0.05, true);
  },

  detachAudio: (clipId) => {
    const state = get();
    const clip = state.project.clips.find((c) => c.id === clipId);
    if (!clip || clip.kind !== 'video') return;
    const { tracks, trackId } = findOrCreateTrack(state.project.tracks, 'audio', undefined, true);
    const result = detachAudioFromClip(clip, trackId, state.project.clips);
    if (!result) return;
    set((s) => ({
      ...commitMutation(s, 'Detach audio', (p) => ({
        ...p,
        tracks,
        clips: [...p.clips.map((c) => (c.id === clipId ? result.mutedVideo : c)), result.audioClip],
      })),
      selectedClipId: result.audioClip.id,
    }));
    state.pushToast('Audio separated onto the Audio track', 'success');
  },

  freezeFrame: async (specificClipId) => {
    const state = get();
    const t = playheadBus.get();
    const locked = new Set(state.project.tracks.filter((tr) => tr.locked).map((tr) => tr.id));
    const isVisual = (c: Clip) =>
      !locked.has(c.trackId) &&
      (c.kind === 'video' || c.kind === 'generated') &&
      t >= c.startTime + MIN_CLIP_DURATION &&
      t <= c.startTime + c.duration - MIN_CLIP_DURATION;

    const target = (specificClipId ?? state.selectedClipId)
      ? state.project.clips.find((c) => c.id === (specificClipId ?? state.selectedClipId) && isVisual(c))
      : state.project.clips.find(isVisual);

    if (!target) {
      state.pushToast('Place the red line inside a video clip to freeze a frame.', 'warning');
      return false;
    }

    if (typeof document === 'undefined') return false;
    const { captureFrameSnapshot } = await import('@/lib/exporter');
    const dataUrl = captureFrameSnapshot(state.project, state.assets, t, 720);
    if (!dataUrl) {
      state.pushToast('Could not capture that frame yet — wait a moment for the video to load.', 'error');
      return false;
    }

    const blob = await (await fetch(dataUrl)).blob();
    const assetId = createId('asset');
    mediaManager.registerBlob(assetId, blob);
    const storedInDb = await saveMediaBlob(assetId, blob);
    const freezeDur = 2.5;

    const asset: MediaAsset = {
      id: assetId,
      kind: 'image',
      name: `${target.name} (Freeze)`,
      mimeType: 'image/png',
      duration: freezeDur,
      thumbnail: dataUrl,
      storedInDb,
      createdAt: Date.now(),
    };

    const pair = splitClipAtTime(target, t);
    if (!pair) return false;
    const [left, right] = pair;
    const freezeClip: Clip = {
      id: createId('clip'),
      trackId: target.trackId,
      kind: 'image',
      name: `${target.name} (Freeze)`,
      startTime: roundTime(t),
      duration: freezeDur,
      sourceStart: 0,
      speed: 1,
      assetId,
      visual: { ...DEFAULT_VISUAL_STYLE },
    };
    right.startTime = roundTime(t + freezeDur);

    set((s) => ({
      ...commitMutation(s, 'Insert freeze frame', (p) => ({
        ...p,
        clips: p.clips.flatMap((c) => {
          if (c.id === target.id) return [left, freezeClip, right];
          if (c.trackId === target.trackId && c.startTime >= target.startTime + target.duration - 0.002) {
            return [{ ...c, startTime: roundTime(c.startTime + freezeDur) }];
          }
          return [c];
        }),
      })),
      assets: { ...s.assets, [assetId]: asset },
      selectedClipId: freezeClip.id,
    }));

    state.pushToast('Inserted 2.5s freeze frame!', 'success');
    return true;
  },

  applyLookToAll: (sourceClipId) => {
    const state = get();
    const source = state.project.clips.find((c) => c.id === sourceClipId);
    if (!source?.visual) return;
    const v = source.visual;
    const lookPatch: Partial<VisualStyle> = {
      filterId: v.filterId,
      brightness: v.brightness,
      contrast: v.contrast,
      saturation: v.saturation,
      blur: v.blur,
      hue: v.hue,
      temperature: v.temperature,
      vignette: v.vignette,
      grain: v.grain,
      letterbox: v.letterbox,
      effectId: v.effectId,
    };
    set((s) =>
      commitMutation(s, 'Apply look to all clips', (p) => ({
        ...p,
        clips: p.clips.map((c) =>
          c.kind === 'video' || c.kind === 'image' || c.kind === 'generated'
            ? { ...c, visual: { ...(c.visual ?? DEFAULT_VISUAL_STYLE), ...lookPatch } }
            : c,
        ),
      })),
    );
    state.pushToast('Applied look to every video & photo clip', 'success');
  },

  applyTransitionToAll: (edge, spec) => {
    set((s) =>
      commitMutation(s, `Apply transition to all clips`, (p) => ({
        ...p,
        clips: p.clips.map((c) => {
          if (c.kind !== 'video' && c.kind !== 'image' && c.kind !== 'generated') return c;
          const clamped = spec
            ? { ...spec, duration: Math.min(spec.duration, Math.max(0.2, c.duration * 0.45)) }
            : undefined;
          return edge === 'in' ? { ...c, transitionIn: clamped } : { ...c, transitionOut: clamped };
        }),
      })),
    );
    get().pushToast(
      spec ? `Applied transition to every clip’s ${edge === 'in' ? 'start' : 'end'}` : 'Cleared transitions on all clips',
      'success',
    );
  },

  applyStyleToAllCaptions: (style) => {
    const state = get();
    const hasTagged = state.project.clips.some((c) => c.kind === 'text' && c.text?.isCaption);
    set((s) =>
      commitMutation(s, 'Restyle all captions', (p) => ({
        ...p,
        clips: p.clips.map((c) => {
          if (c.kind !== 'text' || !c.text) return c;
          if (hasTagged && !c.text.isCaption) return c;
          return { ...c, text: { ...structuredClone(style), content: c.text.content, isCaption: c.text.isCaption } };
        }),
      })),
    );
    state.pushToast('Updated style for all captions', 'success');
  },

  balanceMusicForVoice: () => {
    const state = get();
    let touched = 0;
    set((s) =>
      commitMutation(s, 'Lower music for voice', (p) => ({
        ...p,
        clips: p.clips.map((c) => {
          if (c.kind !== 'audio' || !c.audio) return c;
          const asset = c.assetId ? s.assets[c.assetId] : undefined;
          const isVoice = /voiceover|recording|mic/i.test(c.name);
          if (isVoice || (asset?.isStarter && asset.duration < 2)) return c;
          touched += 1;
          return {
            ...c,
            audio: {
              ...c.audio,
              volume: 0.24,
              fadeIn: Math.max(c.audio.fadeIn, 0.5),
              fadeOut: Math.max(c.audio.fadeOut, 1.0),
            },
          };
        }),
      })),
    );
    if (touched > 0) {
      state.pushToast(`Softened ${touched} music track${touched > 1 ? 's' : ''} to 24% so voices pop`, 'success');
    } else {
      state.pushToast('No background music tracks found to lower.', 'info');
    }
  },
}));
