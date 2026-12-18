import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Compass,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  HelpCircle,
  LayoutTemplate,
  Loader2,
  Moon,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Undo2,
} from 'lucide-react';
import { ASPECT_RATIOS } from '@/constants/presets';
import { useEditorStore } from '@/store/useEditorStore';
import type { AspectRatioId } from '@/types/editor';

function AspectGlyph({ ratio, active }: { ratio: AspectRatioId; active?: boolean }) {
  const dims =
    ratio === '16:9'
      ? 'w-5 h-3'
      : ratio === '9:16'
        ? 'w-3 h-4.5'
        : ratio === '1:1'
          ? 'w-3.5 h-3.5'
          : 'w-3.5 h-4';
  return (
    <span
      className={`inline-block rounded-[3px] border-[1.8px] ${dims} ${
        active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-current'
      }`}
    />
  );
}

export const TopBar: React.FC = () => {
  const projectName = useEditorStore((s) => s.project.name);
  const aspectRatio = useEditorStore((s) => s.project.aspectRatio);
  const clipCount = useEditorStore((s) => s.project.clips.length);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const past = useEditorStore((s) => s.past);
  const future = useEditorStore((s) => s.future);
  const theme = useEditorStore((s) => s.theme);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const inspectorOpen = useEditorStore((s) => s.inspectorOpen);
  const mobileInspectorOpen = useEditorStore((s) => s.mobileInspectorOpen);

  const setProjectName = useEditorStore((s) => s.setProjectName);
  const setAspectRatio = useEditorStore((s) => s.setAspectRatio);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const toggleTheme = useEditorStore((s) => s.toggleTheme);
  const setExportOpen = useEditorStore((s) => s.setExportOpen);
  const setHelpOpen = useEditorStore((s) => s.setHelpOpen);
  const setProjectsOpen = useEditorStore((s) => s.setProjectsOpen);
  const startTour = useEditorStore((s) => s.startTour);
  const openTab = useEditorStore((s) => s.openTab);
  const setInspectorOpen = useEditorStore((s) => s.setInspectorOpen);
  const setMobileInspectorOpen = useEditorStore((s) => s.setMobileInspectorOpen);
  const duplicateCurrentProject = useEditorStore((s) => s.duplicateCurrentProject);
  const loadSampleProject = useEditorStore((s) => s.loadSampleProject);
  const resetProject = useEditorStore((s) => s.resetProject);

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(projectName);
  const [ratioOpen, setRatioOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);

  const ratioRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftName(projectName);
  }, [projectName]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ratioRef.current && !ratioRef.current.contains(e.target as Node)) setRatioOpen(false);
      if (fileRef.current && !fileRef.current.contains(e.target as Node)) setFileMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  const commitName = () => {
    setEditingName(false);
    if (draftName.trim() !== projectName) {
      setProjectName(draftName);
    } else {
      setDraftName(projectName);
    }
  };

  const undoLabel = past.length > 0 ? `Undo: ${past[past.length - 1].label} (Ctrl+Z)` : 'Nothing to undo';
  const redoLabel = future.length > 0 ? `Redo: ${future[0].label} (Ctrl+Shift+Z)` : 'Nothing to redo';

  return (
    <header className="flex shrink-0 items-center justify-between gap-2 px-3 pt-2.5 pb-1 select-none z-30">
      {/* Left Floating Brand & Project Capsule */}
      <div className="studio-card flex h-11 items-center gap-1.5 rounded-2xl px-2 min-w-0">
        {/* Clapperboard Stamp Mark */}
        <div ref={fileRef} className="relative flex items-center">
          <button
            type="button"
            onClick={() => setFileMenuOpen((v) => !v)}
            title="Projects, templates & file options"
            className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-[var(--bg-surface-hover)] transition-colors"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1A1714] dark:bg-[#F5F0E6] shadow-xs">
              <svg viewBox="0 0 64 64" className="h-5.5 w-5.5" fill="none" aria-hidden="true">
                <rect x="8" y="10" width="48" height="10" rx="3" fill="#E8502A" />
                <path
                  d="M16 10L10 20H16L22 10H16ZM30 10L24 20H30L36 10H30ZM44 10L38 20H44L50 10H44Z"
                  className="fill-[#1A1714]"
                />
                <path
                  d="M24 29.8C24 28.2 25.7 27.2 27.1 28L43.5 37.2C44.9 38 44.9 40 43.5 40.8L27.1 50C25.7 50.8 24 49.8 24 48.2V29.8Z"
                  className="fill-[#FBF9F4] dark:fill-[#1A1714]"
                />
                <circle cx="13" cy="50" r="3" fill="#E8502A" />
              </svg>
            </div>
            <span className="font-display text-base font-extrabold tracking-tight text-[var(--text-primary)] hidden sm:inline">
              edtr
            </span>
            <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
          </button>

          {fileMenuOpen && (
            <div
              className="studio-card absolute left-0 top-full mt-2 w-56 rounded-2xl p-1.5 z-50"
              style={{ boxShadow: 'var(--shadow-pop)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  setProjectsOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
              >
                <FolderOpen className="h-4 w-4 text-[var(--accent)]" />
                <div>
                  <div className="font-bold">My Reelbook…</div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">Switch, backup or restore</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  openTab('templates');
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
              >
                <LayoutTemplate className="h-4 w-4" style={{ color: 'var(--pigment-text)' }} />
                <div>
                  <div className="font-bold">Starter Templates</div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">Reels, promos & stories</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  duplicateCurrentProject();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
              >
                <Copy className="h-4 w-4 text-[var(--text-secondary)]" />
                <div>
                  <div className="font-bold">Save a Copy</div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">Duplicate this cut</div>
                </div>
              </button>
              <div className="my-1 h-px bg-[var(--border-subtle)]" />
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  loadSampleProject();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] transition-colors"
              >
                <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                <div>
                  <div className="font-bold">Load Sample Reel</div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">Ready-made 12s starter</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  if (clipCount === 0 || window.confirm('Start a fresh blank project? You can undo right after.')) {
                    resetProject();
                  }
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
              >
                <FilePlus2 className="h-4 w-4 text-[var(--text-secondary)]" />
                <div>
                  <div className="font-bold">New Blank Cut</div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">Clear deck & start fresh</div>
                </div>
              </button>
              <div className="my-1 h-px bg-[var(--border-subtle)] sm:hidden" />
              <div className="flex items-center gap-1 px-1 py-0.5 sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setFileMenuOpen(false);
                    toggleTheme();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                >
                  {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  {theme === 'light' ? 'Darkroom' : 'Daylight'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFileMenuOpen(false);
                    setHelpOpen(true);
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Guide
                </button>
              </div>
            </div>
          )}
        </div>

        <span className="h-4 w-px bg-[var(--border-subtle)]" />

        {/* Editable project title */}
        {editingName ? (
          <input
            autoFocus
            value={draftName}
            maxLength={60}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitName();
              if (e.key === 'Escape') {
                setDraftName(projectName);
                setEditingName(false);
              }
            }}
            className="h-7 w-36 sm:w-44 rounded-lg border border-[var(--accent)] bg-[var(--bg-surface-soft)] px-2 text-xs sm:text-sm font-semibold text-[var(--text-primary)] outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingName(true)}
            title="Click to rename your video"
            className="max-w-[120px] sm:max-w-[175px] truncate rounded-lg px-2 py-1 text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
          >
            {projectName}
          </button>
        )}

        <span
          className="hidden lg:inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-soft)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-muted)]"
          title="Automatically saved in this browser"
        >
          {saveStatus === 'saving' ? (
            <>
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              saving
            </>
          ) : (
            <>
              <Check className="h-2.5 w-2.5" style={{ color: 'var(--pigment-audio)' }} />
              saved
            </>
          )}
        </span>
      </div>

      {/* Center Floating History & Frame Gate Capsule */}
      <div className="studio-card flex h-11 items-center gap-1 rounded-2xl px-1.5">
        <button
          type="button"
          onClick={undo}
          disabled={past.length === 0}
          title={undoLabel}
          aria-label="Undo"
          className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={future.length === 0}
          title={redoLabel}
          aria-label="Redo"
          className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <span className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />

        {/* Aspect ratio viewfinder picker */}
        <div ref={ratioRef} className="relative">
          <button
            type="button"
            onClick={() => setRatioOpen((v) => !v)}
            title="Choose frame shape"
            className="flex h-8 items-center gap-2 rounded-xl bg-[var(--bg-surface-soft)] px-2.5 font-mono text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
          >
            <AspectGlyph ratio={aspectRatio} active />
            <span>{aspectRatio}</span>
            <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
          </button>
          {ratioOpen && (
            <div
              className="studio-card absolute left-1/2 -translate-x-1/2 top-full mt-2 w-56 rounded-2xl p-1.5 z-50"
              style={{ boxShadow: 'var(--shadow-pop)' }}
            >
              <div className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Frame Shape
              </div>
              {ASPECT_RATIOS.map((opt) => {
                const active = opt.id === aspectRatio;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAspectRatio(opt.id);
                      setRatioOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <div className="flex h-6 w-6 items-center justify-center">
                      <AspectGlyph ratio={opt.id} active={active} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">{opt.hint}</div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Toggle floating right Dial Card (Inspector / Canvas settings) */}
        <button
          type="button"
          onClick={() => {
            if (window.innerWidth < 1024) setMobileInspectorOpen(!mobileInspectorOpen);
            else setInspectorOpen(!inspectorOpen);
          }}
          title={selectedClipId ? 'Tune selected clip' : 'Canvas & chapter settings'}
          className={`flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-colors ${
            inspectorOpen || mobileInspectorOpen
              ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{selectedClipId ? 'Tune' : 'Canvas'}</span>
        </button>
      </div>

      {/* Right Floating Utility & Tactile Export Capsule */}
      <div className="flex items-center gap-2">
        <div className="studio-card hidden sm:flex h-11 items-center gap-0.5 rounded-2xl px-1.5">
          <button
            type="button"
            onClick={startTour}
            title="Take a 20-second guided tour"
            aria-label="Start guided tour"
            className="flex h-8 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <Compass className="h-4 w-4 text-[var(--accent)]" />
            <span className="hidden xl:inline">Tour</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to darkroom' : 'Switch to daylight mat'}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            title="Quick guide & shortcuts"
            aria-label="Open help guide"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          data-tour="export"
          onClick={() => setExportOpen(true)}
          className="btn-tactile flex h-10 items-center gap-1.5 rounded-2xl px-4 text-xs font-extrabold tracking-tight"
        >
          <Download className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
