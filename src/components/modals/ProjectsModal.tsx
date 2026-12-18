import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, FilePlus2, FolderOpen, Trash2, Upload, X } from 'lucide-react';
import {
  listSavedProjects,
  parseProjectBackup,
  saveProjectSnapshot,
  serializeProjectBackup,
} from '@/lib/storage';
import { formatShortTime } from '@/lib/time';
import { useEditorStore } from '@/store/useEditorStore';
import type { ProjectSummary } from '@/types/editor';

export const ProjectsModal: React.FC = () => {
  const open = useEditorStore((s) => s.projectsOpen);
  const setProjectsOpen = useEditorStore((s) => s.setProjectsOpen);
  const currentProject = useEditorStore((s) => s.project);
  const assets = useEditorStore((s) => s.assets);
  const switchProject = useEditorStore((s) => s.switchProject);
  const duplicateCurrentProject = useEditorStore((s) => s.duplicateCurrentProject);
  const deleteProjectFromLibrary = useEditorStore((s) => s.deleteProjectFromLibrary);
  const resetProject = useEditorStore((s) => s.resetProject);
  const importProjectObject = useEditorStore((s) => s.importProjectObject);
  const pushToast = useEditorStore((s) => s.pushToast);

  const [items, setItems] = useState<ProjectSummary[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => setItems(listSavedProjects());

  useEffect(() => {
    if (open) {
      saveProjectSnapshot(currentProject, assets);
      refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentProject.id]);

  if (!open) return null;

  const handleExportBackup = () => {
    const json = serializeProjectBackup(currentProject);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(currentProject.name || 'edtr').replace(/[^a-z0-9-_]+/gi, '_')}.edtr.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Saved project backup (.edtr.json)', 'success');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseProjectBackup(text);
      importProjectObject(parsed);
      setProjectsOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not open backup file.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setProjectsOpen(false);
      }}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        style={{ boxShadow: 'var(--shadow-pop)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="projects-title"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <FolderOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 id="projects-title" className="font-display text-base font-extrabold text-[var(--text-primary)]">
                My Reelbook
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">Saved automatically in this browser</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setProjectsOpen(false)}
            aria-label="Close projects"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                saveProjectSnapshot(currentProject, assets);
                resetProject();
                setProjectsOpen(false);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New Blank Video
            </button>
            <button
              type="button"
              onClick={() => {
                duplicateCurrentProject();
                refresh();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate Current
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="Save a JSON backup file of your timeline"
            >
              <Download className="h-3.5 w-3.5" />
              Backup
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.edtr.json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportBackup(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="Restore an .edtr.json backup file"
            >
              <Upload className="h-3.5 w-3.5" />
              Restore
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-1.5">
            {items.map((item) => {
              const active = item.id === currentProject.id;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!active) switchProject(item.id);
                    setProjectsOpen(false);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!active) switchProject(item.id);
                      setProjectsOpen(false);
                    }
                  }}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-extrabold text-[var(--text-primary)]">{item.name}</span>
                      {active && (
                        <span className="shrink-0 rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                          Open
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {item.aspectRatio} · {item.clipCount} clip{item.clipCount === 1 ? '' : 's'} · {formatShortTime(item.duration)} ·{' '}
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`Delete "${item.name}"?`)) {
                        deleteProjectFromLibrary(item.id);
                        refresh();
                      }
                    }}
                    aria-label={`Delete ${item.name}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
